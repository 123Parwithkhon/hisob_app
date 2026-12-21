import { addDays, datesBetween, MAX_BACKFILL } from "@/lib/recurring-calc";
import type { Frequency, Recurring, Transaction, TxType } from "@/lib/types";
import { newId, readList, today, writeList } from "./store";
import { appendPlanned } from "./transactions";
import { localWalletRepo } from "./wallets";

export interface RecurringInput {
  title: string;
  amount: number;
  type: TxType;
  wallet_id: string;
  category_id: string | null;
  frequency: Frequency;
  start_date: string;
}

export interface RecurringRepository {
  list(): Promise<Recurring[]>;
  create(input: RecurringInput): Promise<void>;
  update(id: string, input: RecurringInput): Promise<void>;
  setActive(id: string, active: boolean): Promise<void>;
  remove(id: string): Promise<void>;
  /** Создаёт плановые операции по сегодня включительно, возвращает их число */
  generate(): Promise<number>;
}

const KEY = "hisob:recurring";

const read = (): Recurring[] => readList<Recurring>(KEY) ?? [];

const patch = (id: string, change: (r: Recurring) => Recurring): void =>
  writeList(KEY, read().map((r) => (r.id === id ? change(r) : r)));

export const localRecurringRepo: RecurringRepository = {
  async list() {
    return read();
  },

  async create(input) {
    const rule: Recurring = {
      ...input,
      title: input.title.trim(),
      id: newId(),
      user_id: "local",
      generated_until: null,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    writeList(KEY, [...read(), rule]);
    await this.generate();
  },

  async update(id, input) {
    patch(id, (old) => {
      // уже созданные даты повторно не создаём
      const beforeStart = addDays(input.start_date, -1);
      const generated =
        old.generated_until && old.generated_until < beforeStart
          ? beforeStart
          : old.generated_until;
      return {
        ...old,
        ...input,
        title: input.title.trim(),
        generated_until: generated,
      };
    });
    await this.generate();
  },

  async setActive(id, active) {
    const yesterday = addDays(today(), -1);
    patch(id, (r) => ({
      ...r,
      is_active: active,
      // за время паузы ничего не догоняем
      generated_until:
        active && (!r.generated_until || r.generated_until < yesterday)
          ? yesterday
          : r.generated_until,
    }));
    if (active) await this.generate();
  },

  async remove(id) {
    writeList(KEY, read().filter((r) => r.id !== id));
  },

  async generate() {
    const activeIds = new Set(
      (await localWalletRepo.listActive()).map((w) => w.id)
    );
    // дальше без await: два одновременных вызова не создадут дубли
    const until = today();
    const now = new Date().toISOString();
    const created: Transaction[] = [];

    const rules = read().map((rule) => {
      // счёт в архиве: ждём, пока в расписании выберут другой
      if (!rule.is_active || !activeIds.has(rule.wallet_id)) return rule;
      const dates = datesBetween(rule, rule.generated_until, until);
      if (dates.length === 0) return rule;
      for (const date of dates.slice(-MAX_BACKFILL)) {
        created.push({
          id: newId(),
          user_id: "local",
          wallet_id: rule.wallet_id,
          category_id: rule.category_id,
          amount: rule.amount,
          type: rule.type,
          status: "planned",
          planned_date: date,
          actual_date: null,
          title: rule.title || null,
          note: null,
          created_at: now,
          updated_at: now,
          recurring_id: rule.id,
        });
      }
      return { ...rule, generated_until: until };
    });

    if (created.length > 0) {
      appendPlanned(created);
      writeList(KEY, rules);
    }
    return created.length;
  },
};