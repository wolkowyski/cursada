"use client";

import { useSyncExternalStore } from "react";
import { todayIso } from "./dates";

/** A tab stays open for days: check the date every minute and when the student comes back to it. */
function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

/**
 * Today's date, read only in the browser. The server prerenders pages ahead of time, so it must not
 * bake a date into the HTML; during prerender and hydration this returns null.
 */
export function useToday(): string | null {
  return useSyncExternalStore(subscribe, todayIso, () => null);
}
