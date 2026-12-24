import { describe, expect, it } from "vitest";
import { auth } from "@/lib/auth";
import { transactionRepo, walletRepo } from "@/lib/data";
import { setActiveUser } from "@/lib/data/store";
import { startDemo } from "@/lib/demo";

function storage() {
  const mem = new Map<string, string>();
  return {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    get length() { return mem.size; },
  } as Storage;
}
globalThis.localStorage = storage();
globalThis.sessionStorage = storage();
Object.assign(globalThis, { caches: { delete: async () => true } });

describe("демо-режим", () => {
  it("не трогает настоящие данные и сеанс, а сброс не дублирует записи", async () => {
    setActiveUser("real");
    await walletRepo.list();
    const before = localStorage.getItem("hisob:wallets:real");
    localStorage.setItem("hisob:session", "real");

    await startDemo();
    const count = (await transactionRepo.list()).length;
    await startDemo();
    expect((await transactionRepo.list()).length).toBe(count);
    expect((await walletRepo.list()).every((w) => w.balance > 0)).toBe(true);
    expect((await auth.getUser())?.id).toBe("demo");

    await auth.signOut();
    expect(localStorage.getItem("hisob:session")).toBe("real");
    expect(localStorage.getItem("hisob:wallets:real")).toBe(before);
  });
});