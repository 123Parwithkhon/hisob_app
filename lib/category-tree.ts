import type { Category } from "@/lib/types";

export type CategoryNode = Category & { parent_id?: string | null; color?: string };

/** Подкатегории идут сразу после своей категории */
export function treeOrder(items: CategoryNode[]): CategoryNode[] {
  return items
    .filter((c) => !c.parent_id)
    .flatMap((p) => [p, ...items.filter((c) => c.parent_id === p.id)]);
}

/** Категория вместе с подкатегориями: расходы подкатегорий входят в её бюджет */
export function withChildren(items: CategoryNode[], id: string): Set<string> {
  return new Set([id, ...items.filter((c) => c.parent_id === id).map((c) => c.id)]);
}