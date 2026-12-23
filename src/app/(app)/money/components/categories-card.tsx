"use client";

import { useState } from "react";
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useMutate } from "@/hooks/use-mutate";
import { api } from "@/lib/api-client";
import { CATEGORY_ICON_KEYS } from "@/lib/money/icons";
import type { Category } from "@/lib/money/types";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "./category-icon";

function CategoryDialog({ category, trigger }: { category?: Category; trigger: React.ReactNode }) {
  const { run, pending } = useMutate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(category?.name ?? "");
  const [kind, setKind] = useState<Category["kind"]>(category?.kind ?? "expense");
  const [icon, setIcon] = useState(category?.icon ?? "circle");

  async function save() {
    if (!name.trim()) return toast.error("Give the category a name");
    const ok = await run(() =>
      category
        ? api(`/api/money/categories/${category.id}`, { method: "PATCH", body: { name: name.trim(), icon } })
        : api("/api/money/categories", { method: "POST", body: { name: name.trim(), kind, icon } }),
    );
    if (ok) {
      if (!category) setName("");
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{category ? "Edit category" : "Add a category"}</DialogTitle>
          <DialogDescription>Categories group your spending so budgets and the report make sense.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="cat-name">Name</Label>
            <Input id="cat-name" className="h-11" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
          {!category && (
            <div className="space-y-1.5">
              <Label htmlFor="cat-kind">Type</Label>
              <NativeSelect id="cat-kind" value={kind} onChange={(e) => setKind(e.target.value as Category["kind"])}>
                <option value="expense">Spending</option>
                <option value="income">Income</option>
              </NativeSelect>
            </div>
          )}
          <div role="group" aria-label="Icon" className="space-y-1.5">
            <Label>Icon</Label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_ICON_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-label={key}
                  aria-pressed={icon === key}
                  onClick={() => setIcon(key)}
                  className={cn("rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", icon === key && "ring-2 ring-primary")}
                >
                  <CategoryIcon name={key} />
                </button>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CategoryRow({ category }: { category: Category }) {
  const { run, pending } = useMutate();
  return (
    <li className="flex items-center gap-2 py-2.5">
      <CategoryIcon name={category.icon} />
      <p className="min-w-0 flex-1 truncate font-semibold">
        {category.name}
        {category.archived && <span className="font-normal text-muted-foreground"> · archived</span>}
      </p>
      <CategoryDialog
        category={category}
        trigger={
          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${category.name}`}>
            <Pencil aria-hidden />
          </Button>
        }
      />
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={pending}
        aria-label={`${category.archived ? "Restore" : "Archive"} ${category.name}`}
        onClick={() => run(() => api(`/api/money/categories/${category.id}`, { method: "PATCH", body: { archived: !category.archived } }))}
      >
        {category.archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={pending}
        aria-label={`Delete ${category.name}`}
        onClick={() => run(() => api(`/api/money/categories/${category.id}`, { method: "DELETE" }))}
      >
        <Trash2 aria-hidden />
      </Button>
    </li>
  );
}

export function CategoriesCard({ categories }: { categories: Category[] }) {
  const groups = [
    { kind: "expense", title: "Spending" },
    { kind: "income", title: "Income" },
  ] as const;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Categories</CardTitle>
        <CardDescription>Deleting one keeps your entries; they just lose the category and its budget.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {groups.map((g) => (
          <section key={g.kind} aria-label={g.title}>
            <h3 className="text-sm font-semibold text-muted-foreground">{g.title}</h3>
            <ul className="divide-y">
              {categories.filter((c) => c.kind === g.kind).map((c) => (
                <CategoryRow key={c.id} category={c} />
              ))}
            </ul>
          </section>
        ))}
        <CategoryDialog
          trigger={
            <Button variant="outline">
              <Plus aria-hidden /> Add category
            </Button>
          }
        />
      </CardContent>
    </Card>
  );
}
