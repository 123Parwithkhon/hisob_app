"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { DemoBanner } from "@/components/demo-banner";
import { BottomNav } from "@/components/bottom-nav";
import { PinGate } from "@/components/pin-gate";
import { auth } from "@/lib/auth";
import { isDemo } from "@/lib/demo-flag";
import { recurringRepo } from "@/lib/data";
import { setActiveUser } from "@/lib/data/store";
import { migrate } from "@/lib/data/migrate";
import { checkReminders } from "@/lib/reminders";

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
      migrate();
      await recurringRepo.generate().catch(() => 0);
      setUserId(user.id);
      if (!isDemo()) void checkReminders().catch(() => undefined);
    });
  }, [router]);

  // PWA может днями висеть в фоне: догенерируем и напомним при возвращении
  useEffect(() => {
    if (!userId) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      void recurringRepo.generate().then((count) => {
        if (count > 0) window.dispatchEvent(new Event("hisob:generated"));
        if (!isDemo()) void checkReminders().catch(() => undefined);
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
      <DemoBanner />
      {children}
      <BottomNav />
    </PinGate>
  );
}