let activeUser = "guest";

export function setActiveUser(id: string): void {
  activeUser = id;
}

export const getActiveUser = (): string => activeUser;

const scoped = (key: string): string => `${key}:${activeUser}`;

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function readList<T>(key: string): T[] | null {
  try {
    const raw = localStorage.getItem(scoped(key));
    return raw ? (JSON.parse(raw) as T[]) : null;
  } catch {
    return null;
  }
}

export function writeList<T>(key: string, items: T[]): void {
  localStorage.setItem(scoped(key), JSON.stringify(items));
}

export function today(): string {
  return new Date().toLocaleDateString("sv-SE");
}