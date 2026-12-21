"use client";

import { useMemo, useState } from "react";
import { Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/toggle";
import {
  levelMessage,
  levelTextClass,
  statusFrom,
  type BudgetInfo,
} from "@/lib/budgets-calc";
import { today } from "@/lib/data/store";
import type { TransactionInput } from "@/lib/data/transactions";
import { formatMoney } from "@/lib/format";
import { useSpeech } from "@/lib/use-speech";
import { parseVoice } from "@/lib/voice-parse";
import type {
  Category,
  Transaction,
  TxStatus,
  TxType,
  Wallet,
} from "@/lib/types";

interface Props {
  wallets: Wallet[];
  categories: Category[];
  budgets: BudgetInfo[];
  initial?: Transaction;
  onSubmit: (input: TransactionInput) => Promise<void>;
}

export function TransactionForm({
  wallets,
  categories,
  budgets,
  initial,
  onSubmit,
}: Props) {
  const [type, setType] = useState<TxType>(initial?.type ?? "expense");
  const [status, setStatus] = useState<TxStatus>(initial?.status ?? "actual");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [walletId, setWalletId] = useState(
    initial?.wallet_id ?? wallets[0]?.id ?? ""
  );
  const [categoryId, setCategoryId] = useState<string | null>(
    initial?.category_id ?? null
  );
  const [title, setTitle] = useState(initial?.title ?? "");
  const [date, setDate] = useState(
    initial?.actual_date ?? initial?.planned_date ?? today()
  );
  const [saving, setSaving] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);

  const speech = useSpeech();

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  const value = Number(amount.replace(",", ".").replace(/\s/g, ""));
  const valid = value > 0 && walletId !== "";

  const budgetHint = useMemo(() => {
    if (type !== "expense" || status !== "actual" || !categoryId || !(value > 0)) {
      return null;
    }
    const info = budgets.find((b) => b.category_id === categoryId);
    if (!info) return null;
    // при редактировании старая сумма уже входит в «потрачено»
    const already =
      initial &&
      initial.status === "actual" &&
      initial.type === "expense" &&
      initial.category_id === categoryId
        ? initial.amount
        : 0;
    return statusFrom(info.spent - already + value, info.limit);
  }, [type, status, categoryId, value, budgets, initial]);

  const changeType = (t: TxType) => {
    setType(t);
    setCategoryId(null);
  };

  const applyVoice = (text: string) => {
    const r = parseVoice(text, wallets, categories);
    if (r.amount !== null) setAmount(String(r.amount));
    setType(r.type);
    setStatus(r.status);
    setCategoryId(r.categoryId);
    if (r.walletId) setWalletId(r.walletId);
    if (r.title) setTitle(r.title);

    const missing: string[] = [];
    if (r.amount === null) missing.push("сумму");
    if (!r.categoryId) missing.push("категорию");
    if (!r.walletId) missing.push("счёт");
    setVoiceNote(
      missing.length > 0
        ? `Распознано: «${r.heard}». Не нашёл ${missing.join(", ")}, выбери вручную.`
        : `Распознано: «${r.heard}»`
    );
  };

  const toggleMic = () => {
    if (speech.listening) {
      speech.stop();
      return;
    }
    setVoiceNote(null);
    speech.start(applyVoice);
  };

  const submit = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      await onSubmit({
        wallet_id: walletId,
        category_id: categoryId,
        amount: value,
        type,
        status,
        date,
        title,
      });
    } finally {
      setSaving(false);
    }
  };

  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-2 text-sm ${
      active ? "border-foreground bg-foreground text-background" : ""
    }`;

  return (
    <div className="space-y-4">
      <Toggle<TxType>
        value={type}
        onChange={changeType}
        options={[
          { value: "expense", label: "Расход" },
          { value: "income", label: "Доход" },
        ]}
      />
      <Toggle<TxStatus>
        value={status}
        onChange={setStatus}
        options={[
          { value: "actual", label: "Факт" },
          { value: "planned", label: "План" },
        ]}
      />

      <div className="flex items-center gap-2">
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0"
          inputMode="decimal"
          autoFocus={!initial}
          className="min-w-0 flex-1 rounded-lg border bg-background px-3 py-4 text-center text-3xl font-bold"
        />
        {speech.supported && (
          <button
            type="button"
            onClick={toggleMic}
            aria-label={speech.listening ? "Остановить запись" : "Голосовой ввод"}
            className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-white ${
              speech.listening ? "animate-pulse bg-red-500" : "bg-primary"
            }`}
          >
            {speech.listening ? (
              <Square className="h-6 w-6" />
            ) : (
              <Mic className="h-7 w-7" />
            )}
          </button>
        )}
      </div>

      {speech.listening && (
        <p className="text-center text-sm text-muted-foreground">
          Слушаю… скажи, например: «400 еда ойлик»
        </p>
      )}
      {speech.error && <p className="text-sm text-red-500">{speech.error}</p>}
      {voiceNote && (
        <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
          {voiceNote}
        </p>
      )}

      <div>
        <p className="mb-2 text-sm text-muted-foreground">Категория</p>
        <div className="flex flex-wrap gap-2">
          {visibleCategories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryId(categoryId === c.id ? null : c.id)}
              className={chip(categoryId === c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {budgetHint && (
        <p
          className={`rounded-lg bg-muted p-3 text-sm ${levelTextClass(
            budgetHint.level
          )}`}
        >
          {levelMessage(budgetHint.level)}: после этой траты{" "}
          {formatMoney(budgetHint.spent)} из {formatMoney(budgetHint.limit)} (
          {budgetHint.percent}%)
        </p>
      )}

      <div>
        <p className="mb-2 text-sm text-muted-foreground">Счёт</p>
        <div className="flex flex-wrap gap-2">
          {wallets.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => setWalletId(w.id)}
              className={chip(walletId === w.id)}
            >
              {w.name}
            </button>
          ))}
        </div>
      </div>

      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Заметка (необязательно)"
        className="w-full rounded-lg border bg-background px-3 py-3 text-base"
      />

      <div>
        <p className="mb-1 text-sm text-muted-foreground">
          {status === "planned" ? "Когда нужно заплатить" : "Дата"}
        </p>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full rounded-lg border bg-background px-3 py-3 text-base"
        />
      </div>

      <Button
        className="h-12 w-full text-base"
        onClick={() => void submit()}
        disabled={!valid || saving}
      >
        {initial
          ? "Сохранить изменения"
          : status === "planned"
            ? "Добавить в план"
            : "Сохранить"}
      </Button>
    </div>
  );
}