import type { Wallet, WalletKind } from "@/lib/types";
import { addMoney } from "@/lib/money";
import { kindOf } from "@/lib/wallet-kinds";
import { newId, readList, writeList } from "./store";

export interface WalletInput {
  name: string;
  color: string;
  icon: string;
  balance: number;
  kind: WalletKind;
  last4: string | null;
  note: string | null;
  exclude_from_total: boolean;
}

export interface WalletPatch {
  name?: string;
  color?: string;
  icon?: string;
  kind?: WalletKind;
  last4?: string | null;
  note?: string | null;
  exclude_from_total?: boolean;
  archived?: boolean;
}

export interface WalletRepository {
  list(): Promise<Wallet[]>;
  listActive(): Promise<Wallet[]>;
  create(input: WalletInput): Promise<Wallet>;
  update(id: string, patch: WalletPatch): Promise<void>;
  move(id: string, direction: -1 | 1): Promise<void>;
}

const KEY = "hisob:wallets";

const base = {
  last4: null,
  note: null,
  exclude_from_total: false,
  kind: "envelope" as WalletKind,
};

const SEED: WalletInput[] = [
  { ...base, name: "Ойлик", color: "#16a34a", icon: "banknote", balance: 0 },
  { ...base, name: "Стипендия", color: "#2563eb", icon: "graduation", balance: 0 },
  { ...base, name: "Депозит", color: "#9333ea", icon: "piggy", balance: 0 },
];

function build(input: WalletInput): Wallet {
  return {
    ...input,
    opening_balance: input.balance,
    id: newId(),
    user_id: "local",
    archived: false,
    created_at: new Date().toISOString(),
  };
}

function read(): Wallet[] {
  const saved = readList<Wallet>(KEY);
  if (saved) return saved;
  const initial = SEED.map(build);
  writeList(KEY, initial);
  return initial;
}

/** Меняет баланс счёта (аналог триггера в БД) */
export function adjustWalletBalance(walletId: string, delta: number): void {
  writeList(
    KEY,
    read().map((w) =>
      w.id === walletId ? { ...w, balance: addMoney(w.balance, delta) } : w
    )
  );
}

export const localWalletRepo: WalletRepository = {
  async list() {
    return read();
  },

  async listActive() {
    return read().filter((w) => !w.archived);
  },

  async create(input) {
    const wallet = build(input);
    writeList(KEY, [...read(), wallet]);
    return wallet;
  },

  async update(id, patch) {
    writeList(
      KEY,
      read().map((w) => (w.id === id ? { ...w, ...patch } : w))
    );
  },

  /** Меняет местами с соседним счётом той же группы */
  async move(id, direction) {
    const items = read();
    const idx = items.findIndex((w) => w.id === id);
    if (idx < 0) return;
    const kind = kindOf(items[idx]);
    let j = idx + direction;
    while (
      j >= 0 &&
      j < items.length &&
      (kindOf(items[j]) !== kind || items[j].archived)
    ) {
      j += direction;
    }
    if (j < 0 || j >= items.length) return;
    [items[idx], items[j]] = [items[j], items[idx]];
    writeList(KEY, items);
  },
};