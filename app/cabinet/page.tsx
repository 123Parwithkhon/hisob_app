"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Plus,
  TrendingUp,
} from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { MonthSummary } from "@/components/month-summary";
import { DebtsSummary } from "@/components/debts-summary";
import { TransferRow, TxRow } from "@/components/operation-rows";
import { TransactionForm } from "@/components/transaction-form";
import { UndoToast } from "@/components/undo-toast";
import { SafeToSpendCard } from "@/components/safe-to-spend-card";
import { safeToSpend } from "@/lib/safe-to-spend";
import { UpcomingBlock } from "@/components/upcoming-block";
import { Button } from "@/components/ui/button";
import { levelMessage, statusFrom, toBudgetInfos } from "@/lib/budgets-calc";
import {
  budgetRepo,
  categoryRepo,
  debtRepo,
  recurringRepo,
  transactionRepo,
  transferRepo,
  walletRepo,
} from "@/lib/data";
import { useUrlAction } from "@/lib/use-url-action";
import type { TransactionInput } from "@/lib/data/transactions";
import { maskMoney } from "@/lib/format";
import { useHideAmounts } from "@/lib/use-hide";
import { useUndo } from "@/lib/use-undo";
import { today } from "@/lib/data/store";
import { addDays, forecastMonthEnd, txDate } from "@/lib/recurring-calc";
import { groupWallets, splitTotals } from "@/lib/wallet-kinds";
import type {
  Budget,
  Category,
  Debt,
  DebtPayment,
  Recurring,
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
  const [rules, setRules] = useState<Recurring[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [payments, setPayments] = useState<DebtPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [txSheet, setTxSheet] = useState(false);
  const [editTx, setEditTx] = useState<Transaction | null>(null);
  const [hidden, toggleHidden] = useHideAmounts();
  const undo = useUndo();

  const refresh = useCallback(async () => {
    try {
      const [w, c, t, b, tr, r, d, p] = await Promise.all([
        walletRepo.list(),
        categoryRepo.list(),
        transactionRepo.list(),
        budgetRepo.list(),
        transferRepo.list(),
        recurringRepo.list(),
        debtRepo.list(),
        debtRepo.listPayments(),
      ]);
      setWallets(w);
      setCategories(c);
      setTransactions(t);
      setBudgets(b);
      setTransfers(tr);
      setRules(r);
      setDebts(d);
      setPayments(p);
      setError(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onGenerated = () => void refresh();
    window.addEventListener("hisob:generated", onGenerated);
    return () => window.removeEventListener("hisob:generated", onGenerated);
  }, [refresh]);
  const openExpense = useCallback(() => setTxSheet(true), []);
  useUrlAction("expense", wallets.length > 0, openExpense);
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
  const budgetInfos = useMemo(
    () => toBudgetInfos(budgets, transactions),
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

  const weekEnd = addDays(today(), 7);
  const byDate = (a: Transaction, b: Transaction) => txDate(a).localeCompare(txDate(b));
  const soonPlanned = planned.filter((t) => txDate(t) <= weekEnd).sort(byDate);
  const laterPlanned = planned.filter((t) => txDate(t) > weekEnd).sort(byDate);
  const forecast = forecastMonthEnd(wallets, planned, rules);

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

  const formWallets = editTx
    ? wallets.filter((w) => !w.archived || w.id === editTx.wallet_id)
    : activeWallets;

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

  const saveEdit = async (input: TransactionInput) => {
    if (!editTx) return;
    await transactionRepo.update(editTx.id, input);
    setEditTx(null);
    await refresh();
  };

  const markDone = async (id: string) => {
    await transactionRepo.markDone(id);
    await refresh();
  };

  const removeTx = async (tx: Transaction) => {
    await transactionRepo.remove(tx.id);
    undo.show({
      message: "Операция удалена",
      undo: async () => {
        await transactionRepo.restore(tx);
        await refresh();
      },
    });
    await refresh();
  };

  const removeTransfer = async (tr: Transfer) => {
    await transferRepo.remove(tr.id);
    undo.show({
      message: "Перевод удалён",
      undo: async () => {
        await transferRepo.restore(tr);
        await refresh();
      },
    });
    await refresh();
  };

  const row = (t: Transaction) => (
    <TxRow
      key={t.id}
      tx={t}
      category={t.category_id ? categoryById.get(t.category_id) : undefined}
      wallet={walletById.get(t.wallet_id)}
      hidden={hidden}
      onOpen={setEditTx}
      onDone={markDone}
      onDelete={(x) => void removeTx(x)}
    />
  );

  return (
    <main className="mx-auto min-h-screen w-full max-w-md overflow-x-hidden px-4 pb-40 pt-6">
      <header className="mb-4 flex items-start justify-between gap-3">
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

      <div className="mb-6 grid grid-cols-2 gap-3">
        <Link
          href="/cabinet/history"
          className="flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-medium active:bg-muted"
        >
          <Clock className="h-4 w-4" /> История
        </Link>
        <Link
          href="/cabinet/reports"
          className="flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-medium active:bg-muted"
        >
          <TrendingUp className="h-4 w-4" /> Отчёты
        </Link>
      </div>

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
      {!loading && (
        <SafeToSpendCard
          data={safeToSpend(wallets, transactions, rules, debts, payments, today())}
          hidden={hidden}
        />
      )}
      <MonthSummary hidden={hidden} version={transactions} />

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

      {!loading && (
        <UpcomingBlock
          planned={soonPlanned}
          rules={rules}
          debts={debts}
          payments={payments}
          forecast={forecast}
          hidden={hidden}
          renderTx={row}
        />
      )}

      {laterPlanned.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold">Позже в плане</h2>
          <div className="space-y-2">{laterPlanned.map(row)}</div>
        </section>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Последние операции</h2>
          <Link
            href="/cabinet/history"
            className="flex items-center text-sm font-medium text-primary"
          >
            Все <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        {feed.length === 0 && !loading ? (
          <p className="text-sm text-muted-foreground">
            Пока пусто. Нажми «+» и добавь первую трату.
          </p>
        ) : (
          <div className="space-y-2">
            {feed.map((item) =>
              item.kind === "tx" ? (
                row(item.tx)
              ) : (
                <TransferRow
                  key={item.tr.id}
                  transfer={item.tr}
                  from={walletById.get(item.tr.from_wallet_id)}
                  to={walletById.get(item.tr.to_wallet_id)}
                  hidden={hidden}
                  onDelete={(t) => void removeTransfer(t)}
                />
              )
            )}
          </div>
        )}
      </section>

      <Button
        size="icon"
        aria-label="Добавить операцию"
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

      <BottomSheet
        open={editTx !== null}
        onClose={() => setEditTx(null)}
        title="Изменить операцию"
      >
        {editTx && (
          <TransactionForm
            key={editTx.id}
            wallets={formWallets}
            categories={categories}
            budgets={budgetInfos}
            initial={editTx}
            onSubmit={saveEdit}
          />
        )}
      </BottomSheet>

      <UndoToast state={undo.state} onClose={undo.dismiss} />
    </main>
  );
}