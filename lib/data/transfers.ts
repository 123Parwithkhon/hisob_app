import type { Transfer } from "@/lib/types";
import { newId, readList, writeList } from "./store";
import { adjustWalletBalance } from "./wallets";

export interface TransferInput {
  from_wallet_id: string;
  to_wallet_id: string;
  amount: number;
  date: string;
  note: string;
}

export interface TransferRepository {
  list(): Promise<Transfer[]>;
  create(input: TransferInput): Promise<Transfer>;
  remove(id: string): Promise<void>;
  restore(transfer: Transfer): Promise<void>;
}

const KEY = "hisob:transfers";
const read = (): Transfer[] => readList<Transfer>(KEY) ?? [];

export const localTransferRepo: TransferRepository = {
  async list() {
    return read();
  },

  async create(input) {
    if (input.from_wallet_id === input.to_wallet_id) {
      throw new Error("Выбери два разных счёта");
    }
    if (!(input.amount > 0)) throw new Error("Введи сумму больше нуля");

    const transfer: Transfer = {
      id: newId(),
      user_id: "local",
      from_wallet_id: input.from_wallet_id,
      to_wallet_id: input.to_wallet_id,
      amount: input.amount,
      transfer_date: input.date,
      note: input.note.trim() || null,
      created_at: new Date().toISOString(),
    };
    writeList(KEY, [...read(), transfer]);
    adjustWalletBalance(transfer.from_wallet_id, -transfer.amount);
    adjustWalletBalance(transfer.to_wallet_id, transfer.amount);
    return transfer;
  },

  async remove(id) {
    const items = read();
    const t = items.find((x) => x.id === id);
    if (!t) return;
    writeList(KEY, items.filter((x) => x.id !== id));
    adjustWalletBalance(t.from_wallet_id, t.amount);
    adjustWalletBalance(t.to_wallet_id, -t.amount);
  },

  async restore(transfer) {
    const items = read();
    if (items.some((x) => x.id === transfer.id)) return;
    writeList(KEY, [...items, transfer]);
    adjustWalletBalance(transfer.from_wallet_id, -transfer.amount);
    adjustWalletBalance(transfer.to_wallet_id, transfer.amount);
  },
};