"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Pause, Play, Plus, Trash2 } from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { RecurringForm } from "@/components/recurring-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { categoryRepo, recurringRepo, walletRepo } from "@/lib/data";
import type { RecurringInput } from "@/lib/data/recurring";
import { formatDate, maskMoney } from "@/lib/format";
import { FREQUENCY_LABELS, nextDate } from "@/lib/recurring-calc";
import type { Category, Recurring, Wallet } from "@/lib/types";
import { useHideAmounts } from "@/lib/use-hide";

export default function RecurringPage() {
  const [rules, setRules] = useState<Recurring[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Recurring | null>(null);
  const [hidden] = useHideAmounts();

  const refresh = useCallback(async () => {
    const [r, w, c] = await Promise.all([
      recurringRepo.list(),
      walletRepo.list(),
      categoryRepo.list(),
    ]);
    setRules(r);
    setWallets(w);
    setCategories(c);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const activeWallets = wallets.filter((w) => !w.archived);

  const save = async (input: RecurringInput) => {
    if (editing) await recurringRepo.update(editing.id, input);
    else await recurringRepo.create(input);
    setAdding(false);
    setEditing(null);
    await refresh();
  };

  const toggle = async (rule: Recurring) => {
    await recurringRepo.setActive(rule.id, !rule.is_active);
    await refresh();
  };

  const remove = async (rule: Recurring) => {
    const ok = window.confirm(
      `Удалить расписание «${rule.title}»? Уже созданные операции останутся.`
    );
    if (!ok) return;
    await recurringRepo.remove(rule.id);
    await refresh();
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-md overflow-x-hidden px-4 pb-40 pt-6">
      <Link
        href="/cabinet/profile"
        className="mb-3 inline-flex items-center text-sm font-medium text-primary"
      >
        <ChevronLeft className="h-4 w-4" /> Профиль
      </Link>
      <h1 className="mb-2 text-2xl font-bold">Повторяющиеся операции</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        В нужный день операция появится в плане. Отметь её выполненной, когда
        деньги придут или уйдут.
      </p>

      <Button
        className="mb-4 h-12 w-full text-base"
        onClick={() => setAdding(true)}
        disabled={activeWallets.length === 0}
      >
        <Plus className="h-5 w-5" /> Добавить расписание
      </Button>

      {!loading && rules.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Расписаний пока нет. Начни с зарплаты или аренды.
        </p>
      )}

      <div className="space-y-2">
        {rules.map((rule) => {
          const wallet = wallets.find((w) => w.id === rule.wallet_id);
          const next = nextDate(rule);
          return (
            <Card key={rule.id} className="flex items-center gap-2 p-3">
              <button
                type="button"
                onClick={() => setEditing(rule)}
                className={`min-w-0 flex-1 text-left ${
                  rule.is_active ? "" : "opacity-50"
                }`}
              >
                <p className="truncate font-medium">{rule.title}</p>
                <p
                  className={`font-semibold ${
                    rule.type === "income" ? "text-green-600" : "text-red-600"
                  }`}
                >
                  {rule.type === "income" ? "+" : "−"}
                  {maskMoney(rule.amount, hidden)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {FREQUENCY_LABELS[rule.frequency]}
                  {wallet ? `, ${wallet.name}` : ""}
                </p>
                <p className="text-xs text-muted-foreground">
                  {!rule.is_active
                    ? "На паузе"
                    : next
                      ? `Следующая: ${formatDate(next)}`
                      : ""}
                </p>
                {wallet?.archived && (
                  <p className="text-xs text-red-600">
                    Счёт в архиве, выбери другой
                  </p>
                )}
              </button>
              <button
                type="button"
                onClick={() => void toggle(rule)}
                aria-label={rule.is_active ? "Пауза" : "Возобновить"}
                className="shrink-0 rounded-md bg-muted p-2.5"
              >
                {rule.is_active ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => void remove(rule)}
                aria-label="Удалить"
                className="shrink-0 rounded-md bg-muted p-2.5"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </Card>
          );
        })}
      </div>

      <BottomSheet
        open={adding || editing !== null}
        onClose={() => {
          setAdding(false);
          setEditing(null);
        }}
        title={editing ? "Изменить расписание" : "Новое расписание"}
      >
        <RecurringForm
          key={editing?.id ?? "new"}
          wallets={activeWallets}
          categories={categories}
          initial={editing ?? undefined}
          onSubmit={save}
        />
      </BottomSheet>
    </main>
  );
}