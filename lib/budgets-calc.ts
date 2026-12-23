import { withChildren, type CategoryNode } from "@/lib/category-tree";
import { readList, today } from "@/lib/data/store";
import type { Budget, BudgetPeriod, Transaction } from "@/lib/types";

export type BudgetLevel = "ok" | "warning" | "over";

export interface BudgetStatus {
  spent: number;
  limit: number;
  percent: number; // может быть больше 100
  remaining: number; // отрицательное, если превышен
  level: BudgetLevel;
}

/** Данные для подсказок: потрачено в текущем периоде и лимит по категории */
export interface BudgetInfo {
  category_id: string;
  limit: number;
  spent: number;
}

const iso = (d: Date): string => d.toLocaleDateString("sv-SE");

export function periodRange(
  period: BudgetPeriod,
  asOf: string = today()
): { from: string; to: string } {
  const d = new Date(`${asOf}T00:00:00`);
  if (period === "weekly") {
    const offset = (d.getDay() + 6) % 7; // понедельник = 0
    const from = new Date(d);
    from.setDate(d.getDate() - offset);
    const to = new Date(from);
    to.setDate(from.getDate() + 6);
    return { from: iso(from), to: iso(to) };
  }
  const from = new Date(d.getFullYear(), d.getMonth(), 1);
  const to = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return { from: iso(from), to: iso(to) };
}

export function statusFrom(spent: number, limit: number): BudgetStatus {
  const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
  const level: BudgetLevel =
    percent >= 100 ? "over" : percent >= 80 ? "warning" : "ok";
  return { spent, limit, percent, remaining: limit - spent, level };
}

export function calcBudget(
  budget: Budget,
  transactions: Transaction[],
  asOf: string = today(),
  categories: CategoryNode[] = readList<CategoryNode>("hisob:categories") ?? []
): BudgetStatus {
  const ids = withChildren(categories, budget.category_id);
  const { from, to } = periodRange(budget.period, asOf);
  const spent = transactions
    .filter(
      (t) =>
        t.type === "expense" &&
        t.status === "actual" &&
        t.category_id !== null &&
        ids.has(t.category_id) &&
        t.actual_date !== null &&
        t.actual_date >= from &&
        t.actual_date <= to
    )
    .reduce((sum, t) => sum + t.amount, 0);
  return statusFrom(spent, budget.limit_amount);
}

export const levelBarClass = (l: BudgetLevel): string =>
  l === "over" ? "bg-red-500" : l === "warning" ? "bg-yellow-500" : "bg-green-500";

export const levelTextClass = (l: BudgetLevel): string =>
  l === "over"
    ? "text-red-600"
    : l === "warning"
      ? "text-yellow-600"
      : "text-green-600";

export const levelMessage = (l: BudgetLevel): string =>
  l === "over"
    ? "Превышен бюджет!"
    : l === "warning"
      ? "Вы близки к лимиту"
      : "В пределах бюджета";

export function toBudgetInfos(
  budgets: Budget[],
  transactions: Transaction[]
): BudgetInfo[] {
  return budgets
    .filter((b) => b.is_active)
    .map((b) => ({
      category_id: b.category_id,
      limit: b.limit_amount,
      spent: calcBudget(b, transactions).spent,
    }));
}