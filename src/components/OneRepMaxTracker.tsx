"use client";

import { useState } from "react";
import InfoTip from "@/components/InfoTip";
import { useSavedLevel } from "@/lib/level";
import {
  LIFTS,
  MAX_REPS,
  MAX_WEIGHT,
  MIN_REPS,
  entryMax,
  estimateOneRepMax,
  isPerDumbbell,
  liftLabel,
  useOneRepMaxes,
  type Lift,
} from "@/lib/oneRepMax";
import { useSetLog } from "@/lib/setLog";

function formatDate(dateString: string) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const inputClass =
  "mt-1 block min-h-12 w-full rounded-xl border border-[var(--brand-border)] bg-[#161A1D] px-3 text-base tabular-nums focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-red)]";

const labelClass =
  "font-label text-[11px] uppercase tracking-widest text-[var(--brand-muted)]";

export default function OneRepMaxTracker() {
  const { loaded, entries, error, canWrite, add, remove } =
    useOneRepMaxes();
  const { logs: setLogs } = useSetLog();
  const savedLevel = useSavedLevel();
  const isAdvanced =
    savedLevel.status === "ready" && savedLevel.level === "advanced";

  const [lift, setLift] = useState<Lift>("back-squat");
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("5");
  const [testedChoice, setTestedChoice] = useState(false);
  const [formError, setFormError] = useState("");

  // Tested maxes are Advanced only, even if the level changes later.
  const tested = isAdvanced && testedChoice;

  const weightNumber = Number(weight);
  const repsNumber = tested ? 1 : Number(reps);
  const validWeight =
    weight.trim() !== "" &&
    Number.isFinite(weightNumber) &&
    weightNumber > 0 &&
    weightNumber <= MAX_WEIGHT;
  const validReps =
    tested ||
    (Number.isInteger(repsNumber) &&
      repsNumber >= MIN_REPS &&
      repsNumber <= MAX_REPS);

  const preview =
    validWeight && validReps
      ? tested
        ? Math.round(weightNumber)
        : estimateOneRepMax(weightNumber, repsNumber)
      : null;

  function handleSave() {
    if (!validWeight) {
      setFormError(`Enter a weight between 1 and ${MAX_WEIGHT} lb.`);
      return;
    }
    if (!validReps) {
      setFormError(
        `Enter ${MIN_REPS} to ${MAX_REPS} reps. Estimates work best from a hard set of 3–5.`
      );
      return;
    }

    const ok = add({
      lift,
      weight: weightNumber,
      reps: repsNumber,
      tested,
    });

    if (ok) {
      setFormError("");
      setWeight("");
    }
  }

  const sorted = [...entries].sort(
    (a, b) =>
      new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime()
  );

  return (
    <section className="mt-8" aria-labelledby="one-rep-max-heading">
      <div className="flex items-end justify-between gap-4 border-b-2 border-[#2C343A] pb-1.5">
        <h2
          id="one-rep-max-heading"
          className="font-display text-2xl font-extrabold uppercase"
        >
          1-rep max
        </h2>

        <span className="pb-0.5 font-label text-[11px] uppercase tracking-widest text-[var(--brand-muted)]">
          Best estimate
        </span>
      </div>

      {/* BEST PER LIFT */}
      <InfoTip label="About your 1-rep max">
        Best estimated max for each lift, from the sets you log in guided
        workouts and any hard sets you add below.
      </InfoTip>

      <div className="mt-1 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {LIFTS.map((item) => {
          // Manual entries plus sets logged in guided workouts.
          // Sets over 10 reps are skipped: estimates get unreliable.
          const estimates = [
            ...entries
              .filter((entry) => entry.lift === item.id)
              .map(entryMax),
            ...setLogs
              .filter((log) => log.lift === item.id && log.reps <= MAX_REPS)
              .map((log) => estimateOneRepMax(log.weight, log.reps)),
          ];
          const best = estimates.length ? Math.max(...estimates) : null;

          return (
            <div
              key={item.id}
              className="rounded-2xl bg-[var(--brand-night)] p-4 text-white"
            >
              <p className="font-label text-[10px] uppercase tracking-wide text-[#AEB6BC]">
                {item.label}
              </p>

              <p className="mt-2 font-display text-4xl font-extrabold leading-none tabular-nums">
                {best ?? "—"}
              </p>

              <p className="mt-1 text-xs text-[#C9CFD3]">
                {best
                  ? item.perDumbbell
                    ? "lb per dumbbell"
                    : "lb"
                  : "No entries yet"}
              </p>
            </div>
          );
        })}
      </div>

      {/* ADD AN ENTRY */}
      <div className="mt-4 rounded-2xl bg-[#161A1D] p-5 shadow-[0_2px_8px_rgba(20,24,27,0.07)]">
        <h3 className="text-base font-semibold">Log a hard set</h3>

        <InfoTip label="About logging a hard set">
          Enter the weight and reps of a hard set with good form (3–5
          reps works best). The app estimates your max, so you never
          have to attempt one.
        </InfoTip>

        <div className="mt-1 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block">
            <span className={labelClass}>Lift</span>
            <select
              value={lift}
              onChange={(event) => setLift(event.target.value as Lift)}
              className={inputClass}
            >
              {LIFTS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className={labelClass}>
              {isPerDumbbell(lift) ? "Lb per dumbbell" : "Weight (lb)"}
            </span>
            <input
              type="number"
              inputMode="decimal"
              min={1}
              max={MAX_WEIGHT}
              value={weight}
              onChange={(event) => setWeight(event.target.value)}
              className={inputClass}
              placeholder="225"
            />
          </label>

          <label className="block">
            <span className={labelClass}>Reps</span>
            <input
              type="number"
              inputMode="numeric"
              min={MIN_REPS}
              max={MAX_REPS}
              value={tested ? "1" : reps}
              disabled={tested}
              onChange={(event) => setReps(event.target.value)}
              className={`${inputClass} disabled:bg-[#22282C] disabled:text-[var(--brand-muted)]`}
            />
          </label>
        </div>

        {isAdvanced && (
          <label className="mt-4 flex items-start gap-3">
            <input
              type="checkbox"
              checked={testedChoice}
              onChange={(event) => setTestedChoice(event.target.checked)}
              className="mt-1 h-5 w-5 accent-[var(--brand-red)]"
            />
            <span className="text-sm leading-relaxed">
              <span className="font-semibold">
                This was a tested 1-rep max
              </span>
              <span className="block text-[var(--brand-muted)]">
                Advanced only. Only test a true max with a spotter and
                safeties set.
              </span>
            </span>
          </label>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[var(--brand-muted)]" aria-live="polite">
            {preview !== null
              ? tested
                ? `Tested max: ${preview} lb`
                : `Estimated max: ${preview} lb`
              : " "}
          </p>

          <button
            type="button"
            onClick={handleSave}
            disabled={!loaded || !canWrite}
            className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-[var(--brand-red)] px-6 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-red-hover)] disabled:opacity-50"
          >
            Save
          </button>
        </div>

        {(formError || error) && (
          <p role="alert" className="mt-3 text-sm text-[#FF5A5F]">
            {formError || error}
          </p>
        )}
      </div>

      {/* HISTORY */}
      {sorted.length > 0 && (
        <div className="mt-4 divide-y divide-[#2C343A]">
          {sorted.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {liftLabel(entry.lift)}: {entryMax(entry)} lb{" "}
                  <span className="font-normal text-[var(--brand-muted)]">
                    {entry.tested
                      ? "(tested)"
                      : `(est. from ${entry.weight} × ${entry.reps})`}
                  </span>
                </p>
                <p className="text-xs text-[var(--brand-muted)]">
                  {formatDate(entry.recordedAt)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => remove(entry.id)}
                aria-label={`Delete ${liftLabel(entry.lift)} entry from ${formatDate(entry.recordedAt)}`}
                className="min-h-10 shrink-0 rounded-xl px-3 text-xs font-semibold text-[var(--brand-muted)] hover:bg-[#22282C]"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
