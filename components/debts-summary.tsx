"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { debtRepo } from "@/lib/data";
import { calcDebt } from "@/lib/debts-calc";
import { maskMoney } from "@/lib/format";

export function DebtsSummary({ hidden = false }: { hidden?: boolean }) {
  const [owe, setOwe] = useState(0);
  const [owed, setOwed] = useState(0);
  const [count, setCount] = useState(0);

  useEffect(() => {
    void Promise.all([debtRepo.list(), debtRepo.listPayments()]).then(
      ([debts, payments]) => {
        let a = 0;
        let b = 0;
        let n = 0;
        for (const d of debts) {
          if (d.status === "paid") continue;
          n += 1;
          const { remaining } = calcDebt(d, payments);
          if (d.type === "i_owe") a += remaining;
          else b += remaining;
        }
        setOwe(a);
        setOwed(b);
        setCount(n);
      }
    );
  }, []);

  return (
    <Link href="/cabinet/debts" className="mb-8 block">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Мои долги</h2>
        <ChevronRight className="h-5 w-5 text-muted-foreground" />
      </div>
      {count === 0 ? (
        <p className="rounded-xl border p-4 text-sm text-muted-foreground">
          Активных долгов нет. Нажми, чтобы добавить.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-red-50 p-3 text-red-700">
            <p className="text-xs">Я должен</p>
            <p className="font-bold">{maskMoney(owe, hidden)}</p>
          </div>
          <div className="rounded-xl bg-green-50 p-3 text-green-700">
            <p className="text-xs">Мне должны</p>
            <p className="font-bold">{maskMoney(owed, hidden)}</p>
          </div>
        </div>
      )}
    </Link>
  );
}