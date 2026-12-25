"use client";

import { useState } from "react";
import { CalendarDays, Download } from "lucide-react";
import { applyRange, EMPTY_RANGE, toCsv, type HistoryEntry, type HistoryRange } from "@/lib/history";
import type { Category, Wallet } from "@/lib/types";

interface Props {
  month: string;
  entries: HistoryEntry[];
  range: HistoryRange;
  onChange: (range: HistoryRange) => void;
  wallets: Map<string, Wallet>;
  categories: Map<string, Category>;
}

const input = "w-full min-w-0 rounded-lg border bg-background px-3 py-2.5 text-sm";
const button = "flex flex-1 items-center justify-center gap-2 rounded-lg border py-2.5 text-sm";

export function HistoryTools({ month, entries, range, onChange, wallets, categories }: Props) {
  const [open, setOpen] = useState(false);
  const [year, mon] = month.split("-").map(Number);
  const offset = (new Date(year, mon - 1, 1).getDay() + 6) % 7;
  const days = Array.from(
    { length: new Date(year, mon, 0).getDate() },
    (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`
  );
  const marked = new Set(applyRange(entries, { ...range, day: "" }, month).map((e) => e.date));
  const shown = applyRange(entries, range, month);
    const changed =
    Boolean(range.min || range.max || range.from || range.to) || range.day.startsWith(month);

  const download = () => {
    const blob = new Blob(["\uFEFF" + toCsv(shown, wallets, categories)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hisob-${range.day.startsWith(month) ? range.day : month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mb-5 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        {(["min", "max"] as const).map((key) => (
          <input
            key={key}
            type="number"
            inputMode="decimal"
            min="0"
            value={range[key]}
            onChange={(e) => onChange({ ...range, [key]: e.target.value })}
            placeholder={key === "min" ? "Сумма от" : "Сумма до"}
            className={input}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {(["from", "to"] as const).map((key) => (
          <label key={key} className="min-w-0 text-xs text-muted-foreground">
            {key === "from" ? "С даты" : "По дату"}
            <input type="date" value={range[key]} onChange={(e) => onChange({ ...range, [key]: e.target.value })} className={input} />
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={button}>
          <CalendarDays className="h-4 w-4" /> Календарь
        </button>
        <button type="button" onClick={download} disabled={shown.length === 0} className={`${button} disabled:opacity-50`}>
          <Download className="h-4 w-4" /> CSV ({shown.length})
        </button>
      </div>
      {open && (
        <div className="grid grid-cols-7 gap-1 rounded-xl border p-2 text-center text-sm">
          {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
            <span key={d} className="text-xs text-muted-foreground">{d}</span>
          ))}
          {Array.from({ length: offset }, (_, i) => <span key={i} />)}
          {days.map((date) => (
            <button
              key={date}
              type="button"
              aria-pressed={range.day === date}
              onClick={() => onChange({ ...range, day: range.day === date ? "" : date })}
              className={`flex h-10 flex-col items-center justify-center rounded-lg ${
                range.day === date ? "bg-foreground text-background" : "active:bg-muted"
              }`}
            >
              {Number(date.slice(8))}
              <span className={`h-1 w-1 rounded-full ${marked.has(date) ? "bg-green-600" : ""}`} />
            </button>
          ))}
        </div>
      )}
      {changed && (
        <button type="button" onClick={() => onChange(EMPTY_RANGE)} className="text-sm font-medium text-primary">
          Сбросить дату и сумму
        </button>
      )}
    </div>
  );
}