"use client";

import { useEffect, useState } from "react";
import { BottomSheet } from "@/components/bottom-sheet";
import { PinPad } from "@/components/pin-pad";
import { Toggle } from "@/components/toggle";
import { Button } from "@/components/ui/button";
import { checkPin, hasPin, removePin, savePin } from "@/lib/pin";
import { getTheme, setTheme, type Theme } from "@/lib/theme";

type Step = "closed" | "new" | "repeat" | "off";

export function SettingsPanel({ userId }: { userId: string }) {
  const [theme, setThemeState] = useState<Theme>("system");
  const [enabled, setEnabled] = useState(false);
  const [step, setStep] = useState<Step>("closed");
  const [first, setFirst] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setThemeState(getTheme());
    setEnabled(hasPin(userId));
  }, [userId]);

  const open = (next: Step) => {
    setError(null);
    setStep(next);
  };

  const complete = async (pin: string) => {
    if (step === "new") {
      setFirst(pin);
      open("repeat");
    } else if (step === "repeat") {
      if (pin !== first) {
        setError("PIN не совпал, задай заново");
        setStep("new");
        return;
      }
      await savePin(userId, pin);
      setEnabled(true);
      open("closed");
    } else if (await checkPin(userId, pin)) {
      removePin(userId);
      setEnabled(false);
      open("closed");
    } else {
      setError("Неверный PIN");
    }
  };

  return (
    <div className="mb-3 space-y-3">
      <div>
        <p className="mb-2 text-sm text-muted-foreground">Тема</p>
        <Toggle<Theme>
          value={theme}
          onChange={(t) => {
            setTheme(t);
            setThemeState(t);
          }}
          options={[
            { value: "system", label: "Системная" },
            { value: "light", label: "Светлая" },
            { value: "dark", label: "Тёмная" },
          ]}
        />
      </div>
      <Button variant="outline" className="h-12 w-full text-base" onClick={() => open(enabled ? "off" : "new")}>
        {enabled ? "Отключить PIN-код" : "Включить PIN-код"}
      </Button>
      <BottomSheet open={step !== "closed"} onClose={() => open("closed")} title="PIN-код">
        <PinPad
          key={step}
          title={step === "new" ? "Придумай 4 цифры" : step === "repeat" ? "Повтори PIN" : "Введите текущий PIN"}
          error={error}
          onComplete={(p) => void complete(p)}
        />
      </BottomSheet>
    </div>
  );
}