"use client";

import { supabase } from "@/lib/supabase";
import { onStoredWrite, writeStoredString } from "@/lib/useStoredString";
import { HISTORY_KEY, parseHistory } from "@/lib/workoutHistory";
import { SET_LOG_KEY, parseSetLogs } from "@/lib/setLog";
import { ONE_REP_MAX_KEY, parseMaxEntries } from "@/lib/oneRepMax";
import { PROFILE_KEY, parseProfile } from "@/lib/profile";
import { LEVEL_KEY, isLevel } from "@/lib/level";

/*
  Keeps a member's data on their phone AND in their account.

  The app still reads and writes the phone first, so it stays fast and
  works with bad signal. This file copies each save up to Supabase, and
  when someone signs in it merges what's in their account with what's
  on the phone, so nothing is lost either way.
*/

export const SYNC_KEYS = [
  HISTORY_KEY,
  SET_LOG_KEY,
  ONE_REP_MAX_KEY,
  PROFILE_KEY,
  LEVEL_KEY,
];

const TABLE = "user_data";

// Whose data is on this phone right now. Guards shared phones: if a
// different person signs in, the last person's data is cleared first
// instead of being merged into the new account.
const OWNER_KEY = "jhfems-data-owner";

let userId: string | null = null;
// True when the first pull after sign-in failed (bad signal). Nothing
// is sent up until a pull works, so an empty phone can never overwrite
// what's in the account.
let needsPull = false;
const timers = new Map<string, number>();
const unsent = new Set<string>();

function readLocal(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

async function push(key: string) {
  if (!supabase || !userId) return;

  if (needsPull) {
    unsent.add(key);
    return;
  }

  // Never delete from the account because the phone is empty.
  const value = readLocal(key);
  if (value === null) {
    unsent.delete(key);
    return;
  }

  const { error } = await supabase.from(TABLE).upsert({
    user_id: userId,
    key,
    value,
    updated_at: new Date().toISOString(),
  });

  if (error) unsent.add(key);
  else unsent.delete(key);
}

// Waits a moment so a burst of saves (like logging sets) sends once.
function schedule(key: string) {
  window.clearTimeout(timers.get(key));
  timers.set(
    key,
    window.setTimeout(() => {
      void push(key);
    }, 800)
  );
}

function retryUnsent() {
  if (needsPull && userId) {
    void syncDown(userId);
    return;
  }
  [...unsent].forEach((key) => void push(key));
}

if (typeof window !== "undefined") {
  onStoredWrite((key) => {
    if (userId && SYNC_KEYS.includes(key)) schedule(key);
  });
  window.addEventListener("online", retryUnsent);
  window.addEventListener("focus", retryUnsent);
}

type Item = { id: string };

// Lists keep every item from both places. The phone's copy wins when
// the same item is in both.
function mergeLists(
  local: Item[] | null,
  cloud: Item[] | null
): Item[] | null {
  if (!local) return cloud;
  if (!cloud) return local;

  const byId = new Map(cloud.map((item) => [item.id, item]));
  local.forEach((item) => byId.set(item.id, item));
  return [...byId.values()];
}

export function mergeValue(
  key: string,
  local: string | null,
  cloud: string | null
): string | null {
  if (key === LEVEL_KEY) {
    return isLevel(local) ? local : isLevel(cloud) ? cloud : local;
  }

  if (key === PROFILE_KEY) {
    return parseProfile(local) ? local : parseProfile(cloud) ? cloud : local;
  }

  const parse =
    key === HISTORY_KEY
      ? parseHistory
      : key === SET_LOG_KEY
        ? parseSetLogs
        : parseMaxEntries;

  // An empty or missing value parses as [], so treat it as nothing.
  const localList = local ? parse(local) : null;
  const cloudList = cloud ? parse(cloud) : null;
  const merged = mergeLists(localList, cloudList);

  return merged ? JSON.stringify(merged) : local;
}

/*
  Run once after sign-in: pulls the member's saved data, merges it with
  the phone, then sends up anything the account was missing. Returns
  false if the account couldn't be reached (the app still works on the
  phone, and retries saving later).
*/
export async function syncDown(id: string) {
  if (!supabase) return false;

  // A different person's data is still on this phone (their sign-in
  // expired instead of them signing out): clear it before merging.
  const owner = readLocal(OWNER_KEY);
  if (owner && owner !== id) clearLocal();
  try {
    window.localStorage.setItem(OWNER_KEY, id);
  } catch {
    // Storage blocked; nothing to guard.
  }

  userId = id;

  const { data, error } = await supabase
    .from(TABLE)
    .select("key, value")
    .eq("user_id", id);

  if (error) {
    needsPull = true;
    return false;
  }
  needsPull = false;

  const rows = (data ?? []) as { key: string; value: string }[];
  const cloud = new Map<string, string>(
    rows.map((row): [string, string] => [row.key, row.value])
  );

  for (const key of SYNC_KEYS) {
    const local = readLocal(key);
    const remote = cloud.get(key) ?? null;
    const merged = mergeValue(key, local, remote);

    if (merged !== local) {
      try {
        writeStoredString(key, merged); // also sends it up
      } catch {
        unsent.add(key);
      }
    } else if (merged !== null && merged !== remote) {
      void push(key);
    }
  }

  return true;
}

// Stops syncing and clears this member's data off the phone, so the
// next person to sign in on a shared device starts clean.
export function stopSyncAndClear() {
  userId = null;
  needsPull = false;
  timers.forEach((timer) => window.clearTimeout(timer));
  timers.clear();
  unsent.clear();
  clearLocal();
  try {
    window.localStorage.removeItem(OWNER_KEY);
  } catch {
    // Storage blocked; nothing to clear.
  }
}

// Wipes the synced data off this phone without sending anything up.
function clearLocal() {
  const was = userId;
  userId = null;
  SYNC_KEYS.forEach((key) => {
    try {
      writeStoredString(key, null);
    } catch {
      // Storage blocked; nothing to clear.
    }
  });
  userId = was;
}
