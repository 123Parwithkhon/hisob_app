import { currencyBalance, listExchanges, type Exchange, type Foreign } from "@/lib/currency";
import { newId, readList, today, writeList } from "@/lib/data/store";

const OPS = "hisob:exchanges";
export type Spend = Exchange & { note?: string };

export const listSpends = (): Spend[] =>
  (readList<Spend>(OPS) ?? []).filter((o) => o.from === o.to);

export async function spendCurrency(currency: Foreign, amount: number, note: string): Promise<void> {
  if (!(amount > 0)) throw new Error("Введите сумму");
  if (currencyBalance(await listExchanges(), currency) < amount) throw new Error(`Не хватает ${currency}`);
  const op: Spend = {
    id: newId(), date: today(), from: currency, given: amount, to: currency,
    received: 0, fee: 0, tx_id: null, note: note.trim(),
  };
  writeList(OPS, [op, ...(readList<Spend>(OPS) ?? [])]);
}

export const removeSpend = (id: string): void =>
  writeList(OPS, (readList<Spend>(OPS) ?? []).filter((o) => o.id !== id));