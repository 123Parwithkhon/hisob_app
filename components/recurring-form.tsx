"use client";

import { useState } from "react";
import { Toggle } from "@/components/toggle";
import { Button } from "@/components/ui/button";
import type { RecurringInput } from "@/lib/data/recurring";
import { today } from "@/lib/data/store";
import { datesBetween, MAX_BACKFILL } from "@/lib/recurring-calc";
import type {
  Category,
  Frequency,
  Recurring,
  TxType,
  Wallet,
} from "@/lib/types";

interface Props {
  wallets: Wallet[];
  categories: Category[];
  initial?: Recurring;
  onSubmit: (input: RecurringInput) => Promise<void>;
}

const chip = (active: boolean): string =>
  `rounded-full border px-3.5 py-2 text-sm ${
    active ? "border-foreground bg-foreground text-background" : ""
  }`;

const field = "w-full rounded-lg border bg-background px-3 py-3 text-base";

export function RecurringForm({
  wallets,
  categories,
  initial,
  onSubmit,
}: Props) {
  const [type, setType] = useState<TxType>(initial?.type ?? "expense");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [frequency, setFrequency] = useState<Frequency>(
    initial?.frequency ?? "monthly"
  );
  const [startDate, setStartDate] = useState(initial?.start_date ?? today());
  const [walletId, setWalletId] = useState(
    wallets.find((w) => w.id === initial?.wallet_id)?.id ?? wallets[0]?.id ?? ""
  );
  const [categoryId, setCategoryId] = useState<string | null>(
    initial?.category_id ?? null
  );
  const [saving, setSaving] = useState(false);

  const value = Number(amount.replace(",", ".").replace(/\s/g, ""));
  const valid =
    value > 0 && title.trim() !== "" && walletId !== "" && startDate !== "";
  const missed =
    !initial && startDate
      ? Math.min(
          datesBetween({ start_date: startDate, frequency }, null, today())
            .length,
          MAX_BACKFILL
        )
      : 0;

  const submit = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      await onSubmit({
        title,
        amount: value,
        type,
        wallet_id: walletId,
        category_id: categoryId,
        frequency,
        start_date: startDate,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Toggle<TxType>
        value={type}
        onChange={(t) => {
          setType(t);
          setCategoryId(null);
        }}
        options={[
          { value: "expense", label: "Расход" },
          { value: "income", label: "Доход" },
        ]}
      />

      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Название: ойлик, аренда, связь"
        className={field}
      />
      <input
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="Сумма"
        inputMode="decimal"
        className={field}
      />

      <Toggle<Frequency>
        value={frequency}
        onChange={setFrequency}
        options={[
          { value: "weekly", label: "Неделя" },
          { value: "monthly", label: "Месяц" },
          { value: "yearly", label: "Год" },
        ]}
      />

      <label className="block">
        <span className="mb-1 block text-sm text-muted-foreground">
          Первая дата (с неё считается день повтора)
        </span>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className={field}
        />
      </label>
      {missed > 0 && (
        <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
          Сразу появится плановых операций: {missed}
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

      <div>
        <p className="mb-2 text-sm text-muted-foreground">Категория</p>
        <div className="flex flex-wrap gap-2">
          {categories
            .filter((c) => c.type === type)
            .map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() =>
                  setCategoryId(categoryId === c.id ? null : c.id)
                }
                className={chip(categoryId === c.id)}
              >
                {c.name}
              </button>
            ))}
        </div>
      </div>

      <Button
        className="h-12 w-full text-base"
        onClick={() => void submit()}
        disabled={!valid || saving}
      >
        {initial ? "Сохранить изменения" : "Добавить расписание"}
      </Button>
    </div>
  );
}