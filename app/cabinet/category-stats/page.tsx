"use client";

import { useCallback, useEffect, useState } from "react";
import { CATEGORY_ICONS } from "@/lib/category-icons";
import { categoryStats, setCategoryIcon } from "@/lib/category-stats";
import type { CategoryNode } from "@/lib/category-tree";
import { budgetRepo, categoryRepo, transactionRepo } from "@/lib/data";
import { formatMoney } from "@/lib/format";
import { currentMonth, monthLabel, shiftMonth } from "@/lib/reports-calc";
import type { Budget, Transaction } from "@/lib/types";

const field = "w-full min-w-0 rounded-lg border bg-background px-3 py-2.5 text-sm";

export default function CategoryStatsPage() {
  const [data, setData] = useState<{ categories: CategoryNode[]; txs: Transaction[]; budgets: Budget[] } | null>(null);
  const [month, setMonth] = useState(currentMonth());
  const [other, setOther] = useState(shiftMonth(currentMonth(), -1));
  const [open, setOpen] = useState("");

  const refresh = useCallback(async () => {
    const [categories, txs, budgets] = await Promise.all([
      categoryRepo.list(), transactionRepo.list(), budgetRepo.list(),
    ]);
    setData({ categories, txs, budgets });
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (!data) return null;
  const rows = categoryStats(data.categories, data.txs, data.budgets, month, other);

  return (
    <main className="mx-auto min-h-screen max-w-md space-y-3 px-4 pb-28 pt-6">
      <h1 className="text-2xl font-bold">Статистика категорий</h1>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted-foreground">
          Месяц
          <input type="month" className={field} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        </label>
        <label className="text-xs text-muted-foreground">
          Сравнить с
          <input type="month" className={field} value={other} onChange={(e) => e.target.value && setOther(e.target.value)} />
        </label>
      </div>

      {rows.map((r) => {
        const Icon = CATEGORY_ICONS[r.category.icon] ?? CATEGORY_ICONS.tag;
        const max = Math.max(1, ...r.history.map((h) => h.sum));
        const isOpen = open === r.category.id;
        return (
          <section key={r.category.id} className={`rounded-xl border p-3 text-sm ${r.category.parent_id ? "ml-6" : ""}`}>
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? "" : r.category.id)} className="flex w-full items-center gap-3 text-left">
              <Icon className="h-5 w-5 shrink-0" style={{ color: r.category.color ?? "#16a34a" }} />
              <span className="min-w-0 flex-1 truncate font-medium">{r.category.name}</span>
              <b>{formatMoney(r.spent)}</b>
            </button>
            <p className="mt-1 text-xs text-muted-foreground">
              Было {formatMoney(r.previous)}
              {r.change !== null && ` · ${r.change > 0 ? "↑ +" : r.change < 0 ? "↓ " : ""}${r.change}%`}
              {` · операций: ${r.count}`}
              {r.left !== null && (r.left >= 0 ? ` · остаток бюджета ${formatMoney(r.left)}` : ` · превышение ${formatMoney(-r.left)}`)}
            </p>
            {isOpen && (
              <div className="mt-3 space-y-3">
                <div className="flex h-24 items-end gap-2">
                  {r.history.map((h) => (
                    <div key={h.month} className="flex h-full flex-1 flex-col justify-end text-center" title={`${monthLabel(h.month)}: ${formatMoney(h.sum)}`}>
                      <span className="text-[10px]">{Math.round(h.sum)}</span>
                      <div className="rounded-t bg-blue-600" style={{ height: `${(h.sum / max) * 70}%` }} />
                      <span className="text-[10px] text-muted-foreground">{h.month.slice(5)}</span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1">
                  {Object.entries(CATEGORY_ICONS).map(([key, Choice]) => (
                    <button key={key} type="button" aria-label={`Значок ${key}`} aria-pressed={r.category.icon === key} onClick={() => { setCategoryIcon(r.category.id, key); void refresh(); }} className={`rounded-lg border p-2 ${r.category.icon === key ? "bg-muted" : ""}`}>
                      <Choice className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        );
      })}
    </main>
  );
}