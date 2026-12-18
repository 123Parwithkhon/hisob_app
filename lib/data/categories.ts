import type { Category, TxType } from "@/lib/types";
import { newId, readList, writeList } from "./store";

export interface CategoryRepository {
  list(): Promise<Category[]>;
  create(name: string, type: TxType): Promise<Category>;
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

function make(name: string, type: TxType): Category {
  return {
    id: newId(),
    user_id: "local",
    name,
    type,
    icon: "tag",
    created_at: new Date().toISOString(),
  };
}

function read(): Category[] {
  const saved = readList<Category>(KEY);
  if (saved) return saved;
  const initial = SEED.map((c) => make(c.name, c.type));
  writeList(KEY, initial);
  return initial;
}

export const localCategoryRepo: CategoryRepository = {
  async list() {
    return read();
  },
  async create(name, type) {
    const category = make(name.trim(), type);
    writeList(KEY, [...read(), category]);
    return category;
  },
};