"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Check, Plus, Trash2 } from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { DebtsSummary } from "@/components/debts-summary";
import { TransactionForm } from "@/components/transaction-form";
import { WalletForm } from "@/components/wallet-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  calcBudget,
  levelMessage,
  statusFrom,
  type BudgetInfo,
} from "@/lib/budgets-calc";
import {
  budgetRepo,
  categoryRepo,
  transactionRepo,
  walletRepo,
} from "@/lib/data";
import type { TransactionInput } from "@/lib/data/transactions";
import type { WalletInput } from "@/lib/data/wallets";
import { formatDate, formatMoney } from "@/lib/format";
import { WALLET_ICONS } from "@/lib/icons";
import type { Budget, Category, Transaction, Wallet } from "@/lib/types";

export default function CabinetPage() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [walletSheet, setWalletSheet] = useState(false);
  const [txSheet, setTxSheet] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [w, c, t, b] = await Promise.all([
        walletRepo.list(),
        categoryRepo.list(),
        transactionRepo.list(),
        budgetRepo.list(),
      ]);
      setWallets(w);
      setCategories(c);
      setTransactions(t);
      setBudgets(b);
      setError(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const walletById = useMemo(
    () => new Map(wallets.map((w) => [w.id, w])),
    [wallets]
  );
  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const budgetInfos = useMemo<BudgetInfo[]>(
    () =>
      budgets
        .filter((b) => b.is_active)
        .map((b) => ({
          category_id: b.category_id,
          limit: b.limit_amount,
          spent: calcBudget(b, transactions).spent,
        })),
    [budgets, transactions]
  );

  const alerts = budgetInfos
    .map((info) => ({
      key: info.category_id,
      name: categoryById.get(info.category_id)?.name ?? "Категория",
      status: statusFrom(info.spent, info.limit),
    }))
    .filter((a) => a.status.level !== "ok");

  const total = wallets.reduce((sum, w) => sum + w.balance, 0);
  const planned = transactions.filter((t) => t.status === "planned");
  const recent = transactions.filter((t) => t.status === "actual").slice(0, 10);
  const plannedExpenses = planned
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  const createWallet = async (input: WalletInput) => {
    await walletRepo.create(input);
    setWalletSheet(false);
    await refresh();
  };

  const createTransaction = async (input: TransactionInput) => {
    let warning: string | null = null;
    if (input.type === "expense" && input.status === "actual" && input.category_id) {
      const info = budgetInfos.find((b) => b.category_id === input.category_id);
      if (info) {
        const st = statusFrom(info.spent + input.amount, info.limit);
        if (st.level !== "ok") {
          const name = categoryById.get(input.category_id)?.name ?? "категории";
          warning = `${levelMessage(st.level)} (${name}: ${st.percent}%)`;
        }
      }
    }
    await transactionRepo.create(input);
    setTxSheet(false);
    setNotice(warning);
    await refresh();
  };

  const markDone = async (id: string) => {
    await transactionRepo.markDone(id);
    await refresh();
  };

  const removeTx = async (id: string) => {
    if (!window.confirm("Удалить операцию?")) return;
    await transactionRepo.remove(id);
    await refresh();
  };

  const renderTx = (t: Transaction, isPlan: boolean) => {
    const category = t.category_id ? categoryById.get(t.category_id) : undefined;
    const wallet = walletById.get(t.wallet_id);
    const isIncome = t.type === "income";
    const Arrow = isIncome ? ArrowDownLeft : ArrowUpRight;

    return (
      <Card key={t.id} className="flex items-center gap-3 p-3">
        <div
          className={`rounded-full p-2 ${
            isIncome ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
          }`}
        >
          <Arrow className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">
            {t.title ?? category?.name ?? "Без названия"}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {[category?.name, wallet?.name, formatDate(t.actual_date ?? t.planned_date)]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="text-right">
          <p
            className={`font-semibold ${
              isIncome ? "text-green-600" : "text-red-600"
            }`}
          >
            {isIncome ? "+" : "−"}
            {formatMoney(t.amount)}
          </p>
          <div className="mt-1 flex justify-end gap-1">
            {isPlan && (
              <button
                type="button"
                aria-label="Выполнено"
                onClick={() => void markDone(t.id)}
                className="rounded-md bg-green-600 p-1.5 text-white"
              >
                <Check className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              aria-label="Удалить"
              onClick={() => void removeTx(t.id)}
              className="rounded-md bg-muted p-1.5"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Card>
    );
  };

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-40 pt-6">
      <header className="mb-6">
        <p className="text-sm text-muted-foreground">Общий баланс</p>
        <h1 className="text-3xl font-bold tracking-tight">{formatMoney(total)}</h1>
        {plannedExpenses > 0 && (
          <p className="mt-1 text-sm text-muted-foreground">
            В плане расходов: {formatMoney(plannedExpenses)}
          </p>
        )}
      </header>

      <DebtsSummary />

      {notice && (
        <div className="mb-4 flex items-start justify-between gap-2 rounded-xl bg-yellow-50 p-3 text-sm text-yellow-800">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Закрыть">
            ✕
          </button>
        </div>
      )}

      {alerts.length > 0 && (
        <section className="mb-6 space-y-2">
          {alerts.map((a) => (
            <div
              key={a.key}
              className={`rounded-xl p-3 text-sm ${
                a.status.level === "over"
                  ? "bg-red-50 text-red-700"
                  : "bg-yellow-50 text-yellow-800"
              }`}
            >
              <b>{a.name}:</b> {levelMessage(a.status.level)} ({a.status.percent}%)
            </div>
          ))}
        </section>
      )}

      {error && <p className="mb-4 text-sm text-red-500">Ошибка: {error}</p>}

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold">Конверты</h2>
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {wallets.map((wallet) => {
              const Icon = WALLET_ICONS[wallet.icon] ?? WALLET_ICONS.wallet;
              return (
                <Card
                  key={wallet.id}
                  className="flex items-center justify-between border-0 p-4 text-white shadow-md"
                  style={{ backgroundColor: wallet.color }}
                >
                  <div className="flex items-center gap-3">
                    <div className="rounded-full bg-white/20 p-2.5">
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="text-base font-medium">{wallet.name}</span>
                  </div>
                  <span className="text-lg font-bold">
                    {formatMoney(wallet.balance)}
                  </span>
                </Card>
              );
            })}
            <button
              type="button"
              onClick={() => setWalletSheet(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed p-4 text-muted-foreground"
            >
              <Plus className="h-5 w-5" /> Новый конверт
            </button>
          </div>
        )}
      </section>

      {planned.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold">План</h2>
          <div className="space-y-2">{planned.map((t) => renderTx(t, true))}</div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold">Последние операции</h2>
        {recent.length === 0 && !loading ? (
          <p className="text-sm text-muted-foreground">
            Пока пусто. Нажми «+» и добавь первую трату.
          </p>
        ) : (
          <div className="space-y-2">{recent.map((t) => renderTx(t, false))}</div>
        )}
      </section>

      <Button
        size="icon"
        aria-label="Добавить транзакцию"
        onClick={() => setTxSheet(true)}
        disabled={wallets.length === 0}
        className="fixed bottom-24 right-6 h-14 w-14 rounded-full shadow-lg"
      >
        <Plus className="h-7 w-7" />
      </Button>

      <BottomSheet
        open={walletSheet}
        onClose={() => setWalletSheet(false)}
        title="Новый конверт"
      >
        <WalletForm onSubmit={createWallet} />
      </BottomSheet>

      <BottomSheet
        open={txSheet}
        onClose={() => setTxSheet(false)}
        title="Новая операция"
      >
        <TransactionForm
          wallets={wallets}
          categories={categories}
          budgets={budgetInfos}
          onSubmit={createTransaction}
        />
      </BottomSheet>
    </main>
  );
}