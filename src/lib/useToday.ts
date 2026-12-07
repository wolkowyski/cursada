"use client";

import { useSyncExternalStore } from "react";
import { todayIso } from "./dates";

const noSubscription = () => () => {};

/**
 * Today's date, read only in the browser. The server prerenders pages ahead of time, so it must not
 * bake a date into the HTML; during prerender and hydration this returns null.
 */
export function useToday(): string | null {
  return useSyncExternalStore(noSubscription, todayIso, () => null);
}
