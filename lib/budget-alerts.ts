import { calcBudget, periodRange } from "@/lib/budgets-calc";
import { readList, today, writeList } from "@/lib/data/store";
import { toMinor } from "@/lib/money";
import type { Budget, Category, Transaction } from "@/lib/types";

const THRESHOLDS = [100, 90, 75, 50];
const SENT = "hisob:budget_alerts";
const OFF = "hisob-ui:budget-alerts-off";

export const budgetAlertsEnabled = (): boolean => localStorage.getItem(OFF) !== "1";
export const setBudgetAlerts = (on: boolean): void =>
  on ? localStorage.removeItem(OFF) : localStorage.setItem(OFF, "1");

/** Наибольший достигнутый порог или 0 */
export function reachedThreshold(spent: number, limit: number): number {
  if (limit <= 0) return 0;
  return THRESHOLDS.find((t) => toMinor(spent) * 100 >= toMinor(limit) * t) ?? 0;
}

/** Новые достижения порогов: о каждом пороге сообщаем один раз за период */
export function takeBudgetAlerts(): string[] {
  if (!budgetAlertsEnabled()) return [];
  const budgets = readList<Budget>("hisob:budgets") ?? [];
  const txs = readList<Transaction>("hisob:transactions") ?? [];
  const categories = readList<Category>("hisob:categories") ?? [];
  const sent = readList<{ key: string; level: number }>(SENT) ?? [];
  const messages: string[] = [];

  for (const budget of budgets.filter((b) => b.is_active)) {
    const { spent, limit } = calcBudget(budget, txs);
    const level = reachedThreshold(spent, limit);
    const key = `${budget.id}|${periodRange(budget.period, today()).from}|${limit}`;
    const old = sent.find((s) => s.key === key);
    if (level <= (old?.level ?? 0)) continue;
    if (old) old.level = level;
    else sent.push({ key, level });
    const name = categories.find((c) => c.id === budget.category_id)?.name ?? "Категория";
    messages.push(
      level === 100 ? `«${name}»: бюджет исчерпан` : `«${name}»: использовано ${level}% бюджета`
    );
  }
  if (messages.length > 0) writeList(SENT, sent);
  return messages;
}