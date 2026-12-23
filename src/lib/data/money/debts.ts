import "server-only";
import { query, run, withTransaction, lockUser } from "../../db";
import { RuleError } from "../../errors";
import type { DebtCreate, DebtPatch, DebtPayment } from "../../validation/money";

export type DebtDirection = "owed_to_me" | "i_owe";

export interface DebtPaymentRow {
  id: string;
  amount: number;
  day: string;
}

export interface Debt {
  id: string;
  person: string;
  direction: DebtDirection;
  amount: number;
  note: string | null;
  dueDate: string | null;
  settled: boolean;
  paid: number;
  remaining: number;
  payments: DebtPaymentRow[];
}

interface Row {
  id: string;
  person: string;
  direction: DebtDirection;
  amount: number;
  note: string | null;
  due_date: string | null;
  settled_at: string | null;
}

const COLUMNS = "id, person, direction, amount, note, due_date, settled_at";

function toDebt(r: Row, payments: DebtPaymentRow[]): Debt {
  const amount = Number(r.amount);
  const paid = payments.reduce((s, p) => s + p.amount, 0);
  return {
    id: r.id,
    person: r.person,
    direction: r.direction,
    amount,
    note: r.note,
    dueDate: r.due_date,
    settled: r.settled_at !== null,
    paid,
    remaining: Math.max(0, amount - paid),
    payments,
  };
}

/** Open debts first (soonest due first), settled ones after. Debts never change wallet balances. */
export async function listDebts(userId: string): Promise<Debt[]> {
  const [rows, pays] = await Promise.all([
    query<Row>(`select ${COLUMNS} from money_debts where user_id = $1`, [userId]),
    query<{ id: string; debt_id: string; amount: number; day: string }>(
      "select id, debt_id, amount, day from money_debt_payments where user_id = $1 order by day desc, created_at desc",
      [userId],
    ),
  ]);
  const byDebt = new Map<string, DebtPaymentRow[]>();
  for (const p of pays) {
    byDebt.set(p.debt_id, [...(byDebt.get(p.debt_id) ?? []), { id: p.id, amount: Number(p.amount), day: p.day }]);
  }
  return rows
    .map((r) => toDebt(r, byDebt.get(r.id) ?? []))
    .sort(
      (a, b) =>
        Number(a.settled) - Number(b.settled) ||
        (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") ||
        a.person.localeCompare(b.person),
    );
}

async function getDebt(userId: string, id: string): Promise<Debt> {
  const found = (await listDebts(userId)).find((d) => d.id === id);
  if (!found) throw new RuleError("Debt not found", 404);
  return found;
}

export async function createDebt(userId: string, input: DebtCreate): Promise<Debt> {
  const rows = await query<{ id: string }>(
    "insert into money_debts (user_id, person, direction, amount, note, due_date) values ($1, $2, $3, $4, $5, $6) returning id",
    [userId, input.person, input.direction, input.amount, input.note || null, input.dueDate ?? null],
  );
  return getDebt(userId, rows[0].id);
}

export async function updateDebt(userId: string, id: string, patch: DebtPatch): Promise<Debt> {
  const cur = await getDebt(userId, id);
  if (patch.amount !== undefined && patch.amount < cur.paid) {
    throw new RuleError("The amount cannot be below what is already paid", 400);
  }
  const amount = patch.amount ?? cur.amount;
  await query(
    `update money_debts set person = $3, amount = $4, note = $5, due_date = $6,
            settled_at = case when $7 then coalesce(settled_at, now()) else null end
      where id = $1 and user_id = $2`,
    [
      id,
      userId,
      patch.person ?? cur.person,
      amount,
      patch.note === undefined ? cur.note : patch.note || null,
      patch.dueDate === undefined ? cur.dueDate : patch.dueDate,
      cur.paid >= amount,
    ],
  );
  return getDebt(userId, id);
}

export async function deleteDebt(userId: string, id: string): Promise<boolean> {
  const rows = await query("delete from money_debts where id = $1 and user_id = $2 returning id", [id, userId]);
  return rows.length > 0;
}

/** A part payment. The debt settles itself once it is paid off. */
export async function addDebtPayment(userId: string, id: string, input: DebtPayment, today: string): Promise<Debt> {
  await withTransaction(async (client) => {
    await lockUser(client, userId);
    const rows = await run<{ amount: number; paid: number }>(
      client,
      `select d.amount, coalesce((select sum(p.amount) from money_debt_payments p where p.debt_id = d.id), 0) as paid
         from money_debts d where d.id = $1 and d.user_id = $2`,
      [id, userId],
    );
    if (!rows[0]) throw new RuleError("Debt not found", 404);
    const remaining = Number(rows[0].amount) - Number(rows[0].paid);
    if (input.amount > remaining) {
      throw new RuleError(remaining <= 0 ? "This debt is already paid off" : "That is more than what is left", 400);
    }
    await run(client, "insert into money_debt_payments (user_id, debt_id, amount, day) values ($1, $2, $3, $4)", [
      userId,
      id,
      input.amount,
      input.day ?? today,
    ]);
    if (input.amount === remaining) {
      await run(client, "update money_debts set settled_at = now() where id = $1", [id]);
    }
  });
  return getDebt(userId, id);
}

/** Undo a payment. A debt that was settled opens again. */
export async function deleteDebtPayment(userId: string, id: string, paymentId: string): Promise<Debt> {
  await withTransaction(async (client) => {
    await lockUser(client, userId);
    const gone = await run(
      client,
      "delete from money_debt_payments where id = $1 and debt_id = $2 and user_id = $3 returning id",
      [paymentId, id, userId],
    );
    if (gone.length === 0) throw new RuleError("Payment not found", 404);
    await run(client, "update money_debts set settled_at = null where id = $1 and user_id = $2", [id, userId]);
  });
  return getDebt(userId, id);
}
