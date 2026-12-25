import { calcBudget } from "@/lib/budgets-calc";
import { withChildren, type CategoryNode } from "@/lib/category-tree";
import { newId, readList, writeList } from "@/lib/data/store";
import { fromMinor, toMinor } from "@/lib/money";
import { shiftMonth } from "@/lib/reports-calc";
import { kindOfTx } from "@/lib/tx-kind";
import type { Budget, Debt, DebtPayment, GoalContribution, Transaction } from "@/lib/types";

export type ChallengeType = "budget" | "save" | "debt" | "reduce";

export interface Challenge {
  id: string;
  month: string; // YYYY-MM
  type: ChallengeType;
  /** save: сумма в сомони; reduce: на сколько процентов */
  target: number;
  categoryId: string | null;
}

export interface ChallengeData {
  txs: Transaction[];
  categories: CategoryNode[];
  budgets: Budget[];
  debts: Debt[];
  payments: DebtPayment[];
  contributions: GoalContribution[];
}

/** На необходимом экономить не предлагаем */
const NECESSARY = ["еда", "продукты", "здоровье", "лекарства", "жильё", "аренда", "вода", "электричество", "учёба"];
export const canReduce = (c: CategoryNode): boolean =>
  c.type === "expense" && !NECESSARY.includes(c.name.trim().toLowerCase());

const KEY = "hisob:challenges";
export const listChallenges = (): Challenge[] => readList<Challenge>(KEY) ?? [];
export const removeChallenge = (id: string): void =>
  writeList(KEY, listChallenges().filter((c) => c.id !== id));

export function addChallenge(input: Omit<Challenge, "id">): void {
  if ((input.type === "save" || input.type === "reduce") && !(input.target > 0)) {
    throw new Error("Введите цель задания");
  }
  if (input.type === "reduce" && (!input.categoryId || input.target > 50)) {
    throw new Error("Выберите категорию и цель не больше 50%");
  }
  writeList(KEY, [{ ...input, id: newId() }, ...listChallenges()]);
}

export function progress(c: Challenge, d: ChallengeData, now: string) {
  const over = now.slice(0, 7) > c.month;
  const state = (ok: boolean, finalAtEnd: boolean) =>
    ok && (!finalAtEnd || over) ? "done" : over || (!ok && finalAtEnd) ? "failed" : "active";

  if (c.type === "save") {
    const saved = fromMinor(
      d.contributions.filter((x) => x.contribution_date.startsWith(c.month)).reduce((s, x) => s + toMinor(x.amount), 0)
    );
    return { status: state(saved >= c.target, false), text: `Отложено ${saved} из ${c.target} сом.` };
  }
  if (c.type === "debt") {
    const closed = d.debts.some(
      (debt) =>
        debt.type === "i_owe" && debt.status === "paid" &&
        d.payments.filter((p) => p.debt_id === debt.id).map((p) => p.payment_date).sort().pop()?.startsWith(c.month)
    );
    return { status: state(closed, false), text: closed ? "Долг закрыт" : "Закройте один свой долг" };
  }
  if (c.type === "budget") {
    const all = d.budgets
      .filter((b) => b.is_active && b.period === "monthly")
      .map((b) => calcBudget(b, d.txs, `${c.month}-01`, d.categories));
    const exceeded = all.filter((s) => s.spent > s.limit).length;
    return {
      status: state(all.length > 0 && exceeded === 0, true),
      text: all.length === 0 ? "Сначала задайте месячный бюджет" : `Превышено бюджетов: ${exceeded} из ${all.length}`,
    };
  }
  const ids = withChildren(d.categories, c.categoryId ?? "");
  const spent = (month: string) =>
    d.txs
      .filter((t) => t.type === "expense" && t.status === "actual" && kindOfTx(t) === "regular" && ids.has(t.category_id ?? "") && t.actual_date?.startsWith(month))
      .reduce((s, t) => s + toMinor(t.amount), 0);
  const limit = Math.floor((spent(shiftMonth(c.month, -1)) * (100 - c.target)) / 100);
  const current = spent(c.month);
  return {
    status: limit === 0 ? "active" : state(current <= limit, true),
    text: limit === 0 ? "Нет расходов за прошлый месяц для сравнения" : `Потрачено ${fromMinor(current)} из ${fromMinor(limit)} сом.`,
  };
}