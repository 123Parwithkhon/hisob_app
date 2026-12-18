"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { WALLET_COLORS, WALLET_ICONS } from "@/lib/icons";
import type { WalletInput } from "@/lib/data/wallets";

interface Props {
  onSubmit: (input: WalletInput) => Promise<void>;
}

export function WalletForm({ onSubmit }: Props) {
  const [name, setName] = useState("");
  const [balance, setBalance] = useState("");
  const [color, setColor] = useState(WALLET_COLORS[0]);
  const [icon, setIcon] = useState("wallet");
  const [saving, setSaving] = useState(false);

  const parsed = Number(balance.replace(",", ".")) || 0;

  const submit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSubmit({ name: name.trim(), color, icon, balance: parsed });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Название (например, Ойлик)"
        className="w-full rounded-lg border bg-background px-3 py-3 text-base"
        autoFocus
      />

      <input
        value={balance}
        onChange={(e) => setBalance(e.target.value)}
        placeholder="Начальный баланс"
        inputMode="decimal"
        className="w-full rounded-lg border bg-background px-3 py-3 text-base"
      />

      <div>
        <p className="mb-2 text-sm text-muted-foreground">Цвет</p>
        <div className="flex flex-wrap gap-3">
          {WALLET_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              onClick={() => setColor(c)}
              className={`h-9 w-9 rounded-full ${
                color === c ? "ring-2 ring-offset-2 ring-foreground" : ""
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm text-muted-foreground">Иконка</p>
        <div className="flex flex-wrap gap-2">
          {Object.entries(WALLET_ICONS).map(([key, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setIcon(key)}
              className={`rounded-lg border p-2.5 ${
                icon === key ? "border-foreground bg-muted" : ""
              }`}
            >
              <Icon className="h-5 w-5" />
            </button>
          ))}
        </div>
      </div>

      <Button
        className="h-12 w-full text-base"
        onClick={() => void submit()}
        disabled={!name.trim() || saving}
      >
        Создать конверт
      </Button>
    </div>
  );
}