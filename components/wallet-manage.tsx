"use client";

import { useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Landmark,
  Pencil,
  type LucideIcon,
} from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { TransferForm } from "@/components/transfer-form";
import { WalletForm } from "@/components/wallet-form";
import { Button } from "@/components/ui/button";
import { transactionRepo, transferRepo, walletRepo } from "@/lib/data";
import { today } from "@/lib/data/store";
import type { WalletInput } from "@/lib/data/wallets";
import { formatMoney, maskMoney } from "@/lib/format";
import { round2, walletSubtitle } from "@/lib/wallet-kinds";
import type { Wallet } from "@/lib/types";

type Mode = "menu" | "transfer" | "reconcile" | "edit";

interface Props {
  wallet: Wallet;
  wallets: Wallet[]; // активные, для выбора получателя
  hidden: boolean;
  onClose: () => void;
  onChanged: () => Promise<void>;
}

function Tile({
  icon: Icon,
  label,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 rounded-xl border p-4 text-sm font-medium active:bg-muted"
    >
      <Icon className="h-6 w-6" />
      {label}
    </button>
  );
}

function ReconcileForm({
  wallet,
  onSubmit,
}: {
  wallet: Wallet;
  onSubmit: (bank: number) => Promise<void>;
}) {
  const [value, setValue] = useState(String(wallet.balance));
  const [saving, setSaving] = useState(false);

  const bank = Number(value.replace(",", ".").replace(/\s/g, ""));
  const valid = value.trim() !== "" && Number.isFinite(bank);
  const diff = valid ? round2(bank - wallet.balance) : 0;

  const submit = async () => {
    if (!valid || diff === 0) return;
    setSaving(true);
    try {
      await onSubmit(bank);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        В Хисоб сейчас: {formatMoney(wallet.balance)}. Введи сумму, которую
        показывает банк.
      </p>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        inputMode="decimal"
        autoFocus
        className="w-full rounded-lg border bg-background px-3 py-4 text-center text-3xl font-bold"
      />
      {valid && (
        <p className="rounded-lg bg-muted p-3 text-sm">
          {diff === 0
            ? "Баланс совпадает с банком."
            : diff > 0
              ? `В банке больше на ${formatMoney(diff)}. Добавлю доход «Сверка с банком».`
              : `В банке меньше на ${formatMoney(-diff)}. Добавлю расход «Сверка с банком».`}
        </p>
      )}
      <Button
        className="h-12 w-full text-base"
        onClick={() => void submit()}
        disabled={!valid || diff === 0 || saving}
      >
        Сверить
      </Button>
    </div>
  );
}

export function WalletManage({
  wallet,
  wallets,
  hidden,
  onClose,
  onChanged,
}: Props) {
  const [mode, setMode] = useState<Mode>("menu");

  const titles: Record<Mode, string> = {
    menu: wallet.name,
    transfer: "Перевод",
    reconcile: "Сверка с банком",
    edit: "Изменить счёт",
  };

  const finish = async () => {
    await onChanged();
    onClose();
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
    await finish();
  };

  const reconcile = async (bank: number) => {
    const diff = round2(bank - wallet.balance);
    if (diff === 0) return;
    await transactionRepo.create({
      wallet_id: wallet.id,
      category_id: null,
      amount: Math.abs(diff),
      type: diff > 0 ? "income" : "expense",
      status: "actual",
      date: today(),
      title: "Сверка с банком",
            kind: "adjustment",
    });
    await finish();
  };

  const edit = async (v: WalletInput) => {
    await walletRepo.update(wallet.id, {
      name: v.name,
      color: v.color,
      icon: v.icon,
      kind: v.kind,
      last4: v.last4,
      note: v.note,
      exclude_from_total: v.exclude_from_total,
    });
    await finish();
  };

  const toggleArchive = async () => {
    if (
      !wallet.archived &&
      wallet.balance !== 0 &&
      !window.confirm(
        `На счёте ${formatMoney(wallet.balance)}. В архиве он пропадёт из общего баланса. Архивировать?`
      )
    ) {
      return;
    }
    await walletRepo.update(wallet.id, { archived: !wallet.archived });
    await finish();
  };

  const move = async (direction: -1 | 1) => {
    await walletRepo.move(wallet.id, direction);
    await onChanged();
  };

  return (
    <BottomSheet open onClose={onClose} title={titles[mode]}>
      {mode !== "menu" && (
        <button
          type="button"
          onClick={() => setMode("menu")}
          className="mb-3 text-sm text-primary"
        >
          ‹ Назад
        </button>
      )}

      {mode === "menu" && (
        <div className="space-y-4">
          <div
            className="rounded-xl p-4 text-white"
            style={{ backgroundColor: wallet.color }}
          >
            <p className="text-sm opacity-90">{walletSubtitle(wallet)}</p>
            <p className="mt-1 text-2xl font-bold">
              {maskMoney(wallet.balance, hidden)}
            </p>
          </div>

          {wallet.note && (
            <p className="text-sm text-muted-foreground">{wallet.note}</p>
          )}

          <div className="grid grid-cols-2 gap-3">
            {!wallet.archived && wallets.length >= 2 && (
              <Tile
                icon={ArrowLeftRight}
                label="Перевести"
                onClick={() => setMode("transfer")}
              />
            )}
            {!wallet.archived && (
              <Tile
                icon={Landmark}
                label="Сверить с банком"
                onClick={() => setMode("reconcile")}
              />
            )}
            <Tile icon={Pencil} label="Изменить" onClick={() => setMode("edit")} />
            <Tile
              icon={wallet.archived ? ArchiveRestore : Archive}
              label={wallet.archived ? "Вернуть из архива" : "В архив"}
              onClick={() => void toggleArchive()}
            />
          </div>

          {!wallet.archived && (
            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => void move(-1)}>
                <ChevronUp className="h-4 w-4" /> Выше
              </Button>
              <Button variant="outline" onClick={() => void move(1)}>
                <ChevronDown className="h-4 w-4" /> Ниже
              </Button>
            </div>
          )}
        </div>
      )}

      {mode === "transfer" && (
        <TransferForm wallets={wallets} fromId={wallet.id} onSubmit={transfer} />
      )}
      {mode === "reconcile" && (
        <ReconcileForm wallet={wallet} onSubmit={reconcile} />
      )}
      {mode === "edit" && <WalletForm initial={wallet} onSubmit={edit} />}
    </BottomSheet>
  );
}