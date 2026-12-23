"use client";

import { useState } from "react";
import {
  useStoredString,
  writeStoredString,
} from "@/lib/useStoredString";
import { isLift, newId, type Lift } from "@/lib/oneRepMax";
import { weekPhase } from "@/lib/programWeek";
import type { Feel, WorkoutSession } from "@/lib/workoutHistory";

/*
  The weight and reps people log after each set in guided mode.

  Used for two things:
    1. Estimating 1-rep maxes on the Progress page.
    2. Suggesting next time's weight: last time's weight, plus
       5 lb if it felt too easy or just right, the same if it felt
       too hard, and about 10% lighter in recovery weeks.

  Saved in this browser only for now, like the rest of the app.
*/

export type SetLog = {
  id: string;
  workoutId: string;
  week: number; // the program week of the workout
  move: number; // which move in the workout (0, 1, 2...)
  set: number; // which set of that move (1, 2, 3...)
  lift: Lift;
  weight: number; // pounds (one dumbbell's weight for DB lifts)
  reps: number;
  day: string; // local calendar day, YYYY-MM-DD
  loggedAt: string;
};

export const SET_LOG_KEY = "jhfems-set-log";

export const MAX_LOG_WEIGHT = 1500;
export const MAX_LOG_REPS = 50;

export function localDay(date: Date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function isSetLog(value: unknown): value is SetLog {
  if (!value || typeof value !== "object") return false;

  const item = value as Partial<SetLog>;

  return (
    typeof item.id === "string" &&
    typeof item.workoutId === "string" &&
    typeof item.week === "number" &&
    typeof item.move === "number" &&
    typeof item.set === "number" &&
    isLift(item.lift) &&
    typeof item.weight === "number" &&
    typeof item.reps === "number" &&
    typeof item.day === "string" &&
    typeof item.loggedAt === "string"
  );
}

// Returns null when the saved value looks wrong, so we never
// overwrite records we couldn't understand.
export function parseSetLogs(saved: string | null): SetLog[] | null {
  try {
    const parsed: unknown = saved ? JSON.parse(saved) : [];

    return Array.isArray(parsed) && parsed.every(isSetLog)
      ? parsed
      : null;
  } catch {
    return null;
  }
}

export function useSetLog() {
  const stored = useStoredString(SET_LOG_KEY);
  const [saveError, setSaveError] = useState("");

  const loaded = stored.status !== "loading";
  const parsed =
    stored.status === "ready" ? parseSetLogs(stored.value) : null;
  const canWrite = parsed !== null;
  const logs = parsed ?? [];

  const error =
    saveError ||
    (loaded && !canWrite
      ? "Your logged sets couldn't be loaded. Nothing was changed."
      : "");

  // Saves one set. Logging the same set again on the same day
  // (for example after tapping Back) replaces the earlier entry.
  function logSet(
    entry: Omit<SetLog, "id" | "day" | "loggedAt">
  ): boolean {
    if (!canWrite) return false;

    const day = localDay();
    const kept = logs.filter(
      (log) =>
        !(
          log.workoutId === entry.workoutId &&
          log.move === entry.move &&
          log.set === entry.set &&
          log.day === day
        )
    );

    try {
      writeStoredString(
        SET_LOG_KEY,
        JSON.stringify([
          ...kept,
          {
            ...entry,
            id: newId(),
            day,
            loggedAt: new Date().toISOString(),
          },
        ])
      );
      setSaveError("");
      return true;
    } catch {
      setSaveError(
        "This browser wouldn't save your set. Check that private browsing is off."
      );
      return false;
    }
  }

  return { loaded, logs, error, canWrite, logSet };
}

function roundTo5(weight: number) {
  return Math.max(5, Math.round(weight / 5) * 5);
}

const feelWords: Record<Feel, string> = {
  easy: "felt too easy",
  "just-right": "felt just right",
  tough: "felt too hard",
};

export type Suggestion = { weight: number; reason: string };

/*
  Next weight for a lift, from the last time it was logged (before
  today) and how that workout felt. Returns null until the lift has
  been logged once.
*/
export function suggestWeight(
  lift: Lift,
  week: number,
  logs: SetLog[],
  history: WorkoutSession[]
): Suggestion | null {
  const today = localDay();
  const past = logs.filter((log) => log.lift === lift && log.day < today);

  if (past.length === 0) return null;

  // Build from the last normal (non-recovery) day when there is one,
  // so a light recovery week doesn't drag the next suggestion down.
  const days = [...new Set(past.map((log) => log.day))].sort().reverse();
  const isRecoveryDay = (day: string) =>
    past.some((log) => log.day === day && weekPhase(log.week).recovery);
  const baseDay = days.find((day) => !isRecoveryDay(day)) ?? days[0];

  const dayLogs = past.filter((log) => log.day === baseDay);
  const top = Math.max(...dayLogs.map((log) => log.weight));
  const workoutId = dayLogs[0].workoutId;

  const session = history.find(
    (item) =>
      item.workoutId === workoutId &&
      localDay(new Date(item.completedAt)) === baseDay
  );
  const feel = session?.feel;

  if (weekPhase(week).recovery) {
    return {
      weight: roundTo5(top * 0.9),
      reason: `Recovery week: about 10% lighter than last time (${top} lb)`,
    };
  }

  if (feel === "easy" || feel === "just-right") {
    return {
      weight: roundTo5(top + 5),
      reason: `Last time ${top} lb ${feelWords[feel]}, so add 5 lb`,
    };
  }

  if (feel === "tough") {
    return {
      weight: roundTo5(top),
      reason: `Last time ${top} lb ${feelWords[feel]}, so stay there`,
    };
  }

  return {
    weight: roundTo5(top),
    reason: `Same as last time (${top} lb). Rate how the workout felt at the end to get a progression`,
  };
}
