import { beforeEach, describe, expect, it } from "vitest";
import { goalRepo, recurringRepo, savingsRepo, transactionRepo, walletRepo } from "@/lib/data";
import { setActiveUser, today } from "@/lib/data/store";
import { EMPTY_RANGE, inPeriod } from "@/lib/history";
import { addDays } from "@/lib/recurring-calc";

const mem = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
} as Storage;

beforeEach(() => {
  mem.clear();
  setActiveUser("u1");
});

describe("целостность", () => {
  it("удаление дохода отменяет накопления по правилу, а отмена возвращает", async () => {
    const [w] = await walletRepo.list();
    const goal = await goalRepo.create({ name: "Цель", target_amount: 1000, target_date: null });
    await savingsRepo.setRule(goal.id, 10);
    const income = await transactionRepo.create({ wallet_id: w.id, category_id: null, amount: 500, type: "income", status: "actual", date: today(), title: "" });
    expect((await walletRepo.list())[0].balance).toBe(450);

    await transactionRepo.remove(income.id);
    expect((await walletRepo.list())[0].balance).toBe(0);
    expect((await goalRepo.list())[0].current_amount).toBe(0);
    await transactionRepo.restore(income);
    expect((await walletRepo.list())[0].balance).toBe(450);
    expect((await goalRepo.list())[0].current_amount).toBe(50);
  });

  it("регулярный платёж не создаётся дважды", async () => {
    const [w] = await walletRepo.list();
    await recurringRepo.create({ title: "Интернет", amount: 10, type: "expense", wallet_id: w.id, category_id: null, frequency: "weekly", start_date: addDays(today(), -14) });
    await recurringRepo.generate();
    const count = (await transactionRepo.list()).length;
    await recurringRepo.generate();
    expect(count).toBeGreaterThan(0);
    expect((await transactionRepo.list()).length).toBe(count);
  });

  it("период по датам переходит через месяцы", () => {
    const range = { ...EMPTY_RANGE, from: "2030-02-20", to: "2030-03-05" };
    expect(["2030-02-19", "2030-02-25", "2030-03-05"].map((d) => inPeriod(d, range, "2030-03"))).toEqual([false, true, true]);
  });
});