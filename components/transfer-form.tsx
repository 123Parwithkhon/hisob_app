"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { today } from "@/lib/data/store";
import { formatMoney } from "@/lib/format";
import type { Wallet } from "@/lib/types";

interface Props {
  wallets: Wallet[];
  fromId?: string;
  onSubmit: (
    from: string,
    to: string,
    amount: number,
    date: string,
    note: string
  ) => Promise<void>;
}

const field = "w-full rounded-lg border bg-background px-3 py-3 text-base";

const label = (w: Wallet): string =>
  `${w.name}${w.last4 ? ` ••${w.last4}` : ""} · ${formatMoney(w.balance)}`;

export function TransferForm({ wallets, fromId, onSubmit }: Props) {
  const initialFrom = fromId ?? wallets[0]?.id ?? "";
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(
    wallets.find((w) => w.id !== initialFrom)?.id ?? ""
  );
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today());
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  if (wallets.length < 2) {
    return (
      <p className="text-sm text-muted-foreground">
        Для перевода нужно минимум два активных счёта.
      </p>
    );
  }

  const value = Number(amount.replace(",", ".").replace(/\s/g, ""));
  const valid = value > 0 && from !== "" && to !== "" && from !== to;
  const fromWallet = wallets.find((w) => w.id === from);
  const overdraft = fromWallet !== undefined && value > fromWallet.balance;

  const changeFrom = (id: string) => {
    setFrom(id);
    if (id === to) setTo(wallets.find((w) => w.id !== id)?.id ?? "");
  };

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  const submit = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      await onSubmit(from, to, value, date, note);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-1 text-sm text-muted-foreground">Откуда</p>
        <select
          value={from}
          onChange={(e) => changeFrom(e.target.value)}
          className={field}
        >
          {wallets.map((w) => (
            <option key={w.id} value={w.id}>
              {label(w)}
            </option>
          ))}
        </select>
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={swap}
          className="rounded-full border px-4 py-1.5 text-sm"
        >
          ⇅ Поменять местами
        </button>
      </div>

      <div>
        <p className="mb-1 text-sm text-muted-foreground">Куда</p>
        <select
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className={field}
        >
          {wallets
            .filter((w) => w.id !== from)
            .map((w) => (
              <option key={w.id} value={w.id}>
                {label(w)}
              </option>
            ))}
        </select>
      </div>

      <input
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="0"
        inputMode="decimal"
        className="w-full rounded-lg border bg-background px-3 py-4 text-center text-3xl font-bold"
      />

      {overdraft && (
        <p className="rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800">
          На счёте меньше этой суммы, баланс уйдёт в минус.
        </p>
      )}

      <input
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className={field}
      />

      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Заметка (необязательно)"
        className={field}
      />

      <Button
        className="h-12 w-full text-base"
        onClick={() => void submit()}
        disabled={!valid || saving}
      >
        Перевести
      </Button>
    </div>
  );
}