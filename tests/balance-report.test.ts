import { describe, expect, it } from "vitest";
import { balanceReport } from "@/lib/balance-report";
import type { Transaction, Transfer, Wallet } from "@/lib/types";

const wallet = { id: "a", opening_balance: 100 } as Wallet;
const tx = (type: string, amount: number, actual_date: string, title = "") =>
  ({ wallet_id: "a", type, amount, actual_date, title, status: "actual" }) as Transaction;

describe("история баланса", () => {
  it("начало плюс движения равно концу", () => {
    const txs = [tx("income", 50, "2030-03-01"), tx("income", 200, "2030-03-03"), tx("expense", 30, "2030-03-04"), tx("expense", 5, "2030-03-04", "Сверка с банком")];
    const transfers = [{ from_wallet_id: "a", to_wallet_id: "b", amount: 70, transfer_date: "2030-03-05" }] as Transfer[];
    const r = balanceReport(wallet, txs, transfers, "2030-03-02", "2030-03-06");
    expect([r.start, r.end]).toEqual([150, 245]);
    expect(r.start + r.income - r.expense + r.transferIn - r.transferOut + r.adjustment).toBe(r.end);
    expect(r.points).toHaveLength(5);
  });
});