import type { Transaction, TxKind } from "@/lib/types";

/** Для старых операций тип определяется по названию */
export function kindOfTx(t: Pick<Transaction, "kind" | "title">): TxKind {
  if (t.kind) return t.kind;
  if (t.title === "Сверка с банком") return "adjustment";
  if (t.title?.startsWith("Цель: ")) return "goal";
  if (t.title?.startsWith("Долг: ")) return "debt";
  return "regular";
}