"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { takeBudgetAlerts } from "@/lib/budget-alerts";
import { remindersEnabled } from "@/lib/reminders";

export function BudgetAlerts() {
  const [messages, setMessages] = useState<string[]>([]);

  useEffect(() => {
    let timer: number | undefined;
    const check = () => {
      // ждём, пока все связанные записи сохранятся
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const fresh = takeBudgetAlerts();
        if (fresh.length === 0) return;
        setMessages(fresh);
        if (remindersEnabled()) {
          void navigator.serviceWorker
            ?.getRegistration()
            .then((r) => r?.showNotification("Хисоб: бюджет", { body: fresh.join(", ") }));
        }
      }, 200);
    };
    check();
    window.addEventListener("hisob:changed", check);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hisob:changed", check);
    };
  }, []);

  if (messages.length === 0) return null;
  return (
    <div role="status" className="fixed inset-x-3 top-3 z-[60] mx-auto flex max-w-md items-start gap-2 rounded-xl border border-orange-400 bg-background p-3 shadow-lg">
      <div className="min-w-0 flex-1 text-sm font-medium">
        {messages.map((m) => (
          <p key={m}>{m}</p>
        ))}
      </div>
      <button type="button" aria-label="Закрыть" onClick={() => setMessages([])} className="p-1">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}