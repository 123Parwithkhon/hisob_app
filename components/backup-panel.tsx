"use client";

import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadBackup, importBackup } from "@/lib/backup";

export function BackupPanel() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!window.confirm("Заменить данные на этом устройстве данными из файла?")) {
      return;
    }
    try {
      const count = importBackup(await file.text());
      setMessage(`Восстановлено записей: ${count}. Перезагружаю…`);
      setTimeout(() => window.location.reload(), 800);
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : "Не удалось прочитать файл");
    }
  };

  return (
    <section className="mb-3 w-full min-w-0 rounded-lg border p-4 text-left">
      <p className="font-medium">Резервная копия</p>
      <p className="mb-3 mt-1 break-words text-sm text-muted-foreground">
        Данные хранятся только на этом устройстве. Сохраняй файл раз в неделю и
        держи его в надёжном месте: в нём вся твоя история.
      </p>

      <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
        <Button className="h-11 w-full" onClick={downloadBackup}>
          <Download className="h-4 w-4 shrink-0" /> Скачать
        </Button>
        <Button
          variant="outline"
          className="h-11 w-full"
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="h-4 w-4 shrink-0" /> Восстановить
        </Button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => void onFile(e)}
      />
      {message && (
        <p className="mt-3 break-words text-sm text-muted-foreground">{message}</p>
      )}
    </section>
  );
}