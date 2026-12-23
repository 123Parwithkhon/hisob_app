import { beforeEach, describe, expect, it } from "vitest";
import { calcBudget } from "@/lib/budgets-calc";
import { budgetRepo, categoryRepo, transactionRepo, walletRepo } from "@/lib/data";
import { setActiveUser, today } from "@/lib/data/store";

const mem = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
} as Storage;

beforeEach(() => {
  mem.clear();
  setActiveUser("u1");
});

describe("подкатегории", () => {
  it("расход входит в бюджет родителя, а после удаления переходит к нему", async () => {
    const [wallet] = await walletRepo.list();
    const food = (await categoryRepo.list())[0];
    const cafe = await categoryRepo.create("Кафе", "expense", food.id);
    const budget = await budgetRepo.save(food.id, 100, "monthly");
    await transactionRepo.create({ wallet_id: wallet.id, category_id: cafe.id, amount: 60, type: "expense", status: "actual", date: today(), title: "" });

    expect((await categoryRepo.list())[1].name).toBe("Кафе");
    expect(calcBudget(budget, await transactionRepo.list()).spent).toBe(60);
    await expect(categoryRepo.remove(food.id)).rejects.toThrow();
    await categoryRepo.remove(cafe.id);
    expect((await transactionRepo.list())[0].category_id).toBe(food.id);
  });
});