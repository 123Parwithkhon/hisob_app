"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Share2, Trash2 } from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { DebtForm } from "@/components/debt-form";
import { DebtPaymentForm } from "@/components/debt-payment-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { debtRepo, walletRepo } from "@/lib/data";
import type { DebtInput } from "@/lib/data/debts";
import { calcDebt } from "@/lib/debts-calc";
import { shareDebtStatement } from "@/lib/debt-share";
import { formatDate, formatMoney } from "@/lib/format";
import type { Debt, DebtPayment, Wallet } from "@/lib/types";

export default function DebtsPage() {
  const [debts, setDebts] = useState<Debt[]>([]);
  const [payments, setPayments] = useState<DebtPayment[]>([]);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [payDebt, setPayDebt] = useState<Debt | null>(null);

  const refresh = useCallback(async () => {
    const [d, p, w] = await Promise.all([
      debtRepo.list(),
      debtRepo.listPayments(),
      walletRepo.listActive(),
    ]);
    setDebts(d);
    setPayments(p);
    setWallets(w);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const rows = useMemo(
    () =>
      debts
        .map((debt) => ({ debt, calc: calcDebt(debt, payments) }))
        .sort(
          (a, b) =>
            Number(a.debt.status === "paid") - Number(b.debt.status === "paid")
        ),
    [debts, payments]
  );

  const totalOwe = rows
    .filter((r) => r.debt.type === "i_owe" && r.debt.status !== "paid")
    .reduce((s, r) => s + r.calc.remaining, 0);
  const totalOwed = rows
    .filter((r) => r.debt.type === "owed_to_me" && r.debt.status !== "paid")
    .reduce((s, r) => s + r.calc.remaining, 0);

  const create = async (input: DebtInput) => {
    await debtRepo.create(input);
    setAddOpen(false);
    await refresh();
  };

  const pay = async (amount: number, date: string, walletId: string | null) => {
    if (!payDebt) return;
    await debtRepo.addPayment(payDebt.id, amount, date, walletId);
    setPayDebt(null);
    await refresh();
  };

  const remove = async (id: string) => {
    if (!window.confirm("Удалить долг вместе с платежами?")) return;
    await debtRepo.remove(id);
    await refresh();
  };
  const share = async (debt: Debt) => {
    try {
      const message = await shareDebtStatement(debt, payments);
      if (message) window.alert(message);
    } catch {
      window.alert("Не удалось поделиться выпиской");
    }
  };
  const payCalc = payDebt ? calcDebt(payDebt, payments) : null;

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-40 pt-6">
      <h1 className="mb-4 text-2xl font-bold">Долги</h1>

      <div className="mb-6 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-red-50 p-3 text-red-700">
          <p className="text-xs">Я должен</p>
          <p className="text-lg font-bold">{formatMoney(totalOwe)}</p>
        </div>
        <div className="rounded-xl bg-green-50 p-3 text-green-700">
          <p className="text-xs">Мне должны</p>
          <p className="text-lg font-bold">{formatMoney(totalOwed)}</p>
        </div>
      </div>

      {rows.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Долгов пока нет. Нажми «+», чтобы добавить.
        </p>
      )}

      <div className="space-y-3">
        {rows.map(({ debt, calc }) => {
          const iOwe = debt.type === "i_owe";
          const paid = debt.status === "paid";
          return (
            <Card
              key={debt.id}
              className={`border-l-4 p-4 ${
                iOwe ? "border-l-red-500" : "border-l-green-500"
              } ${paid ? "opacity-60" : ""}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{debt.counterparty_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {iOwe ? "Я должен" : "Мне должны"}
                    {debt.interest_rate > 0 &&
                      ` · ${debt.interest_rate}% ${
                        debt.interest_period === "month" ? "в мес." : "в год"
                      }`}
                    {debt.due_date && ` · до ${formatDate(debt.due_date)}`}
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`font-bold ${
                      iOwe ? "text-red-600" : "text-green-600"
                    }`}
                  >
                    {paid ? "Закрыт" : formatMoney(calc.remaining)}
                  </p>
                  {debt.interest_rate > 0 && !paid && (
                    <p className="text-xs text-muted-foreground">
                      с процентами {formatMoney(calc.interest)}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full ${iOwe ? "bg-red-500" : "bg-green-500"}`}
                  style={{ width: `${Math.round(calc.progress * 100)}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Выплачено {formatMoney(calc.paid)} из {formatMoney(calc.total)}
              </p>

              {debt.description && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {debt.description}
                </p>
              )}

              <div className="mt-3 flex gap-2">
                {!paid && (
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => setPayDebt(debt)}
                  >
                    Добавить платёж
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  aria-label="Поделиться выпиской"
                  onClick={() => void share(debt)}
                >
                  <Share2 className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label="Удалить долг"
                  onClick={() => void remove(debt.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <Button
        size="icon"
        aria-label="Добавить долг"
        onClick={() => setAddOpen(true)}
        className="fixed bottom-24 right-6 h-14 w-14 rounded-full shadow-lg"
      >
        <Plus className="h-7 w-7" />
      </Button>

      <BottomSheet open={addOpen} onClose={() => setAddOpen(false)} title="Новый долг">
        <DebtForm onSubmit={create} />
      </BottomSheet>

      <BottomSheet
        open={payDebt !== null}
        onClose={() => setPayDebt(null)}
        title="Платёж по долгу"
      >
        {payDebt && payCalc && (
          <DebtPaymentForm
            debt={payDebt}
            remaining={payCalc.remaining}
            wallets={wallets}
            onSubmit={pay}
          />
        )}
      </BottomSheet>
    </main>
  );
}