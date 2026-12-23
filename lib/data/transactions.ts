import type { Transaction, TxKind, TxStatus, TxType } from "@/lib/types";
import { detachLink, reattachLink, syncLink } from "./links";
import { newId, readList, today, writeList } from "./store";
import { adjustWalletBalance } from "./wallets";

export interface TransactionInput {
  wallet_id: string;
  category_id: string | null;
  amount: number;
  type: TxType;
  status: TxStatus;
  date: string; // YYYY-MM-DD
  title: string;
  kind?: TxKind;
  link_id?: string;
}

export interface TransactionRepository {
  list(): Promise<Transaction[]>;
  create(input: TransactionInput): Promise<Transaction>;
  update(id: string, input: TransactionInput): Promise<Transaction>;
  markDone(id: string): Promise<void>;
  remove(id: string): Promise<void>;
  restore(tx: Transaction): Promise<void>;
}

const KEY = "hisob:transactions";

type IncomeHook = (tx: Transaction) => Promise<void>;
const incomeHooks: IncomeHook[] = [];

export function onIncomeReceived(hook: IncomeHook): void {
  incomeHooks.push(hook);
}

async function emitIncome(tx: Transaction): Promise<void> {
  if (tx.type !== "income" || tx.status !== "actual") return;
  for (const hook of incomeHooks) {
    await hook(tx).catch(() => undefined);
  }
}

const read = (): Transaction[] => readList<Transaction>(KEY) ?? [];

function delta(t: Pick<Transaction, "type" | "status" | "amount">): number {
  if (t.status !== "actual") return 0;
  return t.type === "income" ? t.amount : -t.amount;
}

const sortKey = (t: Transaction): string =>
  `${t.actual_date ?? t.planned_date ?? ""}|${t.created_at}`;

export function appendPlanned(items: Transaction[]): void {
  if (items.length > 0) writeList(KEY, [...read(), ...items]);
}

export const localTransactionRepo: TransactionRepository = {
  async list() {
    return read().sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
  },

  async create(input) {
    const now = new Date().toISOString();
    const tx: Transaction = {
      id: newId(),
      user_id: "local",
      wallet_id: input.wallet_id,
      category_id: input.category_id,
      amount: input.amount,
      type: input.type,
      status: input.status,
      planned_date: input.status === "planned" ? input.date : null,
      actual_date: input.status === "actual" ? input.date : null,
      title: input.title.trim() || null,
      note: null,
      kind: input.kind,
      link_id: input.link_id,
      created_at: now,
      updated_at: now,
    };
    writeList(KEY, [...read(), tx]);
    adjustWalletBalance(tx.wallet_id, delta(tx));
    await emitIncome(tx);
    return tx;
  },

  async update(id, input) {
    const items = read();
    const old = items.find((t) => t.id === id);
    if (!old) throw new Error("Операция не найдена");
    const next: Transaction = {
      ...old,
      wallet_id: input.wallet_id,
      category_id: input.category_id,
      amount: input.amount,
      type: input.type,
      status: input.status,
      planned_date: input.status === "planned" ? input.date : null,
      actual_date: input.status === "actual" ? input.date : null,
      title: input.title.trim() || null,
      updated_at: new Date().toISOString(),
    };
    // У взноса в цель и платежа по долгу тип и статус не меняются
    if (old.link_id) {
      next.type = old.type;
      next.status = "actual";
      next.planned_date = null;
      next.actual_date = input.date;
    }
    writeList(KEY, items.map((t) => (t.id === id ? next : t)));
    adjustWalletBalance(old.wallet_id, -delta(old));
    adjustWalletBalance(next.wallet_id, delta(next));
    syncLink(next);
    return next;
  },

  async markDone(id) {
    const items = read();
    const tx = items.find((t) => t.id === id);
    if (!tx || tx.status === "actual") return;
    const done: Transaction = {
      ...tx,
      status: "actual",
      actual_date: today(),
      updated_at: new Date().toISOString(),
    };
    writeList(KEY, items.map((t) => (t.id === id ? done : t)));
    adjustWalletBalance(done.wallet_id, delta(done));
    await emitIncome(done);
  },

  async remove(id) {
    const items = read();
    const tx = items.find((t) => t.id === id);
    if (!tx) return;
    writeList(KEY, items.filter((t) => t.id !== id));
    adjustWalletBalance(tx.wallet_id, -delta(tx));
    detachLink(tx);
  },

  async restore(tx) {
    const items = read();
    if (items.some((t) => t.id === tx.id)) return;
    writeList(KEY, [...items, tx]);
    adjustWalletBalance(tx.wallet_id, delta(tx));
    reattachLink(tx);
  },
};