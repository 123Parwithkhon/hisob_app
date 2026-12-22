"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BottomNav } from "@/components/bottom-nav";
import { PinGate } from "@/components/pin-gate";
import { auth } from "@/lib/auth";
import { recurringRepo } from "@/lib/data";
import { setActiveUser } from "@/lib/data/store";

export default function CabinetLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    void auth.getUser().then(async (user) => {
      if (!user) {
        router.replace("/login");
        return;
      }
      setActiveUser(user.id);
      // ошибка расписания не должна блокировать вход в кабинет
      await recurringRepo.generate().catch(() => 0);
      setUserId(user.id);
    });
  }, [router]);

  // PWA может днями висеть в фоне: догенерируем при возвращении
  useEffect(() => {
    if (!userId) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      void recurringRepo.generate().then((count) => {
        if (count > 0) window.dispatchEvent(new Event("hisob:generated"));
      });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [userId]);

  if (!userId) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Загрузка…
      </div>
    );
  }

  return (
    <PinGate userId={userId}>
      {children}
      <BottomNav />
    </PinGate>
  );
}