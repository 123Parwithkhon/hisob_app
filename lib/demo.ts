import { budgetRepo, categoryRepo, debtRepo, goalRepo, recurringRepo, transactionRepo } from "@/lib/data";
import { newId, setActiveUser, today, writeList } from "@/lib/data/store";
import { DEMO_ID, setDemo } from "@/lib/demo-flag";
import { addDays } from "@/lib/recurring-calc";
import type { Wallet, WalletKind } from "@/lib/types";

function wallet(name: string, kind: WalletKind, balance: number, color: string, icon: string): Wallet {
  return {
    id: newId(), user_id: "local", name, kind, balance, opening_balance: balance, color, icon,
    last4: null, note: null, archived: false, exclude_from_total: false,
    created_at: new Date().toISOString(),
  };
}

/** Заново создаёт демо-данные с датами относительно сегодняшней */
export async function startDemo(): Promise<void> {
  setDemo(true);
  setActiveUser(DEMO_ID);
  for (let i = localStorage.length - 1; i >= 0; i -= 1) {
    const key = localStorage.key(i);
    if (key?.startsWith("hisob:") && key.endsWith(`:${DEMO_ID}`)) localStorage.removeItem(key);
  }

  const cash = wallet("Наличные", "cash", 3600, "#16a34a", "banknote");
  const card = wallet("Банковская карта", "card", 3000, "#2563eb", "banknote");
  const savings = wallet("Накопления", "savings", 2500, "#9333ea", "piggy");
  writeList("hisob:wallets", [cash, card, savings]);

  const categories = await categoryRepo.list();
  const category = (name: string) => categories.find((c) => c.name === name)!.id;
  const now = today();
  const add = (daysAgo: number, amount: number, name: string, walletId: string, type: "income" | "expense" = "expense") =>
    transactionRepo.create({
      wallet_id: walletId, category_id: category(name), amount, type,
      status: "actual", date: addDays(now, -daysAgo), title: name,
    });

  // три месяца истории
  for (let day = 89; day >= 0; day -= 1) {
    if (day % 30 === 25) await add(day, 4500, "Ойлик", card.id, "income");
    if (day % 2 === 0) await add(day, 35 + (day % 5) * 8, "Еда", cash.id);
    if (day % 3 === 0) await add(day, 12, "Транспорт", cash.id);
    if (day % 9 === 0) await add(day, 110, "Учёба", card.id);
    if (day % 30 === 10) await add(day, 60, "Связь", card.id);
  }

  await budgetRepo.save(category("Еда"), 900, "monthly");
  await budgetRepo.save(category("Транспорт"), 200, "monthly");
  const goal = await goalRepo.create({ name: "Ноутбук", target_amount: 6000, target_date: addDays(now, 300) });
  await goalRepo.addContribution(goal.id, 800, addDays(now, -40), card.id);
  await debtRepo.create({
    counterparty_name: "Али", type: "i_owe", principal_amount: 500, interest_rate: 0,
    interest_period: "month", start_date: addDays(now, -20), due_date: addDays(now, 12), description: "",
  });
  await recurringRepo.create({
    title: "Интернет", amount: 150, type: "expense", wallet_id: card.id,
    category_id: category("Связь"), frequency: "monthly", start_date: addDays(now, 5),
  });
  await recurringRepo.create({
    title: "Зарплата", amount: 4500, type: "income", wallet_id: card.id,
    category_id: category("Ойлик"), frequency: "monthly", start_date: addDays(now, 8),
  });
}