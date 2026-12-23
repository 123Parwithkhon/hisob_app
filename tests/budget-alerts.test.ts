import { beforeEach, describe, expect, it } from "vitest";
import { reachedThreshold, takeBudgetAlerts } from "@/lib/budget-alerts";
import { budgetRepo, categoryRepo, transactionRepo, walletRepo } from "@/lib/data";
import { setActiveUser, today } from "@/lib/data/store";

const mem = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
} as Storage;

beforeEach(() => {
  mem.clear();
  setActiveUser("u1");
});

describe("уведомления о бюджете", () => {
  it("определяет порог без округления вверх", () => {
    expect([49.6, 50, 89.99, 90, 130].map((s) => reachedThreshold(s, 100))).toEqual([0, 50, 75, 90, 100]);
  });

  it("сообщает о пороге только один раз", async () => {
    const [wallet] = await walletRepo.list();
    const [food] = await categoryRepo.list();
    await budgetRepo.save(food.id, 100, "monthly");
    const spend = (amount: number) =>
      transactionRepo.create({ wallet_id: wallet.id, category_id: food.id, amount, type: "expense", status: "actual", date: today(), title: "" });

    await spend(60);
    expect(takeBudgetAlerts()).toEqual(["«Еда»: использовано 50% бюджета"]);
    expect(takeBudgetAlerts()).toEqual([]);
    await spend(50);
    expect(takeBudgetAlerts()).toEqual(["«Еда»: бюджет исчерпан"]);
  });
});