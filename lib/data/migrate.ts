import { movementMinor } from "@/lib/balance-history";
import { fromMinor, toMinor } from "@/lib/money";
import { kindOfTx } from "@/lib/tx-kind";
import type {
  Debt, DebtPayment, Goal, GoalContribution, Transaction, Transfer, Wallet,
} from "@/lib/types";
import { readList, writeList } from "./store";

/** Дополняет старые данные новыми полями. Повторный запуск ничего не меняет. */
export function migrate(): void {
  const txs = readList<Transaction>("hisob:transactions") ?? [];
  const goals = readList<Goal>("hisob:goals") ?? [];
  const debts = readList<Debt>("hisob:debts") ?? [];
  const contributions = readList<GoalContribution>("hisob:goal_contributions") ?? [];
  const payments = readList<DebtPayment>("hisob:debt_payments") ?? [];
  const used = new Set(txs.map((t) => t.link_id));

  let changed = false;
  const tagged = txs.map((t) => {
    const kind = kindOfTx(t);
    if (t.kind || kind === "regular") return t;
    changed = true;
    const name = (t.title ?? "").slice(6);
    let link: { id: string } | undefined;
    if (kind === "goal") {
      link = contributions.find(
        (c) => !used.has(c.id) && c.amount === t.amount &&
          c.contribution_date === t.actual_date &&
          goals.some((g) => g.id === c.goal_id && g.name === name)
      );
    } else if (kind === "debt") {
      link = payments.find(
        (p) => !used.has(p.id) && p.amount === t.amount &&
          p.payment_date === t.actual_date &&
          debts.some((d) => d.id === p.debt_id && d.counterparty_name === name)
      );
    }
    if (link) used.add(link.id);
    return { ...t, kind, link_id: link?.id };
  });
  if (changed) writeList("hisob:transactions", tagged);

  const wallets = readList<Wallet>("hisob:wallets");
  if (!wallets || wallets.every((w) => w.opening_balance !== undefined)) return;
  const transfers = readList<Transfer>("hisob:transfers") ?? [];
  writeList(
    "hisob:wallets",
    wallets.map((w) =>
      w.opening_balance !== undefined
        ? w
        : {
            ...w,
            opening_balance: fromMinor(
              toMinor(w.balance) - movementMinor(w.id, tagged, transfers)
            ),
          }
    )
  );
}