"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/toggle";
import type { CategoryNode } from "@/lib/category-tree";
import { categoryRepo } from "@/lib/data";
import { WALLET_COLORS } from "@/lib/icons";
import type { TxType } from "@/lib/types";

/** Что сейчас открыто в форме: новая (под)категория или редактирование */
type Form = { id?: string; parentId?: string; name: string; color: string };

const emptyForm: Form = { name: "", color: WALLET_COLORS[0] };

export default function CategoriesPage() {
  const [items, setItems] = useState<CategoryNode[]>([]);
  const [type, setType] = useState<TxType>("expense");
  const [form, setForm] = useState<Form>(emptyForm);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setItems(await categoryRepo.list());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Не получилось");
    }
    setDeleting(null);
    await refresh();
  };

  const save = () =>
    run(async () => {
      if (form.id) {
        await categoryRepo.update(form.id, { name: form.name.trim(), color: form.color });
      } else {
        const created = await categoryRepo.create(form.name, type, form.parentId);
        await categoryRepo.update(created.id, { color: form.color });
      }
      setForm(emptyForm);
    });

  const parent = items.find((c) => c.id === form.parentId);
  const title = form.id
    ? "Изменить категорию"
    : parent
      ? `Подкатегория в «${parent.name}»`
      : "Новая категория";

  const icon = "rounded-md p-2 active:bg-muted";

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-28 pt-6">
      <Link href="/cabinet/more" className="mb-4 flex items-center gap-1 text-sm text-muted-foreground">
        <ArrowLeft className="h-4 w-4" /> Ещё
      </Link>
      <h1 className="mb-4 text-2xl font-bold">Категории</h1>

      <Toggle<TxType>
        value={type}
        onChange={(t) => {
          setType(t);
          setForm(emptyForm);
        }}
        options={[
          { value: "expense", label: "Расходы" },
          { value: "income", label: "Доходы" },
        ]}
      />

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <ul className="my-4 divide-y rounded-xl border">
        {items
          .filter((c) => c.type === type)
          .map((c) => (
            <li key={c.id} className={`flex items-center gap-1 py-1 pr-1 ${c.parent_id ? "pl-9" : "pl-3"}`}>
              <span className="mr-2 h-3 w-3 shrink-0 rounded-full" style={{ background: c.color ?? "#94a3b8" }} />
              <span className={`min-w-0 flex-1 truncate ${c.parent_id ? "text-sm" : "font-medium"}`}>{c.name}</span>
              {deleting === c.id ? (
                <>
                  <button type="button" className={`${icon} text-sm font-semibold text-red-600`} onClick={() => void run(() => categoryRepo.remove(c.id))}>
                    Удалить
                  </button>
                  <button type="button" className={`${icon} text-sm`} onClick={() => setDeleting(null)}>
                    Отмена
                  </button>
                </>
              ) : (
                <>
                  {!c.parent_id && (
                    <button type="button" aria-label="Добавить подкатегорию" className={icon} onClick={() => setForm({ ...emptyForm, parentId: c.id, color: c.color ?? emptyForm.color })}>
                      <Plus className="h-4 w-4" />
                    </button>
                  )}
                  <button type="button" aria-label="Выше" className={icon} onClick={() => void run(() => categoryRepo.move(c.id, -1))}>
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label="Ниже" className={icon} onClick={() => void run(() => categoryRepo.move(c.id, 1))}>
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label="Изменить" className={icon} onClick={() => setForm({ id: c.id, name: c.name, color: c.color ?? emptyForm.color })}>
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button type="button" aria-label="Удалить" className={icon} onClick={() => setDeleting(c.id)}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </>
              )}
            </li>
          ))}
      </ul>

      <section className="space-y-3 rounded-xl border p-3">
        <h2 className="font-semibold">{title}</h2>
        <input
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Название"
          className="w-full rounded-lg border bg-background px-3 py-3 text-base"
        />
        <div className="flex flex-wrap gap-2">
          {WALLET_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Цвет ${color}`}
              aria-pressed={form.color === color}
              onClick={() => setForm({ ...form, color })}
              className={`h-9 w-9 rounded-full border-4 ${form.color === color ? "border-foreground" : "border-transparent"}`}
              style={{ background: color }}
            />
          ))}
        </div>
        <div className="flex gap-2">
          <Button className="h-12 flex-1" onClick={() => void save()} disabled={!form.name.trim()}>
            {form.id ? "Сохранить" : "Добавить"}
          </Button>
          {(form.id || form.parentId) && (
            <Button className="h-12" variant="outline" onClick={() => setForm(emptyForm)}>
              Отмена
            </Button>
          )}
        </div>
      </section>
    </main>
  );
}