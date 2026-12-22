"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface Props {
  goalName: string;
  current: number;
  /** Сколько процентов ещё свободно (остальное занято другими целями) */
  max: number;
  onSubmit: (percent: number) => Promise<void>;
}

export function SavingRuleForm({ goalName, current, max, onSubmit }: Props) {
  const [value, setValue] = useState(current > 0 ? String(current) : "10");
  const [saving, setSaving] = useState(false);

  const percent = Number(value.replace(",", "."));
  const valid = percent >= 1 && percent <= max;

  const run = async (p: number) => {
    setSaving(true);
    try {
      await onSubmit(p);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        С каждого фактического дохода «{goalName}» получит этот процент. Сумма
        спишется со счёта, на который пришёл доход.
      </p>
      <div className="flex gap-2">
        {[5, 10, 20].filter((p) => p <= max).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setValue(String(p))}
            className={`rounded-full border px-4 py-2 text-sm ${
              Number(value) === p ? "border-foreground bg-foreground text-background" : ""
            }`}
          >
            {p}%
          </button>
        ))}
      </div>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        inputMode="numeric"
        placeholder="Процент"
        className="w-full rounded-lg border bg-background px-3 py-3 text-base"
      />
      {!valid && (
        <p className="text-sm text-red-600">Можно от 1 до {max}%</p>
      )}
      <Button className="h-12 w-full text-base" disabled={!valid || saving} onClick={() => void run(percent)}>
        Сохранить правило
      </Button>
      {current > 0 && (
        <Button variant="outline" className="h-12 w-full text-base" disabled={saving} onClick={() => void run(0)}>
          Отключить правило
        </Button>
      )}
    </div>
  );
}