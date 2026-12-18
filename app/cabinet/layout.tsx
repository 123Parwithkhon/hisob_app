"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BottomNav } from "@/components/bottom-nav";
import { auth } from "@/lib/auth";
import { setActiveUser } from "@/lib/data/store";

export default function CabinetLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void auth.getUser().then((user) => {
      if (!user) {
        router.replace("/login");
        return;
      }
      setActiveUser(user.id);
      setReady(true);
    });
  }, [router]);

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