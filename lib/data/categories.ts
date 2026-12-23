import type { CategoryNode } from "@/lib/category-tree";
import { treeOrder } from "@/lib/category-tree";
import type { Budget, Recurring, Transaction, TxType } from "@/lib/types";
import { newId, readList, writeList } from "./store";

export interface CategoryRepository {
  list(): Promise<CategoryNode[]>;
  create(name: string, type: TxType, parentId?: string): Promise<CategoryNode>;
  update(id: string, patch: { name?: string; color?: string }): Promise<void>;
  move(id: string, direction: -1 | 1): Promise<void>;
  remove(id: string): Promise<void>;
}

const KEY = "hisob:categories";

const SEED: { name: string; type: TxType }[] = [
  { name: "Еда", type: "expense" },
  { name: "Учёба", type: "expense" },
  { name: "Транспорт", type: "expense" },
  { name: "Связь", type: "expense" },
  { name: "Одежда", type: "expense" },
  { name: "Здоровье", type: "expense" },
  { name: "Прочее", type: "expense" },
  { name: "Ойлик", type: "income" },
  { name: "Стипендия", type: "income" },
  { name: "Прочее", type: "income" },
];

function make(name: string, type: TxType, parentId?: string): CategoryNode {
  return {
    id: newId(),
    user_id: "local",
    name,
    type,
    icon: "tag",
    parent_id: parentId ?? null,
    created_at: new Date().toISOString(),
  };
}

function read(): CategoryNode[] {
  const saved = readList<CategoryNode>(KEY);
  if (saved) return saved;
  const initial = SEED.map((c) => make(c.name, c.type));
  writeList(KEY, initial);
  return initial;
}

/** Переносит ссылки на удаляемую категорию */
function reassign<T extends { category_id: string | null }>(key: string, from: string, to: string | null): void {
  const items = readList<T>(key);
  if (!items) return;
  writeList(key, items.map((i) => (i.category_id === from ? { ...i, category_id: to } : i)));
}

export const localCategoryRepo: CategoryRepository = {
  async list() {
    return treeOrder(read());
  },

  async create(name, type, parentId) {
    const category = make(name.trim(), type, parentId);
    writeList(KEY, [...read(), category]);
    return category;
  },

  async update(id, patch) {
    writeList(KEY, read().map((c) => (c.id === id ? { ...c, ...patch } : c)));
  },

  /** Меняет местами с соседней категорией того же уровня */
  async move(id, direction) {
    const items = read();
    const item = items.find((c) => c.id === id);
    if (!item) return;
    const siblings = items.filter(
      (c) => c.type === item.type && (c.parent_id ?? null) === (item.parent_id ?? null)
    );
    const other = siblings[siblings.indexOf(item) + direction];
    if (!other) return;
    writeList(KEY, items.map((c) => (c === item ? other : c === other ? item : c)));
  },

  async remove(id) {
    const items = read();
    const item = items.find((c) => c.id === id);
    if (!item) return;
    if (items.some((c) => c.parent_id === id)) throw new Error("Сначала удалите подкатегории");
    const parent = item.parent_id ?? null;
    reassign<Transaction>("hisob:transactions", id, parent);
    reassign<Recurring>("hisob:recurring", id, parent);
    const budgets = readList<Budget>("hisob:budgets");
    if (budgets) writeList("hisob:budgets", budgets.filter((b) => b.category_id !== id));
    writeList(KEY, items.filter((c) => c.id !== id));
  },
};