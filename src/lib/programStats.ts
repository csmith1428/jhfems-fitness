"use client";

import { workoutLibrary } from "@/data/workouts";
import { useStoredString } from "@/lib/useStoredString";
import { HISTORY_KEY, parseHistory, type WorkoutSession } from "@/lib/workoutHistory";
import { SET_LOG_KEY, localDay, parseSetLogs, type SetLog } from "@/lib/setLog";
import { useToday } from "@/lib/useToday";
import {
  MAX_REPS,
  ONE_REP_MAX_KEY,
  entryMax,
  estimateOneRepMax,
  liftLabel,
  parseMaxEntries,
  type Lift,
  type MaxEntry,
} from "@/lib/oneRepMax";

/*
  The numbers that make progress visible everywhere:
    - program: workouts finished out of the whole program (48)
    - league: this month's league, from workouts finished this month
    - personal records: a day where a lift's best estimated max went up
*/

export const TOTAL_WORKOUTS = workoutLibrary.length;

// Monthly leagues. You move up by training, not by lifting the most.
export const LEAGUES = [
  { name: "Trailhead", min: 0 },
  { name: "Basecamp", min: 4 },
  { name: "Ridge", min: 8 },
  { name: "Summit", min: 12 },
  { name: "Grand", min: 16 },
];

export function leagueFor(workoutsThisMonth: number) {
  let index = 0;
  LEAGUES.forEach((league, i) => {
    if (workoutsThisMonth >= league.min) index = i;
  });

  const next = LEAGUES.at(index + 1) ?? null;

  return {
    index,
    name: LEAGUES[index].name,
    next: next?.name ?? null,
    toNext: next ? next.min - workoutsThisMonth : 0,
  };
}

export type PersonalRecord = {
  lift: Lift;
  label: string;
  day: string;
  value: number; // new best estimated max, lb
  gain: number; // lb over the previous best
};

// A PR is a day whose best estimate beats every earlier day for that
// lift. The first time a lift is logged sets the baseline, not a PR.
export function findRecords(logs: SetLog[], entries: MaxEntry[]) {
  const byLift = new Map<Lift, Map<string, number>>();

  function add(lift: Lift, day: string, value: number) {
    const days = byLift.get(lift) ?? new Map<string, number>();
    days.set(day, Math.max(days.get(day) ?? 0, value));
    byLift.set(lift, days);
  }

  for (const log of logs) {
    if (log.reps >= 1 && log.reps <= MAX_REPS) {
      add(log.lift, log.day, estimateOneRepMax(log.weight, log.reps));
    }
  }

  for (const entry of entries) {
    add(entry.lift, localDay(new Date(entry.recordedAt)), entryMax(entry));
  }

  const records: PersonalRecord[] = [];

  byLift.forEach((days, lift) => {
    let best: number | null = null;

    [...days.keys()].sort().forEach((day) => {
      const value = days.get(day) ?? 0;

      if (best !== null && value > best) {
        records.push({ lift, label: liftLabel(lift), day, value, gain: value - best });
      }

      best = best === null ? value : Math.max(best, value);
    });
  });

  return records;
}

// Monday of the week a day falls in, as YYYY-MM-DD.
function weekStart(day: string, weeksBack = 0) {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7) - weeksBack * 7);
  return localDay(date);
}

/*
  Weekly streak: weeks in a row with 3 or more workouts. A daily
  streak would punish the 48/96 schedule. The week in progress only
  adds to the streak once it reaches 3; it never breaks it.
*/
export const STREAK_TARGET = 3;

export function weekStreak(sessionDays: string[], today: string) {
  if (!today) return 0;

  const counts = new Map<string, number>();
  for (const day of sessionDays) {
    const start = weekStart(day);
    counts.set(start, (counts.get(start) ?? 0) + 1);
  }

  let back = (counts.get(weekStart(today)) ?? 0) >= STREAK_TARGET ? 0 : 1;
  let streak = 0;

  while ((counts.get(weekStart(today, back)) ?? 0) >= STREAK_TARGET) {
    streak += 1;
    back += 1;
  }

  return streak;
}

export function programNumbers(
  sessions: WorkoutSession[],
  logs: SetLog[],
  entries: MaxEntry[],
  today: string // YYYY-MM-DD on this phone; "" while the page loads
) {
  const known = new Set(workoutLibrary.map((workout) => workout.id));
  const done = new Set(
    sessions.map((session) => session.workoutId).filter((id) => known.has(id))
  ).size;

  const month = today.slice(0, 7);
  const monthCount = sessions.filter(
    (session) =>
      known.has(session.workoutId) &&
      localDay(new Date(session.completedAt)).slice(0, 7) === month
  ).length;

  const records = findRecords(logs, entries);
  const streak = weekStreak(
    sessions
      .filter((session) => known.has(session.workoutId))
      .map((session) => localDay(new Date(session.completedAt))),
    today
  );

  return {
    done,
    total: TOTAL_WORKOUTS,
    percent: Math.round((done / TOTAL_WORKOUTS) * 100),
    monthCount,
    league: leagueFor(monthCount),
    streak,
    prsThisMonth: records.filter((record) => record.day.slice(0, 7) === month).length,
    prsToday: records.filter((record) => record.day === today),
  };
}

export function useProgramStats() {
  const history = useStoredString(HISTORY_KEY);
  const sets = useStoredString(SET_LOG_KEY);
  const maxes = useStoredString(ONE_REP_MAX_KEY);

  const today = useToday();

  const loaded =
    today !== null &&
    history.status !== "loading" &&
    sets.status !== "loading" &&
    maxes.status !== "loading";

  const sessions = (history.status === "ready" && parseHistory(history.value)) || [];
  const logs = (sets.status === "ready" && parseSetLogs(sets.value)) || [];
  const entries = (maxes.status === "ready" && parseMaxEntries(maxes.value)) || [];

  return { loaded, ...programNumbers(sessions, logs, entries, today ?? "") };
}
