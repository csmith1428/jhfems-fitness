"use client";

import Link from "next/link";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import DoneCard from "@/components/DoneCard";
import { playCue, unlockAudio } from "@/lib/cues";
import { buildPhases, formatClock, type Phase } from "@/lib/guidedPlan";
import { useWorkoutLog } from "@/lib/workoutHistory";
import { isPerDumbbell, liftForMove } from "@/lib/oneRepMax";
import {
  MAX_LOG_REPS,
  MAX_LOG_WEIGHT,
  localDay,
  suggestWeight,
  useSetLog,
} from "@/lib/setLog";
import { writeStoredString } from "@/lib/useStoredString";
import {
  progressKey as makeProgressKey,
  readProgress,
} from "@/lib/guidedProgress";
import type { Workout } from "@/data/workouts";

/*
  Guided mode: full screen, dark. One "phase" on screen at a time.
  - Warm-up and cool-down are one checklist screen each.
  - Strength moves are one move per screen.
  - Circuits and intervals run a clock that moves on by itself.
*/

type State = {
  index: number;
  endAt: number | null; // when the running clock hits zero
  pausedLeft: number | null; // milliseconds left while paused
  now: number;
};

type Action =
  | { type: "tick"; now: number }
  | { type: "goto"; index: number; now: number; run: boolean }
  | { type: "pause"; now: number }
  | { type: "resume"; now: number };

function reduce(phases: Phase[], state: State, action: Action): State {
  switch (action.type) {
    case "tick": {
      if (state.endAt === null) return { ...state, now: action.now };

      let index = state.index;
      let endAt: number | null = state.endAt;

      // Catch up if the phone was asleep for a while.
      while (endAt !== null && endAt <= action.now) {
        if (index >= phases.length - 1) {
          return {
            index,
            endAt: null,
            pausedLeft: 0,
            now: action.now,
          };
        }

        index += 1;
        const seconds = phases[index].duration;
        endAt = seconds === undefined ? null : endAt + seconds * 1000;
      }

      return { index, endAt, pausedLeft: null, now: action.now };
    }

    case "goto": {
      const index = Math.min(
        Math.max(action.index, 0),
        phases.length - 1
      );
      const seconds = phases[index].duration;

      if (seconds === undefined) {
        return { index, endAt: null, pausedLeft: null, now: action.now };
      }

      return action.run
        ? {
            index,
            endAt: action.now + seconds * 1000,
            pausedLeft: null,
            now: action.now,
          }
        : {
            index,
            endAt: null,
            pausedLeft: seconds * 1000,
            now: action.now,
          };
    }

    case "pause": {
      if (state.endAt === null) return state;

      return {
        ...state,
        endAt: null,
        pausedLeft: Math.max(state.endAt - action.now, 0),
        now: action.now,
      };
    }

    case "resume": {
      const seconds = phases[state.index].duration;

      if (state.endAt !== null || seconds === undefined) return state;

      return {
        ...state,
        endAt: action.now + (state.pausedLeft ?? seconds * 1000),
        pausedLeft: null,
        now: action.now,
      };
    }
  }
}

// "8 kettlebell swings" -> big "8" and "KETTLEBELL SWINGS".
function splitItem(item: string) {
  const match = item.match(/^(\d+(?:\.\d+)?(?:\s?(?:m|min|sec))?)\b\s+(.+)$/);

  return match
    ? { amount: match[1], text: match[2] }
    : { amount: "", text: item };
}

export default function GuidedWorkout({
  workout,
  levelLabel,
  mainLines,
  onClose,
}: {
  workout: Workout;
  levelLabel: string;
  mainLines: string[];
  onClose: () => void;
}) {
  const log = useWorkoutLog(workout.id);
  const phases = useMemo(
    () => buildPhases(workout, mainLines),
    [workout, mainLines]
  );

  const progressKey = makeProgressKey(workout.id, levelLabel);

  // If they paused or left earlier, pick up at the screen they saved.
  const [state, dispatch] = useReducer(
    (current: State, action: Action) => reduce(phases, current, action),
    undefined,
    (): State => {
      const saved = readProgress(progressKey);
      const index =
        saved && saved.index < phases.length ? saved.index : 0;

      return { index, endAt: null, pausedLeft: null, now: 0 };
    }
  );
  const [finished, setFinished] = useState(false);
  const [paused, setPaused] = useState(false);
  const [clockWasRunning, setClockWasRunning] = useState(false);
  // Checklist items ticked this session (just for you, not saved).
  const [ticked, setTicked] = useState<string[]>([]);

  const phase = phases[state.index];
  const next = phases[state.index + 1];

  // WEIGHT LOGGING (strength sets of tracked lifts only)
  const setLog = useSetLog();
  const [entry, setEntry] = useState<{
    index: number;
    weight: string;
    reps: string;
  } | null>(null);

  const lift =
    phase.duration === undefined &&
    phase.sets !== undefined &&
    phase.move !== undefined
      ? liftForMove(phase.title)
      : null;
  const suggestion = lift
    ? suggestWeight(lift, workout.week, setLog.logs, log.sessions)
    : null;

  let current = entry && entry.index === state.index ? entry : null;

  if (lift && phase.sets && !current) {
    const today = localDay();
    const todays = setLog.logs.filter(
      (item) =>
        item.workoutId === workout.id &&
        item.move === phase.move &&
        item.day === today
    );
    const sameSet = todays.find((item) => item.set === phase.sets?.n);
    const earlier = todays
      .filter((item) => item.set < (phase.sets?.n ?? 0))
      .sort((a, b) => b.set - a.set)[0];
    const plannedReps = phase.detail?.match(/·\s*(\d+)/)?.[1] ?? "";
    const weight =
      sameSet?.weight ?? earlier?.weight ?? suggestion?.weight;

    current = {
      index: state.index,
      weight: weight !== undefined ? String(weight) : "",
      reps: String(sameSet?.reps ?? plannedReps),
    };
  }

  // Logging is optional: a blank or invalid entry is simply skipped.
  function saveSet() {
    if (!lift || !phase.sets || phase.move === undefined || !current) {
      return;
    }

    const weight = Number(current.weight);
    const reps = Number(current.reps);

    if (
      current.weight.trim() === "" ||
      !Number.isFinite(weight) ||
      weight <= 0 ||
      weight > MAX_LOG_WEIGHT ||
      !Number.isInteger(reps) ||
      reps < 1 ||
      reps > MAX_LOG_REPS
    ) {
      return;
    }

    setLog.logSet({
      workoutId: workout.id,
      week: workout.week,
      move: phase.move,
      set: phase.sets.n,
      lift,
      weight,
      reps,
    });
  }
  const isLast = state.index === phases.length - 1;
  const timed = phase.duration !== undefined;
  const running = state.endAt !== null;

  const remainingMs = !timed
    ? 0
    : state.endAt !== null
      ? Math.max(state.endAt - state.now, 0)
      : (state.pausedLeft ?? (phase.duration ?? 0) * 1000);

  const notStarted =
    timed && !running && remainingMs === (phase.duration ?? 0) * 1000;

  // Save where they are after every step, so a call-out never loses it.
  const whereTitle =
    phase.title === "Rest" && phase.sets === undefined
      ? phase.detail ?? phase.title
      : phase.title;
  const whereSub = phase.sets
    ? `Set ${phase.sets.n} of ${phase.sets.of}`
    : (phase.counter ?? phase.group);

  useEffect(() => {
    if (finished || state.index === 0) return;

    try {
      writeStoredString(
        progressKey,
        JSON.stringify({
          index: state.index,
          savedAt: Date.now(),
          title: whereTitle,
          sub: whereSub,
        })
      );
    } catch {
      // Storage is blocked. The workout still works, it just won't be saved.
    }
  }, [finished, state.index, progressKey, whereTitle, whereSub]);

  // Keep the clock ticking while it is running.
  useEffect(() => {
    if (!running) return;

    const id = window.setInterval(
      () => dispatch({ type: "tick", now: Date.now() }),
      250
    );

    return () => window.clearInterval(id);
  }, [running]);

  // Beep when a running clock runs out and the next step begins.
  const lastIndex = useRef(state.index);
  const wasRunning = useRef(false);

  useEffect(() => {
    if (lastIndex.current !== state.index) {
      lastIndex.current = state.index;
      if (wasRunning.current) playCue();
    }

    wasRunning.current = running;
  }, [state.index, running]);

  // Keep the screen awake during the workout.
  useEffect(() => {
    const held: { lock: WakeLockSentinel | null } = { lock: null };
    let cancelled = false;

    async function acquire() {
      try {
        if (!("wakeLock" in navigator)) return;

        const sentinel = await navigator.wakeLock.request("screen");

        if (cancelled) {
          void sentinel.release();
        } else {
          held.lock = sentinel;
        }
      } catch {
        // Not allowed here. The screen may dim, that's all.
      }
    }

    function onVisible() {
      if (document.visibilityState === "visible") void acquire();
    }

    void acquire();
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void held.lock?.release().catch(() => {});
    };
  }, []);

  function go(index: number, run: boolean) {
    unlockAudio();
    dispatch({ type: "goto", index, now: Date.now(), run });
  }

  // Moving forward from a tap-screen, or while the clock runs, keeps going.
  function forward() {
    go(state.index + 1, !timed || running);
  }

  function toggleClock() {
    unlockAudio();
    dispatch({
      type: running ? "pause" : "resume",
      now: Date.now(),
    });
  }

  function toggleItem(key: string) {
    setTicked((current) =>
      current.includes(key)
        ? current.filter((item) => item !== key)
        : [...current, key]
    );
  }

  function clearProgress() {
    try {
      writeStoredString(progressKey, null);
    } catch {
      // Nothing to clear if storage is blocked.
    }
  }

  function finish() {
    if (log.complete("")) {
      clearProgress();
      setPaused(false);
      setFinished(true);
    }
  }

  function pauseWorkout() {
    setClockWasRunning(running);
    dispatch({ type: "pause", now: Date.now() });
    setPaused(true);
  }

  function resumeWorkout() {
    unlockAudio();
    setPaused(false);

    if (clockWasRunning) {
      dispatch({ type: "resume", now: Date.now() });
    }
  }

  // Skip jumps past a whole move (strength) or a whole block (circuits).
  const skipTo = (() => {
    const from = state.index + 1;

    if (phase.move !== undefined) {
      const at = phases.findIndex(
        (item, i) => i >= from && item.move !== phase.move
      );

      return { index: at, label: "Skip move" };
    }

    if (/^Block \d/.test(phase.group)) {
      const at = phases.findIndex(
        (item, i) => i >= from && item.group !== phase.group
      );
      const name = at === -1 ? "" : phases[at].group;

      return {
        index: at,
        label: /^(Block \d|Finisher)/.test(name)
          ? `Skip to ${name}`
          : "Skip",
      };
    }

    return { index: isLast ? -1 : from, label: "Skip" };
  })();

  // Progress: one bar per group of phases.
  const groups = phases.reduce<
    { name: string; start: number; count: number }[]
  >((list, item, index) => {
    const last = list[list.length - 1];

    if (last && last.name === item.group) {
      last.count += 1;
    } else {
      list.push({ name: item.group, start: index, count: 1 });
    }

    return list;
  }, []);

  const primaryLabel = isLast
    ? "Finish workout"
    : timed
      ? running
        ? "Pause clock"
        : notStarted
          ? "Start timer"
          : "Resume clock"
      : phase.sets && phase.sets.n < phase.sets.of
        ? "Set done · start rest"
        : phase.counter?.startsWith("Round")
          ? "Round done"
          : `Next · ${next.title}`;

  function onPrimary() {
    saveSet();
    if (isLast) finish();
    else if (timed) toggleClock();
    else forward();
  }

  const clockColor =
    phase.tone === "rest" ? "text-[#AEB6BC]" : "text-[#F4F5F3]";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${workout.title} guided workout`}
      className="fixed inset-0 z-[70] overflow-y-auto bg-[var(--brand-night)] text-[#F4F5F3]"
    >
      <div className="mx-auto flex min-h-full max-w-md flex-col px-5 pb-7 pt-5">
        {finished ? (
          <>
            <div className="flex-1 pt-10">
              {log.error && (
                <p
                  role="alert"
                  className="mb-4 rounded-xl border border-[var(--brand-red)] p-3 text-sm"
                >
                  {log.error}
                </p>
              )}

              <DoneCard
                title={workout.title}
                level={levelLabel}
                week={workout.week}
                weekDone={log.weekDone}
                weekTotal={log.weekTotal}
                feel={log.lastSession?.feel}
                onFeel={(feel) => log.updateLast({ feel })}
              />
            </div>

            <div className="mt-6 flex flex-col gap-3">
              <Link
                href="/"
                className="flex h-14 items-center justify-center rounded-2xl bg-[#F4F5F3] text-base font-bold text-[var(--brand-night)]"
              >
                Back to Today
              </Link>

              <Link
                href="/program"
                className="flex h-12 items-center justify-center rounded-xl border border-[#3A4248] text-sm font-semibold"
              >
                See my 12 weeks
              </Link>
            </div>
          </>
        ) : paused ? (
          <>
            <div className="flex-1 pt-16">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--brand-night-card)]">
                <svg
                  width="30"
                  height="30"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M9 6v12M15 6v12" />
                </svg>
              </div>

              <h2 className="mt-6 font-display text-6xl font-extrabold uppercase leading-[0.92]">
                Paused.
                <br />
                Go take the call.
              </h2>

              <p className="mt-4 text-base leading-snug text-[#C9CFD3]">
                Everything&apos;s saved. Pick up right where you stopped,
                today or any day this week.
              </p>

              <div className="mt-6 rounded-2xl bg-[var(--brand-night-card)] p-4">
                <p className="font-label text-[11px] uppercase tracking-widest text-[#AEB6BC]">
                  Saved at
                </p>
                <p className="mt-1 text-lg font-semibold">
                  {whereTitle}
                </p>
                <p className="text-sm text-[#C9CFD3]">
                  {whereSub} · {workout.title}
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              {log.error && (
                <p
                  role="alert"
                  className="rounded-xl border border-[var(--brand-red)] p-3 text-sm"
                >
                  {log.error}
                </p>
              )}

              <button
                type="button"
                autoFocus
                onClick={resumeWorkout}
                className="flex h-14 items-center justify-center rounded-2xl bg-[#F4F5F3] text-base font-bold text-[var(--brand-night)]"
              >
                Resume
              </button>

              <button
                type="button"
                onClick={onClose}
                className="h-12 rounded-xl border border-[#3A4248] text-sm font-semibold"
              >
                Finish later
              </button>

              <button
                type="button"
                onClick={finish}
                className="min-h-12 rounded-xl px-3 text-sm font-semibold text-[#C9CFD3] underline underline-offset-4"
              >
                Call it done for today (still counts)
              </button>
            </div>
          </>
        ) : (
          <>
            {/* TOP BAR */}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={pauseWorkout}
                className="flex h-11 items-center gap-2 rounded-xl bg-[var(--brand-night-card)] px-3.5 text-sm font-bold"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M9 6v12M15 6v12" />
                </svg>
                Pause
              </button>

              <p className="font-label text-[11px] uppercase tracking-widest text-[#AEB6BC]">
                {workout.title} · {levelLabel}
              </p>

              <div className="w-[74px]" />
            </div>

            {/* PROGRESS: one bar per group */}
            <div className="mt-6">
              <div className="flex justify-between gap-3 font-label text-[11px] uppercase tracking-widest text-[#AEB6BC]">
                <span>{phase.group}</span>
                <span>{phase.counter ?? ""}</span>
              </div>

              <div className="mt-2 flex gap-1.5" aria-hidden="true">
                {groups.map((group) => {
                  const fill = Math.min(
                    Math.max(
                      (state.index - group.start + 1) / group.count,
                      0
                    ),
                    1
                  );

                  return (
                    <div
                      key={`${group.name}-${group.start}`}
                      style={{
                        flexGrow: Math.min(Math.max(group.count, 2), 6),
                      }}
                      className="h-2 basis-0 overflow-hidden rounded bg-[#2A3136]"
                    >
                      <div
                        className="h-full bg-[var(--brand-red)] transition-all"
                        style={{ width: `${fill * 100}%` }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* THIS SCREEN */}
            <div className="flex-1 pt-7">
              {timed && (
                <div role="timer" aria-label="Time left">
                  <p
                    className={`font-label text-[11px] uppercase tracking-widest ${
                      phase.tone === "rest"
                        ? "text-[#AEB6BC]"
                        : "text-[var(--brand-red-soft)]"
                    }`}
                  >
                    {phase.tone === "rest" ? "Rest" : "Go"}
                  </p>

                  <p
                    className={`font-display text-8xl font-extrabold leading-[0.95] tabular-nums ${clockColor}`}
                  >
                    {formatClock(remainingMs / 1000)}
                  </p>
                </div>
              )}

              <h2
                className={`font-display font-extrabold uppercase leading-[0.95] ${
                  timed ? "mt-3 text-3xl" : "text-5xl"
                }`}
              >
                {phase.title}
              </h2>

              {phase.detail && (
                <p
                  className={`leading-snug ${
                    phase.items && phase.itemsStyle === "check"
                      ? "mt-2 text-sm text-[#C9CFD3]"
                      : "mt-3 text-lg text-[#E4E7E9]"
                  }`}
                >
                  {phase.detail}
                </p>
              )}

              {/* WEIGHT LOG (tracked strength lifts) */}
              {lift && current && (
                <div className="mt-5 rounded-2xl bg-[var(--brand-night-card)] p-4">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="font-label text-[11px] uppercase tracking-widest text-[#AEB6BC]">
                        {isPerDumbbell(lift) ? "lb per dumbbell" : "Weight (lb)"}
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={1}
                        max={MAX_LOG_WEIGHT}
                        value={current.weight}
                        onChange={(event) =>
                          setEntry({
                            index: state.index,
                            weight: event.target.value,
                            reps: current?.reps ?? "",
                          })
                        }
                        className="mt-1 block h-12 w-full rounded-xl border border-[#3A4248] bg-[var(--brand-night)] px-3 text-lg tabular-nums text-[#F4F5F3]"
                      />
                    </label>

                    <label className="block">
                      <span className="font-label text-[11px] uppercase tracking-widest text-[#AEB6BC]">
                        Reps done
                      </span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={MAX_LOG_REPS}
                        value={current.reps}
                        onChange={(event) =>
                          setEntry({
                            index: state.index,
                            weight: current?.weight ?? "",
                            reps: event.target.value,
                          })
                        }
                        className="mt-1 block h-12 w-full rounded-xl border border-[#3A4248] bg-[var(--brand-night)] px-3 text-lg tabular-nums text-[#F4F5F3]"
                      />
                    </label>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-[#AEB6BC]">
                    {suggestion
                      ? `Suggested ${suggestion.weight} lb. ${suggestion.reason}.`
                      : "Log your weight to get a suggestion next time."}{" "}
                    Optional. Saved when you tap the button below.
                  </p>

                  {setLog.error && (
                    <p role="alert" className="mt-2 text-xs text-[var(--brand-red-soft)]">
                      {setLog.error}
                    </p>
                  )}
                </div>
              )}

              {/* CHECKLIST (warm-up, cool-down) */}
              {phase.items && phase.itemsStyle === "check" && (
                <ul className="mt-5 divide-y divide-[#2A3136] rounded-2xl bg-[var(--brand-night-card)]">
                  {phase.items.map((item) => {
                    const key = `${state.index}:${item}`;
                    const isTicked = ticked.includes(key);

                    return (
                      <li key={key}>
                        <button
                          type="button"
                          aria-pressed={isTicked}
                          onClick={() => toggleItem(key)}
                          className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left"
                        >
                          <span
                            aria-hidden="true"
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 text-sm font-bold ${
                              isTicked
                                ? "border-[var(--brand-red)] bg-[var(--brand-red)] text-white"
                                : "border-[#4A535A] text-transparent"
                            }`}
                          >
                            ✓
                          </span>

                          <span
                            className={`text-[15px] leading-snug ${
                              isTicked
                                ? "text-[#8E979D]"
                                : "text-[#F4F5F3]"
                            }`}
                          >
                            {item}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* MOVES FOR THIS ROUND */}
              {phase.items && phase.itemsStyle === "plain" && (
                <ul className="mt-5 border-t border-[#2A3136]">
                  {phase.items.map((item) => {
                    const { amount, text } = splitItem(item);

                    return (
                      <li
                        key={item}
                        className="flex min-h-16 items-center gap-4 border-b border-[#2A3136] py-2"
                      >
                        {amount && (
                          <span className="min-w-14 font-display text-4xl font-extrabold leading-none">
                            {amount}
                          </span>
                        )}

                        <span className="font-display text-2xl font-extrabold uppercase leading-tight">
                          {text}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}

              {phase.notes && phase.notes.length > 0 && (
                <div className="mt-5 rounded-2xl bg-[var(--brand-night-card)] p-4">
                  <p className="font-label text-[11px] uppercase tracking-widest text-[#AEB6BC]">
                    Coach notes
                  </p>

                  <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[#C9CFD3]">
                    {phase.notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}

              {timed && next && next.group !== phase.group && (
                <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-[var(--brand-night-card)] px-4 py-3">
                  <span className="font-label text-[11px] uppercase tracking-widest text-[#AEB6BC]">
                    Up next
                  </span>

                  <span className="text-sm font-semibold">
                    {next.group}
                  </span>
                </div>
              )}
            </div>

            {/* BUTTONS */}
            <div className="mt-6 flex flex-col gap-3">
              {log.error && (
                <p
                  role="alert"
                  className="rounded-xl border border-[var(--brand-red)] p-3 text-sm"
                >
                  {log.error}
                </p>
              )}

              <button
                type="button"
                autoFocus
                onClick={onPrimary}
                className={`flex h-14 items-center justify-center gap-2 rounded-2xl px-4 text-base font-bold ${
                  isLast
                    ? "bg-[var(--brand-red)] text-white"
                    : "bg-[#F4F5F3] text-[var(--brand-night)]"
                }`}
              >
                <span className="truncate">{primaryLabel}</span>
                {!isLast && !timed && (
                  <span aria-hidden="true">→</span>
                )}
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={state.index === 0}
                  onClick={() => go(state.index - 1, false)}
                  className="h-12 rounded-xl border border-[#3A4248] text-sm font-semibold disabled:opacity-40"
                >
                  Back
                </button>

                <button
                  type="button"
                  disabled={skipTo.index === -1}
                  onClick={() => go(skipTo.index, !timed || running)}
                  className="h-12 rounded-xl border border-[#3A4248] px-2 text-sm font-semibold disabled:opacity-40"
                >
                  {skipTo.label}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
