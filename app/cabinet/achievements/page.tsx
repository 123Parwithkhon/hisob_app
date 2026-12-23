"use client";

import { useEffect, useState } from "react";
import { Lock, Trophy } from "lucide-react";
import { budgetRepo, categoryRepo, debtRepo, goalRepo, recurringRepo, transactionRepo, walletRepo } from "@/lib/data";
import { today } from "@/lib/data/store";
import { level, recommendations, saveUnlocked, type Achievement } from "@/lib/insights";

export default function AchievementsPage() {
  const [items, setItems] = useState<Achievement[] | null>(null);
  const [tips, setTips] = useState<string[]>([]);

  useEffect(() => {
    void Promise.all([
      walletRepo.list(), transactionRepo.list(), categoryRepo.list(), budgetRepo.list(),
      debtRepo.list(), goalRepo.list(), goalRepo.listContributions(), recurringRepo.list(),
    ]).then(([wallets, txs, categories, budgets, debts, goals, contributions, rules]) => {
      const data = { wallets, txs, categories, budgets, debts, goals, contributions, rules };
      setTips(recommendations(data, today()));
      setItems(saveUnlocked(data, today()));
    });
  }, []);

  if (!items) return null;
  const count = items.filter((a) => a.unlockedAt).length;

  return (
    <main className="mx-auto min-h-screen max-w-md space-y-4 px-4 pb-28 pt-6">
      <h1 className="text-2xl font-bold">Достижения</h1>

      <section className="rounded-xl border p-4">
        <p className="text-sm text-muted-foreground">Ваш уровень</p>
        <p className="text-xl font-bold">{level(count)}</p>
        <p className="text-sm">Получено {count} из {items.length}</p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Советы</h2>
        {tips.length === 0 && <p className="text-sm text-muted-foreground">Пока советов нет: мало данных или всё спокойно.</p>}
        {tips.map((t) => (
          <p key={t} className="rounded-xl border p-3 text-sm">{t}</p>
        ))}
      </section>

      <ul className="space-y-2">
        {items.map((a) => (
          <li key={a.id} className={`rounded-xl border p-3 ${a.unlockedAt ? "border-primary" : ""}`}>
            <div className="flex items-center gap-3">
              {a.unlockedAt ? <Trophy className="h-5 w-5 text-primary" /> : <Lock className="h-5 w-5 text-muted-foreground" />}
              <p className="min-w-0 flex-1 font-medium">{a.title}</p>
              <span className="text-xs text-muted-foreground">
                {a.unlockedAt ? new Date(`${a.unlockedAt}T00:00:00`).toLocaleDateString("ru-RU") : `${a.value} / ${a.target}`}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-green-600" style={{ width: `${(a.value / a.target) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}