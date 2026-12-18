"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/toggle";
import { categoryRepo } from "@/lib/data";
import type { Category, TxType } from "@/lib/types";

export default function CategoriesPage() {
  const [items, setItems] = useState<Category[]>([]);
  const [type, setType] = useState<TxType>("expense");
  const [name, setName] = useState("");

  const refresh = useCallback(async () => {
    setItems(await categoryRepo.list());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const add = async () => {
    if (!name.trim()) return;
    await categoryRepo.create(name, type);
    setName("");
    await refresh();
  };

  const visible = items.filter((c) => c.type === type);

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-28 pt-6">
      <Link
        href="/cabinet/profile"
        className="mb-4 flex items-center gap-1 text-sm text-muted-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Профиль
      </Link>
      <h1 className="mb-4 text-2xl font-bold">Категории</h1>

      <Toggle<TxType>
        value={type}
        onChange={setType}
        options={[
          { value: "expense", label: "Расходы" },
          { value: "income", label: "Доходы" },
        ]}
      />

      <div className="my-4 flex flex-wrap gap-2">
        {visible.map((c) => (
          <span key={c.id} className="rounded-full border px-3.5 py-1.5 text-sm">
            {c.name}
          </span>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Новая категория"
          className="min-w-0 flex-1 rounded-lg border bg-background px-3 py-3 text-base"
        />
        <Button className="h-12" onClick={() => void add()} disabled={!name.trim()}>
          Добавить
        </Button>
      </div>
    </main>
  );
}