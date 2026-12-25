import { calcBudget } from "@/lib/budgets-calc";
import type { CategoryNode } from "@/lib/category-tree";
import { fromMinor, toMinor } from "@/lib/money";
import { monthTotals, shiftMonth } from "@/lib/reports-calc";
import type { Budget, GoalContribution, Transaction } from "@/lib/types";

export function monthSummary(
  txs: Transaction[],
  budgets: Budget[],
  categories: CategoryNode[],
  contributions: GoalContribution[],
  now: string
) {
  const month = now.slice(0, 7);
  const current = monthTotals(txs, month);
  const previous = monthTotals(txs, shiftMonth(month, -1));
  const active = budgets.filter((b) => b.is_active && b.period === "monthly");
  const left = active.reduce((s, b) => {
    const status = calcBudget(b, txs, now, categories);
    return s + toMinor(status.remaining);
  }, 0);
  return {
    income: current.income,
    expense: current.expense,
    saved: fromMinor(
      contributions.filter((c) => c.contribution_date.startsWith(month)).reduce((s, c) => s + toMinor(c.amount), 0)
    ),
    budgetLeft: active.length > 0 ? fromMinor(left) : null,
    expenseChange:
      previous.expense > 0 ? Math.round(((current.expense - previous.expense) / previous.expense) * 100) : null,
  };
}