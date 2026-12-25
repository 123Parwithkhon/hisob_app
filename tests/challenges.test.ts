import { describe, expect, it } from "vitest";
import { canReduce, progress, type ChallengeData } from "@/lib/challenges";
import type { CategoryNode } from "@/lib/category-tree";
import type { Transaction } from "@/lib/types";

const tx = (amount: number, actual_date: string) =>
  ({ category_id: "c", amount, actual_date, type: "expense", status: "actual", title: "" }) as Transaction;
const data: ChallengeData = {
  categories: [], budgets: [], debts: [], payments: [], contributions: [],
  txs: [tx(100, "2030-02-10"), tx(80, "2030-03-10")],
};

describe("задания", () => {
  it("засчитывает сокращение только после конца месяца", () => {
    const c = { id: "1", month: "2030-03", type: "reduce" as const, target: 10, categoryId: "c" };
    expect(progress(c, data, "2030-03-20").status).toBe("active");
    expect(progress(c, data, "2030-04-01").status).toBe("done");
    expect(progress({ ...c, target: 30 }, data, "2030-03-20").status).toBe("failed");
  });

  it("не предлагает экономить на здоровье", () => {
    expect(canReduce({ name: "Здоровье", type: "expense" } as CategoryNode)).toBe(false);
  });
});