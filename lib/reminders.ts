import { debtRepo, recurringRepo, transactionRepo } from "@/lib/data";
import { today } from "@/lib/data/store";
import { calcDebt } from "@/lib/debts-calc";
import { addDays, txDate, upcomingOccurrences } from "@/lib/recurring-calc";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const ENABLED_KEY = "hisob-ui:notify";
const DIGEST_CACHE = "hisob-digest";
const DIGEST_URL = `${BASE}/__digest`;
const STATE_URL = `${BASE}/__state`;
const SYNC_TAG = "hisob-reminders";

export interface Reminder {
  /** Дата, к которой нужно сделать */
  date: string;
  title: string;
  /** Уникальный ключ, чтобы не напоминать дважды */
  key: string;
}

interface NotifyState {
  date: string;
  keys: string[];
}

interface PeriodicSyncManager {
  register(tag: string, options?: { minInterval: number }): Promise<void>;
  unregister(tag: string): Promise<void>;
}
type SyncRegistration = ServiceWorkerRegistration & {
  periodicSync?: PeriodicSyncManager;
};

export type EnableResult = "on" | "denied" | "unsupported";

export const remindersSupported = (): boolean => "Notification" in window;
export const remindersEnabled = (): boolean =>
  remindersSupported() &&
  Notification.permission === "granted" &&
  localStorage.getItem(ENABLED_KEY) === "1";

async function readCache<T>(url: string): Promise<T | null> {
  const cache = await caches.open(DIGEST_CACHE);
  const hit = await cache.match(url);
  return hit ? ((await hit.json()) as T) : null;
}

async function writeCache(url: string, data: unknown): Promise<void> {
  const cache = await caches.open(DIGEST_CACHE);
  await cache.put(url, new Response(JSON.stringify(data)));
}

/** Что нужно сделать до даты until включительно: план, расписания, долги */
async function collect(until: string): Promise<Reminder[]> {
  const [txs, rules, debts, payments] = await Promise.all([
    transactionRepo.list(),
    recurringRepo.list(),
    debtRepo.list(),
    debtRepo.listPayments(),
  ]);
  const make = (date: string, title: string): Reminder => ({
    date,
    title,
    key: `${date}|${title}`,
  });

  const planned = txs
    .filter((t) => t.status === "planned" && txDate(t) <= until)
    .map((t) =>
      make(txDate(t), t.title ?? (t.type === "income" ? "Доход" : "Расход"))
    );
  const scheduled = upcomingOccurrences(rules, until).map((o) =>
    make(o.date, o.rule.title)
  );
  const due = debts
    .filter(
      (d) =>
        d.status !== "paid" &&
        d.due_date !== null &&
        d.due_date <= until &&
        calcDebt(d, payments).remaining > 0
    )
    .map((d) => make(d.due_date ?? until, `Долг: ${d.counterparty_name}`));

  return [...planned, ...scheduled, ...due].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
}

/** Запоминает ближайшие 14 дней, чтобы service worker мог напомнить, пока приложение закрыто */
export async function refreshDigest(): Promise<void> {
  if (!remindersEnabled()) return;
  await writeCache(DIGEST_URL, {
    items: await collect(addDays(today(), 14)),
  });
}

export async function clearDigest(): Promise<void> {
  await caches.delete(DIGEST_CACHE);
}

async function show(title: string, body: string): Promise<void> {
  const registration = await navigator.serviceWorker?.getRegistration();
  if (registration) {
    await registration.showNotification(title, {
      body,
      tag: SYNC_TAG,
      icon: `${BASE}/icons/icon-192.png`,
      data: { url: `${BASE}/cabinet/` },
    });
  } else {
    // режим разработки без service worker
    new Notification(title, { body });
  }
}

/** Показывает то, что на сегодня или просрочено, один раз на каждый пункт */
export async function checkReminders(): Promise<void> {
  if (!remindersEnabled()) return;
  const now = today();
  const state = await readCache<NotifyState>(STATE_URL);
  const seen = state && state.date === now ? state.keys : [];
  const fresh = (await collect(now)).filter((r) => !seen.includes(r.key));
  if (fresh.length > 0) {
    const names = fresh
      .slice(0, 4)
      .map((r) => (r.date < now ? `просрочено: ${r.title}` : r.title))
      .join(", ");
    const more = fresh.length > 4 ? ` и ещё ${fresh.length - 4}` : "";
    await show("Хисоб: нужно сделать", `${names}${more}`);
    await writeCache(STATE_URL, {
      date: now,
      keys: [...seen, ...fresh.map((r) => r.key)],
    });
  }
  await refreshDigest();
}

export async function enableReminders(): Promise<EnableResult> {
  if (!remindersSupported()) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "denied";
  localStorage.setItem(ENABLED_KEY, "1");

  // Chrome на Android умеет будить установленное приложение раз в сутки примерно
  const registration = (await navigator.serviceWorker?.getRegistration()) as
    | SyncRegistration
    | undefined;
  await registration?.periodicSync
    ?.register(SYNC_TAG, { minInterval: 12 * 60 * 60 * 1000 })
    .catch(() => undefined);

  await checkReminders();
  return "on";
}

export async function disableReminders(): Promise<void> {
  localStorage.removeItem(ENABLED_KEY);
  const registration = (await navigator.serviceWorker?.getRegistration()) as
    | SyncRegistration
    | undefined;
  await registration?.periodicSync?.unregister(SYNC_TAG).catch(() => undefined);
  await clearDigest();
}