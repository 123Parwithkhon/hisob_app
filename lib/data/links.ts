import { calcDebt } from "@/lib/debts-calc";
import { addMoney } from "@/lib/money";
import { kindOfTx } from "@/lib/tx-kind";
import type { Debt, DebtPayment, Goal, GoalContribution, Transaction } from "@/lib/types";
import { readList, today, writeList } from "./store";
import { adjustWalletBalance } from "./wallets";

// Связь операции со взносом в цель или платежом по долгу

const GOALS = "hisob:goals";
const CONTRIBUTIONS = "hisob:goal_contributions";
const DEBTS = "hisob:debts";
const PAYMENTS = "hisob:debt_payments";

/** Удалённые записи, чтобы кнопка «Отменить» могла их вернуть */
const removed = new Map<string, GoalContribution | DebtPayment>();

function refreshGoal(goalId: string): void {
  const sum = (readList<GoalContribution>(CONTRIBUTIONS) ?? [])
    .filter((c) => c.goal_id === goalId)
    .reduce((s, c) => addMoney(s, c.amount), 0);
  writeList(
    GOALS,
    (readList<Goal>(GOALS) ?? []).map((g) => {
      if (g.id !== goalId) return g;
      const status =
        sum >= g.target_amount ? "completed" : g.status === "completed" ? "active" : g.status;
      return { ...g, current_amount: sum, status, updated_at: new Date().toISOString() };
    })
  );
}

function refreshDebt(debtId: string): void {
  const payments = readList<DebtPayment>(PAYMENTS) ?? [];
  writeList(
    DEBTS,
    (readList<Debt>(DEBTS) ?? []).map((d) => {
      if (d.id !== debtId) return d;
      const { remaining, paid } = calcDebt(d, payments, today());
      const status = remaining <= 0 ? "paid" : paid > 0 ? "partial" : "active";
      return { ...d, status, updated_at: new Date().toISOString() };
    })
  );
}

type Linked = GoalContribution | DebtPayment;
const listKey = (tx: Transaction): string | null => {
  const kind = kindOfTx(tx);
  return kind === "goal" ? CONTRIBUTIONS : kind === "debt" ? PAYMENTS : null;
};
const refresh = (r: Linked): void =>
  "goal_id" in r ? refreshGoal(r.goal_id) : refreshDebt(r.debt_id);

/** Операция накопления, созданная правилом из дохода source_id */
export type AutoSaving = Transaction & { source_id?: string };
const TXS = "hisob:transactions";
const autoRemoved = new Map<string, AutoSaving[]>();
const effect = (t: Transaction) => (t.type === "income" ? t.amount : -t.amount);

/** Вместе с доходом убираем накопления, отложенные из него */
function detachAuto(income: Transaction): void {
  const items = readList<AutoSaving>(TXS) ?? [];
  const children = items.filter((t) => t.source_id === income.id);
  if (children.length === 0) return;
  autoRemoved.set(income.id, children);
  writeList(TXS, items.filter((t) => t.source_id !== income.id));
  for (const child of children) {
    adjustWalletBalance(child.wallet_id, -effect(child));
    detachLink(child);
  }
}

function reattachAuto(income: Transaction): void {
  const children = autoRemoved.get(income.id);
  if (!children) return;
  autoRemoved.delete(income.id);
  writeList(TXS, [...(readList<AutoSaving>(TXS) ?? []), ...children]);
  for (const child of children) {
    adjustWalletBalance(child.wallet_id, effect(child));
    reattachLink(child);
  }
}

export function detachLink(tx: Transaction): void {
  detachAuto(tx);
  const key = listKey(tx);
  if (!key || !tx.link_id) return;
  const items = readList<Linked>(key) ?? [];
  const record = items.find((r) => r.id === tx.link_id);
  if (!record) return;
  removed.set(tx.id, record);
  writeList(key, items.filter((r) => r.id !== record.id));
  refresh(record);
}

export function reattachLink(tx: Transaction): void {
  reattachAuto(tx);
  const key = listKey(tx);
  const record = removed.get(tx.id);
  if (!key || !record) return;
  removed.delete(tx.id);
  writeList(key, [...(readList<Linked>(key) ?? []), record]);
  refresh(record);
}

export function syncLink(tx: Transaction): void {
  const key = listKey(tx);
  if (!key || !tx.link_id) return;
  const items = readList<Linked>(key) ?? [];
  const record = items.find((r) => r.id === tx.link_id);
  if (!record) return;
  const date = tx.actual_date ?? today();
  const next: Linked =
    "goal_id" in record
      ? { ...record, amount: tx.amount, contribution_date: date }
      : { ...record, amount: tx.amount, payment_date: date };
  writeList(key, items.map((r) => (r.id === next.id ? next : r)));
  refresh(next);
}