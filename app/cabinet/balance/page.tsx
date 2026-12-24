"use client";

import { useEffect, useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { balanceReport } from "@/lib/balance-report";
import { transactionRepo, transferRepo, walletRepo } from "@/lib/data";
import { today } from "@/lib/data/store";
import { formatMoney } from "@/lib/format";
import { addDays, monthEnd } from "@/lib/recurring-calc";
import { shiftMonth } from "@/lib/reports-calc";
import type { Transaction, Transfer, Wallet } from "@/lib/types";

const field = "w-full min-w-0 rounded-lg border bg-background px-3 py-2.5 text-sm";
const PERIODS = [
  ["7", "7 дней"], ["30", "30 дней"], ["month", "Этот месяц"],
  ["prev", "Прошлый месяц"], ["90", "90 дней"], ["custom", "Свой период"],
];
const short = (iso: string) => `${iso.slice(8)}.${iso.slice(5, 7)}`;

export default function BalancePage() {
  const [data, setData] = useState<{ wallets: Wallet[]; txs: Transaction[]; transfers: Transfer[] } | null>(null);
  const [walletId, setWalletId] = useState("");
  const [period, setPeriod] = useState("30");
  const [custom, setCustom] = useState({ from: addDays(today(), -29), to: today() });
  const [point, setPoint] = useState("");

  useEffect(() => {
    void Promise.all([walletRepo.list(), transactionRepo.list(), transferRepo.list()]).then(
      ([wallets, txs, transfers]) => setData({ wallets, txs, transfers })
    );
  }, []);

  if (!data) return null;
  const wallet = data.wallets.find((w) => w.id === walletId) ?? data.wallets[0];
  if (!wallet) return null;

  const now = today();
  const prev = `${shiftMonth(now.slice(0, 7), -1)}-01`;
  const [from, to] =
    period === "custom" ? [custom.from, custom.to]
    : period === "month" ? [`${now.slice(0, 7)}-01`, now]
    : period === "prev" ? [prev, monthEnd(prev)]
    : [addDays(now, 1 - Number(period)), now];
  const valid = Boolean(from && to && from <= to);
  const r = valid ? balanceReport(wallet, data.txs, data.transfers, from, to) : null;
  const chosen = r?.points.find((p) => p.date === point);

  return (
    <main className="mx-auto min-h-screen max-w-md space-y-3 px-4 pb-28 pt-6">
      <h1 className="text-2xl font-bold">История баланса</h1>
      <select aria-label="Счёт" className={field} value={wallet.id} onChange={(e) => setWalletId(e.target.value)}>
        {data.wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
      </select>
      <select aria-label="Период" className={field} value={period} onChange={(e) => setPeriod(e.target.value)}>
        {PERIODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      {period === "custom" && (
        <div className="grid grid-cols-2 gap-2">
          <input type="date" aria-label="С даты" className={field} value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
          <input type="date" aria-label="По дату" className={field} value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
        </div>
      )}
      {!r && <p className="text-sm text-red-600">Начало периода должно быть раньше конца.</p>}
      {r && (
        <>
          <div className="h-56 rounded-xl border p-2">
            <ResponsiveContainer>
              <AreaChart data={r.points} onClick={(s) => s?.activeLabel && setPoint(String(s.activeLabel))}>
                <XAxis dataKey="date" tickFormatter={short} fontSize={11} minTickGap={24} />
                <YAxis width={48} fontSize={11} />
                <Tooltip formatter={(v) => [formatMoney(Number(v)), "Баланс"]} labelFormatter={(d) => short(String(d))} />
                <Area type="stepAfter" dataKey="balance" stroke="#2563eb" fill="#2563eb" fillOpacity={0.15} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <p className="text-sm">
            {chosen ? <>Баланс на {short(chosen.date)}: <b>{formatMoney(chosen.balance)}</b></> : "Нажмите на график, чтобы увидеть баланс на дату."}
          </p>
          <dl className="space-y-1 rounded-xl border p-3 text-sm">
            {([
              ["Начальный баланс", r.start], ["Поступления", r.income], ["Списания", -r.expense],
              ["Входящие переводы", r.transferIn], ["Исходящие переводы", -r.transferOut],
              ["Корректировки и обмен", r.adjustment], ["Конечный баланс", r.end],
            ] as [string, number][]).map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt>{label}</dt>
                <dd className="font-semibold">{formatMoney(value || 0)}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </main>
  );
}