"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { BudgetForm } from "@/components/budget-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  calcBudget,
  levelBarClass,
  levelMessage,
  levelTextClass,
} from "@/lib/budgets-calc";
import { budgetRepo, categoryRepo, transactionRepo } from "@/lib/data";
import { formatMoney } from "@/lib/format";
import type { Budget, BudgetPeriod, Category, Transaction } from "@/lib/types";

export default function BudgetsPage() {
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);

  const refresh = useCallback(async () => {
    const [b, c, t] = await Promise.all([
      budgetRepo.list(),
      categoryRepo.list(),
      transactionRepo.list(),
    ]);
    setBudgets(b);
    setCategories(c);
    setTransactions(t);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const rows = useMemo(
    () =>
      budgets
        .map((budget) => ({ budget, status: calcBudget(budget, transactions) }))
        .sort((a, b) => b.status.percent - a.status.percent),
    [budgets, transactions]
  );

  const available = useMemo(() => {
    const used = new Set(budgets.map((b) => b.category_id));
    return categories.filter((c) => c.type === "expense" && !used.has(c.id));
  }, [budgets, categories]);

  const formCategories = editing
    ? categories.filter((c) => c.id === editing.category_id)
    : available;

  const openNew = () => {
    setEditing(null);
    setSheetOpen(true);
  };

  const openEdit = (b: Budget) => {
    setEditing(b);
    setSheetOpen(true);
  };

  const save = async (categoryId: string, limit: number, period: BudgetPeriod) => {
    await budgetRepo.save(categoryId, limit, period);
    setSheetOpen(false);
    await refresh();
  };

  const remove = async (id: string) => {
    if (!window.confirm("Удалить бюджет?")) return;
    await budgetRepo.remove(id);
    await refresh();
  };

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-40 pt-6">
      <h1 className="mb-1 text-2xl font-bold">Бюджеты</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Считаются фактические расходы за текущий период.
      </p>

      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Бюджетов пока нет. Нажми «+», выбери категорию и задай лимит.
        </p>
      )}

      <div className="space-y-3">
        {rows.map(({ budget, status }) => (
          <Card key={budget.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {categoryById.get(budget.category_id)?.name ?? "Категория"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {budget.period === "monthly" ? "В месяц" : "В неделю"}
                </p>
              </div>
              <p className={`text-lg font-bold ${levelTextClass(status.level)}`}>
                {status.percent}%
              </p>
            </div>

            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full ${levelBarClass(status.level)}`}
                style={{ width: `${Math.min(100, status.percent)}%` }}
              />
            </div>

            <p className="mt-2 text-sm">
              {formatMoney(status.spent)} из {formatMoney(status.limit)}
            </p>
            <p className={`text-xs ${levelTextClass(status.level)}`}>
              {levelMessage(status.level)}
              {status.level === "over"
                ? ` на ${formatMoney(-status.remaining)}`
                : ` · осталось ${formatMoney(status.remaining)}`}
            </p>

            <div className="mt-3 flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="flex-1"
                onClick={() => openEdit(budget)}
              >
                <Pencil className="h-4 w-4" /> Изменить
              </Button>
              <Button
                size="sm"
                variant="outline"
                aria-label="Удалить бюджет"
                onClick={() => void remove(budget.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Button
        size="icon"
        aria-label="Добавить бюджет"
        onClick={openNew}
        className="fixed bottom-24 right-6 h-14 w-14 rounded-full shadow-lg"
      >
        <Plus className="h-7 w-7" />
      </Button>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? "Изменить бюджет" : "Новый бюджет"}
      >
        <BudgetForm
          key={editing?.id ?? "new"}
          categories={formCategories}
          initial={editing}
          onSubmit={save}
        />
      </BottomSheet>
    </main>
  );
}