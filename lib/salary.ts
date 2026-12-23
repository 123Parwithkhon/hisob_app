import { goalRepo, transferRepo, walletRepo } from "@/lib/data";
import { newId, readList, today, writeList } from "@/lib/data/store";
import { fromMinor, toMinor } from "@/lib/money";

export interface SalaryRow {
  id: string;
  target: string; // "wallet:<id>" или "goal:<id>"
  mode: "percent" | "fixed";
  value: number;
}
export interface SalaryTemplate {
  id: string;
  name: string;
  rows: SalaryRow[];
}
export interface SalaryRecord {
  id: string;
  date: string;
  amount: number;
  template: string;
  parts: { name: string; amount: number }[];
}

const TEMPLATES = "hisob:salary_templates";
const HISTORY = "hisob:salary_history";

export const listTemplates = (): SalaryTemplate[] => readList<SalaryTemplate>(TEMPLATES) ?? [];
export const listSalaryHistory = (): SalaryRecord[] => readList<SalaryRecord>(HISTORY) ?? [];
export const saveTemplate = (t: SalaryTemplate): void =>
  writeList(TEMPLATES, [...listTemplates().filter((x) => x.id !== t.id), t]);
export const removeTemplate = (id: string): void =>
  writeList(TEMPLATES, listTemplates().filter((x) => x.id !== id));

/** Суммы по строкам и остаток. Бросает ошибку, если план невозможен */
export function planSalary(amount: number, rows: SalaryRow[]) {
  if (!(amount > 0)) throw new Error("Введите полученную сумму");
  if (rows.length === 0) throw new Error("Добавьте направление");
  if (rows.some((r) => !r.target || !(r.value > 0))) {
    throw new Error("Заполните все направления");
  }
  const percent = rows.filter((r) => r.mode === "percent").reduce((s, r) => s + r.value, 0);
  if (percent > 100) throw new Error(`Сумма процентов ${percent}%, а можно не больше 100%`);
  // округляем вниз, чтобы не раздать больше полученного
  const parts = rows.map((r) =>
    r.mode === "fixed" ? toMinor(r.value) : Math.floor((toMinor(amount) * r.value) / 100)
  );
  const rest = toMinor(amount) - parts.reduce((s, p) => s + p, 0);
  if (rest < 0) throw new Error("Распределено больше, чем получено");
  return { parts: parts.map(fromMinor), rest: fromMinor(rest) };
}

const TOUCHED = [
  "hisob:wallets",
  "hisob:transfers",
  "hisob:transactions",
  "hisob:goals",
  "hisob:goal_contributions",
  HISTORY,
];

/** Переводит уже полученные деньги: новый доход не создаётся. Всё или ничего */
export async function distributeSalary(
  sourceId: string,
  amount: number,
  template: SalaryTemplate
): Promise<SalaryRecord> {
  const { parts } = planSalary(amount, template.rows);
  const wallets = await walletRepo.list();
  const goals = await goalRepo.list();
  const source = wallets.find((w) => w.id === sourceId);
  if (!source) throw new Error("Выберите счёт, куда пришла зарплата");
  if (toMinor(source.balance) < parts.reduce((s, p) => s + toMinor(p), 0)) {
    throw new Error("На счёте не хватает денег для этого распределения");
  }

  const targets = template.rows.map((row, i) => {
    const [kind, id] = row.target.split(":");
    const found =
      kind === "goal"
        ? goals.find((g) => g.id === id && g.status === "active")
        : wallets.find((w) => w.id === id && !w.archived);
    if (!found) throw new Error("Счёт или цель из шаблона больше недоступны");
    if (id === sourceId) throw new Error("Нельзя переводить на тот же счёт");
    return { kind, id, name: found.name, amount: parts[i] };
  });

  const before = TOUCHED.map((key) => [key, readList<unknown>(key) ?? []] as const);
  try {
    for (const t of targets) {
      if (t.amount <= 0) continue;
      if (t.kind === "goal") {
        await goalRepo.addContribution(t.id, t.amount, today(), sourceId);
      } else {
        await transferRepo.create({
          from_wallet_id: sourceId,
          to_wallet_id: t.id,
          amount: t.amount,
          date: today(),
          note: `Зарплата: ${template.name}`,
        });
      }
    }
    const record: SalaryRecord = {
      id: newId(),
      date: today(),
      amount,
      template: template.name,
      parts: targets.map((t) => ({ name: t.name, amount: t.amount })),
    };
    writeList(HISTORY, [record, ...listSalaryHistory()]);
    return record;
  } catch (e) {
    before.forEach(([key, items]) => writeList(key, items));
    throw e;
  }
}