import { beforeEach, describe, expect, it } from "vitest";
import { currencyBalance, exchange, listExchanges } from "@/lib/currency";
import { listSpends, removeSpend, spendCurrency } from "@/lib/currency-spend";
import { setActiveUser } from "@/lib/data/store";
import { toSomoniRates } from "@/lib/rates-auto";

const mem = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
} as Storage;

beforeEach(() => {
  mem.clear();
  setActiveUser("u1");
});

describe("валюта", () => {
  it("переводит курсы из долларовых в сомони", () => {
    const data = { result: "success", rates: { USD: 1, TJS: 10, RUB: 100, EUR: 0.8 } };
    expect(toSomoniRates(data)).toEqual([["USD", 10], ["RUB", 0.1], ["EUR", 12.5]]);
    expect(() => toSomoniRates({ result: "error" })).toThrow();
  });

  it("списывает расход и возвращает его при удалении", async () => {
    await exchange({ from: null, to: "USD", given: 0, received: 100, fee: 0, walletId: "" });
    await spendCurrency("USD", 30, "книга");
    expect(currencyBalance(await listExchanges(), "USD")).toBe(70);
    await expect(spendCurrency("USD", 71, "")).rejects.toThrow();
    removeSpend(listSpends()[0].id);
    expect(currencyBalance(await listExchanges(), "USD")).toBe(100);
  });
});