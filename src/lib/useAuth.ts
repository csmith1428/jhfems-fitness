"use client";

import { useSyncExternalStore } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

/*
  Who's signed in. "disabled" means accounts aren't set up (no Supabase
  keys), so the app runs on the phone only, like before.
*/

export type AuthState =
  | { status: "disabled" }
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; user: User };

const SERVER_STATE: AuthState = supabase
  ? { status: "loading" }
  : { status: "disabled" };

let state: AuthState = SERVER_STATE;
const listeners = new Set<() => void>();

if (supabase && typeof window !== "undefined") {
  supabase.auth.onAuthStateChange((_event, session) => {
    const next: AuthState = session?.user
      ? { status: "signedIn", user: session.user }
      : { status: "signedOut" };

    // Token refreshes keep the same person: don't re-render for those.
    if (
      next.status === "signedIn" &&
      state.status === "signedIn" &&
      state.user.id === next.user.id
    ) {
      return;
    }

    state = next;
    listeners.forEach((notify) => notify());
  });
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

export function useAuth(): AuthState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE
  );
}
