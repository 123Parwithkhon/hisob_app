import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/recurring-calc";
import { forecast, monthsToGoal } from "@/lib/forecast";
import type { Transaction, Wallet } from "@/lib/types";

const now = "2030-03-30";
const wallets = [{ id: "a", balance: 100, kind: "card" } as Wallet];
const spend = (daysAgo: number) =>
  ({ type: "expense", status: "actual", amount: 60, wallet_id: "a", actual_date: addDays(now, -daysAgo), title: "" }) as Transaction;

describe("прогноз", () => {
  it("не оценивает траты, когда данных мало", () => {
    const f = forecast(wallets, [spend(1)], [], [], [], now, 7);
    expect(f.dailyAverage).toBeNull();
    expect(f.shortage).toBeNull();
  });

  it("находит день нехватки", () => {
    const f = forecast(wallets, [29, 20, 10, 5, 1].map(spend), [], [], [], now, 30);
    expect(f.dailyAverage).toBe(10);
    expect(f.shortage).toBe(addDays(now, 11));
  });

  it("считает месяцы до цели", () => {
    expect(monthsToGoal(6000, 300)).toBe(20);
  });
});