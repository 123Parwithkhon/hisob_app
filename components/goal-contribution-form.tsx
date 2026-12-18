"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { today } from "@/lib/data/store";
import { formatMoney } from "@/lib/format";
import type { Goal, Wallet } from "@/lib/types";

interface Props {
  goal: Goal;
  wallets: Wallet[];
  onSubmit: (amount: number, date: string, walletId: string | null) => Promise<void>;
}

export function GoalContributionForm({ goal, wallets, onSubmit }: Props) {
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today());
  const [walletId, setWalletId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const value = Number(amount.replace(",", "."));
  const valid = value > 0;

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
        {goal.name}. Накоплено {formatMoney(goal.current_amount)} из{" "}
        {formatMoney(goal.target_amount)}
      </p>

      <input
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="0"
        inputMode="decimal"
        autoFocus
        className="w-full rounded-lg border bg-background px-3 py-4 text-center text-3xl font-bold"
      />

      <div>
        <p className="mb-1 text-sm text-muted-foreground">Дата</p>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full rounded-lg border bg-background px-3 py-3 text-base"
        />
      </div>

      <div>
        <p className="mb-2 text-sm text-muted-foreground">Списать с конверта</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setWalletId(null)}
            className={chip(walletId === null)}
          >
            Не списывать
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
        Пополнить цель
      </Button>
    </div>
  );
}