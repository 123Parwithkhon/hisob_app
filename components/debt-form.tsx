"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/toggle";
import { today } from "@/lib/data/store";
import type { DebtInput } from "@/lib/data/debts";
import type { DebtType, InterestPeriod } from "@/lib/types";

interface Props {
  onSubmit: (input: DebtInput) => Promise<void>;
}

const field = "w-full rounded-lg border bg-background px-3 py-3 text-base";

export function DebtForm({ onSubmit }: Props) {
  const [type, setType] = useState<DebtType>("i_owe");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState("");
  const [period, setPeriod] = useState<InterestPeriod>("month");
  const [start, setStart] = useState(today());
  const [due, setDue] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const principal = Number(amount.replace(",", "."));
  const rateValue = Number(rate.replace(",", ".")) || 0;
  const valid = name.trim() !== "" && principal > 0;

  const submit = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      await onSubmit({
        counterparty_name: name,
        type,
        principal_amount: principal,
        interest_rate: rateValue,
        interest_period: period,
        start_date: start,
        due_date: due || null,
        description,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Toggle<DebtType>
        value={type}
        onChange={setType}
        options={[
          { value: "i_owe", label: "Я должен" },
          { value: "owed_to_me", label: "Мне должны" },
        ]}
      />

      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={type === "i_owe" ? "Кому должен" : "Кто должен"}
        className={field}
        autoFocus
      />

      <input
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder="Сумма долга"
        inputMode="decimal"
        className={field}
      />

      <div className="grid grid-cols-2 gap-2">
        <input
          value={rate}
          onChange={(e) => setRate(e.target.value)}
          placeholder="Процент (0)"
          inputMode="decimal"
          className={field}
        />
        <Toggle<InterestPeriod>
          value={period}
          onChange={setPeriod}
          options={[
            { value: "month", label: "в месяц" },
            { value: "year", label: "в год" },
          ]}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <p className="mb-1 text-xs text-muted-foreground">Дата займа</p>
          <input
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            className={field}
          />
        </div>
        <div>
          <p className="mb-1 text-xs text-muted-foreground">Вернуть до</p>
          <input
            type="date"
            value={due}
            onChange={(e) => setDue(e.target.value)}
            className={field}
          />
        </div>
      </div>

      <input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Комментарий (необязательно)"
        className={field}
      />

      <Button
        className="h-12 w-full text-base"
        onClick={() => void submit()}
        disabled={!valid || saving}
      >
        Добавить долг
      </Button>
    </div>
  );
}