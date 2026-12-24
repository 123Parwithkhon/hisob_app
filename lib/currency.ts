import { transactionRepo, walletRepo } from "@/lib/data";
import { newId, readList, today, writeList } from "@/lib/data/store";
import { fromMinor, toMinor } from "@/lib/money";

export const CURRENCIES = ["TJS", "USD", "RUB", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];
export type Foreign = Exclude<Currency, "TJS">;

export interface Rate {
  currency: Foreign;
  rate: number; // сомони за 1 единицу
  date: string;
}

export interface Exchange {
  id: string;
  date: string;
  /** null: начальный остаток валюты, без списания */
  from: Currency | null;
  given: number;
  to: Currency;
  received: number;
  fee: number; // входит в given
  /** операция по счёту в сомони: если её удалить, обмен тоже отменяется */
  tx_id: string | null;
}

const RATES = "hisob:rates";
const OPS = "hisob:exchanges";

export const listRates = (): Rate[] => readList<Rate>(RATES) ?? [];

export function setRate(currency: Foreign, rate: number): void {
  if (!(rate > 0)) throw new Error("Курс должен быть больше нуля");
  const rest = listRates().filter((r) => r.currency !== currency || r.date !== today());
  writeList(RATES, [...rest, { currency, rate, date: today() }]);
}

export const latestRate = (currency: Currency): number | null =>
  currency === "TJS"
    ? 1
    : listRates().filter((r) => r.currency === currency).sort((a, b) => a.date.localeCompare(b.date)).pop()?.rate ?? null;

/** Обмены, чья операция по счёту не удалена */
export async function listExchanges(): Promise<Exchange[]> {
  const ids = new Set((await transactionRepo.list()).map((t) => t.id));
  return (readList<Exchange>(OPS) ?? []).filter((o) => !o.tx_id || ids.has(o.tx_id));
}

export function currencyBalance(ops: Exchange[], currency: Foreign): number {
  return fromMinor(
    ops.reduce(
      (s, o) => s + (o.to === currency ? toMinor(o.received) : 0) - (o.from === currency ? toMinor(o.given) : 0),
      0
    )
  );
}

export interface ExchangeInput {
  from: Currency | null;
  to: Currency;
  given: number;
  received: number;
  fee: number;
  walletId: string; // счёт в сомони, если одна из сторон TJS
}

export async function exchange(input: ExchangeInput): Promise<void> {
  const { from, to, received, fee, walletId } = input;
  const given = from ? input.given : 0;
  if (from === to) throw new Error("Выберите разные валюты");
  if (from === null && to === "TJS") throw new Error("Остаток в сомони меняется на странице счетов");
  if (!(received > 0) || (from && !(given > 0))) throw new Error("Введите суммы");
  if (fee < 0 || (from && fee >= given)) throw new Error("Комиссия должна быть меньше отданной суммы");

  if (from && from !== "TJS" && currencyBalance(await listExchanges(), from) < given) {
    throw new Error(`Не хватает ${from}`);
  }

  let txId: string | null = null;
  if (from === "TJS" || to === "TJS") {
    const wallet = (await walletRepo.list()).find((w) => w.id === walletId);
    if (!wallet) throw new Error("Выберите счёт в сомони");
    if (from === "TJS" && wallet.balance < given) throw new Error("На счёте не хватает денег");
    const tx = await transactionRepo.create({
      wallet_id: wallet.id,
      category_id: null,
      amount: from === "TJS" ? given : received,
      type: from === "TJS" ? "expense" : "income",
      status: "actual",
      date: today(),
      title: `Обмен ${from} → ${to}`,
      kind: "adjustment", // не доход и не расход в отчётах
    });
    txId = tx.id;
  }

  const op: Exchange = { id: newId(), date: today(), from, given, to, received, fee: from ? fee : 0, tx_id: txId };
  writeList(OPS, [op, ...(readList<Exchange>(OPS) ?? [])]);
}

/** Примерная стоимость всех денег в выбранной валюте; null, если нет курса */
export function totalIn(base: Currency, somoni: number, ops: Exchange[]): number | null {
  let total = toMinor(somoni);
  for (const c of CURRENCIES) {
    if (c === "TJS") continue;
    const balance = currencyBalance(ops, c);
    if (balance === 0) continue;
    const rate = latestRate(c);
    if (rate === null) return null;
    total += Math.round(toMinor(balance) * rate);
  }
  const baseRate = latestRate(base);
  return baseRate === null ? null : fromMinor(Math.round(total / baseRate));
}