// Ключ без префикса "hisob:", поэтому PIN не попадает в резервную копию
const key = (userId: string): string => `hisob-ui:pin:${userId}`;

interface StoredPin {
  salt: string;
  hash: string;
}

async function digest(pin: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${pin}`);
  const buffer = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const hasPin = (userId: string): boolean =>
  localStorage.getItem(key(userId)) !== null;

export async function savePin(userId: string, pin: string): Promise<void> {
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16))).join("-");
  const stored: StoredPin = { salt, hash: await digest(pin, salt) };
  localStorage.setItem(key(userId), JSON.stringify(stored));
}

export async function checkPin(userId: string, pin: string): Promise<boolean> {
  const raw = localStorage.getItem(key(userId));
  if (!raw) return true;
  const stored = JSON.parse(raw) as StoredPin;
  return (await digest(pin, stored.salt)) === stored.hash;
}

export const removePin = (userId: string): void =>
  localStorage.removeItem(key(userId));