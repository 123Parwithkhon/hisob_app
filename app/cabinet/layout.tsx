"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BottomNav } from "@/components/bottom-nav";
import { auth } from "@/lib/auth";
import { recurringRepo } from "@/lib/data";
import { setActiveUser } from "@/lib/data/store";

export default function CabinetLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void auth.getUser().then(async (user) => {
      if (!user) {
        router.replace("/login");
        return;
      }
      setActiveUser(user.id);
      await recurringRepo.generate().catch(() => 0);
      setReady(true);
    });
  }, [router]);
  useEffect(() => {
    if (!ready) return;
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      void recurringRepo.generate().then((count) => {
        if (count > 0) window.dispatchEvent(new Event("hisob:generated"));
      });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [ready]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Загрузка…
      </div>
    );
  }

  return (
    <>
      {children}
      <BottomNav />
    </>
  );
}