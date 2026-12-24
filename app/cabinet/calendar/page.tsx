"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { calendarEvents, viewDays, type CalendarEvent, type EventType } from "@/lib/calendar";
import { debtRepo, recurringRepo, transactionRepo, walletRepo } from "@/lib/data";
import { today } from "@/lib/data/store";
import { formatMoney } from "@/lib/format";
import { addDays } from "@/lib/recurring-calc";
import { monthLabel, shiftMonth } from "@/lib/reports-calc";
import type { Debt, DebtPayment, Recurring, Transaction, Wallet } from "@/lib/types";

const TYPES: Record<EventType, { label: string; dot: string }> = {
  income: { label: "Доход", dot: "bg-green-600" },
  expense: { label: "Расход", dot: "bg-red-600" },
  obligation: { label: "Обязательный", dot: "bg-orange-500" },
};
const STATUS = { paid: "оплачено", planned: "запланировано", expected: "ожидается" };
const field = "w-full min-w-0 rounded-lg border bg-background px-3 py-2.5 text-sm";

interface Data {
  txs: Transaction[];
  rules: Recurring[];
  debts: Debt[];
  payments: DebtPayment[];
  wallets: Wallet[];
}

export default function CalendarPage() {
  const [data, setData] = useState<Data | null>(null);
  const [view, setView] = useState<"month" | "week">("month");
  const [selected, setSelected] = useState(today());
  const [filter, setFilter] = useState<EventType | "">("");
  const [form, setForm] = useState({ title: "", amount: "", walletId: "", type: "expense" as "expense" | "income" });
  const [deleting, setDeleting] = useState("");

  const refresh = useCallback(async () => {
    const [txs, rules, debts, payments, wallets] = await Promise.all([
      transactionRepo.list(), recurringRepo.list(), debtRepo.list(), debtRepo.listPayments(), walletRepo.list(),
    ]);
    setData({ txs, rules, debts, payments, wallets: wallets.filter((w) => !w.archived) });
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (!data) return null;
  const days = viewDays(selected, view);
  const events = calendarEvents(data.txs, data.rules, data.debts, data.payments, days[0], days[days.length - 1])
    .filter((e) => !filter || e.type === filter);
  const offset = (new Date(`${days[0]}T00:00:00`).getDay() + 6) % 7;

  const move = (step: number) =>
    setSelected(view === "week" ? addDays(selected, 7 * step) : `${shiftMonth(selected.slice(0, 7), step)}-01`);

  const input = (tx: Transaction, date: string) => ({
    wallet_id: tx.wallet_id, category_id: tx.category_id, amount: tx.amount,
    type: tx.type, status: tx.status, date, title: tx.title ?? "",
  });
  const run = async (action: Promise<unknown>) => {
    await action;
    setDeleting("");
    await refresh();
  };
  const create = () =>
    run(
      transactionRepo.create({
        wallet_id: form.walletId, category_id: null, amount: Number(form.amount),
        type: form.type, status: "planned", date: selected, title: form.title,
      }).then(() => setForm({ ...form, title: "", amount: "" }))
    );

  const row = (e: CalendarEvent) => (
    <li key={e.key} className="space-y-2 rounded-xl border p-3 text-sm">
      <div className="flex items-center gap-2">
        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${TYPES[e.type].dot}`} />
        <span className="min-w-0 flex-1 truncate font-medium">{e.title}</span>
        <b>{formatMoney(e.amount)}</b>
      </div>
      <p className="text-xs text-muted-foreground">
        {TYPES[e.type].label} · {STATUS[e.status]}
        {e.status === "planned" && e.date < today() ? " · просрочено" : ""}
      </p>
      {e.tx && e.status === "planned" && (
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => void run(transactionRepo.markDone(e.tx!.id))}>Оплачено</Button>
          <input
            type="date"
            aria-label="Перенести на дату"
            className="rounded-lg border bg-background px-2 py-2"
            value={e.date}
            onChange={(ev) => ev.target.value && void run(transactionRepo.update(e.tx!.id, input(e.tx!, ev.target.value)))}
          />
          <button type="button" className="p-2 text-red-600" onClick={() => (deleting === e.key ? void run(transactionRepo.remove(e.tx!.id)) : setDeleting(e.key))}>
            {deleting === e.key ? "Точно удалить?" : "Удалить"}
          </button>
        </div>
      )}
      {e.href && <Link href={e.href} className="font-medium text-primary">Открыть и изменить</Link>}
    </li>
  );

  const dayEvents = events.filter((e) => e.date === selected);

  return (
    <main className="mx-auto min-h-screen max-w-md space-y-4 px-4 pb-28 pt-6">
      <h1 className="text-2xl font-bold">Календарь платежей</h1>

      <div className="grid grid-cols-2 gap-2">
        {(["month", "week"] as const).map((v) => (
          <button key={v} type="button" onClick={() => setView(v)} className={`rounded-lg border py-2.5 text-sm ${view === v ? "bg-foreground text-background" : ""}`}>
            {v === "month" ? "Месяц" : "Неделя"}
          </button>
        ))}
      </div>
      <select className={field} value={filter} onChange={(e) => setFilter(e.target.value as EventType | "")}>
        <option value="">Все события</option>
        {Object.entries(TYPES).map(([key, t]) => <option key={key} value={key}>{t.label}</option>)}
      </select>

      <div className="rounded-xl border p-2">
        <div className="mb-2 flex items-center justify-between">
          <button type="button" aria-label="Назад" className="p-2" onClick={() => move(-1)}><ChevronLeft className="h-5 w-5" /></button>
          <b>{monthLabel(selected.slice(0, 7))}</b>
          <button type="button" aria-label="Вперёд" className="p-2" onClick={() => move(1)}><ChevronRight className="h-5 w-5" /></button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-sm">
          {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => <span key={d} className="text-xs text-muted-foreground">{d}</span>)}
          {Array.from({ length: offset }, (_, i) => <span key={i} />)}
          {days.map((date) => (
            <button key={date} type="button" aria-pressed={date === selected} onClick={() => setSelected(date)} className={`flex h-11 flex-col items-center justify-center rounded-lg ${date === selected ? "bg-foreground text-background" : ""}`}>
              {Number(date.slice(8))}
              <span className="flex h-1.5 gap-0.5">
                {Array.from(new Set(events.filter((e) => e.date === date).map((e) => e.type))).map((t) => (
                  <span key={t} className={`h-1.5 w-1.5 rounded-full ${TYPES[t].dot}`} />
                ))}
              </span>
            </button>
          ))}
        </div>
      </div>

      <h2 className="font-semibold">{new Date(`${selected}T00:00:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}</h2>
      {dayEvents.length === 0 ? <p className="text-sm text-muted-foreground">На этот день ничего нет.</p> : <ul className="space-y-2">{dayEvents.map(row)}</ul>}

      <section className="space-y-2 rounded-xl border p-3">
        <h2 className="font-semibold">Новый платёж на этот день</h2>
        <input className={field} placeholder="Название" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <div className="grid grid-cols-2 gap-2">
          <input className={field} type="number" inputMode="decimal" min="0" placeholder="Сумма" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <select className={field} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as "expense" | "income" })}>
            <option value="expense">Расход</option>
            <option value="income">Доход</option>
          </select>
        </div>
        <select className={field} value={form.walletId} onChange={(e) => setForm({ ...form, walletId: e.target.value })}>
          <option value="">Счёт</option>
          {data.wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <Button className="h-12 w-full" disabled={!form.walletId || !(Number(form.amount) > 0)} onClick={() => void create()}>Добавить</Button>
        <Link href="/cabinet/recurring" className="block text-sm text-primary">Настроить повторяющийся платёж</Link>
      </section>
    </main>
  );
}