import { setRate, type Foreign } from "@/lib/currency";

export const RATES_URL = "https://open.er-api.com/v6/latest/USD";
const CODES: Foreign[] = ["USD", "RUB", "EUR"];

/** Ответ дан за 1 доллар, а нам нужно: сколько сомони за 1 единицу валюты */
export function toSomoniRates(data: unknown): [Foreign, number][] {
  const rates = (data as { result?: string; rates?: Record<string, number> } | null) ?? {};
  const tjs = rates.rates?.TJS;
  if (rates.result !== "success" || !tjs) throw new Error("Сервис курсов ответил с ошибкой");
  return CODES.map((c) => {
    const value = rates.rates![c];
    if (!(value > 0)) throw new Error(`Сервис не дал курс ${c}`);
    return [c, Math.round((tjs / value) * 1e6) / 1e6];
  });
}

export async function updateRates(): Promise<void> {
  const response = await fetch(RATES_URL, { credentials: "omit" });
  if (!response.ok) throw new Error("Курсы сейчас недоступны, введите вручную");
  for (const [currency, rate] of toSomoniRates(await response.json())) setRate(currency, rate);
}