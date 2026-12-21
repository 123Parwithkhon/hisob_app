"use client";

import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Trash2,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { formatDate, maskMoney } from "@/lib/format";
import type { Category, Transaction, Transfer, Wallet } from "@/lib/types";

interface TxRowProps {
  tx: Transaction;
  category?: Category;
  wallet?: Wallet;
  hidden: boolean;
  onOpen: (tx: Transaction) => void;
  onDone?: (id: string) => void;
  onDelete: (tx: Transaction) => void;
}

export function TxRow({
  tx,
  category,
  wallet,
  hidden,
  onOpen,
  onDone,
  onDelete,
}: TxRowProps) {
  const isIncome = tx.type === "income";
  const Arrow = isIncome ? ArrowDownLeft : ArrowUpRight;
  const planned = tx.status === "planned";

  return (
    <Card className="flex items-center gap-2 p-3">
      <button
        type="button"
        onClick={() => onOpen(tx)}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <div
          className={`shrink-0 rounded-full p-2 ${
            isIncome ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
          }`}
        >
          <Arrow className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">
            {tx.title ?? category?.name ?? "Без названия"}
            {planned && (
              <span className="ml-2 rounded bg-yellow-100 px-1.5 py-0.5 align-middle text-[10px] font-semibold text-yellow-800">
                ПЛАН
              </span>
            )}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {[
              category?.name,
              wallet?.name,
              formatDate(tx.actual_date ?? tx.planned_date),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </button>

      <div className="shrink-0 text-right">
        <p
          className={`font-semibold ${
            isIncome ? "text-green-600" : "text-red-600"
          }`}
        >
          {isIncome ? "+" : "−"}
          {maskMoney(tx.amount, hidden)}
        </p>
        <div className="mt-1 flex justify-end gap-1.5">
          {planned && onDone && (
            <button
              type="button"
              aria-label="Выполнено"
              onClick={() => onDone(tx.id)}
              className="rounded-md bg-green-600 p-2 text-white"
            >
              <Check className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            aria-label="Удалить"
            onClick={() => onDelete(tx)}
            className="rounded-md bg-muted p-2"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </Card>
  );
}

interface TransferRowProps {
  transfer: Transfer;
  from?: Wallet;
  to?: Wallet;
  hidden: boolean;
  onDelete: (t: Transfer) => void;
}

export function TransferRow({
  transfer,
  from,
  to,
  hidden,
  onDelete,
}: TransferRowProps) {
  return (
    <Card className="flex items-center gap-3 p-3">
      <div className="shrink-0 rounded-full bg-blue-100 p-2 text-blue-700">
        <ArrowLeftRight className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">Перевод</p>
        <p className="truncate text-xs text-muted-foreground">
          {[
            `${from?.name ?? "?"} → ${to?.name ?? "?"}`,
            formatDate(transfer.transfer_date),
            transfer.note,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="font-semibold text-blue-600">
          {maskMoney(transfer.amount, hidden)}
        </p>
        <div className="mt-1 flex justify-end">
          <button
            type="button"
            aria-label="Удалить перевод"
            onClick={() => onDelete(transfer)}
            className="rounded-md bg-muted p-2"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </Card>
  );
}