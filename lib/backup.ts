const PREFIX = "hisob:";
const SESSION_KEY = "hisob:session";

interface BackupFile {
  app: "hisob";
  version: 1;
  exported_at: string;
  data: Record<string, string>;
}

export function exportBackup(): string {
  const data: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key && key.startsWith(PREFIX) && key !== SESSION_KEY) {
      data[key] = localStorage.getItem(key) ?? "";
    }
  }
  const file: BackupFile = {
    app: "hisob",
    version: 1,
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

/** Возвращает число восстановленных ключей */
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
  let count = 0;
  for (const [key, value] of Object.entries(file.data)) {
    if (key.startsWith(PREFIX) && key !== SESSION_KEY && typeof value === "string") {
      localStorage.setItem(key, value);
      count += 1;
    }
  }
  return count;
}