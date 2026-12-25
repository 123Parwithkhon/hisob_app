"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  CURRENCIES, currencyBalance, exchange, latestRate, listExchanges, listRates, setRate, totalIn,
  type Currency, type Exchange, type Foreign,
} from "@/lib/currency";
import { walletRepo } from "@/lib/data";
import type { Wallet } from "@/lib/types";
import { CurrencyExtras } from "@/components/currency-extras";

const FOREIGN: Foreign[] = ["USD", "RUB", "EUR"];
const field = "w-full min-w-0 rounded-lg border bg-background px-3 py-2.5 text-sm";
const num = (n: number) => n.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
const BASE_KEY = "hisob-ui:base-currency";

export default function CurrencyPage() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [ops, setOps] = useState<Exchange[]>([]);
  const [base, setBase] = useState<Currency>("TJS");
  const [rates, setRates] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ from: "TJS" as Currency | "", to: "USD" as Currency, given: "", received: "", fee: "", walletId: "" });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setWallets((await walletRepo.list()).filter((w) => !w.archived));
    setOps(await listExchanges());
  }, []);

  useEffect(() => {
    void refresh();
    setBase((localStorage.getItem(BASE_KEY) as Currency | null) ?? "TJS");
  }, [refresh]);

  const somoni = wallets.filter((w) => !w.exclude_from_total).reduce((s, w) => s + w.balance, 0);
  const total = totalIn(base, somoni, ops);
  const needsWallet = form.from === "TJS" || form.to === "TJS";

  const saveRate = (currency: Foreign) => {
    try {
      setRate(currency, Number(rates[currency]));
      setRates({ ...rates, [currency]: "" });
      setMessage(`Курс ${currency} сохранён`);
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  const submit = async () => {
    setBusy(true);
    try {
      await exchange({
        from: form.from || null, to: form.to, walletId: form.walletId,
        given: Number(form.given), received: Number(form.received), fee: Number(form.fee),
      });
      setForm({ ...form, given: "", received: "", fee: "" });
      setMessage("Готово");
    } catch (e) {
      setMessage((e as Error).message);
    }
    setBusy(false);
    await refresh();
  };

  return (
    <main className="mx-auto min-h-screen max-w-md space-y-4 px-4 pb-28 pt-6">
      <h1 className="text-2xl font-bold">Валюты</h1>

      <section className="rounded-xl border p-4">
        <label className="flex items-center justify-between gap-2 text-sm">
          Общая сумма в валюте
          <select className="rounded-lg border bg-background px-3 py-2" value={base} onChange={(e) => { setBase(e.target.value as Currency); localStorage.setItem(BASE_KEY, e.target.value); }}>
            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <p className="mt-2 text-3xl font-bold">{total === null ? "Укажите курс" : `≈ ${num(total)} ${base}`}</p>
        <p className="mt-2 text-sm text-muted-foreground">На счетах: {num(somoni)} TJS</p>
        {FOREIGN.map((c) => (
          <p key={c} className="text-sm text-muted-foreground">{c}: {num(currencyBalance(ops, c))}</p>
        ))}
      </section>

      <section className="space-y-2 rounded-xl border p-3">
        <h2 className="font-semibold">Курсы (сомони за 1 единицу)</h2>
        {FOREIGN.map((c) => (
          <div key={c} className="flex items-center gap-2 text-sm">
            <span className="w-24 shrink-0">{c}: {latestRate(c) ?? "—"}</span>
            <input className={field} type="number" inputMode="decimal" min="0" placeholder="Новый курс" value={rates[c] ?? ""} onChange={(e) => setRates({ ...rates, [c]: e.target.value })} />
            <Button variant="outline" onClick={() => saveRate(c)}>OK</Button>
          </div>
        ))}
        <details className="text-sm">
          <summary className="cursor-pointer py-1 text-primary">История курсов</summary>
          {listRates().slice().reverse().map((r) => <p key={`${r.currency}-${r.date}`}>{r.date}: {r.currency} = {r.rate}</p>)}
        </details>
      </section>

      <section className="space-y-2 rounded-xl border p-3">
        <h2 className="font-semibold">Обмен или начальный остаток</h2>
        <div className="grid grid-cols-2 gap-2">
          <select aria-label="Отдаю" className={field} value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value as Currency | "" })}>
            <option value="">Уже есть валюта</option>
            {CURRENCIES.map((c) => <option key={c} value={c}>Отдаю {c}</option>)}
          </select>
          <select aria-label="Получаю" className={field} value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value as Currency })}>
            {CURRENCIES.map((c) => <option key={c} value={c}>Получаю {c}</option>)}
          </select>
          {form.from && <input className={field} type="number" inputMode="decimal" placeholder="Отдано всего" value={form.given} onChange={(e) => setForm({ ...form, given: e.target.value })} />}
          <input className={field} type="number" inputMode="decimal" placeholder="Получено" value={form.received} onChange={(e) => setForm({ ...form, received: e.target.value })} />
          {form.from && <input className={field} type="number" inputMode="decimal" placeholder="В т.ч. комиссия" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} />}
        </div>
        {needsWallet && (
          <select aria-label="Счёт в сомони" className={field} value={form.walletId} onChange={(e) => setForm({ ...form, walletId: e.target.value })}>
            <option value="">Счёт в сомони</option>
            {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}: {num(w.balance)}</option>)}
          </select>
        )}
        <Button className="h-12 w-full" disabled={busy} onClick={() => void submit()}>Сохранить</Button>
        {message && <p role="status" className="text-sm font-medium">{message}</p>}
      </section>
      <CurrencyExtras onChange={() => void refresh()} />
      {ops.length > 0 && (
        <section className="space-y-1 text-sm">
          <h2 className="text-lg font-semibold">История обменов</h2>
          {ops.filter((o) => o.from !== o.to).map((o) => (
            <p key={o.id} className="rounded-lg border p-2">
              {o.date}: {o.from ? `${num(o.given)} ${o.from} → ` : "остаток "}{num(o.received)} {o.to}
              {o.fee > 0 ? `, комиссия ${num(o.fee)}` : ""}
            </p>
          ))}
        </section>
      )}
    </main>
  );
}