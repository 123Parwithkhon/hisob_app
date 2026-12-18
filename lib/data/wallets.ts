import type { Wallet } from "@/lib/types";
import { newId, readList, writeList } from "./store";

export interface WalletInput {
  name: string;
  color: string;
  icon: string;
  balance: number;
}

export interface WalletRepository {
  list(): Promise<Wallet[]>;
  create(input: WalletInput): Promise<Wallet>;
  remove(id: string): Promise<void>;
}

const KEY = "hisob:wallets";

const SEED: WalletInput[] = [
  { name: "Ойлик", color: "#16a34a", icon: "banknote", balance: 0 },
  { name: "Стипендия", color: "#2563eb", icon: "graduation", balance: 0 },
  { name: "Депозит", color: "#9333ea", icon: "piggy", balance: 0 },
];

function read(): Wallet[] {
  const saved = readList<Wallet>(KEY);
  if (saved) return saved;
  const initial: Wallet[] = SEED.map((w) => ({
    ...w,
    id: newId(),
    user_id: "local",
    created_at: new Date().toISOString(),
  }));
  writeList(KEY, initial);
  return initial;
}

/** Меняет баланс конверта (аналог триггера в БД) */
export function adjustWalletBalance(walletId: string, delta: number): void {
  writeList(
    KEY,
    read().map((w) =>
      w.id === walletId ? { ...w, balance: w.balance + delta } : w
    )
  );
}

export const localWalletRepo: WalletRepository = {
  async list() {
    return read();
  },
  async create(input) {
    const wallet: Wallet = {
      ...input,
      id: newId(),
      user_id: "local",
      created_at: new Date().toISOString(),
    };
    writeList(KEY, [...read(), wallet]);
    return wallet;
  },
  async remove(id) {
    writeList(KEY, read().filter((w) => w.id !== id));
  },
};