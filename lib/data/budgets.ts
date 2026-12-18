import type { Budget, BudgetPeriod } from "@/lib/types";
import { newId, readList, writeList } from "./store";

export interface BudgetRepository {
  list(): Promise<Budget[]>;
  /** Один бюджет на категорию: если есть, обновляется */
  save(categoryId: string, limit: number, period: BudgetPeriod): Promise<Budget>;
  remove(id: string): Promise<void>;
}

const KEY = "hisob:budgets";
const read = (): Budget[] => readList<Budget>(KEY) ?? [];

export const localBudgetRepo: BudgetRepository = {
  async list() {
    return read();
  },

  async save(categoryId, limit, period) {
    const items = read();
    const existing = items.find((b) => b.category_id === categoryId);
    if (existing) {
      const updated: Budget = { ...existing, limit_amount: limit, period };
      writeList(KEY, items.map((b) => (b.id === existing.id ? updated : b)));
      return updated;
    }
    const budget: Budget = {
      id: newId(),
      user_id: "local",
      category_id: categoryId,
      limit_amount: limit,
      period,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    writeList(KEY, [...items, budget]);
    return budget;
  },

  async remove(id) {
    writeList(KEY, read().filter((b) => b.id !== id));
  },
};