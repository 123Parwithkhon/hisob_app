"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PinPad } from "@/components/pin-pad";
import { auth } from "@/lib/auth";
import { checkPin, hasPin, removePin } from "@/lib/pin";

/** Через сколько в фоне приложение блокируется */
const LOCK_AFTER_MS = 60_000;

export function PinGate({ userId, children }: { userId: string; children: ReactNode }) {
  const router = useRouter();
  const [locked, setLocked] = useState(() => hasPin(userId));
  // до первого ввода PIN страницы не монтируются вовсе
  const [opened, setOpened] = useState(() => !hasPin(userId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let hiddenAt = 0;
    const onChange = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
      } else if (hiddenAt && Date.now() - hiddenAt >= LOCK_AFTER_MS && hasPin(userId)) {
        (document.activeElement as HTMLElement | null)?.blur();
        setLocked(true);
      }
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [userId]);

  const unlock = async (pin: string) => {
    if (await checkPin(userId, pin)) {
      setError(null);
      setLocked(false);
      setOpened(true);
    } else {
      setError("Неверный PIN");
    }
  };

  const forgot = async () => {
    if (!window.confirm("Выйти и сбросить PIN? Чтобы войти снова, понадобится пароль.")) return;
    await auth.signOut();
    removePin(userId);
    router.replace("/login");
  };

  return (
    <>
      {opened && children}
      {locked && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 overflow-y-auto bg-background p-4">
          <PinPad title="Введите PIN" error={error} onComplete={(p) => void unlock(p)} />
          <button type="button" onClick={() => void forgot()} className="p-2 text-sm text-muted-foreground">
            Забыли PIN? Выйти
          </button>
        </div>
      )}
    </>
  );
}