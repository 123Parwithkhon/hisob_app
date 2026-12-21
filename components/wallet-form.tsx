"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { WalletInput } from "@/lib/data/wallets";
import { WALLET_COLORS, WALLET_ICONS } from "@/lib/icons";
import { KIND_LABEL, KIND_ORDER } from "@/lib/wallet-kinds";
import type { Wallet, WalletKind } from "@/lib/types";

interface Props {
  initial?: Wallet;
  onSubmit: (input: WalletInput) => Promise<void>;
}

const field = "w-full rounded-lg border bg-background px-3 py-3 text-base";

export function WalletForm({ initial, onSubmit }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [kind, setKind] = useState<WalletKind>(initial?.kind ?? "card");
  const [last4, setLast4] = useState(initial?.last4 ?? "");
  const [balance, setBalance] = useState("");
  const [color, setColor] = useState(initial?.color ?? WALLET_COLORS[0]);
  const [icon, setIcon] = useState(initial?.icon ?? "wallet");
  const [note, setNote] = useState(initial?.note ?? "");
  const [exclude, setExclude] = useState(initial?.exclude_from_total ?? false);
  const [saving, setSaving] = useState(false);

  const parsed = Number(balance.replace(",", ".").replace(/\s/g, "")) || 0;

  const submit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        kind,
        last4: last4 || null,
        balance: initial ? initial.balance : parsed,
        color,
        icon,
        note: note.trim() || null,
        exclude_from_total: exclude,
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
    <div className="space-y-5">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Название (например, Парвизхон)"
        className={field}
        autoFocus
      />

      <div>
        <p className="mb-2 text-sm text-muted-foreground">Тип</p>
        <div className="flex flex-wrap gap-2">
          {KIND_ORDER.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={chip(kind === k)}
            >
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      <input
        value={last4}
        onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))}
        placeholder="Последние 4 цифры (необязательно)"
        inputMode="numeric"
        className={field}
      />

      {initial ? (
        <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
          Баланс меняется через «Сверить с банком», перевод или операции.
        </p>
      ) : (
        <input
          value={balance}
          onChange={(e) => setBalance(e.target.value)}
          placeholder="Текущий баланс"
          inputMode="decimal"
          className={field}
        />
      )}

      <div>
        <p className="mb-2 text-sm text-muted-foreground">Цвет</p>
        <div className="flex flex-wrap gap-3">
          {WALLET_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              onClick={() => setColor(c)}
              className={`h-10 w-10 rounded-full ${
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
              className={`rounded-lg border p-3 ${
                icon === key ? "border-foreground bg-muted" : ""
              }`}
            >
              <Icon className="h-5 w-5" />
            </button>
          ))}
        </div>
      </div>

      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Заметка (необязательно)"
        className={field}
      />

      <label className="flex items-center gap-3 rounded-lg border p-3 text-sm">
        <input
          type="checkbox"
          checked={exclude}
          onChange={(e) => setExclude(e.target.checked)}
          className="h-5 w-5"
        />
        Не считать в общем балансе
      </label>

      <Button
        className="h-12 w-full text-base"
        onClick={() => void submit()}
        disabled={!name.trim() || saving}
      >
        {initial ? "Сохранить" : "Создать счёт"}
      </Button>
    </div>
  );
}