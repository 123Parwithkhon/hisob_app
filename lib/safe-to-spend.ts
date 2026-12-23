import { calcDebt } from "@/lib/debts-calc";
import { fromMinor, toMinor } from "@/lib/money";
import { addDays, monthEnd, txDate, upcomingOccurrences } from "@/lib/recurring-calc";
import type { Debt, DebtPayment, Recurring, Transaction, Wallet } from "@/lib/types";
import { kindOf } from "@/lib/wallet-kinds";

export interface SafeToSpend {
  available: number;
  planned: number;
  recurring: number;
  debts: number;
  free: number; // отрицательное: денег на обязательства не хватает
  perDay: number;
  days: number;
  until: string;
  untilIncome: boolean;
}

const daysBetween = (a: string, b: string): number =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** Свободные деньги до следующего дохода, а если он не запланирован, до конца месяца */
export function safeToSpend(
  wallets: Wallet[],
  txs: Transaction[],
  rules: Recurring[],
  debts: Debt[],
  payments: DebtPayment[],
  now: string
): SafeToSpend {
  // Накопления и депозиты не тратим
  const spendable = wallets.filter(
    (w) =>
      !w.archived && !w.exclude_from_total &&
      kindOf(w) !== "savings" && kindOf(w) !== "deposit"
  );
  const ids = new Set(spendable.map((w) => w.id));
  const planned = txs.filter((t) => t.status === "planned");
  const future = upcomingOccurrences(rules, addDays(now, 62));

  const incomeDate = [
    ...planned.filter((t) => t.type === "income").map(txDate),
    ...future.filter((o) => o.rule.type === "income").map((o) => o.date),
  ].filter((d) => d > now).sort()[0];
  const until = incomeDate ? addDays(incomeDate, -1) : monthEnd(now);
  const days = Math.max(1, daysBetween(now, until) + 1);

  const sum = (values: number[]): number => values.reduce((s, v) => s + toMinor(v), 0);
  const available = sum(spendable.map((w) => w.balance));
  const plannedSum = sum(
    planned
      .filter((t) => t.type === "expense" && ids.has(t.wallet_id) && txDate(t) <= until)
      .map((t) => t.amount)
  );
  const recurringSum = sum(
    future
      .filter((o) => o.rule.type === "expense" && ids.has(o.rule.wallet_id) && o.date <= until)
      .map((o) => o.rule.amount)
  );
  const debtSum = sum(
    debts
      .filter((d) => d.type === "i_owe" && d.status !== "paid" && d.due_date && d.due_date <= until)
      .map((d) => calcDebt(d, payments, d.due_date! > now ? d.due_date! : now).remaining)
  );
  const free = available - plannedSum - recurringSum - debtSum;

  return {
    available: fromMinor(available),
    planned: fromMinor(plannedSum),
    recurring: fromMinor(recurringSum),
    debts: fromMinor(debtSum),
    free: fromMinor(free),
    perDay: fromMinor(Math.max(0, Math.floor(free / days))),
    days,
    until,
    untilIncome: Boolean(incomeDate),
  };
}