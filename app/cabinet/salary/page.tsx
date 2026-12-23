"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { goalRepo, walletRepo } from "@/lib/data";
import { newId } from "@/lib/data/store";
import { formatDate, formatMoney } from "@/lib/format";
import {
  distributeSalary, listSalaryHistory, listTemplates, planSalary, removeTemplate, saveTemplate,
  type SalaryRecord, type SalaryRow, type SalaryTemplate,
} from "@/lib/salary";
import type { Goal, Wallet } from "@/lib/types";

const field = "w-full min-w-0 rounded-lg border bg-background px-3 py-2.5 text-sm";
const newRow = (): SalaryRow => ({ id: newId(), target: "", mode: "percent", value: 0 });
const newTemplate = (): SalaryTemplate => ({ id: newId(), name: "", rows: [newRow()] });

export default function SalaryPage() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [templates, setTemplates] = useState<SalaryTemplate[]>([]);
  const [history, setHistory] = useState<SalaryRecord[]>([]);
  const [draft, setDraft] = useState<SalaryTemplate | null>(null);
  const [sourceId, setSourceId] = useState("");
  const [amount, setAmount] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setWallets((await walletRepo.list()).filter((w) => !w.archived));
    setGoals((await goalRepo.list()).filter((g) => g.status === "active"));
    setTemplates(listTemplates());
    setHistory(listSalaryHistory());
  }, []);

  useEffect(() => {
    void refresh();
    setDraft(listTemplates()[0] ?? newTemplate());
  }, [refresh]);

  if (!draft) return null;

  const change = (next: SalaryTemplate) => {
    setDraft(next);
    setConfirming(false);
    setMessage(null);
  };
  const patch = (id: string, p: Partial<SalaryRow>) =>
    change({ ...draft, rows: draft.rows.map((r) => (r.id === id ? { ...r, ...p } : r)) });

  let plan: ReturnType<typeof planSalary> | null = null;
  let problem = "";
  try {
    plan = planSalary(Number(amount), draft.rows);
  } catch (e) {
    problem = (e as Error).message;
  }

  const save = async () => {
    saveTemplate({ ...draft, name: draft.name.trim() || "Мой план" });
    setDraft({ ...draft, name: draft.name.trim() || "Мой план" });
    await refresh();
    setMessage("Шаблон сохранён");
  };

  const distribute = async () => {
    setBusy(true);
    try {
      await distributeSalary(sourceId, Number(amount), { ...draft, name: draft.name.trim() || "Мой план" });
      setAmount("");
      setMessage("Зарплата распределена");
    } catch (e) {
      setMessage((e as Error).message);
    }
    setConfirming(false);
    setBusy(false);
    await refresh();
  };

  return (
    <main className="mx-auto min-h-screen max-w-md space-y-4 px-4 pb-28 pt-6">
      <h1 className="text-2xl font-bold">Smart Salary</h1>
      <p className="text-sm text-muted-foreground">
        Сначала добавьте доход на счёт, затем распределите его здесь.
      </p>

      <div className="flex flex-wrap gap-2">
        {templates.map((t) => (
          <button key={t.id} type="button" onClick={() => change(t)} className={`rounded-full border px-3.5 py-1.5 text-sm ${t.id === draft.id ? "bg-foreground text-background" : ""}`}>
            {t.name}
          </button>
        ))}
        <button type="button" onClick={() => change(newTemplate())} className="rounded-full border px-3.5 py-1.5 text-sm">
          + Новый
        </button>
      </div>

      <input className={field} placeholder="Название шаблона" value={draft.name} onChange={(e) => change({ ...draft, name: e.target.value })} />
      <select className={field} value={sourceId} onChange={(e) => { setSourceId(e.target.value); setConfirming(false); }}>
        <option value="">Куда пришла зарплата</option>
        {wallets.map((w) => (
          <option key={w.id} value={w.id}>{w.name}: {formatMoney(w.balance)}</option>
        ))}
      </select>
      <input className={field} type="number" inputMode="decimal" min="0" placeholder="Полученная сумма" value={amount} onChange={(e) => { setAmount(e.target.value); setConfirming(false); }} />

      {draft.rows.map((row, i) => (
        <div key={row.id} className="space-y-2 rounded-xl border p-3">
          <div className="flex gap-2">
            <select className={field} value={row.target} onChange={(e) => patch(row.id, { target: e.target.value })}>
              <option value="">Куда направить</option>
              <optgroup label="Счета и конверты">
                {wallets.map((w) => <option key={w.id} value={`wallet:${w.id}`}>{w.name}</option>)}
              </optgroup>
              <optgroup label="Цели">
                {goals.map((g) => <option key={g.id} value={`goal:${g.id}`}>{g.name}</option>)}
              </optgroup>
            </select>
            <button type="button" aria-label="Убрать направление" className="rounded-lg border p-2.5" onClick={() => change({ ...draft, rows: draft.rows.filter((r) => r.id !== row.id) })}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <input className={field} type="number" inputMode="decimal" min="0" placeholder="Сколько" value={row.value || ""} onChange={(e) => patch(row.id, { value: Number(e.target.value) })} />
            <select className={field} value={row.mode} onChange={(e) => patch(row.id, { mode: e.target.value as SalaryRow["mode"] })}>
              <option value="percent">%</option>
              <option value="fixed">сом.</option>
            </select>
            <span className="w-28 shrink-0 text-right text-sm font-semibold">{plan ? formatMoney(plan.parts[i]) : "—"}</span>
          </div>
        </div>
      ))}

      <button type="button" onClick={() => change({ ...draft, rows: [...draft.rows, newRow()] })} className="flex items-center gap-1 text-sm font-medium text-primary">
        <Plus className="h-4 w-4" /> Добавить направление
      </button>

      <p className="text-sm">
        {plan ? <>Останется на счёте: <b>{formatMoney(plan.rest)}</b></> : <span className="text-muted-foreground">{problem}</span>}
      </p>
      {message && <p role="status" className="text-sm font-medium">{message}</p>}

      <div className="flex gap-2">
        <Button variant="outline" className="h-12" onClick={() => void save()}>Сохранить</Button>
        <Button className="h-12 flex-1" disabled={!plan || !sourceId || busy} onClick={() => (confirming ? void distribute() : setConfirming(true))}>
          {confirming ? "Подтвердить перевод" : "Распределить зарплату"}
        </Button>
      </div>
      {confirming && <p className="text-sm text-orange-600">Проверьте суммы выше и нажмите «Подтвердить».</p>}
      {templates.some((t) => t.id === draft.id) && (
        <button type="button" className="text-sm text-red-600" onClick={() => { removeTemplate(draft.id); void refresh(); change(newTemplate()); }}>
          Удалить шаблон
        </button>
      )}

      {history.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">История распределений</h2>
          {history.map((h) => (
            <details key={h.id} className="rounded-xl border p-3 text-sm">
              <summary>{formatDate(h.date)} · {formatMoney(h.amount)} · {h.template}</summary>
              {h.parts.map((p, i) => (
                <p key={i} className="mt-1 flex justify-between"><span>{p.name}</span><span>{formatMoney(p.amount)}</span></p>
              ))}
            </details>
          ))}
        </section>
      )}
    </main>
  );
}