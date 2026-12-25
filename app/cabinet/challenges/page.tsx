"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  addChallenge, canReduce, listChallenges, progress, removeChallenge,
  type Challenge, type ChallengeData, type ChallengeType,
} from "@/lib/challenges";
import { budgetRepo, categoryRepo, debtRepo, goalRepo, transactionRepo } from "@/lib/data";
import { today } from "@/lib/data/store";
import { currentMonth, monthLabel } from "@/lib/reports-calc";

const TITLES: Record<ChallengeType, string> = {
  budget: "Соблюдать бюджет весь месяц",
  save: "Отложить сумму",
  debt: "Закрыть один долг",
  reduce: "Сократить расходы на категорию",
};
const STATUS = { active: "идёт", done: "выполнено", failed: "не получилось" };
const field = "w-full min-w-0 rounded-lg border bg-background px-3 py-2.5 text-sm";

export default function ChallengesPage() {
  const [data, setData] = useState<ChallengeData | null>(null);
  const [items, setItems] = useState<Challenge[]>([]);
  const [type, setType] = useState<ChallengeType>("save");
  const [target, setTarget] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const [txs, categories, budgets, debts, payments, contributions] = await Promise.all([
      transactionRepo.list(), categoryRepo.list(), budgetRepo.list(),
      debtRepo.list(), debtRepo.listPayments(), goalRepo.listContributions(),
    ]);
    setData({ txs, categories, budgets, debts, payments, contributions });
    setItems(listChallenges());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (!data) return null;

  const add = () => {
    try {
      addChallenge({ month: currentMonth(), type, target: Number(target), categoryId: categoryId || null });
      setTarget("");
      setError("");
      setItems(listChallenges());
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-md space-y-3 px-4 pb-28 pt-6">
      <h1 className="text-2xl font-bold">Задания месяца</h1>
      <p className="text-sm text-muted-foreground">Задания добровольные. Не отказывайтесь от нужного ради отметки.</p>

      <section className="space-y-2 rounded-xl border p-3">
        <select aria-label="Задание" className={field} value={type} onChange={(e) => { setType(e.target.value as ChallengeType); setTarget(""); }}>
          {Object.entries(TITLES).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
        </select>
        {type === "reduce" && (
          <select aria-label="Категория" className={field} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">Категория</option>
            {data.categories.filter(canReduce).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        {(type === "save" || type === "reduce") && (
          <input className={field} type="number" inputMode="decimal" min="0" value={target} onChange={(e) => setTarget(e.target.value)} placeholder={type === "save" ? "Сумма, сом." : "На сколько процентов (до 50)"} />
        )}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button className="h-12 w-full" onClick={add}>Принять задание</Button>
      </section>

      {items.map((c) => {
        const p = progress(c, data, today());
        const name = data.categories.find((x) => x.id === c.categoryId)?.name;
        return (
          <section key={c.id} className={`rounded-xl border p-3 text-sm ${p.status === "done" ? "border-primary" : ""}`}>
            <p className="font-semibold">
              {TITLES[c.type]}
              {c.type === "reduce" && name ? ` «${name}» на ${c.target}%` : ""}
            </p>
            <p className="text-muted-foreground">{monthLabel(c.month)} · {STATUS[p.status as keyof typeof STATUS]}</p>
            <p>{p.text}</p>
            <button type="button" className="mt-1 text-red-600" onClick={() => { removeChallenge(c.id); setItems(listChallenges()); }}>
              Убрать
            </button>
          </section>
        );
      })}
    </main>
  );
}