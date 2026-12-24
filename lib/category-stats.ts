import { withChildren, type CategoryNode } from "@/lib/category-tree";
import { readList, writeList } from "@/lib/data/store";
import { fromMinor, toMinor } from "@/lib/money";
import { shiftMonth } from "@/lib/reports-calc";
import { kindOfTx } from "@/lib/tx-kind";
import type { Budget, Transaction } from "@/lib/types";

function monthSpent(txs: Transaction[], ids: Set<string>, month: string) {
  const items = txs.filter(
    (t) =>
      t.type === "expense" && t.status === "actual" && kindOfTx(t) === "regular" &&
      t.category_id !== null && ids.has(t.category_id) && t.actual_date?.startsWith(month)
  );
  return { count: items.length, sum: fromMinor(items.reduce((s, t) => s + toMinor(t.amount), 0)) };
}

/** Расходы по категориям (вместе с подкатегориями) за два месяца */
export function categoryStats(
  categories: CategoryNode[],
  txs: Transaction[],
  budgets: Budget[],
  month: string,
  other: string
) {
  return categories
    .filter((c) => c.type === "expense")
    .map((category) => {
      const ids = withChildren(categories, category.id);
      const current = monthSpent(txs, ids, month);
      const before = monthSpent(txs, ids, other);
      const budget = budgets.find(
        (b) => b.category_id === category.id && b.is_active && b.period === "monthly"
      );
      return {
        category,
        spent: current.sum,
        previous: before.sum,
        count: current.count,
        change: before.sum > 0 ? Math.round(((current.sum - before.sum) / before.sum) * 100) : null,
        left: budget ? fromMinor(toMinor(budget.limit_amount) - toMinor(current.sum)) : null,
        history: [5, 4, 3, 2, 1, 0].map((back) => {
          const m = shiftMonth(month, -back);
          return { month: m, sum: monthSpent(txs, ids, m).sum };
        }),
      };
    });
}

export function setCategoryIcon(id: string, icon: string): void {
  const items = readList<CategoryNode>("hisob:categories") ?? [];
  writeList("hisob:categories", items.map((c) => (c.id === id ? { ...c, icon } : c)));
}