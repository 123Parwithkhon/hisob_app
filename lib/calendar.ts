import { calcDebt } from "@/lib/debts-calc";
import { addDays, txDate, upcomingOccurrences } from "@/lib/recurring-calc";
import type { Debt, DebtPayment, Recurring, Transaction } from "@/lib/types";

export type EventType = "income" | "expense" | "obligation";

export interface CalendarEvent {
  key: string;
  date: string;
  title: string;
  amount: number;
  type: EventType;
  status: "paid" | "planned" | "expected";
  /** операция, которую можно оплатить, перенести или удалить */
  tx?: Transaction;
  href?: string;
}

export function calendarEvents(
  txs: Transaction[],
  rules: Recurring[],
  debts: Debt[],
  payments: DebtPayment[],
  from: string,
  to: string
): CalendarEvent[] {
  const fromTxs: CalendarEvent[] = txs
    .filter((t) => t.status === "planned" || t.recurring_id)
    .map((t) => ({
      key: t.id,
      date: txDate(t),
      title: t.title ?? (t.type === "income" ? "Доход" : "Платёж"),
      amount: t.amount,
      type: t.type === "income" ? "income" : t.recurring_id ? "obligation" : "expense",
      status: t.status === "actual" ? "paid" : "planned",
      tx: t,
    }));
  const fromRules: CalendarEvent[] = upcomingOccurrences(rules, to).map(({ rule, date }) => ({
    key: `${rule.id}-${date}`,
    date,
    title: rule.title,
    amount: rule.amount,
    type: rule.type === "income" ? "income" : "obligation",
    status: "expected",
    href: "/cabinet/recurring",
  }));
  const fromDebts: CalendarEvent[] = debts
    .filter((d) => d.status !== "paid" && d.due_date)
    .map((d) => ({
      key: d.id,
      date: d.due_date!,
      title: `Долг: ${d.counterparty_name}`,
      amount: calcDebt(d, payments, d.due_date!).remaining,
      type: d.type === "i_owe" ? "obligation" : "income",
      status: "expected",
      href: "/cabinet/debts",
    }));

  return [...fromTxs, ...fromRules, ...fromDebts]
    .filter((e) => e.date >= from && e.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Дни для сетки: неделя с понедельника или весь месяц */
export function viewDays(anchor: string, view: "month" | "week"): string[] {
  if (view === "week") {
    const monday = addDays(anchor, -((new Date(`${anchor}T00:00:00`).getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  }
  const [y, m] = anchor.split("-").map(Number);
  return Array.from(
    { length: new Date(y, m, 0).getDate() },
    (_, i) => `${anchor.slice(0, 7)}-${String(i + 1).padStart(2, "0")}`
  );
}