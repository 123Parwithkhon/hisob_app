"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, ChevronDown, Eye, EyeOff, Plus } from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { TransferForm } from "@/components/transfer-form";
import { WalletForm } from "@/components/wallet-form";
import { WalletManage } from "@/components/wallet-manage";
import { Button } from "@/components/ui/button";
import { transferRepo, walletRepo } from "@/lib/data";
import { useUrlAction } from "@/lib/use-url-action";
import type { WalletInput } from "@/lib/data/wallets";
import { maskMoney } from "@/lib/format";
import { WALLET_ICONS } from "@/lib/icons";
import { useHideAmounts } from "@/lib/use-hide";
import { groupWallets, splitTotals, walletSubtitle } from "@/lib/wallet-kinds";
import type { Wallet } from "@/lib/types";

function WalletRow({
  wallet,
  hidden,
  onOpen,
}: {
  wallet: Wallet;
  hidden: boolean;
  onOpen: () => void;
}) {
  const Icon = WALLET_ICONS[wallet.icon] ?? WALLET_ICONS.wallet;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-center gap-3 rounded-xl border bg-card p-3 text-left active:bg-muted"
    >
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white"
        style={{ backgroundColor: wallet.color }}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{wallet.name}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {walletSubtitle(wallet)}
        </span>
      </span>
      <span className="shrink-0 font-semibold">
        {maskMoney(wallet.balance, hidden)}
      </span>
    </button>
  );
}

export default function WalletsPage() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [selected, setSelected] = useState<Wallet | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [hidden, toggleHidden] = useHideAmounts();

  const refresh = useCallback(async () => {
    setWallets(await walletRepo.list());
  }, []);
  const openTransfer = useCallback(() => setTransferOpen(true), []);
  useUrlAction("transfer", wallets.length > 0, openTransfer);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const active = useMemo(() => wallets.filter((w) => !w.archived), [wallets]);
  const archived = useMemo(() => wallets.filter((w) => w.archived), [wallets]);
  const groups = useMemo(() => groupWallets(wallets), [wallets]);
  const totals = useMemo(() => splitTotals(wallets), [wallets]);

  const toggleGroup = (kind: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });

  const createWallet = async (input: WalletInput) => {
    await walletRepo.create(input);
    setNewOpen(false);
    await refresh();
  };

  const transfer = async (
    from: string,
    to: string,
    amount: number,
    date: string,
    note: string
  ) => {
    await transferRepo.create({
      from_wallet_id: from,
      to_wallet_id: to,
      amount,
      date,
      note,
    });
    setTransferOpen(false);
    await refresh();
  };

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-40 pt-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Счета</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={toggleHidden}
            aria-label={hidden ? "Показать суммы" : "Скрыть суммы"}
            className="rounded-full border p-2.5"
          >
            {hidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
          <Button
            variant="outline"
            onClick={() => setTransferOpen(true)}
            disabled={active.length < 2}
          >
            <ArrowLeftRight className="h-4 w-4" /> Перевод
          </Button>
        </div>
      </div>

      <div className="mb-6 rounded-2xl bg-primary p-4 text-primary-foreground">
        <p className="text-sm opacity-90">Общий баланс</p>
        <p className="text-3xl font-bold">{maskMoney(totals.included, hidden)}</p>
        {totals.excluded !== 0 && (
          <p className="mt-1 text-sm opacity-90">
            Вне общего баланса: {maskMoney(totals.excluded, hidden)}
          </p>
        )}
      </div>

      {groups.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Счетов пока нет. Нажми «+», чтобы добавить.
        </p>
      )}

      <div className="space-y-5">
        {groups.map((g) => {
          const isCollapsed = collapsed.has(g.kind);
          return (
            <section key={g.kind}>
              <button
                type="button"
                onClick={() => toggleGroup(g.kind)}
                className="flex w-full items-center justify-between py-2"
              >
                <span className="flex items-center gap-2 font-semibold">
                  <ChevronDown
                    className={`h-5 w-5 transition ${
                      isCollapsed ? "-rotate-90" : ""
                    }`}
                  />
                  {g.label}
                  <span className="text-sm font-normal text-muted-foreground">
                    {g.items.length}
                  </span>
                </span>
                <span className="text-sm text-muted-foreground">
                  {maskMoney(g.total, hidden)}
                </span>
              </button>
              {!isCollapsed && (
                <div className="space-y-2">
                  {g.items.map((w) => (
                    <WalletRow
                      key={w.id}
                      wallet={w}
                      hidden={hidden}
                      onOpen={() => setSelected(w)}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {archived.length > 0 && (
        <section className="mt-8">
          <button
            type="button"
            onClick={() => setArchiveOpen((v) => !v)}
            className="flex w-full items-center gap-2 py-2 font-semibold text-muted-foreground"
          >
            <ChevronDown
              className={`h-5 w-5 transition ${archiveOpen ? "" : "-rotate-90"}`}
            />
            Архив ({archived.length})
          </button>
          {archiveOpen && (
            <div className="space-y-2 opacity-70">
              {archived.map((w) => (
                <WalletRow
                  key={w.id}
                  wallet={w}
                  hidden={hidden}
                  onOpen={() => setSelected(w)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      <Button
        size="icon"
        aria-label="Добавить счёт"
        onClick={() => setNewOpen(true)}
        className="fixed bottom-24 right-6 h-14 w-14 rounded-full shadow-lg"
      >
        <Plus className="h-7 w-7" />
      </Button>

      <BottomSheet open={newOpen} onClose={() => setNewOpen(false)} title="Новый счёт">
        <WalletForm onSubmit={createWallet} />
      </BottomSheet>

      <BottomSheet
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="Перевод между счетами"
      >
        <TransferForm wallets={active} onSubmit={transfer} />
      </BottomSheet>

      {selected && (
        <WalletManage
          key={selected.id}
          wallet={selected}
          wallets={active}
          hidden={hidden}
          onClose={() => setSelected(null)}
          onChanged={refresh}
        />
      )}
    </main>
  );
}