"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { startDemo } from "@/lib/demo";

export function DemoButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <Button
      size="lg"
      variant="secondary"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void startDemo().then(() => router.push("/cabinet"));
      }}
    >
      {busy ? "Готовим данные…" : "Попробовать демо"}
    </Button>
  );
}