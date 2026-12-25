"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { budgetRepo, categoryRepo, goalRepo, transactionRepo } from "@/lib/data";
import { today } from "@/lib/data/store";
import { maskMoney } from "@/lib/format";
import { monthSummary } from "@/lib/month-summary";

export function MonthSummary({ hidden, version }: { hidden: boolean; version: unknown }) {
  const [data, setData] = useState<ReturnType<typeof monthSummary> | null>(null);

  // version меняется вместе с операциями на главной, и цифры пересчитываются
  useEffect(() => {
    void Promise.all([
      transactionRepo.list(), budgetRepo.list(), categoryRepo.list(), goalRepo.listContributions(),
    ]).then(([txs, budgets, categories, contributions]) =>
      setData(monthSummary(txs, budgets, categories, contributions, today()))
    );
  }, [version]);

  if (!data) return null;
  const cells: [string, number | null, string][] = [
    ["Доходы за месяц", data.income, "text-green-600"],
    ["Расходы за месяц", data.expense, "text-red-600"],
    ["Отложено", data.saved, "text-purple-600"],
    ["Остаток бюджета", data.budgetLeft, ""],
  ];

  return (
    <section className="mb-8 space-y-2">
      <div className="grid grid-cols-3 gap-2 text-center text-sm">
        {[["/cabinet/calendar", "Календарь"], ["/cabinet/wallets", "Перевод"], ["/cabinet/salary", "Зарплата"]].map(([href, label]) => (
          <Link key={href} href={href} className="rounded-lg border py-2.5 font-medium">{label}</Link>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {cells.map(([label, value, color]) => (
          <div key={label} className="min-w-0 rounded-xl border p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className={`truncate font-bold ${color}`}>{value === null ? "—" : maskMoney(value, hidden)}</p>
          </div>
        ))}
      </div>
      {data.expenseChange !== null && (
        <p className="text-xs text-muted-foreground">
          Расходы к прошлому месяцу: {data.expenseChange > 0 ? "+" : ""}{data.expenseChange}%
        </p>
      )}
    </section>
  );
}