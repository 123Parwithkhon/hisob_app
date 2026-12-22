"use client";

import { useEffect } from "react";

/** Ярлык приложения: ?action=name выполняется один раз, когда данные готовы */
export function useUrlAction(name: string, ready: boolean, run: () => void): void {
  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("action") !== name) return;
    url.searchParams.delete("action");
    window.history.replaceState(window.history.state, "", url);
    run();
  }, [name, ready, run]);
}