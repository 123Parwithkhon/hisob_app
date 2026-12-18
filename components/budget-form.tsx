"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/toggle";
import type { Budget, BudgetPeriod, Category } from "@/lib/types";

interface Props {
  categories: Category[]; // доступные расходные категории
  initial: Budget | null; // если редактируем
  onSubmit: (categoryId: string, limit: number, period: BudgetPeriod) => Promise<void>;
}

export function BudgetForm({ categories, initial, onSubmit }: Props) {
  const [categoryId, setCategoryId] = useState<string | null>(
    initial?.category_id ?? null
  );
  const [limit, setLimit] = useState(initial ? String(initial.limit_amount) : "");
  const [period, setPeriod] = useState<BudgetPeriod>(initial?.period ?? "monthly");
  const [saving, setSaving] = useState(false);

  const value = Number(limit.replace(",", "."));
  const valid = categoryId !== null && value > 0;

  const submit = async () => {
    if (!valid || categoryId === null) return;
    setSaving(true);
    try {
      await onSubmit(categoryId, value, period);
    } finally {
      setSaving(false);
    }
  };

  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm ${
      active ? "border-foreground bg-foreground text-background" : ""
    }`;

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm text-muted-foreground">Категория</p>
        {categories.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Для всех категорий бюджеты уже есть. Новые категории можно добавить в
            Профиле.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={initial !== null}
                onClick={() => setCategoryId(c.id)}
                className={chip(categoryId === c.id)}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <input
        value={limit}
        onChange={(e) => setLimit(e.target.value)}
        placeholder="Лимит"
        inputMode="decimal"
        autoFocus
        className="w-full rounded-lg border bg-background px-3 py-4 text-center text-3xl font-bold"
      />

      <Toggle<BudgetPeriod>
        value={period}
        onChange={setPeriod}
        options={[
          { value: "monthly", label: "В месяц" },
          { value: "weekly", label: "В неделю" },
        ]}
      />

      <Button
        className="h-12 w-full text-base"
        onClick={() => void submit()}
        disabled={!valid || saving}
      >
        Сохранить бюджет
      </Button>
    </div>
  );
}