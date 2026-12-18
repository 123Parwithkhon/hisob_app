export const formatMoney = (value: number): string =>
  `${new Intl.NumberFormat("ru-RU").format(value)} сом.`;

/** "2026-12-14" -> "14.12" */
export function formatDate(iso: string | null): string {
  if (!iso) return "";
  const [, m, d] = iso.split("-");
  return `${d}.${m}`;
}