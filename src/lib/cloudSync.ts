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

let userId: string | null = null;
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

  const value = readLocal(key);
  const owner = userId;

  const { error } =
    value === null
      ? await supabase.from(TABLE).delete().eq("user_id", owner).eq("key", key)
      : await supabase.from(TABLE).upsert({
          user_id: owner,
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
  userId = id;
  if (!supabase) return false;

  const { data, error } = await supabase
    .from(TABLE)
    .select("key, value")
    .eq("user_id", id);

  if (error) {
    SYNC_KEYS.forEach((key) => unsent.add(key));
    return false;
  }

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
  timers.forEach((timer) => window.clearTimeout(timer));
  timers.clear();
  unsent.clear();

  SYNC_KEYS.forEach((key) => {
    try {
      writeStoredString(key, null);
    } catch {
      // Storage blocked; nothing to clear.
    }
  });
}
