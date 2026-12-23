
"use client";

import { useState } from "react";
import GuidedWorkout from "@/components/GuidedWorkout";
import WorkoutCompletion from "@/components/WorkoutCompletion";
import { workoutLibrary } from "@/data/workouts";
import {
  useStoredString,
  writeStoredString,
} from "@/lib/useStoredString";
import {
  LEVELS,
  levelInfo,
  saveLevel,
  useSavedLevel,
  type Level,
} from "@/lib/level";
import { progressKey, parseProgress } from "@/lib/guidedProgress";
import { equipmentFor, shortSets } from "@/lib/workoutInfo";

type Workout = (typeof workoutLibrary)[number];

const levels = LEVELS;

function SectionHeading({
  number,
  title,
  count,
}: {
  number: string;
  title: string;
  count?: string;
}) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h3 className="font-display text-2xl font-extrabold uppercase text-[var(--brand-ink)]">
        <span className="mr-2 text-[#FF5A5F]">{number}</span>
        {title}
      </h3>

      {count && (
        <span className="font-label text-[11px] uppercase tracking-widest text-[var(--brand-muted)]">
          {count}
        </span>
      )}
    </div>
  );
}

export default function WorkoutDisplay({
  workout,
}: {
  workout: Workout;
}) {
  const saved = useSavedLevel();
  const [pickedLevel, setLevel] = useState<Level | null>(null);
  const [changing, setChanging] = useState(false);
  // Their level from the setup screen, unless they pick another here.
  const level: Level =
    pickedLevel ?? (saved.status === "ready" ? saved.level : null) ?? "standard";
  const [writeError, setWriteError] = useState(false);
  const [guided, setGuided] = useState(false);
  // Each time: take me through it, or let me scroll the whole thing.
  const [scrolling, setScrolling] = useState(false);

  const exercises = workout.scaling
    ? workout.scaling[level]
    : workout.main;

  const grouped =
    workout.format !== undefined &&
    workout.format !== "strength" &&
    exercises.length > 1;

  const groupTitle = grouped ? exercises[0] : null;

  const mainItems = grouped
    ? exercises.slice(1)
    : exercises;

  const storageKey =
    `jhfems-exercise-checks:${workout.id}:${level}`;

  const stored = useStoredString(storageKey);

  const progressStored = useStoredString(
    progressKey(workout.id, level)
  );
  const savedProgress = parseProgress(
    progressStored.status === "ready" ? progressStored.value : null
  );

  const equipment = equipmentFor(workout.warmup, exercises);
  const isStrength = workout.format === "strength";

  // null means the saved checklist couldn't be read.
  let savedChecks: number[] | null = [];

  if (stored.status === "unavailable") {
    savedChecks = null;
  } else if (stored.status === "ready" && stored.value) {
    try {
      const parsed: unknown = JSON.parse(stored.value);

      savedChecks =
        Array.isArray(parsed) &&
        parsed.every(
          (item) => Number.isInteger(item) && item >= 0
        )
          ? [...new Set(parsed as number[])].filter(
              (index) => index < mainItems.length
            )
          : null;
    } catch {
      savedChecks = null;
    }
  }

  const loadError = savedChecks === null;
  const saveError = loadError || writeError;
  const currentChecked = savedChecks ?? [];

  function chooseLevel(option: Level) {
    setLevel(option);
    saveLevel(option);
    setWriteError(false);
  }

  const completedCount = currentChecked.length;
  const totalCount = mainItems.length;

  function toggleExercise(index: number) {
    const next = currentChecked.includes(index)
      ? currentChecked.filter((item) => item !== index)
      : [...currentChecked, index];

    try {
      writeStoredString(storageKey, JSON.stringify(next));
      setWriteError(false);
    } catch {
      setWriteError(true);
    }
  }

  function resetChecklist() {
    try {
      writeStoredString(storageKey, null);
      setWriteError(false);
    } catch {
      setWriteError(true);
    }
  }

  return (
    <div className="space-y-4">

      {/* YOUR LEVEL */}
      {workout.scaling && (
        <section
          aria-label="Your level"
          className="rounded-2xl bg-[#161A1D] p-4 shadow-[0_2px_10px_rgba(20,24,27,0.07)]"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-label text-[11px] uppercase tracking-widest text-[var(--brand-muted)]">
                Your level
              </p>
              <p className="mt-0.5 text-base font-bold">
                {levelInfo[level].label}
                <span className="font-normal text-[var(--brand-muted)]">
                  {" "}
                  · {levelInfo[level].effort}
                </span>
              </p>
            </div>

            <button
              type="button"
              aria-expanded={changing}
              onClick={() => setChanging((open) => !open)}
              className="min-h-11 rounded-xl px-3 text-sm font-semibold text-[#FF5A5F] underline underline-offset-4"
            >
              {changing ? "Done" : "Change"}
            </button>
          </div>

          {changing && (
            <div className="mt-3 flex gap-1 rounded-2xl bg-[#1F2529] p-1">
              {levels.map((option) => {
                const selected = level === option;

                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => chooseLevel(option)}
                    className={`min-h-11 flex-1 rounded-xl px-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-red)] ${
                      selected
                        ? "bg-[var(--brand-night)] font-bold text-white"
                        : "font-semibold text-[#C9CFD3] hover:bg-[#161A1D]"
                    }`}
                  >
                    {levelInfo[option].label}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {!scrolling && (
        <>
          {/* HOW DO YOU WANT IT? */}
          <p className="pt-2 font-label text-xs tracking-[0.18em] text-[var(--brand-muted)]">
            HOW DO YOU WANT IT?
          </p>

          <button
            type="button"
            onClick={() => setGuided(true)}
            className="pop-in flex min-h-[210px] w-full flex-col justify-end rounded-3xl bg-[var(--brand-red)] p-6 text-left text-white transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand-red)]"
          >
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="mb-auto">
              <circle cx="12" cy="13" r="8" />
              <path d="M12 9v4l2.5 2.5M9 2h6" />
            </svg>
            <span className="font-display text-5xl font-extrabold uppercase leading-[0.9]">
              {savedProgress ? "Resume" : "Guide me"}
            </span>
            <span className="mt-2 text-base text-[#FFE3E4]">
              {savedProgress
                ? `Saved at ${savedProgress.title}`
                : "One step at a time, timers on."}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setScrolling(true)}
            className="pop-in flex min-h-[170px] w-full flex-col justify-end rounded-3xl border-[1.5px] border-[#2C343A] bg-[#161A1D] p-6 text-left transition-transform [animation-delay:80ms] hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand-red)]"
          >
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="mb-auto">
              <path d="M5 6h14M5 12h14M5 18h9" />
            </svg>
            <span className="font-display text-5xl font-extrabold uppercase leading-[0.9]">
              Scroll it
            </span>
            <span className="mt-2 text-base text-[#C9CFD3]">
              The whole workout on one page.
            </span>
          </button>

          {/* EQUIPMENT */}
          {equipment.length > 0 && (
            <ul aria-label="Equipment you'll need" className="flex flex-wrap gap-2 pt-1">
              {equipment.map((item) => (
                <li
                  key={item}
                  className="rounded-full border border-[#2C343A] px-3 py-1.5 text-sm font-semibold text-[#C9CFD3]"
                >
                  {item}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {guided && (
        <GuidedWorkout
          workout={workout}
          levelLabel={level[0].toUpperCase() + level.slice(1)}
          mainLines={exercises}
          onClose={() => setGuided(false)}
        />
      )}

      {scrolling && (
        <>
          <button
            type="button"
            onClick={() => setGuided(true)}
            className="flex min-h-11 items-center gap-2 font-label text-xs tracking-[0.14em] text-[#FF5A5F]"
          >
            SWITCH TO GUIDED <span aria-hidden="true">→</span>
          </button>

      {/* WARM-UP */}
      <section className="rounded-3xl bg-[#161A1D] p-5 shadow-[0_2px_10px_rgba(20,24,27,0.07)] sm:p-6">
        <SectionHeading
          number="01"
          title="Warm-up"
          count={`${workout.warmup.length} items`}
        />

        <ul className="divide-y divide-[#2C343A]">
          {workout.warmup.map((item, index) => (
            <li
              key={index}
              className="flex items-start gap-3 py-3 text-[15px] leading-relaxed text-[#D5DAD6]"
            >
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand-red)]"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* MAIN WORK */}
      <section className="rounded-3xl bg-[#161A1D] p-5 shadow-[0_2px_10px_rgba(20,24,27,0.07)] sm:p-6">
        <SectionHeading
          number="02"
          title="Main work"
          count={
            isStrength
              ? `${totalCount} moves · sets × reps`
              : `${completedCount} of ${totalCount} checked`
          }
        />

        {/* PROGRESS */}
        <div
          role="progressbar"
          aria-label="Exercise checklist progress"
          aria-valuemin={0}
          aria-valuemax={totalCount || 1}
          aria-valuenow={completedCount}
          className="mb-4 flex gap-1"
        >
          {mainItems.map((_, index) => (
            <div
              key={index}
              className={`h-2 flex-1 rounded transition-colors ${
                index < completedCount
                  ? "bg-[var(--brand-red)]"
                  : "bg-[#2C343A]"
              }`}
            />
          ))}
        </div>

        {/* GROUPED CONDITIONING / CIRCUIT TITLE */}
        {groupTitle && (
          <div className="mb-3 rounded-2xl bg-[var(--brand-night)] p-4 text-white">
            <p className="font-label text-[11px] uppercase tracking-widest text-[#AEB6BC]">
              Session format
            </p>

            <p className="mt-2 text-sm font-semibold leading-relaxed">
              {groupTitle}
            </p>
          </div>
        )}

        {/* EXERCISE CHECKLIST */}
        <div className="space-y-2">
          {mainItems.map((exercise, index) => {
            const isChecked =
              currentChecked.includes(index);

            return (
              <button
                key={`${level}-${index}`}
                type="button"
                aria-pressed={isChecked}
                aria-label={`${isChecked ? "Uncheck" : "Check off"} exercise ${index + 1}: ${exercise}`}
                onClick={() => toggleExercise(index)}
                className={`flex min-h-16 w-full items-center gap-3 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-red)] ${
                  isChecked
                    ? "border-[#5A2226] bg-[#2A1416]"
                    : "border-[#2C343A] bg-[#0B0D0F] hover:border-[#4A545B]"
                }`}
              >
                {/* CHECK BOX */}
                <span
                  aria-hidden="true"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 text-sm font-bold transition-colors ${
                    isChecked
                      ? "border-[var(--brand-red)] bg-[var(--brand-red)] text-white"
                      : "border-[#4A545B] bg-[#161A1D] text-transparent"
                  }`}
                >
                  ✓
                </span>

                {/* EXERCISE CONTENT */}
                <div className="min-w-0 flex-1">
                  {!grouped && (
                    <span className="mb-1 block font-label text-[10px] uppercase tracking-widest text-[#9AA3A9]">
                      Exercise {String(index + 1).padStart(2, "0")}
                    </span>
                  )}

                  {isStrength && exercise.includes(" — ") ? (
                    (() => {
                      const at = exercise.indexOf(" — ");
                      const name = exercise.slice(0, at);
                      const detail = exercise.slice(at + 3);
                      const short = shortSets(detail);
                      const more = short
                        ? detail.slice(short.length).trim()
                        : detail;

                      return (
                        <>
                          <div className="flex items-baseline justify-between gap-3">
                            <p
                              className={`text-[15px] font-semibold leading-snug ${
                                isChecked
                                  ? "text-[var(--brand-muted)]"
                                  : "text-[var(--brand-ink)]"
                              }`}
                            >
                              {name}
                            </p>

                            {short && (
                              <span className="shrink-0 font-display text-2xl font-extrabold leading-none">
                                {short}
                              </span>
                            )}
                          </div>

                          {more && (
                            <p className="mt-0.5 text-sm leading-snug text-[var(--brand-muted)]">
                              {more}
                            </p>
                          )}
                        </>
                      );
                    })()
                  ) : (
                    <p
                      className={`text-[15px] font-semibold leading-relaxed ${
                        isChecked
                          ? "text-[var(--brand-muted)]"
                          : "text-[var(--brand-ink)]"
                      }`}
                    >
                      {exercise}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* RESET */}
        {completedCount > 0 && (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={resetChecklist}
              className="min-h-11 text-xs font-semibold text-[var(--brand-muted)] underline underline-offset-4 hover:text-[#FF5A5F]"
            >
              Reset exercise checks
            </button>
          </div>
        )}

        {saveError && (
          <p role="alert" className="mt-4 text-xs text-[#FF5A5F]">
            Checklist changes couldn&apos;t be saved in this browser.
          </p>
        )}
      </section>

      {/* COOLDOWN */}
      <section className="rounded-3xl bg-[#161A1D] p-5 shadow-[0_2px_10px_rgba(20,24,27,0.07)] sm:p-6">
        <SectionHeading
          number="03"
          title="Cool-down"
          count={`${workout.cooldown.length} items`}
        />

        <ul className="divide-y divide-[#2C343A]">
          {workout.cooldown.map((item, index) => (
            <li
              key={index}
              className="flex items-start gap-3 py-3 text-[15px] leading-relaxed text-[#D5DAD6]"
            >
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand-red)]"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

          <WorkoutCompletion key={workout.id} workoutId={workout.id} />
        </>
      )}
    </div>
  );
}
