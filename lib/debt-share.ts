import { calcDebt } from "@/lib/debts-calc";
import { formatMoney } from "@/lib/format";
import type { Debt, DebtPayment } from "@/lib/types";
import { today } from "@/lib/data/store";

const date = (iso: string): string => iso.split("-").reverse().join(".");

/** Текст выписки по долгу для отправки в мессенджер */
export function buildDebtStatement(debt: Debt, payments: DebtPayment[]): string {
  const calc = calcDebt(debt, payments);
  const mine = payments
    .filter((p) => p.debt_id === debt.id)
    .sort((a, b) => a.payment_date.localeCompare(b.payment_date));

  const lines = [
    `Выписка по долгу на ${date(today())}`,
    `${debt.type === "i_owe" ? "Кредитор" : "Должник"}: ${debt.counterparty_name}`,
    `Дата долга: ${date(debt.start_date)}`,
    `Сумма долга: ${formatMoney(debt.principal_amount)}`,
  ];
  if (debt.interest_rate > 0) {
    lines.push(
      `Процент: ${debt.interest_rate}% ${debt.interest_period === "month" ? "в месяц" : "в год"}`,
      `Начислено процентов: ${formatMoney(calc.interest)}`
    );
  }
  if (debt.due_date) lines.push(`Вернуть до: ${date(debt.due_date)}`);
  if (mine.length > 0) {
    lines.push("", "Платежи:");
    for (const p of mine) lines.push(`${date(p.payment_date)}: ${formatMoney(p.amount)}`);
  }
  lines.push(
    "",
    `Выплачено: ${formatMoney(calc.paid)}`,
    `Остаток к возврату: ${formatMoney(calc.remaining)}`
  );
  return lines.join("\n");
}

/** Меню «Поделиться» телефона; если его нет, копирует текст */
export async function shareDebtStatement(debt: Debt, payments: DebtPayment[]): Promise<string> {
  const text = buildDebtStatement(debt, payments);
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title: `Долг: ${debt.counterparty_name}`, text });
      return "";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "";
    }
  }
  await navigator.clipboard.writeText(text);
  return "Выписка скопирована";
}