"use client";

import { useState } from "react";
import { Delete } from "lucide-react";

interface Props {
  title: string;
  error?: string | null;
  onComplete: (pin: string) => void;
}

export function PinPad({ title, error, onComplete }: Props) {
  const [pin, setPin] = useState("");

  const press = (digit: string) => {
    const next = pin + digit;
    if (next.length < 4) {
      setPin(next);
      return;
    }
    setPin("");
    onComplete(next);
  };

  const keyClass = "h-16 rounded-full border text-2xl font-semibold active:bg-muted";

  return (
    <div className="mx-auto w-full max-w-[260px] text-center">
      <p className="mb-4 font-medium">{title}</p>
      <div className="mb-4 flex justify-center gap-4" aria-label={`Введено ${pin.length} из 4`}>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`h-3.5 w-3.5 rounded-full border ${i < pin.length ? "bg-foreground" : ""}`}
          />
        ))}
      </div>
      <p className="mb-3 h-5 text-sm text-red-600">{error}</p>
      <div className="grid grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0"].map((d) =>
          d ? (
            <button key={d} type="button" onClick={() => press(d)} className={keyClass}>
              {d}
            </button>
          ) : (
            <span key="empty" />
          )
        )}
        <button
          type="button"
          onClick={() => setPin(pin.slice(0, -1))}
          aria-label="Стереть"
          className="flex h-16 items-center justify-center rounded-full active:bg-muted"
        >
          <Delete className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}