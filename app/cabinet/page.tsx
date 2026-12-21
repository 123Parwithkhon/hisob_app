"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Plus,
  Trash2,
} from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { DebtsSummary } from "@/components/debts-summary";
import { TransactionForm } from "@/components/transaction-form";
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
  transferRepo,
  walletRepo,
} from "@/lib/data";
import type { TransactionInput } from "@/lib/data/transactions";
import { formatDate, maskMoney } from "@/lib/format";
import { useHideAmounts } from "@/lib/use-hide";
import { groupWallets, splitTotals } from "@/lib/wallet-kinds";
import type {
  Budget,
  Category,
  Transaction,
  Transfer,
  Wallet,
} from "@/lib/types";

type FeedItem =
  | { kind: "tx"; sort: string; tx: Transaction }
  | { kind: "transfer"; sort: string; tr: Transfer };

export default function CabinetPage() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [txSheet, setTxSheet] = useState(false);
  const [hidden, toggleHidden] = useHideAmounts();

  const refresh = useCallback(async () => {
    try {
      const [w, c, t, b, tr] = await Promise.all([
        walletRepo.list(),
        categoryRepo.list(),
        transactionRepo.list(),
        budgetRepo.list(),
        transferRepo.list(),
      ]);
      setWallets(w);
      setCategories(c);
      setTransactions(t);
      setBudgets(b);
      setTransfers(tr);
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
  const activeWallets = useMemo(
    () => wallets.filter((w) => !w.archived),
    [wallets]
  );
  const groups = useMemo(() => groupWallets(wallets), [wallets]);
  const totals = useMemo(() => splitTotals(wallets), [wallets]);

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

  const planned = transactions.filter((t) => t.status === "planned");
  const plannedExpenses = planned
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  const feed = useMemo<FeedItem[]>(() => {
    const items: FeedItem[] = [
      ...transactions
        .filter((t) => t.status === "actual")
        .map((tx) => ({
          kind: "tx" as const,
          sort: `${tx.actual_date ?? ""}|${tx.created_at}`,
          tx,
        })),
      ...transfers.map((tr) => ({
        kind: "transfer" as const,
        sort: `${tr.transfer_date}|${tr.created_at}`,
        tr,
      })),
    ];
    return items.sort((a, b) => b.sort.localeCompare(a.sort)).slice(0, 15);
  }, [transactions, transfers]);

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

  const removeTransfer = async (id: string) => {
    if (!window.confirm("Удалить перевод? Балансы вернутся как были.")) return;
    await transferRepo.remove(id);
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
            {maskMoney(t.amount, hidden)}
          </p>
          <div className="mt-1 flex justify-end gap-1.5">
            {isPlan && (
              <button
                type="button"
                aria-label="Выполнено"
                onClick={() => void markDone(t.id)}
                className="rounded-md bg-green-600 p-2 text-white"
              >
                <Check className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              aria-label="Удалить"
              onClick={() => void removeTx(t.id)}
              className="rounded-md bg-muted p-2"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Card>
    );
  };

  const renderTransfer = (tr: Transfer) => (
    <Card key={tr.id} className="flex items-center gap-3 p-3">
      <div className="rounded-full bg-blue-100 p-2 text-blue-700">
        <ArrowLeftRight className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">Перевод</p>
        <p className="truncate text-xs text-muted-foreground">
          {[
            `${walletById.get(tr.from_wallet_id)?.name ?? "?"} → ${
              walletById.get(tr.to_wallet_id)?.name ?? "?"
            }`,
            formatDate(tr.transfer_date),
            tr.note,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <div className="text-right">
        <p className="font-semibold text-blue-600">
          {maskMoney(tr.amount, hidden)}
        </p>
        <div className="mt-1 flex justify-end">
          <button
            type="button"
            aria-label="Удалить перевод"
            onClick={() => void removeTransfer(tr.id)}
            className="rounded-md bg-muted p-2"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </Card>
  );

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-40 pt-6">
      <header className="mb-6 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">Общий баланс</p>
          <h1 className="truncate text-3xl font-bold tracking-tight">
            {maskMoney(totals.included, hidden)}
          </h1>
          {totals.excluded !== 0 && (
            <p className="mt-1 text-sm text-muted-foreground">
              Вне общего баланса: {maskMoney(totals.excluded, hidden)}
            </p>
          )}
          {plannedExpenses > 0 && (
            <p className="mt-1 text-sm text-muted-foreground">
              В плане расходов: {maskMoney(plannedExpenses, hidden)}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={toggleHidden}
          aria-label={hidden ? "Показать суммы" : "Скрыть суммы"}
          className="shrink-0 rounded-full border p-2.5"
        >
          {hidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </header>

      <DebtsSummary hidden={hidden} />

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
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Счета</h2>
          <Link
            href="/cabinet/wallets"
            className="flex items-center text-sm font-medium text-primary"
          >
            Все счета <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        {loading ? (
          <div className="grid grid-cols-2 gap-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : groups.length === 0 ? (
          <Link
            href="/cabinet/wallets"
            className="block rounded-xl border-2 border-dashed p-4 text-center text-sm text-muted-foreground"
          >
            Добавь первый счёт
          </Link>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {groups.map((g) => (
              <Link
                key={g.kind}
                href="/cabinet/wallets"
                className="rounded-xl border p-3 active:bg-muted"
              >
                <p className="text-xs text-muted-foreground">{g.label}</p>
                <p className="truncate text-lg font-bold">
                  {maskMoney(g.total, hidden)}
                </p>
                <p className="text-xs text-muted-foreground">
                  счетов: {g.items.length}
                </p>
              </Link>
            ))}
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
        {feed.length === 0 && !loading ? (
          <p className="text-sm text-muted-foreground">
            Пока пусто. Нажми «+» и добавь первую трату.
          </p>
        ) : (
          <div className="space-y-2">
            {feed.map((item) =>
              item.kind === "tx"
                ? renderTx(item.tx, false)
                : renderTransfer(item.tr)
            )}
          </div>
        )}
      </section>

      <Button
        size="icon"
        aria-label="Добавить транзакцию"
        onClick={() => setTxSheet(true)}
        disabled={activeWallets.length === 0}
        className="fixed bottom-24 right-6 h-14 w-14 rounded-full shadow-lg"
      >
        <Plus className="h-7 w-7" />
      </Button>

      <BottomSheet
        open={txSheet}
        onClose={() => setTxSheet(false)}
        title="Новая операция"
      >
        <TransactionForm
          wallets={activeWallets}
          categories={categories}
          budgets={budgetInfos}
          onSubmit={createTransaction}
        />
      </BottomSheet>
    </main>
  );
}