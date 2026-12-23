import { getActiveUser } from "@/lib/data/store";

const PREFIX = "hisob:";
const PRIVATE = new Set(["users", "session"]);

interface BackupFile {
  app: "hisob";
  version: 1 | 2;
  exported_at: string;
  data: Record<string, string>;
}

export function exportBackup(): string {
  const suffix = `:${getActiveUser()}`;
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(PREFIX) || !key.endsWith(suffix)) continue;
    data[key.slice(0, -suffix.length)] = localStorage.getItem(key) ?? "";
  }
  const file: BackupFile = {
    app: "hisob",
    version: 2,
    exported_at: new Date().toISOString(),
    data,
  };
  return JSON.stringify(file, null, 2);
}

export function downloadBackup(): void {
  const blob = new Blob([exportBackup()], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `hisob-backup-${new Date().toLocaleDateString("sv-SE")}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function fromLegacy(data: Record<string, string>): Record<string, string> {
  const entries = Object.entries(data)
    .map(([key, value]) => ({ parts: key.split(":"), value }))
    .filter((e) => e.parts.length === 3 && !PRIVATE.has(e.parts[1]));
  const ids = Array.from(new Set(entries.map((e) => e.parts[2])));
  let source = ids.includes(getActiveUser()) ? getActiveUser() : ids.length === 1 ? ids[0] : null;
  if (!source) {
    const email = (json: string | undefined): string[] => {
      const users = JSON.parse(json ?? "[]") as { id: string; email: string }[];
      return users.map((u) => `${u.id} ${u.email}`);
    };
    const mine = email(localStorage.getItem("hisob:users") ?? undefined)
      .find((u) => u.startsWith(`${getActiveUser()} `))?.split(" ")[1];
    source = email(data["hisob:users"])
      .find((u) => u.split(" ")[1] === mine)?.split(" ")[0] ?? null;
  }
  if (!source) throw new Error("В копии несколько пользователей: войдите с тем же email");
  return Object.fromEntries(
    entries.filter((e) => e.parts[2] === source).map((e) => [`${e.parts[0]}:${e.parts[1]}`, e.value])
  );
}

export function importBackup(json: string): number {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error("Файл повреждён или это не резервная копия");
  }
  const file = parsed as Partial<BackupFile>;
  if (file.app !== "hisob" || typeof file.data !== "object" || file.data === null) {
    throw new Error("Это не файл резервной копии Хисоб");
  }
  const data = file.version === 2 ? file.data : fromLegacy(file.data as Record<string, string>);
  let count = 0;
  for (const [key, value] of Object.entries(data)) {
    const name = key.slice(PREFIX.length);
    if (!key.startsWith(PREFIX) || PRIVATE.has(name) || typeof value !== "string") continue;
    localStorage.setItem(`${key}:${getActiveUser()}`, value);
    count += 1;
  }
  return count;
}