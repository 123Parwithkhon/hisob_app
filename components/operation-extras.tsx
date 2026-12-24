"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { getReceipt, removeReceipt, saveReceipt } from "@/lib/receipts";
import { duplicateTx, setNote } from "@/lib/tx-extras";
import { kindOfTx } from "@/lib/tx-kind";
import type { Transaction } from "@/lib/types";

export function OperationExtras({ tx, onDone }: { tx: Transaction; onDone: () => void }) {
  const [note, setText] = useState(tx.note ?? "");
  const [photo, setPhoto] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const blob = await getReceipt(tx.id).catch(() => undefined);
    setPhoto(blob ? URL.createObjectURL(blob) : "");
  }, [tx.id]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => () => URL.revokeObjectURL(photo), [photo]);

  const attach = async (file: File | undefined) => {
    if (!file) return;
    try {
      await saveReceipt(tx.id, file);
      setMessage("Фото сохранено");
      await load();
    } catch {
      setMessage("Не удалось сохранить фото");
    }
  };
  const copy = async (date?: string) => {
    setBusy(true);
    await duplicateTx(tx, date);
    onDone();
  };

  return (
    <div className="mb-4 space-y-2 border-b pb-4 text-sm">
      {/* взносы, платежи по долгам и обмены повторяются только в своих разделах */}
      {kindOfTx(tx) === "regular" && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" disabled={busy} onClick={() => void copy()}>Повторить сегодня</Button>
          <Button variant="outline" disabled={busy} onClick={() => void copy(tx.actual_date ?? tx.planned_date ?? undefined)}>
            Сделать копию
          </Button>
        </div>
      )}
      <input
        className="w-full rounded-lg border bg-background px-3 py-2.5"
        placeholder="Комментарий"
        value={note}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => setNote(tx.id, note)}
      />
      <label className="block">
        Фото чека
        <input type="file" accept="image/*" className="mt-1 block w-full" onChange={(e) => void attach(e.target.files?.[0])} />
      </label>
      {photo && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="Фото чека" className="max-h-64 rounded-lg" />
          <button type="button" className="text-red-600" onClick={() => void removeReceipt(tx.id).then(load)}>
            Удалить фото
          </button>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}