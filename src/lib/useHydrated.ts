"use client";

import { useSyncExternalStore } from "react";

const noSubscription = () => () => {};

/** False during prerender and hydration, true once the browser's saved data has been read. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}
