import { formatDate, maskMoney } from "@/lib/format";
import type { SafeToSpend } from "@/lib/safe-to-spend";

export function SafeToSpendCard({ data, hidden }: { data: SafeToSpend; hidden: boolean }) {
  const rows: [string, number][] = [
    ["На счетах для трат", data.available],
    ["Запланированные расходы", -data.planned],
    ["Регулярные платежи", -data.recurring],
    ["Долги к оплате", -data.debts],
  ];

  return (
    <section className="mb-8 rounded-xl border p-4">
      <p className="text-sm text-muted-foreground">Можно потратить сегодня</p>
      <p className="text-3xl font-bold">{maskMoney(data.perDay, hidden)}</p>
      {data.free < 0 && (
        <p className="mt-1 text-sm text-red-600">
          Не хватает на обязательства: {maskMoney(-data.free, hidden)}
        </p>
      )}
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer py-1 font-medium text-primary">Как посчитано</summary>
        <dl className="mt-2 space-y-1">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{maskMoney(value === 0 ? 0 : value, hidden)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3 border-t pt-1 font-semibold">
            <dt>Свободно</dt>
            <dd>{maskMoney(data.free, hidden)}</dd>
          </div>
        </dl>
        <p className="mt-2 text-muted-foreground">
          Делим на {data.days} дн. до {formatDate(data.until)} включительно (
          {data.untilIncome ? "день перед следующим доходом" : "конец месяца"}). Накопления,
          депозиты и ожидаемые доходы не учитываются.
        </p>
      </details>
    </section>
  );
}