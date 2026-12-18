import type { Debt, DebtPayment } from "@/lib/types";
import { today } from "@/lib/data/store";

export interface DebtSummary {
  days: number;
  interest: number;
  paid: number;
  total: number; // долг + проценты
  remaining: number;
  progress: number; // 0..1, доля погашенного
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

function daysBetween(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00`).getTime();
  const b = new Date(`${toIso}T00:00:00`).getTime();
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

export function calcDebt(
  debt: Debt,
  payments: DebtPayment[],
  asOf: string = today()
): DebtSummary {
  const days = daysBetween(debt.start_date, asOf);
  const periods = days / (debt.interest_period === "month" ? 30 : 365);
  const interest = round2(debt.principal_amount * (debt.interest_rate / 100) * periods);
  const paid = round2(
    payments.filter((p) => p.debt_id === debt.id).reduce((s, p) => s + p.amount, 0)
  );
  const total = round2(debt.principal_amount + interest);
  const remaining = Math.max(0, round2(total - paid));
  const progress = total > 0 ? Math.min(1, paid / total) : 0;
  return { days, interest, paid, total, remaining, progress };
}