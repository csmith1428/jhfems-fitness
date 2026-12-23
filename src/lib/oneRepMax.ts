"use client";

import { useState } from "react";
import {
  useStoredString,
  writeStoredString,
} from "@/lib/useStoredString";

/*
  1-rep max (1RM) tracking.

  Most people ESTIMATE their max: they enter a hard set they did
  (for example 225 lb for 5 reps) and the app works out the max
  with the Epley formula: weight × (1 + reps ÷ 30).

  Only people on the Advanced level can also log a TESTED max
  (a true single rep). Everything is saved in this browser only
  for now, like the rest of the app.
*/

export type Lift =
  | "back-squat"
  | "front-squat"
  | "deadlift"
  | "bench-press"
  | "romanian-deadlift"
  | "db-bench-press"
  | "db-romanian-deadlift"
  | "db-row";

// perDumbbell: the weight people enter is one dumbbell's weight.
export const LIFTS: { id: Lift; label: string; perDumbbell?: boolean }[] = [
  { id: "back-squat", label: "Back squat" },
  { id: "front-squat", label: "Front squat" },
  { id: "deadlift", label: "Deadlift" },
  { id: "bench-press", label: "Bench press" },
  { id: "romanian-deadlift", label: "Romanian deadlift" },
  { id: "db-bench-press", label: "DB bench press", perDumbbell: true },
  { id: "db-romanian-deadlift", label: "DB Romanian deadlift", perDumbbell: true },
  { id: "db-row", label: "DB row", perDumbbell: true },
];

/*
  Matches a move's name in a workout ("Barbell back squat",
  "Heavy single-arm DB row") to a tracked lift. Moves that aren't
  tracked (push-ups, carries, kettlebell deadlifts...) return null.
*/
const LIFT_NAMES: { lift: Lift; test: RegExp }[] = [
  { lift: "back-squat", test: /^(barbell (back )?squat|back squat)\b/ },
  { lift: "front-squat", test: /^front squat\b/ },
  { lift: "deadlift", test: /^(barbell )?deadlifts?\b/ },
  { lift: "bench-press", test: /^barbell bench press\b/ },
  { lift: "romanian-deadlift", test: /^romanian deadlift\b/ },
  { lift: "db-bench-press", test: /^db bench press\b/ },
  { lift: "db-romanian-deadlift", test: /^db romanian deadlift\b/ },
  { lift: "db-row", test: /^(single-arm db row|db row)\b/ },
];

export function liftForMove(moveName: string): Lift | null {
  const name = moveName
    .toLowerCase()
    .trim()
    .replace(/^(very heavy|heavy|loaded)\s+/, "");

  return LIFT_NAMES.find((item) => item.test.test(name))?.lift ?? null;
}

export function isPerDumbbell(lift: Lift) {
  return LIFTS.find((item) => item.id === lift)?.perDumbbell === true;
}

export type MaxEntry = {
  id: string;
  lift: Lift;
  recordedAt: string;
  weight: number; // pounds
  reps: number;
  tested: boolean; // true = a real 1-rep max (Advanced only)
};

export const ONE_REP_MAX_KEY = "jhfems-one-rep-max";

// Estimates get less accurate past about 10 reps.
export const MIN_REPS = 2;
export const MAX_REPS = 10;
export const MAX_WEIGHT = 1500;

export function estimateOneRepMax(weight: number, reps: number) {
  if (reps <= 1) return Math.round(weight);
  return Math.round(weight * (1 + reps / 30));
}

// The 1RM number an entry counts as.
export function entryMax(entry: MaxEntry) {
  return entry.tested
    ? Math.round(entry.weight)
    : estimateOneRepMax(entry.weight, entry.reps);
}

export function liftLabel(lift: Lift) {
  return LIFTS.find((item) => item.id === lift)?.label ?? lift;
}

export function isLift(value: unknown): value is Lift {
  return LIFTS.some((item) => item.id === value);
}

function isMaxEntry(value: unknown): value is MaxEntry {
  if (!value || typeof value !== "object") return false;

  const item = value as Partial<MaxEntry>;

  return (
    typeof item.id === "string" &&
    isLift(item.lift) &&
    typeof item.recordedAt === "string" &&
    typeof item.weight === "number" &&
    typeof item.reps === "number" &&
    typeof item.tested === "boolean"
  );
}

// Returns null when the saved value looks wrong, so we never
// overwrite records we couldn't understand.
export function parseMaxEntries(saved: string | null): MaxEntry[] | null {
  try {
    const parsed: unknown = saved ? JSON.parse(saved) : [];

    return Array.isArray(parsed) && parsed.every(isMaxEntry)
      ? parsed
      : null;
  } catch {
    return null;
  }
}

export function newId() {
  // randomUUID only exists on secure (https) pages, so fall back
  // when testing on a phone over the local network.
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function useOneRepMaxes() {
  const stored = useStoredString(ONE_REP_MAX_KEY);
  const [saveError, setSaveError] = useState("");

  const loaded = stored.status !== "loading";
  const parsed =
    stored.status === "ready" ? parseMaxEntries(stored.value) : null;
  const canWrite = parsed !== null;
  const entries = parsed ?? [];

  const error =
    saveError ||
    (loaded && !canWrite
      ? "Your 1RM records couldn't be loaded. Nothing was changed."
      : "");

  function save(updated: MaxEntry[]) {
    if (!canWrite) return false;

    try {
      writeStoredString(ONE_REP_MAX_KEY, JSON.stringify(updated));
      setSaveError("");
      return true;
    } catch {
      setSaveError(
        "This browser wouldn't save your entry. Check that private browsing is off."
      );
      return false;
    }
  }

  function add(entry: Omit<MaxEntry, "id" | "recordedAt">) {
    return save([
      ...entries,
      { ...entry, id: newId(), recordedAt: new Date().toISOString() },
    ]);
  }

  function remove(id: string) {
    return save(entries.filter((entry) => entry.id !== id));
  }

  return { loaded, entries, error, canWrite, add, remove };
}
