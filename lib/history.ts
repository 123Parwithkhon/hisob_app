import type { Category, Transaction, Transfer, Wallet } from "@/lib/types";

export type HistoryEntry =
  | { kind: "tx"; date: string; created: string; tx: Transaction }
  | { kind: "transfer"; date: string; created: string; tr: Transfer };

export interface HistoryRange {
  day: string; // "" — весь месяц
  min: string;
  max: string;
  from: string; // период по датам, может захватывать несколько месяцев
  to: string;
}

export const EMPTY_RANGE: HistoryRange = { day: "", min: "", max: "", from: "", to: "" };

export function inPeriod(date: string, range: HistoryRange, month: string): boolean {
  if (!range.from && !range.to) return date.startsWith(month);
  return (!range.from || date >= range.from) && (!range.to || date <= range.to);
}

const amountOf = (e: HistoryEntry): number => (e.kind === "tx" ? e.tx.amount : e.tr.amount);

export function applyRange(
  entries: HistoryEntry[],
  range: HistoryRange,
  month: string
): HistoryEntry[] {
  const min = range.min === "" ? 0 : Number(range.min);
  const max = range.max === "" ? Infinity : Number(range.max);
  // день из другого месяца не учитываем
  const period = range.from || range.to;
  const day = !period && range.day.startsWith(month) ? range.day : "";
  return entries.filter(
    (e) => (!day || e.date === day) && amountOf(e) >= min && amountOf(e) <= max
  );
}

function cell(value: string): string {
  // Excel не должен выполнять текст как формулу
  const safe = /^[=+\-@\t]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function toCsv(
  entries: HistoryEntry[],
  wallets: Map<string, Wallet>,
  categories: Map<string, Category>
): string {
  const rows = entries.map((e) => {
    const sum = String(amountOf(e)).replace(".", ",");
    if (e.kind === "transfer") {
      const { tr } = e;
      const route = `${wallets.get(tr.from_wallet_id)?.name ?? "?"} → ${wallets.get(tr.to_wallet_id)?.name ?? "?"}`;
      return [e.date, "Перевод", "", "", route, sum, tr.note ?? ""];
    }
    const { tx } = e;
    const type = tx.type === "income" ? "Доход" : "Расход";
    return [
      e.date,
      tx.status === "planned" ? `${type} (план)` : type,
      tx.title ?? "",
      categories.get(tx.category_id ?? "")?.name ?? "",
      wallets.get(tx.wallet_id)?.name ?? "",
      sum,
      tx.note ?? "",
    ];
  });
  const head = ["Дата", "Тип", "Название", "Категория", "Счёт", "Сумма", "Заметка"];
  return [head, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
}