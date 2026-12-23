import { calcDebt } from "@/lib/debts-calc";
import type {
  Debt,
  DebtPayment,
  DebtType,
  InterestPeriod,
} from "@/lib/types";
import { newId, readList, today, writeList } from "./store";
import { localTransactionRepo } from "./transactions";

export interface DebtInput {
  counterparty_name: string;
  type: DebtType;
  principal_amount: number;
  interest_rate: number;
  interest_period: InterestPeriod;
  start_date: string;
  due_date: string | null;
  description: string;
}

export interface DebtRepository {
  list(): Promise<Debt[]>;
  listPayments(): Promise<DebtPayment[]>;
  create(input: DebtInput): Promise<Debt>;
  addPayment(
    debtId: string,
    amount: number,
    date: string,
    walletId: string | null
  ): Promise<void>;
  remove(id: string): Promise<void>;
}

const DEBTS = "hisob:debts";
const PAYMENTS = "hisob:debt_payments";

const readDebts = (): Debt[] => readList<Debt>(DEBTS) ?? [];
const readPayments = (): DebtPayment[] => readList<DebtPayment>(PAYMENTS) ?? [];

export const localDebtRepo: DebtRepository = {
  async list() {
    return readDebts();
  },

  async listPayments() {
    return readPayments();
  },

  async create(input) {
    const now = new Date().toISOString();
    const debt: Debt = {
      id: newId(),
      user_id: "local",
      counterparty_name: input.counterparty_name.trim(),
      type: input.type,
      principal_amount: input.principal_amount,
      interest_rate: input.interest_rate,
      interest_period: input.interest_period,
      start_date: input.start_date,
      due_date: input.due_date,
      status: "active",
      description: input.description.trim() || null,
      created_at: now,
      updated_at: now,
    };
    writeList(DEBTS, [...readDebts(), debt]);
    return debt;
  },

  async addPayment(debtId, amount, date, walletId) {
    const debts = readDebts();
    const debt = debts.find((d) => d.id === debtId);
    if (!debt) throw new Error("Долг не найден");

    const payment: DebtPayment = {
      id: newId(),
      user_id: "local",
      debt_id: debtId,
      amount,
      payment_date: date,
      note: null,
      created_at: new Date().toISOString(),
    };
    const payments = [...readPayments(), payment];
    writeList(PAYMENTS, payments);

    const { remaining } = calcDebt(debt, payments, today());
    writeList(
      DEBTS,
      debts.map((d) =>
        d.id === debtId
          ? {
              ...d,
              status: remaining <= 0 ? ("paid" as const) : ("partial" as const),
              updated_at: new Date().toISOString(),
            }
          : d
      )
    );

    if (walletId) {
      await localTransactionRepo.create({
        wallet_id: walletId,
        category_id: null,
        amount,
        type: debt.type === "i_owe" ? "expense" : "income",
        status: "actual",
        date,
        title: `Долг: ${debt.counterparty_name}`,
        kind: "debt",
        link_id: payment.id,
      });
    }
  },

  async remove(id) {
    writeList(DEBTS, readDebts().filter((d) => d.id !== id));
    writeList(PAYMENTS, readPayments().filter((p) => p.debt_id !== id));
  },
};