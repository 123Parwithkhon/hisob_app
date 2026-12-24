import { balanceOn } from "@/lib/balance-history";
import { fromMinor, toMinor } from "@/lib/money";
import { addDays } from "@/lib/recurring-calc";
import { kindOfTx } from "@/lib/tx-kind";
import type { Transaction, Transfer, Wallet } from "@/lib/types";

export function balanceReport(
  wallet: Wallet,
  txs: Transaction[],
  transfers: Transfer[],
  from: string,
  to: string
) {
  const inside = (date: string) => date >= from && date <= to;
  const sum = { income: 0, expense: 0, transferIn: 0, transferOut: 0, adjustment: 0 };

  for (const t of txs) {
    if (t.wallet_id !== wallet.id || t.status !== "actual" || !inside(t.actual_date ?? "")) continue;
    const value = toMinor(t.amount) * (t.type === "income" ? 1 : -1);
    if (kindOfTx(t) === "adjustment") sum.adjustment += value;
    else if (value > 0) sum.income += value;
    else sum.expense -= value;
  }
  for (const t of transfers) {
    if (!inside(t.transfer_date)) continue;
    if (t.to_wallet_id === wallet.id) sum.transferIn += toMinor(t.amount);
    if (t.from_wallet_id === wallet.id) sum.transferOut += toMinor(t.amount);
  }

  const points: { date: string; balance: number }[] = [];
  for (let date = from; date <= to && points.length < 732; date = addDays(date, 1)) {
    points.push({ date, balance: balanceOn(wallet, txs, transfers, date) });
  }

  return {
    start: balanceOn(wallet, txs, transfers, addDays(from, -1)),
    end: balanceOn(wallet, txs, transfers, to),
    income: fromMinor(sum.income),
    expense: fromMinor(sum.expense),
    transferIn: fromMinor(sum.transferIn),
    transferOut: fromMinor(sum.transferOut),
    adjustment: fromMinor(sum.adjustment),
    points,
  };
}