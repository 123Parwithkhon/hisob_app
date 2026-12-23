import { calcBudget } from "@/lib/budgets-calc";
import { addDays, txDate, upcomingOccurrences } from "@/lib/recurring-calc";
import { readList, writeList } from "@/lib/data/store";
import { currentMonth, shiftMonth } from "@/lib/reports-calc";
import { kindOfTx } from "@/lib/tx-kind";
import type {
  Budget, Category, Debt, Goal, GoalContribution, Recurring, Transaction, Wallet,
} from "@/lib/types";
import { kindOf } from "@/lib/wallet-kinds";

export interface InsightData {
  wallets: Wallet[];
  txs: Transaction[];
  categories: Category[];
  budgets: Budget[];
  debts: Debt[];
  goals: Goal[];
  contributions: GoalContribution[];
  rules: Recurring[];
}

/** Советы только по фактам: месяц сравниваем с теми же числами прошлого */
export function recommendations(d: InsightData, now: string): string[] {
  const month = now.slice(0, 7);
  const prev = shiftMonth(month, -1);
  const spent = (m: string, category: string) =>
    d.txs
      .filter(
        (t) =>
          t.type === "expense" && t.status === "actual" && kindOfTx(t) === "regular" &&
          t.category_id === category && t.actual_date?.startsWith(m) &&
          t.actual_date.slice(8) <= now.slice(8)
      )
      .reduce((s, t) => s + t.amount, 0);

  const result: string[] = [];
  for (const c of d.categories.filter((x) => x.type === "expense")) {
    const a = spent(month, c.id);
    const b = spent(prev, c.id);
    if (b > 0 && a - b >= 50 && a >= b * 1.2) {
      result.push(`Расходы «${c.name}» выросли на ${Math.round(((a - b) / b) * 100)}% к тем же дням прошлого месяца.`);
    }
  }

  const next = [
    ...d.txs.filter((t) => t.status === "planned" && t.type === "expense").map((t) => ({ date: txDate(t), name: t.title ?? "Расход" })),
    ...upcomingOccurrences(d.rules, addDays(now, 31)).filter((o) => o.rule.type === "expense").map((o) => ({ date: o.date, name: o.rule.title })),
    ...d.debts.filter((x) => x.type === "i_owe" && x.status !== "paid" && x.due_date).map((x) => ({ date: x.due_date!, name: `Долг: ${x.counterparty_name}` })),
  ].filter((p) => p.date >= now).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (next) {
    const days = Math.round((Date.parse(next.date) - Date.parse(now)) / 86_400_000);
    result.push(days === 0 ? `Сегодня платёж: ${next.name}.` : `До платежа «${next.name}» осталось дней: ${days}.`);
  }
  return result;
}

export interface Achievement {
  id: string;
  title: string;
  value: number;
  target: number;
  unlockedAt: string | null;
}

function monthsWithoutOverrun(d: InsightData, month: string): number {
  const budgets = d.budgets.filter((b) => b.is_active && b.period === "monthly");
  if (budgets.length === 0) return 0;
  const past = new Set(
    d.txs.filter((t) => t.status === "actual" && t.actual_date && t.actual_date.slice(0, 7) < month)
      .map((t) => t.actual_date!.slice(0, 7))
  );
  return Array.from(past).filter((m) => {
    const states = budgets.map((b) => calcBudget(b, d.txs, `${m}-01`, d.categories));
    return states.some((s) => s.spent > 0) && states.every((s) => s.spent <= s.limit);
  }).length;
}

export function achievements(d: InsightData, month = currentMonth()): Omit<Achievement, "unlockedAt">[] {
  // считаем разные дни с записями, а не количество нажатий
  const activeDays = new Set(
    d.txs.filter((t) => t.status === "actual").map((t) => t.actual_date)
  ).size;
  const saved =
    d.goals.reduce((s, g) => s + g.current_amount, 0) +
    d.wallets.filter((w) => !w.archived && ["savings", "deposit"].includes(kindOf(w))).reduce((s, w) => s + w.balance, 0);
  const savingMonths = new Set(d.contributions.map((c) => c.contribution_date.slice(0, 7))).size;
  const item = (id: string, title: string, value: number, target: number) => ({
    id, title, target, value: Math.min(value, target),
  });
  return [
    item("week", "Первая неделя учёта", activeDays, 7),
    item("month", "30 дней финансовой дисциплины", activeDays, 30),
    item("thousand", "Первые 1 000 сомони накоплений", Math.floor(saved), 1000),
    item("debt", "Первый закрытый долг", d.debts.filter((x) => x.status === "paid").length, 1),
    item("goal", "Первая достигнутая цель", d.goals.filter((g) => g.status === "completed").length, 1),
    item("budget", "Месяц без превышения бюджета", monthsWithoutOverrun(d, month), 1),
    item("regular", "Накопления три разных месяца", savingMonths, 3),
  ];
}

export function level(count: number): string {
  if (count >= 7) return "Мастер финансов";
  if (count >= 5) return "Финансово дисциплинированный";
  if (count >= 3) return "Организованный";
  if (count >= 2) return "Планировщик";
  return "Новичок";
}

/** Один раз полученное достижение остаётся */
export function saveUnlocked(d: InsightData, now: string): Achievement[] {
  const KEY = "hisob:achievements";
  const stored = readList<{ id: string; date: string }>(KEY) ?? [];
  const list = achievements(d, now.slice(0, 7)).map((a) => {
    let found = stored.find((s) => s.id === a.id);
    if (!found && a.value >= a.target) {
      found = { id: a.id, date: now };
      stored.push(found);
    }
    return { ...a, value: found ? a.target : a.value, unlockedAt: found?.date ?? null };
  });
  writeList(KEY, stored);
  return list;
}