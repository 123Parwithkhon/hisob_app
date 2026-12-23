"use client";

import { useEffect, useState } from "react";
import { debtRepo, goalRepo, recurringRepo, transactionRepo, walletRepo } from "@/lib/data";
import { today } from "@/lib/data/store";
import { forecast, monthsToGoal } from "@/lib/forecast";
import { formatMoney } from "@/lib/format";
import type { Debt, DebtPayment, Goal, Recurring, Transaction, Wallet } from "@/lib/types";

interface Data {
  wallets: Wallet[];
  txs: Transaction[];
  rules: Recurring[];
  debts: Debt[];
  payments: DebtPayment[];
  goals: Goal[];
}

const fullDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("ru-RU");

function monthFromNow(months: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  return d.toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
}

export default function ForecastPage() {
  const [data, setData] = useState<Data | null>(null);
  const [horizon, setHorizon] = useState(30);
  const [monthly, setMonthly] = useState("300");

  useEffect(() => {
    void Promise.all([
      walletRepo.list(), transactionRepo.list(), recurringRepo.list(),
      debtRepo.list(), debtRepo.listPayments(), goalRepo.list(),
    ]).then(([wallets, txs, rules, debts, payments, goals]) =>
      setData({ wallets, txs, rules, debts, payments, goals })
    );
  }, []);

  if (!data) return null;
  const f = forecast(data.wallets, data.txs, data.rules, data.debts, data.payments, today(), horizon);
  const last = f.points[f.points.length - 1];

  const values = [0, f.start, ...f.points.flatMap((p) => [p.planned, p.estimate])];
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const y = (v: number) => 110 - ((v - min) / range) * 100;
  const line = (key: "planned" | "estimate") =>
    [f.start, ...f.points.map((p) => p[key])]
      .map((v, i) => `${(i / horizon) * 300},${y(v)}`)
      .join(" ");

  return (
    <main className="mx-auto min-h-screen max-w-md space-y-4 px-4 pb-28 pt-6">
      <h1 className="text-2xl font-bold">Финансовый прогноз</h1>
      <div className="grid grid-cols-3 gap-2">
        {[7, 30, 90].map((d) => (
          <button key={d} type="button" onClick={() => setHorizon(d)} className={`rounded-lg border py-2.5 text-sm ${horizon === d ? "bg-foreground text-background" : ""}`}>
            {d} дней
          </button>
        ))}
      </div>

      <section className="rounded-xl border p-3">
        <svg viewBox="0 0 300 120" className="w-full" role="img" aria-label={`Прогноз баланса на ${horizon} дней`}>
          <line x1="0" x2="300" y1={y(0)} y2={y(0)} stroke="#dc2626" strokeWidth="0.7" />
          <polyline points={line("planned")} fill="none" stroke="#f97316" strokeWidth="2" />
          {f.dailyAverage !== null && (
            <polyline points={line("estimate")} fill="none" stroke="#2563eb" strokeWidth="2" strokeDasharray="5 4" />
          )}
        </svg>
        <dl className="mt-2 space-y-1 text-sm">
          <div className="flex justify-between"><dt>Сейчас на счетах (факт)</dt><dd className="font-semibold">{formatMoney(f.start)}</dd></div>
          <div className="flex justify-between"><dt className="text-orange-600">— Только по плану</dt><dd>{formatMoney(last.planned)}</dd></div>
          {f.dailyAverage !== null && (
            <div className="flex justify-between"><dt className="text-blue-600">- - С обычными тратами (оценка)</dt><dd>{formatMoney(last.estimate)}</dd></div>
          )}
        </dl>
      </section>

      <p className={`rounded-xl border p-3 text-sm ${f.shortage ? "border-red-500 text-red-600" : ""}`}>
        {f.shortage
          ? `При нынешнем плане и темпе расходов денег может не хватить с ${fullDate(f.shortage)}.`
          : "На выбранный срок нехватки денег не видно."}
      </p>
      <p className="text-xs text-muted-foreground">
        {f.dailyAverage === null
          ? "Данных пока мало для оценки обычных трат: нужно хотя бы 14 дней и 5 расходов. Показан только план."
          : `Обычные траты: около ${formatMoney(f.dailyAverage)} в день. Это оценка, а не гарантия.`}
        {" "}Накопления и депозиты не учитываются.
      </p>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Прогноз накоплений</h2>
        <label className="block text-sm">
          Откладывать в месяц, сом.
          <input type="number" inputMode="decimal" min="0" value={monthly} onChange={(e) => setMonthly(e.target.value)} className="mt-1 w-full rounded-lg border bg-background px-3 py-2.5" />
        </label>
        {data.goals.filter((g) => g.status === "active").map((g) => {
          const left = Math.max(0, g.target_amount - g.current_amount);
          const monthsLeft = g.target_date
            ? Math.max(1, Math.ceil((Date.parse(g.target_date) - Date.now()) / (30.44 * 86_400_000)))
            : null;
          return (
            <div key={g.id} className="rounded-xl border p-3 text-sm">
              <p className="font-semibold">{g.name}: {formatMoney(g.current_amount)} из {formatMoney(g.target_amount)}</p>
              {[1, 1.5, 2].map((k) => {
                const sum = Number(monthly) * k;
                const months = monthsToGoal(left, sum);
                return months === null ? null : (
                  <p key={k} className="mt-1">По {formatMoney(sum)}: {months} мес., к {monthFromNow(months)}</p>
                );
              })}
              {monthsLeft !== null && (
                <p className="mt-1 text-muted-foreground">Чтобы успеть к {fullDate(g.target_date!)}: около {formatMoney(Math.ceil(left / monthsLeft))} в месяц</p>
              )}
            </div>
          );
        })}
      </section>
    </main>
  );
}