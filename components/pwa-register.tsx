"use client";

import { useEffect } from "react";

export function PwaRegister() {
  useEffect(() => {
    // В режиме разработки кэш только мешает, поэтому регистрируем в продакшене
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // без service worker приложение работает как обычный сайт
    });
  }, []);

  return null;
}