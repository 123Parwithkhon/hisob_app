import { today } from "@/lib/data/store";
import type { Frequency, Recurring, Transaction, Wallet } from "@/lib/types";
import { round2, splitTotals } from "@/lib/wallet-kinds";

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  weekly: "Каждую неделю",
  monthly: "Каждый месяц",
  yearly: "Каждый год",
};

/** За один раз создаём не больше стольких пропущенных операций (защита от опечатки в годе) */
export const MAX_BACKFILL = 36;

const toUtc = (iso: string): Date => new Date(`${iso}T00:00:00Z`);
const toIso = (date: Date): string => date.toISOString().slice(0, 10);

export function addDays(iso: string, days: number): string {
  const d = toUtc(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

/**
 * n-я дата расписания. Считается всегда от первой даты, поэтому 31-е число
 * в коротком месяце становится 28/30-м, а потом снова возвращается к 31-му.
 */
function occurrence(start: string, frequency: Frequency, n: number): string {
  if (frequency === "weekly") return addDays(start, n * 7);
  const [y, m, d] = start.split("-").map(Number);
  const months = m - 1 + (frequency === "monthly" ? n : n * 12);
  const lastDay = new Date(Date.UTC(y, months + 1, 0)).getUTCDate();
  return toIso(new Date(Date.UTC(y, months, Math.min(d, lastDay))));
}

/** Даты расписания позже after (если задана) и не позже until */
export function datesBetween(
  rule: Pick<Recurring, "start_date" | "frequency">,
  after: string | null,
  until: string
): string[] {
  const result: string[] = [];
  for (let n = 0; n < 6000; n += 1) {
    const date = occurrence(rule.start_date, rule.frequency, n);
    if (date > until) break;
    if (after === null || date > after) result.push(date);
  }
  return result;
}

/** Ближайшая ещё не созданная дата */
export function nextDate(rule: Recurring): string | null {
  const yesterday = addDays(today(), -1);
  const after =
    rule.generated_until && rule.generated_until > yesterday
      ? rule.generated_until
      : yesterday;
  // +800 дней гарантированно захватывают следующий год
  const from = rule.start_date > after ? rule.start_date : after;
  return datesBetween(rule, after, addDays(from, 800))[0] ?? null;
}

export interface Occurrence {
  rule: Recurring;
  date: string;
}

/** Будущие даты активных расписаний, для которых операции ещё не созданы */
export function upcomingOccurrences(
  rules: Recurring[],
  until: string
): Occurrence[] {
  const now = today();
  return rules
    .filter((r) => r.is_active)
    .flatMap((rule) => {
      const after =
        rule.generated_until && rule.generated_until > now
          ? rule.generated_until
          : now;
      return datesBetween(rule, after, until).map((date) => ({ rule, date }));
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

export const txDate = (t: Transaction): string =>
  t.planned_date ?? t.actual_date ?? "";

export function monthEnd(iso: string = today()): string {
  const [y, m] = iso.split("-").map(Number);
  return toIso(new Date(Date.UTC(y, m, 0)));
}

export interface Forecast {
  until: string;
  income: number;
  expense: number;
  result: number;
}

/** Общий баланс + план и расписания до конца месяца (только счета из общего баланса) */
export function forecastMonthEnd(
  wallets: Wallet[],
  planned: Transaction[],
  rules: Recurring[]
): Forecast {
  const until = monthEnd();
  const counted = new Set(
    wallets.filter((w) => !w.archived && !w.exclude_from_total).map((w) => w.id)
  );
  const items = [
    ...planned.filter((t) => txDate(t) <= until),
    ...upcomingOccurrences(rules, until).map((o) => o.rule),
  ].filter((i) => counted.has(i.wallet_id));

  const sum = (type: Transaction["type"]): number =>
    round2(items.filter((i) => i.type === type).reduce((s, i) => s + i.amount, 0));
  const income = sum("income");
  const expense = sum("expense");

  return {
    until,
    income,
    expense,
    result: round2(splitTotals(wallets).included + income - expense),
  };
}