import { calcDebt } from "@/lib/debts-calc";
import { fromMinor, toMinor } from "@/lib/money";
import { addDays, txDate, upcomingOccurrences } from "@/lib/recurring-calc";
import { kindOfTx } from "@/lib/tx-kind";
import type { Debt, DebtPayment, Recurring, Transaction, Wallet } from "@/lib/types";
import { kindOf } from "@/lib/wallet-kinds";

const MIN_DAYS = 14;
const MIN_EXPENSES = 5;

export interface Forecast {
  start: number;
  /** null, если данных для оценки повседневных трат мало */
  dailyAverage: number | null;
  points: { date: string; planned: number; estimate: number }[];
  shortage: string | null;
}

const daysBetween = (a: string, b: string): number =>
  Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export function forecast(
  wallets: Wallet[],
  txs: Transaction[],
  rules: Recurring[],
  debts: Debt[],
  payments: DebtPayment[],
  now: string,
  horizon: number
): Forecast {
  const spendable = wallets.filter(
    (w) => !w.archived && !w.exclude_from_total && kindOf(w) !== "savings" && kindOf(w) !== "deposit"
  );
  const ids = new Set(spendable.map((w) => w.id));
  const end = addDays(now, horizon);
  const changes = new Map<string, number>();
  const add = (date: string, minor: number) => {
    const day = date > now ? date : addDays(now, 1); // просроченное ждёт оплаты
    if (day <= end) changes.set(day, (changes.get(day) ?? 0) + minor);
  };

  for (const t of txs) {
    if (t.status !== "planned" || !ids.has(t.wallet_id)) continue;
    add(txDate(t), t.type === "income" ? toMinor(t.amount) : -toMinor(t.amount));
  }
  for (const { rule, date } of upcomingOccurrences(rules, end)) {
    if (!ids.has(rule.wallet_id)) continue;
    add(date, rule.type === "income" ? toMinor(rule.amount) : -toMinor(rule.amount));
  }
  // чужой долг мне не считаем: его возврат не гарантирован
  for (const d of debts) {
    if (d.type !== "i_owe" || d.status === "paid" || !d.due_date || d.due_date > end) continue;
    const asOf = d.due_date > now ? d.due_date : now;
    add(d.due_date, -toMinor(calcDebt(d, payments, asOf).remaining));
  }

  // повседневные траты: без регулярных платежей, за 90 дней или с первой операции
  const dates = txs.filter((t) => t.status === "actual" && t.actual_date).map((t) => t.actual_date!);
  const first = dates.sort()[0] ?? now;
  const from = first > addDays(now, -89) ? first : addDays(now, -89);
  const spent = txs.filter(
    (t) =>
      t.type === "expense" && t.status === "actual" && !t.recurring_id &&
      kindOfTx(t) === "regular" && ids.has(t.wallet_id) &&
      t.actual_date !== null && t.actual_date >= from && t.actual_date <= now
  );
  const days = daysBetween(from, now) + 1;
  const daily =
    days >= MIN_DAYS && spent.length >= MIN_EXPENSES
      ? Math.round(spent.reduce((s, t) => s + toMinor(t.amount), 0) / days)
      : null;

  const start = spendable.reduce((s, w) => s + toMinor(w.balance), 0);
  let planned = start;
  let shortage: string | null = null;
  const points = Array.from({ length: horizon }, (_, i) => {
    const date = addDays(now, i + 1);
    planned += changes.get(date) ?? 0;
    const estimate = planned - (daily ?? 0) * (i + 1);
    if (!shortage && estimate < 0) shortage = date;
    return { date, planned: fromMinor(planned), estimate: fromMinor(estimate) };
  });

  return {
    start: fromMinor(start),
    dailyAverage: daily === null ? null : fromMinor(daily),
    points,
    shortage,
  };
}

/** Сколько месяцев копить до цели */
export const monthsToGoal = (left: number, monthly: number): number | null =>
  monthly > 0 ? Math.ceil(toMinor(Math.max(0, left)) / toMinor(monthly)) : null;