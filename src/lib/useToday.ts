"use client";

import { useSyncExternalStore } from "react";
import { localDay } from "@/lib/setLog";

/*
  Today's date on THIS phone, as YYYY-MM-DD.

  Pages are built ahead of time, before anyone opens them, and the
  build refuses to read the clock then. So this returns null while the
  page is built or loading, then the real date on the device. It
  refreshes when you come back to the app, so it rolls over at midnight.
*/

function subscribe(onChange: () => void) {
  window.addEventListener("focus", onChange);
  document.addEventListener("visibilitychange", onChange);

  return () => {
    window.removeEventListener("focus", onChange);
    document.removeEventListener("visibilitychange", onChange);
  };
}

export function useToday(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => localDay(new Date()),
    () => null
  );
}
