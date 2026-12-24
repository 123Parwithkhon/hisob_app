"use client";

import { useRouter } from "next/navigation";
import { startDemo } from "@/lib/demo";
import { isDemo, setDemo } from "@/lib/demo-flag";

export function DemoBanner() {
  const router = useRouter();
  if (!isDemo()) return null;

  return (
    <div className="flex items-center justify-center gap-4 bg-orange-500 px-3 py-2 text-xs font-semibold text-white">
      <span>Демонстрационный режим</span>
      <button type="button" className="underline" onClick={() => void startDemo().then(() => window.location.reload())}>
        Сбросить
      </button>
      <button type="button" className="underline" onClick={() => { setDemo(false); router.replace("/"); }}>
        Выйти
      </button>
    </div>
  );
}