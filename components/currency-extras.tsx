"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Foreign } from "@/lib/currency";
import { listSpends, removeSpend, spendCurrency } from "@/lib/currency-spend";
import { updateRates } from "@/lib/rates-auto";

const field = "w-full min-w-0 rounded-lg border bg-background px-3 py-2.5 text-sm";

export function CurrencyExtras({ onChange }: { onChange: () => void }) {
  const [currency, setCurrency] = useState<Foreign>("USD");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    try {
      await action();
      setMessage(done);
      onChange();
    } catch (e) {
      // без интернета fetch бросает TypeError
      setMessage(e instanceof TypeError ? "Нет связи с сервисом курсов" : (e as Error).message);
    }
    setBusy(false);
  };

  return (
    <section className="space-y-2 rounded-xl border p-3 text-sm">
      <Button variant="outline" className="w-full" disabled={busy} onClick={() => void run(updateRates, "Курсы обновлены")}>
        Обновить курсы из интернета
      </Button>
      <p className="text-xs text-muted-foreground">
        Ориентировочные курсы, не курс банка.{" "}
        <a className="underline" href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">
          Rates By Exchange Rate API
        </a>
      </p>

      <h2 className="pt-2 font-semibold">Расход в валюте</h2>
      <div className="grid grid-cols-2 gap-2">
        <select aria-label="Валюта" className={field} value={currency} onChange={(e) => setCurrency(e.target.value as Foreign)}>
          <option>USD</option>
          <option>RUB</option>
          <option>EUR</option>
        </select>
        <input className={field} type="number" inputMode="decimal" min="0" placeholder="Сумма" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <input className={field} placeholder="На что" value={note} onChange={(e) => setNote(e.target.value)} />
      <Button className="w-full" disabled={busy} onClick={() => void run(async () => { await spendCurrency(currency, Number(amount), note); setAmount(""); setNote(""); }, "Расход записан")}>
        Записать расход
      </Button>
      {message && <p role="status" className="font-medium">{message}</p>}

      {listSpends().map((s) => (
        <div key={s.id} className="flex items-center justify-between gap-2 border-t pt-2">
          <span className="min-w-0 truncate">{s.date}: {s.given} {s.from} {s.note}</span>
          <button type="button" className="text-red-600" onClick={() => { removeSpend(s.id); onChange(); }}>
            Удалить
          </button>
        </div>
      ))}
    </section>
  );
}