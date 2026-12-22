"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pause, Play, Plus, Trash2 } from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { GoalContributionForm } from "@/components/goal-contribution-form";
import { GoalForm } from "@/components/goal-form";
import { SavingRuleForm } from "@/components/saving-rule-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { goalRepo, savingsRepo, walletRepo } from "@/lib/data";
import type { GoalInput } from "@/lib/data/goals";
import { formatDate, formatMoney } from "@/lib/format";
import { calcGoal, forecastText } from "@/lib/goals-calc";
import type { Goal, GoalContribution, SavingRule, Wallet } from "@/lib/types";

export default function GoalsPage() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [contributions, setContributions] = useState<GoalContribution[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [fundGoal, setFundGoal] = useState<Goal | null>(null);
  const [rules, setRules] = useState<SavingRule[]>([]);
  const [ruleGoal, setRuleGoal] = useState<Goal | null>(null);

  const refresh = useCallback(async () => {
    const [g, c, w, r] = await Promise.all([
      goalRepo.list(),
      goalRepo.listContributions(),
      walletRepo.listActive(),
      savingsRepo.list(),
    ]);
    setGoals(g);
    setContributions(c);
    setWallets(w);
    setRules(r);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const rows = useMemo(() => {
    const order = { active: 0, paused: 1, completed: 2 } as const;
    return goals
      .map((goal) => ({ goal, f: calcGoal(goal, contributions) }))
      .sort((a, b) => order[a.goal.status] - order[b.goal.status]);
  }, [goals, contributions]);

  const create = async (input: GoalInput) => {
    await goalRepo.create(input);
    setAddOpen(false);
    await refresh();
  };

  const fund = async (amount: number, date: string, walletId: string | null) => {
    if (!fundGoal) return;
    await goalRepo.addContribution(fundGoal.id, amount, date, walletId);
    setFundGoal(null);
    await refresh();
  };

  const saveRule = async (percent: number) => {
    if (!ruleGoal) return;
    await savingsRepo.setRule(ruleGoal.id, percent);
    setRuleGoal(null);
    await refresh();
  };

  const togglePause = async (g: Goal) => {
    await goalRepo.setPaused(g.id, g.status === "active");
    await refresh();
  };

  const remove = async (id: string) => {
    if (!window.confirm("Удалить цель вместе со взносами?")) return;
    await goalRepo.remove(id);
    await refresh();
  };

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-40 pt-6">
      <h1 className="mb-4 text-2xl font-bold">Цели</h1>

      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Целей пока нет. Нажми «+», например «Ноутбук» или «Поездка».
        </p>
      )}

      <div className="space-y-3">
        {rows.map(({ goal, f }) => {
          const done = goal.status === "completed";
          const paused = goal.status === "paused";
          return (
            <Card key={goal.id} className={`p-4 ${paused ? "opacity-70" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{goal.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {done ? "Достигнута" : paused ? "На паузе" : "В процессе"}
                    {goal.target_date && ` · до ${formatDate(goal.target_date)}`}
                  </p>
                </div>
                <p className="text-lg font-bold text-primary">{f.percent}%</p>
              </div>

              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full ${done ? "bg-green-500" : "bg-primary"}`}
                  style={{ width: `${f.percent}%` }}
                />
              </div>

              <p className="mt-2 text-sm">
                {formatMoney(goal.current_amount)} из{" "}
                {formatMoney(goal.target_amount)}
              </p>

              <p className="mt-1 text-xs text-muted-foreground">
                {forecastText(f)}
              </p>
              {f.neededPerMonth !== null && (
                <p className="text-xs text-muted-foreground">
                  Чтобы успеть к дате: {formatMoney(Math.ceil(f.neededPerMonth))}{" "}
                  в месяц
                </p>
              )}

              {!done && (
                <button
                  type="button"
                  onClick={() => setRuleGoal(goal)}
                  className="mt-2 text-xs font-medium text-primary"
                >
                  {rules.find((r) => r.goal_id === goal.id)
                    ? `С каждого дохода откладывается ${rules.find((r) => r.goal_id === goal.id)?.percent}% (изменить)`
                    : "Откладывать % с доходов"}
                </button>
              )}

              <div className="mt-3 flex gap-2">
                {!done && (
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => setFundGoal(goal)}
                    disabled={paused}
                  >
                    Пополнить цель
                  </Button>
                )}
                {!done && (
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={paused ? "Возобновить" : "Пауза"}
                    onClick={() => void togglePause(goal)}
                  >
                    {paused ? (
                      <Play className="h-4 w-4" />
                    ) : (
                      <Pause className="h-4 w-4" />
                    )}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  aria-label="Удалить цель"
                  onClick={() => void remove(goal.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <Button
        size="icon"
        aria-label="Добавить цель"
        onClick={() => setAddOpen(true)}
        className="fixed bottom-24 right-6 h-14 w-14 rounded-full shadow-lg"
      >
        <Plus className="h-7 w-7" />
      </Button>

      <BottomSheet open={addOpen} onClose={() => setAddOpen(false)} title="Новая цель">
        <GoalForm onSubmit={create} />
      </BottomSheet>

      <BottomSheet
        open={fundGoal !== null}
        onClose={() => setFundGoal(null)}
        title="Пополнить цель"
      >
        {fundGoal && (
          <GoalContributionForm goal={fundGoal} wallets={wallets} onSubmit={fund} />
        )}
      </BottomSheet>

      <BottomSheet
        open={ruleGoal !== null}
        onClose={() => setRuleGoal(null)}
        title="Откладывать с доходов"
      >
        {ruleGoal && (
          <SavingRuleForm
            key={ruleGoal.id}
            goalName={ruleGoal.name}
            current={rules.find((r) => r.goal_id === ruleGoal.id)?.percent ?? 0}
            max={
              100 -
              rules
                .filter((r) => r.goal_id !== ruleGoal.id)
                .reduce((s, r) => s + r.percent, 0)
            }
            onSubmit={saveRule}
          />
        )}
      </BottomSheet>
    </main>
  );
}