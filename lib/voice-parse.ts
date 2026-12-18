import type { Category, TxStatus, TxType, Wallet } from "@/lib/types";

export interface VoiceResult {
  heard: string;
  amount: number | null;
  type: TxType;
  status: TxStatus;
  walletId: string | null;
  categoryId: string | null;
  title: string;
}

const norm = (s: string): string =>
  s
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^a-zа-яӣӯқғҳҷ0-9.,\s]/g, " ")
    .replace(/(\d)\s(?=\d{3}(\s|$))/g, "$1") // "1 000" -> "1000"
    .replace(/\s+/g, " ")
    .trim();

const WORDS: Record<string, number> = {
  ноль: 0, один: 1, одна: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5,
  шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10, одиннадцать: 11,
  двенадцать: 12, тринадцать: 13, четырнадцать: 14, пятнадцать: 15,
  шестнадцать: 16, семнадцать: 17, восемнадцать: 18, девятнадцать: 19,
  двадцать: 20, тридцать: 30, сорок: 40, пятьдесят: 50, шестьдесят: 60,
  семьдесят: 70, восемьдесят: 80, девяносто: 90, сто: 100, двести: 200,
  триста: 300, четыреста: 400, пятьсот: 500, шестьсот: 600, семьсот: 700,
  восемьсот: 800, девятьсот: 900,
};

const isDigits = (t: string): boolean => /^\d+([.,]\d+)?$/.test(t);
const isThousand = (t: string): boolean => t.startsWith("тысяч") || t === "тыс";
const isMillion = (t: string): boolean => t.startsWith("миллион");
const isNumberToken = (t: string): boolean =>
  isDigits(t) || t in WORDS || isThousand(t) || isMillion(t);

function extractAmount(tokens: string[]): { amount: number | null; used: Set<number> } {
  const used = new Set<number>();
  const start = tokens.findIndex(isNumberToken);
  if (start === -1) return { amount: null, used };

  let total = 0;
  let current = 0;
  let i = start;
  for (; i < tokens.length && isNumberToken(tokens[i]); i += 1) {
    const t = tokens[i];
    used.add(i);
    if (isDigits(t)) current += parseFloat(t.replace(",", "."));
    else if (isThousand(t)) {
      total += (current || 1) * 1000;
      current = 0;
    } else if (isMillion(t)) {
      total += (current || 1) * 1_000_000;
      current = 0;
    } else current += WORDS[t];
  }
  const amount = total + current;
  return { amount: amount > 0 ? amount : null, used };
}

function levenshtein(a: string, b: string): number {
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const tmp = dp[j];
      dp[j] = Math.min(
        dp[j] + 1,
        dp[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** Похожесть двух слов, 0..1. Учитывает русские окончания */
function similarity(a: string, b: string): number {
  if (a === b) return 1;
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p += 1;
  const minLen = Math.min(a.length, b.length);
  const maxLen = Math.max(a.length, b.length);
  if (p >= Math.max(2, minLen - 1) && p / maxLen >= 0.6) return 0.9;
  if (maxLen >= 5) {
    const ratio = 1 - levenshtein(a, b) / maxLen;
    if (ratio >= 0.75) return ratio;
  }
  return 0;
}

interface Named {
  id: string;
  name: string;
}

/** Ищет среди ещё не использованных слов то, что лучше всего подходит к названию */
function bestMatch(
  items: Named[],
  tokens: string[],
  used: Set<number>
): { id: string; index: number } | null {
  let best: { id: string; index: number; score: number } | null = null;
  for (const item of items) {
    const words = norm(item.name).split(" ").filter((w) => w.length >= 2);
    for (let i = 0; i < tokens.length; i += 1) {
      if (used.has(i)) continue;
      for (const w of words) {
        const score = similarity(tokens[i], w);
        if (score > 0 && (!best || score > best.score)) {
          best = { id: item.id, index: i, score };
        }
      }
    }
  }
  return best ? { id: best.id, index: best.index } : null;
}

const STOP = new Set([
  "сомони", "сомон", "сом", "руб", "рублей", "на", "в", "из", "за", "по",
  "для", "и", "с", "со", "от",
]);

const capitalize = (s: string): string =>
  s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

export function parseVoice(
  text: string,
  wallets: Wallet[],
  categories: Category[]
): VoiceResult {
  const tokens = norm(text).split(" ").filter(Boolean);
  const { amount, used } = extractAmount(tokens);

  let status: TxStatus = "actual";
  let type: TxType = "expense";
  let incomeWord = false;

  tokens.forEach((t, i) => {
    if (t.startsWith("план")) {
      status = "planned";
      used.add(i);
    } else if (
      t.startsWith("доход") ||
      t.startsWith("приход") ||
      t.startsWith("получ") ||
      t.startsWith("пришл")
    ) {
      incomeWord = true;
      used.add(i);
    } else if (t === "расход" || t.startsWith("потратил")) {
      used.add(i);
    } else if (STOP.has(t)) {
      used.add(i);
    }
  });

  // Конверт ищем первым: "ойлик" есть и среди конвертов, и среди категорий
  const wallet = bestMatch(
    wallets.map((w) => ({ id: w.id, name: w.name })),
    tokens,
    used
  );
  if (wallet) used.add(wallet.index);

  const byType = (t: TxType): Named[] =>
    categories.filter((c) => c.type === t).map((c) => ({ id: c.id, name: c.name }));

  let category: { id: string; index: number } | null = null;
  if (incomeWord) {
    type = "income";
    category = bestMatch(byType("income"), tokens, used);
  } else {
    category = bestMatch(byType("expense"), tokens, used);
    if (!category) {
      const inc = bestMatch(byType("income"), tokens, used);
      if (inc) {
        category = inc;
        type = "income";
      }
    }
  }
  if (category) used.add(category.index);

  const title = capitalize(tokens.filter((_, i) => !used.has(i)).join(" "));

  return {
    heard: text,
    amount,
    type,
    status,
    walletId: wallet?.id ?? null,
    categoryId: category?.id ?? null,
    title,
  };
}