import type { SavingRule, Transaction } from "@/lib/types";
import { localGoalRepo } from "./goals";
import { newId, readList, writeList } from "./store";
import { onIncomeReceived } from "./transactions";

export interface SavingsRepository {
  list(): Promise<SavingRule[]>;
  /** Одно правило на цель: percent = 0 удаляет правило */
  setRule(goalId: string, percent: number): Promise<void>;
}

const KEY = "hisob:saving_rules";
const read = (): SavingRule[] => readList<SavingRule>(KEY) ?? [];

export const localSavingsRepo: SavingsRepository = {
  async list() {
    return read();
  },

  async setRule(goalId, percent) {
    const rest = read().filter((r) => r.goal_id !== goalId);
    const rule: SavingRule = {
      id: newId(),
      user_id: "local",
      goal_id: goalId,
      percent: Math.min(100, Math.max(1, Math.round(percent))),
      is_active: true,
      created_at: new Date().toISOString(),
    };
    writeList(KEY, percent > 0 ? [...rest, rule] : rest);
  },
};

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Служебные доходы не считаются заработком */
const isService = (tx: Transaction): boolean =>
  tx.title === "Сверка с банком" || (tx.title ?? "").startsWith("Долг:");

async function applyRules(tx: Transaction): Promise<void> {
  if (isService(tx)) return;
  const rules = read().filter((r) => r.is_active);
  if (rules.length === 0) return;

  const goals = await localGoalRepo.list();
  for (const rule of rules) {
    const goal = goals.find((g) => g.id === rule.goal_id);
    if (!goal || goal.status !== "active") continue;
    const left = round2(goal.target_amount - goal.current_amount);
    const amount = Math.min(round2((tx.amount * rule.percent) / 100), left);
    if (amount <= 0) continue;
    await localGoalRepo.addContribution(
      goal.id,
      amount,
      tx.actual_date ?? "",
      tx.wallet_id
    );
  }
}

onIncomeReceived(applyRules);