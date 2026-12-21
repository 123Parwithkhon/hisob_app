"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { today } from "@/lib/data/store";
import { calcDebt } from "@/lib/debts-calc";
import { formatDate, maskMoney } from "@/lib/format";
import {
  addDays,
  upcomingOccurrences,
  type Forecast,
} from "@/lib/recurring-calc";
import type { Debt, DebtPayment, Recurring, Transaction } from "@/lib/types";

interface Props {
  planned: Transaction[];
  rules: Recurring[];
  debts: Debt[];
  payments: DebtPayment[];
  forecast: Forecast;
  hidden: boolean;
  renderTx: (t: Transaction) => ReactNode;
}

export function UpcomingBlock({
  planned,
  rules,
  debts,
  payments,
  forecast,
  hidden,
  renderTx,
}: Props) {
  const now = today();
  const weekEnd = addDays(now, 7);
  const scheduled = upcomingOccurrences(rules, weekEnd);

  const open = debts
    .filter((d) => d.status !== "paid")
    .map((debt) => ({ debt, sum: calcDebt(debt, payments) }))
    .filter((x) => x.sum.remaining > 0);
  const due = open
    .filter((x) => x.debt.due_date !== null && x.debt.due_date <= weekEnd)
    .sort((a, b) => (a.debt.due_date ?? "").localeCompare(b.debt.due_date ?? ""));
  const withInterest = open.filter((x) => x.sum.interest > 0);

  const interestOf = (type: Debt["type"]): number =>
    Math.round(
      withInterest
        .filter((x) => x.debt.type === type)
        .reduce((s, x) => s + x.sum.interest, 0) * 100
    ) / 100;
  const myInterest = interestOf("i_owe");
  const theirInterest = interestOf("owed_to_me");

  const empty =
    planned.length + scheduled.length + due.length + withInterest.length === 0;
  const showForecast = forecast.income > 0 || forecast.expense > 0;

  if (empty && !showForecast) return null;

  return (
    <section className="mb-8">
      <h2 className="mb-3 text-lg font-semibold">Скоро</h2>

      {showForecast && (
        <div className="mb-3 rounded-xl bg-muted p-3">
          <p className="text-sm text-muted-foreground">
            К {formatDate(forecast.until)} на счетах останется
          </p>
          <p
            className={`text-2xl font-bold ${
              forecast.result < 0 ? "text-red-600" : ""
            }`}
          >
            {maskMoney(forecast.result, hidden)}
          </p>
          <p className="text-xs text-muted-foreground">
            По плану: доходы {maskMoney(forecast.income, hidden)}, расходы{" "}
            {maskMoney(forecast.expense, hidden)}. Долги не учтены.
          </p>
        </div>
      )}

      {empty ? (
        <p className="text-sm text-muted-foreground">
          В ближайшие 7 дней платежей нет.
        </p>
      ) : (
        <div className="space-y-2">
          {planned.map(renderTx)}

          {scheduled.map(({ rule, date }) => (
            <Link
              key={`${rule.id}-${date}`}
              href="/cabinet/recurring"
              className="flex items-center justify-between gap-3 rounded-xl border border-dashed p-3"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{rule.title}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(date)}, по расписанию
                </p>
              </div>
              <p
                className={`shrink-0 font-semibold ${
                  rule.type === "income" ? "text-green-600" : "text-red-600"
                }`}
              >
                {rule.type === "income" ? "+" : "−"}
                {maskMoney(rule.amount, hidden)}
              </p>
            </Link>
          ))}

          {due.map(({ debt, sum }) => {
            const date = debt.due_date ?? "";
            return (
              <Link
                key={debt.id}
                href="/cabinet/debts"
                className="flex items-center justify-between gap-3 rounded-xl border p-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {debt.type === "i_owe" ? "Вернуть: " : "Должен вернуть: "}
                    {debt.counterparty_name}
                  </p>
                  <p
                    className={`text-xs ${
                      date < now ? "text-red-600" : "text-muted-foreground"
                    }`}
                  >
                    {date < now ? "Просрочен с " : "Срок "}
                    {formatDate(date)}
                  </p>
                </div>
                <p className="shrink-0 font-semibold">
                  {maskMoney(sum.remaining, hidden)}
                </p>
              </Link>
            );
          })}

          {withInterest.length > 0 && (
            <Link
              href="/cabinet/debts"
              className="block rounded-xl border p-3 text-sm"
            >
              <p className="font-medium">Накопившиеся проценты</p>
              {myInterest > 0 && (
                <p className="text-muted-foreground">
                  По моим долгам: {maskMoney(myInterest, hidden)}
                </p>
              )}
              {theirInterest > 0 && (
                <p className="text-muted-foreground">
                  Мне должны: {maskMoney(theirInterest, hidden)}
                </p>
              )}
            </Link>
          )}
        </div>
      )}
    </section>
  );
}