import { beforeEach, describe, expect, it } from "vitest";
import { transactionRepo, walletRepo } from "@/lib/data";
import { setActiveUser, today } from "@/lib/data/store";
import { distributeSalary, planSalary, type SalaryRow } from "@/lib/salary";

const mem = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
} as Storage;

const row = (target: string, value: number): SalaryRow => ({ id: target, target, mode: "percent", value });

beforeEach(() => {
  mem.clear();
  setActiveUser("u1");
});

describe("зарплата", () => {
  it("не раздаёт больше полученного", () => {
    expect(planSalary(100.01, [row("wallet:a", 33), row("wallet:b", 67)])).toEqual({ parts: [33, 67], rest: 0.01 });
    expect(() => planSalary(100, [row("wallet:a", 60), row("wallet:b", 50)])).toThrow();
  });

  it("переводит деньги, не меняя общий капитал и доходы", async () => {
    const [a, b] = await walletRepo.list();
    await transactionRepo.create({ wallet_id: a.id, category_id: null, amount: 5000, type: "income", status: "actual", date: today(), title: "" });
    await distributeSalary(a.id, 5000, { id: "t", name: "План", rows: [row(`wallet:${b.id}`, 30)] });

    const [a2, b2] = await walletRepo.list();
    expect([a2.balance, b2.balance]).toEqual([3500, 1500]);
    expect(await transactionRepo.list()).toHaveLength(1);
    await expect(distributeSalary(a.id, 90000, { id: "t", name: "План", rows: [row(`wallet:${b.id}`, 30)] })).rejects.toThrow();
  });
});