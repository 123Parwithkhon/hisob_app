"use client";

import { useCallback, useEffect, useState } from "react";

const KEY = "hisob-ui:hide";

export function useHideAmounts(): [boolean, () => void] {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    try {
      setHidden(localStorage.getItem(KEY) === "1");
    } catch {
      // хранилище недоступно
    }
  }, []);

  const toggle = useCallback(() => {
    setHidden((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(KEY, next ? "1" : "0");
      } catch {
        // хранилище недоступно
      }
      return next;
    });
  }, []);

  return [hidden, toggle];
}