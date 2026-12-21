import type { Wallet, WalletKind } from "@/lib/types";

export const KIND_ORDER: WalletKind[] = [
  "card",
  "envelope",
  "savings",
  "deposit",
  "cash",
];

export const KIND_GROUP_LABEL: Record<WalletKind, string> = {
  card: "Счета и карты",
  envelope: "Конверты",
  savings: "Накопления",
  deposit: "Депозиты",
  cash: "Наличные",
};

export const KIND_LABEL: Record<WalletKind, string> = {
  card: "Карта / счёт",
  envelope: "Конверт",
  savings: "Накопительный",
  deposit: "Депозит",
  cash: "Наличные",
};

export const kindOf = (w: Wallet): WalletKind => w.kind ?? "envelope";

export const round2 = (n: number): number => Math.round(n * 100) / 100;

export interface WalletGroup {
  kind: WalletKind;
  label: string;
  items: Wallet[];
  total: number;
}

export function groupWallets(wallets: Wallet[]): WalletGroup[] {
  return KIND_ORDER.map((kind) => {
    const items = wallets.filter((w) => !w.archived && kindOf(w) === kind);
    return {
      kind,
      label: KIND_GROUP_LABEL[kind],
      items,
      total: round2(items.reduce((s, w) => s + w.balance, 0)),
    };
  }).filter((g) => g.items.length > 0);
}

/** included: идёт в общий баланс, excluded: помечено «не считать» */
export function splitTotals(wallets: Wallet[]): {
  included: number;
  excluded: number;
} {
  let included = 0;
  let excluded = 0;
  for (const w of wallets) {
    if (w.archived) continue;
    if (w.exclude_from_total) excluded += w.balance;
    else included += w.balance;
  }
  return { included: round2(included), excluded: round2(excluded) };
}

export function walletSubtitle(w: Wallet): string {
  return [
    w.last4 ? `•••• ${w.last4}` : null,
    KIND_LABEL[kindOf(w)],
    w.exclude_from_total ? "вне баланса" : null,
  ]
    .filter(Boolean)
    .join(" · ");
}