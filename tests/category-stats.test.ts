import { describe, expect, it } from "vitest";
import { categoryStats } from "@/lib/category-stats";
import type { CategoryNode } from "@/lib/category-tree";
import type { Budget, Transaction } from "@/lib/types";

const categories = [
  { id: "food", type: "expense" },
  { id: "cafe", type: "expense", parent_id: "food" },
] as CategoryNode[];
const tx = (category_id: string, amount: number, actual_date: string) =>
  ({ category_id, amount, actual_date, type: "expense", status: "actual", title: "" }) as Transaction;

describe("статистика категорий", () => {
  it("сравнивает месяцы вместе с подкатегориями и считает остаток", () => {
    const budgets = [{ category_id: "food", limit_amount: 100, period: "monthly", is_active: true }] as Budget[];
    const [food] = categoryStats(categories, [tx("food", 100, "2030-02-10"), tx("cafe", 150, "2030-03-10")], budgets, "2030-03", "2030-02");
    expect(food).toMatchObject({ spent: 150, previous: 100, change: 50, count: 1, left: -50 });
  });
});