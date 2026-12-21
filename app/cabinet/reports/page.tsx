"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Eye, EyeOff } from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";
import { Card } from "@/components/ui/card";
import { categoryRepo, transactionRepo } from "@/lib/data";
import { formatDate, formatMoney, maskMoney } from "@/lib/format";
import {
  compareCategories,
  currentMonth,
  expenseByCategory,
  monthLabel,
  monthSeries,
  monthTotals,
  shiftMonth,
  topExpenses,
} from "@/lib/reports-calc";
import { useHideAmounts } from "@/lib/use-hide";
import type { Category, Transaction } from "@/lib/types";

const COLORS = [
  "#16a34a",
  "#2563eb",
  "#ea580c",
  "#9333ea",
  "#0891b2",
  "#dc2626",
  "#ca8a04",
  "#475569",
];

export default function ReportsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [month, setMonth] = useState(currentMonth());
  const [hidden, toggleHidden] = useHideAmounts();

  useEffect(() => {
    void Promise.all([transactionRepo.list(), categoryRepo.list()]).then(
      ([t, c]) => {
        setTransactions(t);
        setCategories(c);
      }
    );
  }, []);

  const totals = useMemo(() => monthTotals(transactions, month), [transactions, month]);
  const byCategory = useMemo(
    () => expenseByCategory(transactions, categories, month),
    [transactions, categories, month]
  );
  const series = useMemo(
    () => monthSeries(transactions, month, 6),
    [transactions, month]
  );
  const changes = useMemo(
    () => compareCategories(transactions, categories, month),
    [transactions, categories, month]
  );
  const top = useMemo(() => topExpenses(transactions, month, 5), [transactions, month]);
  const categoryName = (id: string | null): string =>
    categories.find((c) => c.id === id)?.name ?? "Без категории";

  return (
    <main className="mx-auto min-h-screen w-full max-w-md overflow-x-hidden px-4 pb-40 pt-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <Link href="/cabinet" className="text-sm text-muted-foreground">
            ‹ Главная
          </Link>
          <h1 className="text-2xl font-bold">Отчёты</h1>
        </div>
        <button
          type="button"
          onClick={toggleHidden}
          aria-label={hidden ? "Показать суммы" : "Скрыть суммы"}
          className="shrink-0 rounded-full border p-2.5"
        >
          {hidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>

      <div className="mb-4 flex items-center justify-between rounded-xl border p-1">
        <button
          type="button"
          aria-label="Предыдущий месяц"
          onClick={() => setMonth(shiftMonth(month, -1))}
          className="rounded-lg p-2.5 active:bg-muted"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setMonth(currentMonth())}
          className="font-semibold"
        >
          {monthLabel(month)}
        </button>
        <button
          type="button"
          aria-label="Следующий месяц"
          onClick={() => setMonth(shiftMonth(month, 1))}
          className="rounded-lg p-2.5 active:bg-muted"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="mb-6 grid grid-cols-3 gap-2 text-center">
        <div className="min-w-0 rounded-xl bg-green-50 p-2.5 text-green-700">
          <p className="text-[11px]">Доходы</p>
          <p className="truncate text-sm font-bold">{maskMoney(totals.income, hidden)}</p>
        </div>
        <div className="min-w-0 rounded-xl bg-red-50 p-2.5 text-red-700">
          <p className="text-[11px]">Расходы</p>
          <p className="truncate text-sm font-bold">{maskMoney(totals.expense, hidden)}</p>
        </div>
        <div className="min-w-0 rounded-xl bg-muted p-2.5">
          <p className="text-[11px] text-muted-foreground">Итог</p>
          <p className="truncate text-sm font-bold">{maskMoney(totals.balance, hidden)}</p>
        </div>
      </div>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">Расходы по категориям</h2>
        {byCategory.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            За этот месяц расходов нет.
          </p>
        ) : (
          <Card className="p-4">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={byCategory}
                    dataKey="amount"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                  >
                    {byCategory.map((c, i) => (
                      <Cell key={c.id} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  {!hidden && (
                    <Tooltip formatter={(v) => formatMoney(Number(v))} />
                  )}
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="mt-2 space-y-2">
              {byCategory.map((c, i) => (
                <li key={c.id} className="flex items-center gap-2 text-sm">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: COLORS[i % COLORS.length] }}
                  />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span className="text-muted-foreground">{c.percent}%</span>
                  <span className="w-24 text-right font-medium">
                    {maskMoney(c.amount, hidden)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">Доходы и расходы</h2>
        <Card className="p-4">
          {hidden ? (
            <p className="text-sm text-muted-foreground">Суммы скрыты.</p>
          ) : (
            <>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={series}>
                    <XAxis
                      dataKey="name"
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                    />
                    <Tooltip formatter={(v) => formatMoney(Number(v))} />
                    <Bar
                      dataKey="income"
                      name="Доходы"
                      fill="#16a34a"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="expense"
                      name="Расходы"
                      fill="#dc2626"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Последние 6 месяцев: зелёный — доходы, красный — расходы
              </p>
            </>
          )}
        </Card>
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">К прошлому месяцу</h2>
        {changes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Пока нечего сравнивать.</p>
        ) : (
          <Card className="divide-y">
            {changes.map((c) => (
              <div key={c.name} className="flex items-center gap-3 p-3 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                <span className="text-muted-foreground">
                  {maskMoney(c.previous, hidden)} →
                </span>
                <span className="font-semibold">{maskMoney(c.current, hidden)}</span>
                <span
                  className={`w-14 text-right text-xs font-semibold ${
                    c.change === null
                      ? "text-muted-foreground"
                      : c.change > 0
                        ? "text-red-600"
                        : "text-green-600"
                  }`}
                >
                  {c.change === null
                    ? "новое"
                    : `${c.change > 0 ? "+" : ""}${c.change}%`}
                </span>
              </div>
            ))}
          </Card>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Самые большие траты</h2>
        {top.length === 0 ? (
          <p className="text-sm text-muted-foreground">Трат за месяц нет.</p>
        ) : (
          <Card className="divide-y">
            {top.map((t) => (
              <div key={t.id} className="flex items-center gap-3 p-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {t.title ?? categoryName(t.category_id)}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {categoryName(t.category_id)} · {formatDate(t.actual_date)}
                  </p>
                </div>
                <span className="font-semibold text-red-600">
                  {maskMoney(t.amount, hidden)}
                </span>
              </div>
            ))}
          </Card>
        )}
      </section>
    </main>
  );
}