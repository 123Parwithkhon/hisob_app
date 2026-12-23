import { describe, expect, it } from "vitest";
import { safeToSpend } from "@/lib/safe-to-spend";
import type { Transaction, Wallet } from "@/lib/types";

const wallet = (id: string, balance: number, kind: Wallet["kind"] = "card") =>
  ({ id, balance, kind }) as Wallet;
const plan = (type: "income" | "expense", amount: number, date: string) =>
  ({ type, amount, wallet_id: "a", status: "planned", planned_date: date }) as Transaction;

describe("можно потратить сегодня", () => {
  const wallets = [wallet("a", 1000), wallet("s", 5000, "savings")];

  it("считает до следующего дохода и не трогает накопления", () => {
    const txs = [plan("expense", 400, "2030-03-05"), plan("income", 3000, "2030-03-07"), plan("expense", 900, "2030-03-08")];
    const r = safeToSpend(wallets, txs, [], [], [], "2030-03-01");
    expect(r).toMatchObject({ free: 600, days: 6, perDay: 100, until: "2030-03-06" });
  });

  it("без дохода считает до конца месяца и показывает нехватку", () => {
    const r = safeToSpend(wallets, [plan("expense", 1200, "2030-03-20")], [], [], [], "2030-03-22");
    expect(r).toMatchObject({ free: -200, perDay: 0, days: 10, untilIncome: false });
  });
});