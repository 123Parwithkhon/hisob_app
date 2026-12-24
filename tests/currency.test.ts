import { beforeEach, describe, expect, it } from "vitest";
import { currencyBalance, exchange, listExchanges, setRate, totalIn } from "@/lib/currency";
import { transactionRepo, walletRepo } from "@/lib/data";
import { setActiveUser, today } from "@/lib/data/store";
import { monthTotals } from "@/lib/reports-calc";

const mem = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
} as Storage;

beforeEach(() => {
  mem.clear();
  setActiveUser("u1");
});

describe("валюты", () => {
  it("обмен не попадает в отчёты и отменяется вместе с операцией", async () => {
    const [w] = await walletRepo.list();
    await transactionRepo.create({ wallet_id: w.id, category_id: null, amount: 2000, type: "income", status: "actual", date: today(), title: "" });
    await exchange({ from: "TJS", to: "USD", given: 1100, received: 100, fee: 0, walletId: w.id });
    setRate("USD", 11);

    expect((await walletRepo.list())[0].balance).toBe(900);
    expect(currencyBalance(await listExchanges(), "USD")).toBe(100);
    expect(totalIn("TJS", 900, await listExchanges())).toBe(2000);
    expect(monthTotals(await transactionRepo.list(), today().slice(0, 7)).expense).toBe(0);

    const op = (await transactionRepo.list()).find((t) => t.kind === "adjustment")!;
    await transactionRepo.remove(op.id);
    expect(currencyBalance(await listExchanges(), "USD")).toBe(0);
  });

  it("не даёт отдать больше, чем есть", async () => {
    await expect(exchange({ from: "USD", to: "EUR", given: 5, received: 4, fee: 0, walletId: "" })).rejects.toThrow();
  });
});