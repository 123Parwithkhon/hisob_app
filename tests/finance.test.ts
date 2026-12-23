import { beforeEach, describe, expect, it } from "vitest";
import { exportBackup, importBackup } from "@/lib/backup";
import { balanceOn } from "@/lib/balance-history";
import { debtRepo, goalRepo, transactionRepo, transferRepo, walletRepo } from "@/lib/data";
import { migrate } from "@/lib/data/migrate";
import { setActiveUser, today } from "@/lib/data/store";
import { monthTotals } from "@/lib/reports-calc";

const mem = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
  key: (i: number) => Array.from(mem.keys())[i] ?? null,
  clear: () => mem.clear(),
  get length() { return mem.size; },
};

const wallets = () => walletRepo.list();
const tx = (wallet_id: string, amount: number, type: "income" | "expense") =>
  transactionRepo.create({ wallet_id, category_id: null, amount, type, status: "actual", date: today(), title: "" });

beforeEach(() => {
  mem.clear();
  setActiveUser("u1");
});

describe("балансы", () => {
  it("считает дирамы без ошибок и совпадает с историей", async () => {
    const [a, b] = await wallets();
    await tx(a.id, 0.1, "income");
    await tx(a.id, 0.2, "income");
    await transferRepo.create({ from_wallet_id: a.id, to_wallet_id: b.id, amount: 0.3, date: today(), note: "" });
    const [a2, b2] = await wallets();
    expect([a2.balance, b2.balance]).toEqual([0, 0.3]);
    expect(balanceOn(b2, await transactionRepo.list(), await transferRepo.list(), today())).toBe(0.3);
  });

  it("миграция восстанавливает начальный баланс", async () => {
    const [a] = await wallets();
    await tx(a.id, 50, "expense");
    const old = (await wallets()).map((w) => ({ ...w, opening_balance: undefined, balance: w.id === a.id ? 950 : 0 }));
    mem.set("hisob:wallets:u1", JSON.stringify(old));
    migrate();
    expect((await wallets())[0].opening_balance).toBe(1000);
  });
});

describe("цели и долги", () => {
  it("взнос не расход; удаление и отмена меняют прогресс", async () => {
    const [a] = await wallets();
    const goal = await goalRepo.create({ name: "Ноутбук", target_amount: 100, target_date: null });
    await goalRepo.addContribution(goal.id, 100, today(), a.id);
    const [op] = await transactionRepo.list();
    expect(monthTotals([op], today().slice(0, 7)).expense).toBe(0);

    await transactionRepo.remove(op.id);
    expect((await goalRepo.list())[0]).toMatchObject({ current_amount: 0, status: "active" });
    await transactionRepo.restore(op);
    expect((await goalRepo.list())[0]).toMatchObject({ current_amount: 100, status: "completed" });
  });

  it("старый платёж по долгу связывается при миграции", async () => {
    const [a] = await wallets();
    const debt = await debtRepo.create({ counterparty_name: "Али", type: "i_owe", principal_amount: 100, interest_rate: 0, interest_period: "month", start_date: today(), due_date: null, description: "" });
    await debtRepo.addPayment(debt.id, 40, today(), a.id);
    const stripped = (await transactionRepo.list()).map((t) => ({ ...t, kind: undefined, link_id: undefined }));
    mem.set("hisob:transactions:u1", JSON.stringify(stripped));
    migrate();
    await transactionRepo.remove(stripped[0].id);
    expect(await debtRepo.listPayments()).toEqual([]);
    expect((await debtRepo.list())[0].status).toBe("active");
  });
});

describe("резервная копия", () => {
  it("не содержит паролей и восстанавливается под другим id", async () => {
    mem.set("hisob:users", '[{"password_hash":"secret"}]');
    await wallets();
    const file = exportBackup();
    expect(file).not.toContain("secret");
    mem.clear();
    setActiveUser("u2");
    importBackup(file);
    expect(mem.has("hisob:wallets:u2")).toBe(true);
  });

  it("читает старый формат и не импортирует учётные записи", () => {
    importBackup(JSON.stringify({ app: "hisob", version: 1, data: { "hisob:users": "[]", "hisob:wallets:old": "[]" } }));
    expect(mem.has("hisob:wallets:u1")).toBe(true);
    expect(mem.has("hisob:users")).toBe(false);
  });
});