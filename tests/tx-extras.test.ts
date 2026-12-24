import { beforeEach, describe, expect, it } from "vitest";
import { transactionRepo, walletRepo } from "@/lib/data";
import { setActiveUser, today } from "@/lib/data/store";
import { duplicateTx, setNote } from "@/lib/tx-extras";

const mem = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
} as Storage;

beforeEach(() => {
  mem.clear();
  setActiveUser("u1");
});

describe("повтор операции", () => {
  it("меняет баланс и сохраняет комментарий оригинала", async () => {
    const [w] = await walletRepo.list();
    const tx = await transactionRepo.create({ wallet_id: w.id, category_id: null, amount: 10, type: "expense", status: "actual", date: today(), title: "Обед" });
    setNote(tx.id, " с друзьями ");
    await duplicateTx(tx);

    const all = await transactionRepo.list();
    expect(all).toHaveLength(2);
    expect(all.find((t) => t.id === tx.id)?.note).toBe("с друзьями");
    expect((await walletRepo.list())[0].balance).toBe(-20);
  });
});