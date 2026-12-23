import { fromMinor, toMinor } from "@/lib/money";
import type { Transaction, Transfer, Wallet } from "@/lib/types";

/** Сумма всех движений по счёту (в дирамах) не позже даты until */
export function movementMinor(
  walletId: string,
  txs: Transaction[],
  transfers: Transfer[],
  until = "9999-12-31"
): number {
  let sum = 0;
  for (const t of txs) {
    if (t.wallet_id !== walletId || t.status !== "actual") continue;
    if ((t.actual_date ?? "") > until) continue;
    sum += t.type === "income" ? toMinor(t.amount) : -toMinor(t.amount);
  }
  for (const t of transfers) {
    if (t.transfer_date > until) continue;
    if (t.to_wallet_id === walletId) sum += toMinor(t.amount);
    if (t.from_wallet_id === walletId) sum -= toMinor(t.amount);
  }
  return sum;
}

/** Баланс счёта на конец указанного дня */
export function balanceOn(
  wallet: Wallet,
  txs: Transaction[],
  transfers: Transfer[],
  date: string
): number {
  return fromMinor(
    toMinor(wallet.opening_balance ?? 0) + movementMinor(wallet.id, txs, transfers, date)
  );
}