"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Eye, EyeOff, Search } from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { TransferRow, TxRow } from "@/components/operation-rows";
import { TransactionForm } from "@/components/transaction-form";
import { UndoToast } from "@/components/undo-toast";
import { HistoryTools } from "@/components/history-tools";
import { applyRange, EMPTY_RANGE, inPeriod } from "@/lib/history";
import { OperationExtras } from "@/components/operation-extras";
import { toBudgetInfos } from "@/lib/budgets-calc";
import { withChildren } from "@/lib/category-tree";
import {
  budgetRepo,
  categoryRepo,
  transactionRepo,
  transferRepo,
  walletRepo,
} from "@/lib/data";
import type { TransactionInput } from "@/lib/data/transactions";
import { maskMoney } from "@/lib/format";
import { currentMonth, monthLabel, shiftMonth } from "@/lib/reports-calc";
import { useHideAmounts } from "@/lib/use-hide";
import { useUndo } from "@/lib/use-undo";
import type {
  Budget,
  Category,
  Transaction,
  Transfer,
  Wallet,
} from "@/lib/types";

type TypeFilter = "all" | "expense" | "income" | "transfer" | "planned";

type Entry =
  | { kind: "tx"; date: string; created: string; tx: Transaction }
  | { kind: "transfer"; date: string; created: string; tr: Transfer };

const TYPE_CHIPS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "Все" },
  { value: "expense", label: "Расходы" },
  { value: "income", label: "Доходы" },
  { value: "transfer", label: "Переводы" },
  { value: "planned", label: "План" },
];

function dayLabel(iso: string): string {
  const text = new Date(`${iso}T00:00:00`).toLocaleDateString("ru-RU", {
    weekday: "short",
    day: "numeric",
    month: "long",
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const field = "w-full rounded-lg border bg-background px-3 py-2.5 text-sm";

export default function HistoryPage() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [month, setMonth] = useState(currentMonth());
  const [query, setQuery] = useState("");
  const [type, setType] = useState<TypeFilter>("all");
  const [walletId, setWalletId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [editTx, setEditTx] = useState<Transaction | null>(null);
    const [range, setRange] = useState(EMPTY_RANGE);
  const [hidden, toggleHidden] = useHideAmounts();
  const undo = useUndo();

  const refresh = useCallback(async () => {
    const [w, c, t, tr, b] = await Promise.all([
      walletRepo.list(),
      categoryRepo.list(),
      transactionRepo.list(),
      transferRepo.list(),
      budgetRepo.list(),
    ]);
    setWallets(w);
    setCategories(c);
    setTransactions(t);
    setTransfers(tr);
    setBudgets(b);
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
  const budgetInfos = useMemo(
    () => toBudgetInfos(budgets, transactions),
    [budgets, transactions]
  );

  const entries = useMemo<Entry[]>(() => {
    const q = query.trim().toLowerCase();
    const result: Entry[] = [];

    if (type !== "transfer") {
      for (const tx of transactions) {
        const date = tx.actual_date ?? tx.planned_date ?? "";
        if (!inPeriod(date, range, month)) continue;
        if (type === "planned" && tx.status !== "planned") continue;
        if ((type === "expense" || type === "income") && tx.type !== type) continue;
        if (walletId && tx.wallet_id !== walletId) continue;
        if (categoryId && !withChildren(categories, categoryId).has(tx.category_id ?? "")) continue;
        if (q) {
          const hay = [
            tx.title,
            String(tx.amount),
            tx.note,
            categoryById.get(tx.category_id ?? "")?.name,
            walletById.get(tx.wallet_id)?.name,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) continue;
        }
        result.push({ kind: "tx", date, created: tx.created_at, tx });
      }
    }

    if ((type === "all" || type === "transfer") && !categoryId) {
      for (const tr of transfers) {
        if (!inPeriod(tr.transfer_date, range, month)) continue;
        if (walletId && tr.from_wallet_id !== walletId && tr.to_wallet_id !== walletId) {
          continue;
        }
        if (q) {
          const hay = [
            "перевод",
            tr.note,
            walletById.get(tr.from_wallet_id)?.name,
            walletById.get(tr.to_wallet_id)?.name,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) continue;
        }
        result.push({
          kind: "transfer",
          date: tr.transfer_date,
          created: tr.created_at,
          tr,
        });
      }
    }

    return result.sort((a, b) =>
      `${b.date}|${b.created}`.localeCompare(`${a.date}|${a.created}`)
    );
    }, [
    transactions,
    transfers,
    month,
    range,
    query,
    type,
    walletId,
    categoryId,
    categories,
    categoryById,
    walletById,
  ]);

    const shown = applyRange(entries, range, month);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const e of shown) {
      if (e.kind !== "tx" || e.tx.status !== "actual") continue;
      if (e.tx.type === "income") income += e.tx.amount;
      else expense += e.tx.amount;
    }
    return { income, expense, balance: income - expense };
  }, [shown]);

  const days = useMemo(() => {
    const result: { date: string; items: Entry[] }[] = [];
    for (const e of shown) {
      const last = result[result.length - 1];
      if (last && last.date === e.date) last.items.push(e);
      else result.push({ date: e.date, items: [e] });
    }
    return result;
  }, [shown]);

  const formWallets = editTx
    ? wallets.filter((w) => !w.archived || w.id === editTx.wallet_id)
    : wallets.filter((w) => !w.archived);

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

  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-3.5 py-1.5 text-sm ${
      active ? "border-foreground bg-foreground text-background" : ""
    }`;

  return (
    <main className="mx-auto min-h-screen w-full max-w-md overflow-x-hidden px-4 pb-40 pt-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <Link href="/cabinet" className="text-sm text-muted-foreground">
            ‹ Главная
          </Link>
          <h1 className="text-2xl font-bold">История</h1>
        </div>
        <button
          type="button"
          onClick={toggleHidden}
          aria-label={hidden ? "Показать суммы" : "Скрыть суммы"}
          className="shrink-0 rounded-full border p-2.5"
        >
          {hidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>

      <div className="mb-4 flex items-center justify-between rounded-xl border p-1">
        <button
          type="button"
          aria-label="Предыдущий месяц"
          onClick={() => setMonth(shiftMonth(month, -1))}
          className="rounded-lg p-2.5 active:bg-muted"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setMonth(currentMonth())}
          className="font-semibold"
        >
          {monthLabel(month)}
        </button>
        <button
          type="button"
          aria-label="Следующий месяц"
          onClick={() => setMonth(shiftMonth(month, 1))}
          className="rounded-lg p-2.5 active:bg-muted"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2 text-center">
        <div className="min-w-0 rounded-xl bg-green-50 p-2.5 text-green-700">
          <p className="text-[11px]">Доходы</p>
          <p className="truncate text-sm font-bold">
            {maskMoney(totals.income, hidden)}
          </p>
        </div>
        <div className="min-w-0 rounded-xl bg-red-50 p-2.5 text-red-700">
          <p className="text-[11px]">Расходы</p>
          <p className="truncate text-sm font-bold">
            {maskMoney(totals.expense, hidden)}
          </p>
        </div>
        <div className="min-w-0 rounded-xl bg-muted p-2.5">
          <p className="text-[11px] text-muted-foreground">Итог</p>
          <p className="truncate text-sm font-bold">
            {maskMoney(totals.balance, hidden)}
          </p>
        </div>
      </div>

      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск по названию, заметке, категории"
          className="w-full rounded-lg border bg-background py-2.5 pl-9 pr-3 text-sm"
        />
      </div>

      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {TYPE_CHIPS.map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => setType(c.value)}
            className={chip(type === c.value)}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="mb-5 grid grid-cols-2 gap-2">
        <select
          value={walletId}
          onChange={(e) => setWalletId(e.target.value)}
          className={field}
        >
          <option value="">Все счета</option>
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className={field}
        >
          <option value="">Все категории</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} {c.type === "income" ? "(доход)" : ""}
            </option>
          ))}
        </select>
      </div>
      <HistoryTools
        month={month}
        entries={entries}
        range={range}
        onChange={setRange}
        wallets={walletById}
        categories={categoryById}
      />
      {days.length === 0 && (
        <p className="text-sm text-muted-foreground">
          За этот месяц ничего не найдено.
        </p>
      )}

      <div className="space-y-5">
        {days.map((day) => (
          <section key={day.date}>
            <h2 className="mb-2 text-sm font-semibold text-muted-foreground">
              {dayLabel(day.date)}
            </h2>
            <div className="space-y-2">
              {day.items.map((e) =>
                e.kind === "tx" ? (
                  <TxRow
                    key={e.tx.id}
                    tx={e.tx}
                    category={
                      e.tx.category_id ? categoryById.get(e.tx.category_id) : undefined
                    }
                    wallet={walletById.get(e.tx.wallet_id)}
                    hidden={hidden}
                    onOpen={setEditTx}
                    onDone={markDone}
                    onDelete={(x) => void removeTx(x)}
                  />
                ) : (
                  <TransferRow
                    key={e.tr.id}
                    transfer={e.tr}
                    from={walletById.get(e.tr.from_wallet_id)}
                    to={walletById.get(e.tr.to_wallet_id)}
                    hidden={hidden}
                    onDelete={(t) => void removeTransfer(t)}
                  />
                )
              )}
            </div>
          </section>
        ))}
      </div>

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
                {editTx && (
          <OperationExtras
            key={`extras-${editTx.id}`}
            tx={editTx}
            onDone={() => {
              setEditTx(null);
              void refresh();
            }}
          />
        )}
      </BottomSheet>

      <UndoToast state={undo.state} onClose={undo.dismiss} />
    </main>
  );
}