import "server-only";
import { getPool, query, run, withTransaction, lockUser, type Queryable } from "../../db";
import { RuleError } from "../../errors";
import { billDueDate, type Cycle } from "../../money/cycle";
import type { Transaction } from "../../money/types";
import type { BillCreate, BillPatch, BillPay } from "../../validation/money";
import { assertOwned } from "./shared";
import { insertTransaction } from "./transactions";

export interface Bill {
  id: string;
  name: string;
  amount: number;
  dueDay: number;
  categoryId: string | null;
  walletId: string | null;
  active: boolean;
}

export interface BillInCycle extends Bill {
  /** The date it falls due inside this cycle. */
  dueDate: string;
  paid: boolean;
  /** The entry that paid it, so it can be undone. */
  paymentId: string | null;
  paidOn: string | null;
  paidAmount: number | null;
  /** Due date already passed and not paid. Shown as "was due", never as an alarm. */
  late: boolean;
}

interface Row {
  id: string;
  name: string;
  amount: number;
  due_day: number;
  category_id: string | null;
  wallet_id: string | null;
  active: boolean;
}

const COLUMNS = "id, name, amount, due_day, category_id, wallet_id, active";

const toBill = (r: Row): Bill => ({
  id: r.id,
  name: r.name,
  amount: Number(r.amount),
  dueDay: r.due_day,
  categoryId: r.category_id,
  walletId: r.wallet_id,
  active: r.active,
});

/** Every bill, with its due date and paid state for one cycle. Due soonest first, inactive last. */
export async function listBills(userId: string, cycle: Cycle, today: string): Promise<BillInCycle[]> {
  const [rows, payments] = await Promise.all([
    query<Row>(`select ${COLUMNS} from money_bills where user_id = $1`, [userId]),
    query<{ id: string; bill_id: string; day: string; amount: number }>(
      `select id, bill_id, day, amount from money_transactions
        where user_id = $1 and bill_id is not null and day between $2 and $3 order by day desc`,
      [userId, cycle.start, cycle.end],
    ),
  ]);
  const paidBy = new Map<string, (typeof payments)[number]>();
  for (const p of payments) if (!paidBy.has(p.bill_id)) paidBy.set(p.bill_id, p);

  return rows
    .map(toBill)
    .map((b): BillInCycle => {
      const dueDate = billDueDate(cycle, b.dueDay);
      const p = paidBy.get(b.id);
      return {
        ...b,
        dueDate,
        paid: !!p,
        paymentId: p?.id ?? null,
        paidOn: p?.day ?? null,
        paidAmount: p ? Number(p.amount) : null,
        late: !p && dueDate < today,
      };
    })
    .sort((a, b) => Number(!a.active) - Number(!b.active) || a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name));
}

async function checkRefs(db: Queryable, userId: string, categoryId?: string | null, walletId?: string | null) {
  await assertOwned(db, userId, "category", categoryId);
  await assertOwned(db, userId, "wallet", walletId);
}

export async function createBill(userId: string, input: BillCreate): Promise<Bill> {
  await checkRefs(getPool(), userId, input.categoryId, input.walletId);
  const rows = await query<Row>(
    `insert into money_bills (user_id, name, amount, due_day, category_id, wallet_id)
     values ($1, $2, $3, $4, $5, $6) returning ${COLUMNS}`,
    [userId, input.name, input.amount, input.dueDay, input.categoryId ?? null, input.walletId ?? null],
  );
  return toBill(rows[0]);
}

export async function updateBill(userId: string, id: string, patch: BillPatch): Promise<Bill> {
  return withTransaction(async (client) => {
    await checkRefs(client, userId, patch.categoryId, patch.walletId);
    const cur = await run<Row>(client, `select ${COLUMNS} from money_bills where id = $1 and user_id = $2`, [id, userId]);
    if (!cur[0]) throw new RuleError("Bill not found", 404);
    const rows = await run<Row>(
      client,
      `update money_bills set name = $3, amount = $4, due_day = $5, category_id = $6, wallet_id = $7, active = $8
        where id = $1 and user_id = $2 returning ${COLUMNS}`,
      [
        id,
        userId,
        patch.name ?? cur[0].name,
        patch.amount ?? cur[0].amount,
        patch.dueDay ?? cur[0].due_day,
        patch.categoryId === undefined ? cur[0].category_id : patch.categoryId,
        patch.walletId === undefined ? cur[0].wallet_id : patch.walletId,
        patch.active ?? cur[0].active,
      ],
    );
    return toBill(rows[0]);
  });
}

/** Past payments stay in the ledger; they just lose the link to the bill. */
export async function deleteBill(userId: string, id: string): Promise<boolean> {
  const rows = await query("delete from money_bills where id = $1 and user_id = $2 returning id", [id, userId]);
  return rows.length > 0;
}

/**
 * Marks a bill paid by recording the expense. One payment per cycle: paying
 * twice would double count, so the second try is a calm 409.
 */
export async function payBill(userId: string, id: string, input: BillPay, cycle: Cycle, today: string): Promise<Transaction> {
  return withTransaction(async (client) => {
    await lockUser(client, userId);
    const found = await run<Row>(client, `select ${COLUMNS} from money_bills where id = $1 and user_id = $2`, [id, userId]);
    if (!found[0]) throw new RuleError("Bill not found", 404);
    const bill = found[0];

    const already = await run(
      client,
      "select 1 from money_transactions where user_id = $1 and bill_id = $2 and day between $3 and $4 limit 1",
      [userId, id, cycle.start, cycle.end],
    );
    if (already.length > 0) throw new RuleError("This bill is already paid for this cycle", 409);

    const walletId = input.walletId ?? bill.wallet_id;
    if (!walletId) throw new RuleError("Pick the wallet it was paid from", 400);

    return insertTransaction(client, userId, {
      kind: "expense",
      walletId,
      categoryId: bill.category_id,
      billId: bill.id,
      amount: input.amount ?? Number(bill.amount),
      day: input.day ?? today,
      note: bill.name,
    });
  });
}
