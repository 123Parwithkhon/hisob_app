export const formatMoney = (value: number): string =>
  `${new Intl.NumberFormat("ru-RU").format(value)} сом.`;

export function formatDate(iso: string | null): string {
  if (!iso) return "";
  const [, m, d] = iso.split("-");
  return `${d}.${m}`;
}
export const maskMoney = (value: number, hidden: boolean): string =>
  hidden ? "••••" : formatMoney(value);