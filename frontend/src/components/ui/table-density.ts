"use client";

import { useCallback, useSyncExternalStore } from "react";

export type TableDensity = "comfortable" | "compact";

const STORAGE_KEY = "graderkit.table-density";
const listeners = new Set<() => void>();

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function getSnapshot(): TableDensity {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "compact") {
      return "compact";
    }
    return "comfortable";
  } catch {
    return "comfortable";
  }
}

function getServerSnapshot(): TableDensity {
  return "comfortable";
}

export function useTableDensity(): [TableDensity, (next: TableDensity) => void] {
  const density = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setDensity = useCallback((next: TableDensity) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Local storage can be unavailable in private windows.
    }
    listeners.forEach((listener) => listener());
  }, []);

  return [density, setDensity];
}
