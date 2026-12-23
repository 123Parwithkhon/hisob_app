import type { Category, Transaction } from "@/lib/types";
import { kindOfTx } from "@/lib/tx-kind";
const round2 = (n: number): number => Math.round(n * 100) / 100;

export const currentMonth = (): string =>
  new Date().toLocaleDateString("sv-SE").slice(0, 7);

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const text = new Date(y, m - 1, 1)
    .toLocaleDateString("ru-RU", { month: "long", year: "numeric" })
    .replace(/\s*г\.$/, "");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function monthShort(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m - 1, 1)
    .toLocaleDateString("ru-RU", { month: "short" })
    .replace(".", "");
}

function actualInMonth(txs: Transaction[], month: string): Transaction[] {
  return txs.filter(
    (t) =>
      t.status === "actual" &&
      kindOfTx(t) === "regular" &&
      t.actual_date !== null &&
      t.actual_date.startsWith(month)
  );
}

export function monthTotals(
  txs: Transaction[],
  month: string
): { income: number; expense: number; balance: number } {
  let income = 0;
  let expense = 0;
  for (const t of actualInMonth(txs, month)) {
    if (t.type === "income") income += t.amount;
    else expense += t.amount;
  }
  return {
    income: round2(income),
    expense: round2(expense),
    balance: round2(income - expense),
  };
}

export interface CategoryTotal {
  id: string;
  name: string;
  amount: number;
  percent: number;
}

export function expenseByCategory(
  txs: Transaction[],
  categories: Category[],
  month: string
): CategoryTotal[] {
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const sums = new Map<string, number>();
  for (const t of actualInMonth(txs, month)) {
    if (t.type !== "expense") continue;
    const key = t.category_id ?? "none";
    sums.set(key, (sums.get(key) ?? 0) + t.amount);
  }
  const entries = Array.from(sums.entries());
  const total = entries.reduce((s, [, v]) => s + v, 0);
  return entries
    .map(([id, amount]) => ({
      id,
      name:
        id === "none" ? "Без категории" : (names.get(id) ?? "Удалённая категория"),
      amount: round2(amount),
      percent: total > 0 ? Math.round((amount / total) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface MonthPoint {
  month: string;
  name: string;
  income: number;
  expense: number;
}

export function monthSeries(
  txs: Transaction[],
  month: string,
  count: number
): MonthPoint[] {
  const result: MonthPoint[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const m = shiftMonth(month, -i);
    const t = monthTotals(txs, m);
    result.push({ month: m, name: monthShort(m), income: t.income, expense: t.expense });
  }
  return result;
}

export interface CategoryChange {
  name: string;
  current: number;
  previous: number;
  change: number | null; // % к прошлому месяцу
}

export function compareCategories(
  txs: Transaction[],
  categories: Category[],
  month: string
): CategoryChange[] {
  const current = expenseByCategory(txs, categories, month);
  const previous = expenseByCategory(txs, categories, shiftMonth(month, -1));
  const prevMap = new Map(previous.map((p) => [p.id, p.amount]));
  const curMap = new Map(current.map((c) => [c.id, c.amount]));

  const ids = Array.from(new Set([...current.map((c) => c.id), ...previous.map((p) => p.id)]));
  const nameOf = new Map([...current, ...previous].map((c) => [c.id, c.name]));

  return ids
    .map((id) => {
      const cur = curMap.get(id) ?? 0;
      const prev = prevMap.get(id) ?? 0;
      return {
        name: nameOf.get(id) ?? "Категория",
        current: cur,
        previous: prev,
        change: prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null,
      };
    })
    .sort((a, b) => b.current - a.current)
    .slice(0, 6);
}

export function topExpenses(
  txs: Transaction[],
  month: string,
  count: number
): Transaction[] {
  return actualInMonth(txs, month)
    .filter((t) => t.type === "expense")
    .sort((a, b) => b.amount - a.amount)
    .slice(0, count);
}