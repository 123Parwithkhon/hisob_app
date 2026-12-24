import { transactionRepo } from "@/lib/data";
import { readList, today, writeList } from "@/lib/data/store";
import type { Transaction } from "@/lib/types";

/** «Повторить»: сегодняшней датой. «Копия»: с той же датой */
export async function duplicateTx(tx: Transaction, date: string = today()): Promise<void> {
  await transactionRepo.create({
    wallet_id: tx.wallet_id,
    category_id: tx.category_id,
    amount: tx.amount,
    type: tx.type,
    status: date > today() ? "planned" : "actual",
    date,
    title: tx.title ?? "",
  });
}

export function setNote(id: string, note: string): void {
  const items = readList<Transaction>("hisob:transactions") ?? [];
  writeList(
    "hisob:transactions",
    items.map((t) => (t.id === id ? { ...t, note: note.trim() || null } : t))
  );
}