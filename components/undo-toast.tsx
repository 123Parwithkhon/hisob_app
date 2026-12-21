"use client";

import type { UndoState } from "@/lib/use-undo";

interface Props {
  state: UndoState | null;
  onClose: () => void;
}

export function UndoToast({ state, onClose }: Props) {
  if (!state) return null;
  return (
    <div
      className="fixed inset-x-0 z-50 mx-auto w-full max-w-md px-4"
      style={{ bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }}
    >
      <div className="flex items-center justify-between gap-3 rounded-xl bg-foreground px-4 py-3 text-sm text-background shadow-lg">
        <span className="min-w-0 truncate">{state.message}</span>
        <button
          type="button"
          className="shrink-0 font-semibold text-green-300"
          onClick={() => {
            void state.undo();
            onClose();
          }}
        >
          Отменить
        </button>
      </div>
    </div>
  );
}