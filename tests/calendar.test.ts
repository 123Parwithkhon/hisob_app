import { describe, expect, it } from "vitest";
import { calendarEvents, viewDays } from "@/lib/calendar";
import type { Debt, Transaction } from "@/lib/types";

describe("календарь", () => {
  it("строит неделю с понедельника и месяц целиком", () => {
    expect(viewDays("2030-03-06", "week")[0]).toBe("2030-03-04");
    expect(viewDays("2030-02-10", "month")).toHaveLength(28);
  });

  it("показывает план и долги, но не обычные расходы", () => {
    const txs = [
      { id: "1", status: "planned", type: "expense", amount: 5, planned_date: "2030-03-05" },
      { id: "2", status: "actual", type: "expense", amount: 7, actual_date: "2030-03-05" },
    ] as unknown as Transaction[];
    const debt = { id: "d", type: "i_owe", status: "active", due_date: "2030-03-07", principal_amount: 100, interest_rate: 0, start_date: "2030-03-01" } as Debt;
    const events = calendarEvents(txs, [], [debt], [], "2030-03-01", "2030-03-31");
    expect(events.map((e) => [e.amount, e.type])).toEqual([[5, "expense"], [100, "obligation"]]);
  });
});