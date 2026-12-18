"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { today } from "@/lib/data/store";
import { formatMoney } from "@/lib/format";
import type { Debt, Wallet } from "@/lib/types";

interface Props {
  debt: Debt;
  remaining: number;
  wallets: Wallet[];
  onSubmit: (amount: number, date: string, walletId: string | null) => Promise<void>;
}

const field = "w-full rounded-lg border bg-background px-3 py-3 text-base";

export function DebtPaymentForm({ debt, remaining, wallets, onSubmit }: Props) {
  const [amount, setAmount] = useState(String(remaining));
  const [date, setDate] = useState(today());
  const [walletId, setWalletId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const value = Number(amount.replace(",", "."));
  const valid = value > 0;
  const iOwe = debt.type === "i_owe";

  const chip = (active: boolean) =>
    `rounded-full border px-3.5 py-1.5 text-sm ${
      active ? "border-foreground bg-foreground text-background" : ""
    }`;

  const submit = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      await onSubmit(value, date, walletId);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {debt.counterparty_name}. Осталось: {formatMoney(remaining)}
      </p>

      <input
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        inputMode="decimal"
        autoFocus
        className="w-full rounded-lg border bg-background px-3 py-4 text-center text-3xl font-bold"
      />

      <div>
        <p className="mb-1 text-sm text-muted-foreground">Дата платежа</p>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={field}
        />
      </div>

      <div>
        <p className="mb-2 text-sm text-muted-foreground">
          {iOwe ? "Заплатил из конверта" : "Деньги пришли в конверт"}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setWalletId(null)}
            className={chip(walletId === null)}
          >
            Не учитывать в балансе
          </button>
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

      <Button
        className="h-12 w-full text-base"
        onClick={() => void submit()}
        disabled={!valid || saving}
      >
        Добавить платёж
      </Button>
    </div>
  );
}