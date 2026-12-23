import { describe, expect, it } from "vitest";
import { applyRange, EMPTY_RANGE, toCsv, type HistoryEntry } from "@/lib/history";
import type { Transaction } from "@/lib/types";

const entry = (date: string, amount: number, title = "x"): HistoryEntry => ({
  kind: "tx",
  date,
  created: "",
  tx: { amount, title, type: "expense", status: "actual" } as Transaction,
});

describe("история", () => {
  const items = [entry("2030-03-01", 10), entry("2030-03-02", 500)];

  it("фильтрует по дню и сумме", () => {
    expect(applyRange(items, { ...EMPTY_RANGE, min: "100" }, "2030-03")).toHaveLength(1);
    expect(applyRange(items, { ...EMPTY_RANGE, day: "2030-03-01" }, "2030-03")).toHaveLength(1);
    expect(applyRange(items, { ...EMPTY_RANGE, day: "2030-02-01" }, "2030-03")).toHaveLength(2);
  });

  it("не даёт формулам выполниться в CSV", () => {
    const csv = toCsv([entry("2030-03-01", 1.5, "=1+1")], new Map(), new Map());
    expect(csv).toContain(`"'=1+1"`);
    expect(csv).toContain(`"1,5"`);
  });
});