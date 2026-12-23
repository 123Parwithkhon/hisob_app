import { describe, expect, it } from "vitest";
import { achievements, level, recommendations, type InsightData } from "@/lib/insights";
import type { Category, Transaction } from "@/lib/types";

const spend = (date: string, amount: number) =>
  ({ type: "expense", status: "actual", amount, category_id: "c", actual_date: date, title: "" }) as Transaction;
const data: InsightData = {
  wallets: [], budgets: [], debts: [], goals: [], contributions: [], rules: [],
  categories: [{ id: "c", name: "Кафе", type: "expense" } as Category],
  txs: [spend("2030-02-05", 100), spend("2030-03-05", 200), spend("2030-02-25", 900)],
};

describe("советы и достижения", () => {
  it("сравнивает одинаковые отрезки месяцев", () => {
    expect(recommendations(data, "2030-03-10")[0]).toContain("на 100%");
  });

  it("считает дни с записями", () => {
    expect(achievements(data, "2030-03")[0]).toMatchObject({ value: 3, target: 7 });
    expect(level(0)).toBe("Новичок");
  });
});