"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { GoalInput } from "@/lib/data/goals";

interface Props {
  onSubmit: (input: GoalInput) => Promise<void>;
}

const field = "w-full rounded-lg border bg-background px-3 py-3 text-base";

export function GoalForm({ onSubmit }: Props) {
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState(false);

  const value = Number(target.replace(",", "."));
  const valid = name.trim() !== "" && value > 0;

  const submit = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      await onSubmit({
        name,
        target_amount: value,
        target_date: date || null,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="На что копим (например, Ноутбук)"
        className={field}
        autoFocus
      />
      <input
        value={target}
        onChange={(e) => setTarget(e.target.value)}
        placeholder="Нужная сумма"
        inputMode="decimal"
        className={field}
      />
      <div>
        <p className="mb-1 text-xs text-muted-foreground">
          Желаемая дата (необязательно)
        </p>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={field}
        />
      </div>
      <Button
        className="h-12 w-full text-base"
        onClick={() => void submit()}
        disabled={!valid || saving}
      >
        Создать цель
      </Button>
    </div>
  );
}