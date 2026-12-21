"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface UndoState {
  message: string;
  undo: () => Promise<void>;
}

export function useUndo() {
  const [state, setState] = useState<UndoState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setState(null);
  }, []);

  const show = useCallback((next: UndoState) => {
    if (timer.current) clearTimeout(timer.current);
    setState(next);
    timer.current = setTimeout(() => setState(null), 6000);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  return { state, show, dismiss };
}