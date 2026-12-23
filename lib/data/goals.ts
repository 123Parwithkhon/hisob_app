import type { Goal, GoalContribution } from "@/lib/types";
import { newId, readList, writeList } from "./store";
import { localTransactionRepo } from "./transactions";

export interface GoalInput {
  name: string;
  target_amount: number;
  target_date: string | null;
}

export interface GoalRepository {
  list(): Promise<Goal[]>;
  listContributions(): Promise<GoalContribution[]>;
  create(input: GoalInput): Promise<Goal>;
  addContribution(
    goalId: string,
    amount: number,
    date: string,
    walletId: string | null
  ): Promise<void>;
  setPaused(id: string, paused: boolean): Promise<void>;
  remove(id: string): Promise<void>;
}

const GOALS = "hisob:goals";
const CONTRIBUTIONS = "hisob:goal_contributions";

const readGoals = (): Goal[] => readList<Goal>(GOALS) ?? [];
const readContributions = (): GoalContribution[] =>
  readList<GoalContribution>(CONTRIBUTIONS) ?? [];

export const localGoalRepo: GoalRepository = {
  async list() {
    return readGoals();
  },

  async listContributions() {
    return readContributions();
  },

  async create(input) {
    const now = new Date().toISOString();
    const goal: Goal = {
      id: newId(),
      user_id: "local",
      name: input.name.trim(),
      target_amount: input.target_amount,
      current_amount: 0,
      linked_wallet_id: null,
      target_date: input.target_date,
      status: "active",
      created_at: now,
      updated_at: now,
    };
    writeList(GOALS, [...readGoals(), goal]);
    return goal;
  },

  async addContribution(goalId, amount, date, walletId) {
    const goals = readGoals();
    const goal = goals.find((g) => g.id === goalId);
    if (!goal) throw new Error("Цель не найдена");

    const contribution: GoalContribution = {
      id: newId(),
      user_id: "local",
      goal_id: goalId,
      amount,
      contribution_date: date,
      note: null,
      created_at: new Date().toISOString(),
    };
    writeList(CONTRIBUTIONS, [...readContributions(), contribution]);

    // Аналог триггера в БД: пересчёт суммы и статуса
    const current = readContributions()
      .filter((c) => c.goal_id === goalId)
      .reduce((s, c) => s + c.amount, 0);
    writeList(
      GOALS,
      goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              current_amount: current,
              status:
                current >= g.target_amount ? ("completed" as const) : g.status,
              updated_at: new Date().toISOString(),
            }
          : g
      )
    );

    if (walletId) {
      await localTransactionRepo.create({
        wallet_id: walletId,
        category_id: null,
        amount,
        type: "expense",
        status: "actual",
        date,
        title: `Цель: ${goal.name}`,
        kind: "goal",
        link_id: contribution.id,
      });
    }
  },

  async setPaused(id, paused) {
    writeList(
      GOALS,
      readGoals().map((g) =>
        g.id === id && g.status !== "completed"
          ? { ...g, status: paused ? ("paused" as const) : ("active" as const) }
          : g
      )
    );
  },

  async remove(id) {
    writeList(GOALS, readGoals().filter((g) => g.id !== id));
    writeList(
      CONTRIBUTIONS,
      readContributions().filter((c) => c.goal_id !== id)
    );
  },
};