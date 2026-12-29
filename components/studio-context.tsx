"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { DEFAULT_STUDIO, parseStudio, STORAGE_KEY, type Studio } from "@/lib/studio";

const EVENT = "open-string-store";

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(EVENT, onStoreChange);
  };
}

function clientSnapshot() {
  return localStorage.getItem(STORAGE_KEY) ?? JSON.stringify(DEFAULT_STUDIO);
}

function serverSnapshot() {
  return JSON.stringify(DEFAULT_STUDIO);
}

export function useStudio() {
  const raw = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const studio = useMemo(() => parseStudio(raw), [raw]);
  const update = useCallback((patch: Partial<Studio>) => {
    const current = parseStudio(localStorage.getItem(STORAGE_KEY));
    const next = { ...current, ...patch };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return { studio, update };
}
