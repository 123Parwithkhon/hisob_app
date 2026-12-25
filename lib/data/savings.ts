import { kindOfTx } from "@/lib/tx-kind";
import type { SavingRule, Transaction } from "@/lib/types";
import { localGoalRepo } from "./goals";
import type { AutoSaving } from "./links";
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

/** Запоминаем, из какого дохода сделано только что созданное накопление */
function markSource(incomeId: string): void {
  const items = readList<AutoSaving>("hisob:transactions") ?? [];
  const last = items[items.length - 1];
  if (last?.kind !== "goal") return;
  writeList("hisob:transactions", [...items.slice(0, -1), { ...last, source_id: incomeId }]);
}

async function applyRules(tx: Transaction): Promise<void> {
  if (kindOfTx(tx) !== "regular") return;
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
    markSource(tx.id);
  }
}

onIncomeReceived(applyRules);