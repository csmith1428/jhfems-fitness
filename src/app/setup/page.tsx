"use client";

import Link from "next/link";
import { useState } from "react";
import { saveLevel, type Level } from "@/lib/level";
import { STATIONS, saveProfile, useProfile, type Crew } from "@/lib/profile";
import { PROGRAM_START_DATE } from "@/lib/programWeek";
import { useCurrentWeek } from "@/lib/useCurrentWeek";
import { useToday } from "@/lib/useToday";
import { workoutLibrary } from "@/data/workouts";

/*
  First open. The patch burns away into four quick questions and a
  short acknowledgment, one screen each. Tapping an answer moves on
  right away.
*/

type Step = "patch" | "burning" | "name" | "crew" | "station" | "goal" | "ack" | "ready";

const QUESTION_STEPS: Step[] = ["name", "crew", "station", "goal", "ack"];

const GOALS: { label: string; level: Level }[] = [
  { label: "Build a base", level: "beginner" },
  { label: "Get stronger", level: "standard" },
  { label: "Push my limits", level: "advanced" },
];

// Fixed positions so the page draws the same on the server and phone.
const EMBERS = [6, 14, 23, 31, 40, 47, 55, 62, 70, 77, 84, 91, 18, 66].map(
  (left, i) => ({
    left: `${left}%`,
    size: 3 + (i % 3) * 2,
    duration: `${5 + (i % 4) * 1.5}s`,
    delay: `${i * 0.45}s`,
  })
);

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

const heading =
  "font-display text-[46px] font-extrabold uppercase leading-[0.95]";
const tile =
  "flex min-h-[68px] w-full items-center justify-between rounded-2xl border-[1.5px] border-[#2C343A] bg-[#161A1D] px-5 text-left text-lg font-semibold text-[#F4F5F3] transition-colors hover:border-[var(--brand-red)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-red)]";
const cta =
  "flex h-[60px] w-full items-center justify-center rounded-2xl bg-[var(--brand-red)] font-display text-[22px] font-extrabold uppercase tracking-[0.06em] text-white transition-colors hover:bg-[var(--brand-red-hover)] disabled:bg-[#3A2A2C] disabled:text-[#9AA3A9] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand-red)]";

export default function SetupPage() {
  const saved = useProfile();
  const existing = saved.status === "ready" ? saved.profile : null;

  const [step, setStep] = useState<Step>("patch");
  const [typedName, setTypedName] = useState<string | null>(null);
  const [crew, setCrew] = useState<Crew | null>(null);
  const [station, setStation] = useState<number | null>(null);
  const [level, setLevel] = useState<Level>("standard");
  const [ack, setAck] = useState(false);
  const [error, setError] = useState(false);

  const name = typedName ?? existing?.name ?? "";
  const at = QUESTION_STEPS.indexOf(step);
  const greet = name.trim() || "Crew";

  function begin() {
    if (step !== "patch") return;
    if (prefersReducedMotion()) {
      setStep("name");
      return;
    }
    setStep("burning");
    window.setTimeout(() => setStep("name"), 1300);
  }

  function finish() {
    const savedLevel = saveLevel(level);
    const savedProfile = saveProfile({
      name: name.trim(),
      crew: crew ?? "career",
      station: station ?? 1,
      acknowledgedAt: new Date().toISOString(),
    });

    setError(!(savedLevel && savedProfile));
    setStep("ready");
  }

  const week = useCurrentWeek() ?? 1;
  const today = useToday();
  const [y, m, d] = PROGRAM_START_DATE.split("-").map(Number);
  const startDate = new Date(y, m - 1, d);
  const started = today !== null && today >= PROGRAM_START_DATE;
  const firstWorkout =
    workoutLibrary.find((workout) => workout.week === (started ? week : 1)) ??
    workoutLibrary[0];

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#0B0D0F] text-[#F4F5F3]">
      {/* THE PATCH */}
      {(step === "patch" || step === "burning") && (
        <>
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 50% 44%, rgba(216,48,54,0.28), rgba(11,13,15,0) 60%)",
            }}
          />

          {EMBERS.map((ember) => (
            <span
              key={ember.left}
              aria-hidden="true"
              className="ember"
              style={{
                left: ember.left,
                width: ember.size,
                height: ember.size,
                animationDuration: ember.duration,
                animationDelay: ember.delay,
              }}
            />
          ))}

          <div className="relative flex min-h-dvh flex-col items-center justify-center gap-10 px-6">
            <button
              type="button"
              onClick={begin}
              aria-label="Tap the patch to begin"
              className={`${step === "burning" ? "patch-burn" : "patch-breathe"} rounded-full focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[var(--brand-red)]`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/patch.png"
                alt="Jackson Hole Fire/EMS patch"
                width={300}
                height={231}
                className="h-auto w-[300px] max-w-[80vw]"
              />
            </button>

            <p className="font-label text-xs tracking-[0.24em] text-[#9AA3A9]">
              TAP THE PATCH
            </p>
          </div>
        </>
      )}

      {/* QUESTIONS */}
      {at >= 0 && (
        <div className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-8 pt-14">
          <div className="flex gap-1.5" aria-label={`Step ${at + 1} of ${QUESTION_STEPS.length}`}>
            {QUESTION_STEPS.map((item, i) => (
              <span
                key={item}
                className={`h-1 flex-1 rounded-full ${i <= at ? "bg-[var(--brand-red)]" : "bg-[#2C343A]"}`}
              />
            ))}
          </div>

          {step === "name" && (
            <form
              key="name"
              className="screen-enter mt-12 flex flex-1 flex-col"
              onSubmit={(event) => {
                event.preventDefault();
                if (name.trim()) setStep("crew");
              }}
            >
              <h1 className={heading}>What does your crew call you?</h1>

              <label htmlFor="name" className="mt-8 font-label text-[11px] tracking-[0.2em] text-[#9AA3A9]">
                NAME
              </label>
              <input
                id="name"
                autoFocus
                autoComplete="given-name"
                value={name}
                onChange={(event) => setTypedName(event.target.value)}
                placeholder="First name or nickname"
                className="mt-2 h-[60px] rounded-2xl border-[1.5px] border-[#2C343A] bg-[#161A1D] px-4 text-xl font-semibold text-[#F4F5F3] placeholder:text-[#7F8A92] focus:border-[var(--brand-red)] focus:outline-none"
              />

              <div className="flex-1" />
              <button type="submit" className={cta} disabled={!name.trim()}>
                Next
              </button>
            </form>
          )}

          {step === "crew" && (
            <div key="crew" className="screen-enter mt-12 flex flex-col gap-3">
              <h1 className={`${heading} mb-5`}>{greet}, career or volunteer?</h1>
              {(["career", "volunteer"] as Crew[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  className={tile}
                  onClick={() => {
                    setCrew(option);
                    setStep("station");
                  }}
                >
                  {option === "career" ? "Career" : "Volunteer"}
                  <span aria-hidden="true" className="text-[#FF5A5F]">→</span>
                </button>
              ))}
            </div>
          )}

          {step === "station" && (
            <div key="station" className="screen-enter mt-12">
              <h1 className={`${heading} mb-7`}>
                {crew === "volunteer" ? "Your home station" : "Your station"}
              </h1>
              <div className="grid grid-cols-3 gap-3">
                {STATIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-label={`Station ${option}`}
                    onClick={() => {
                      setStation(option);
                      setStep("goal");
                    }}
                    className="h-24 rounded-2xl border-[1.5px] border-[#2C343A] bg-[#161A1D] font-display text-[44px] font-extrabold transition-colors hover:border-[var(--brand-red)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-red)]"
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === "goal" && (
            <div key="goal" className="screen-enter mt-12 flex flex-col gap-3">
              <h1 className={`${heading} mb-5`}>What are you here for?</h1>
              {GOALS.map((goal) => (
                <button
                  key={goal.level}
                  type="button"
                  className={tile}
                  onClick={() => {
                    setLevel(goal.level);
                    setStep("ack");
                  }}
                >
                  {goal.label}
                  <span className="font-label text-[11px] uppercase tracking-[0.16em] text-[#9AA3A9]">
                    {goal.level}
                  </span>
                </button>
              ))}
            </div>
          )}

          {step === "ack" && (
            <div key="ack" className="screen-enter mt-12 flex flex-1 flex-col">
              <h1 className={`${heading} mb-6`}>Before you start</h1>
              <ul className="space-y-3 text-[17px] leading-snug">
                <li>Training is voluntary.</li>
                <li>Stop if something hurts. Tell your officer.</li>
                <li>Follow department medical clearance.</li>
              </ul>

              <label className="mt-7 flex min-h-14 cursor-pointer items-center gap-3.5 rounded-2xl border-[1.5px] border-[#2C343A] bg-[#161A1D] px-4 font-semibold">
                <input
                  type="checkbox"
                  checked={ack}
                  onChange={(event) => setAck(event.target.checked)}
                  className="h-[22px] w-[22px] accent-[var(--brand-red)]"
                />
                I understand
              </label>

              <div className="flex-1" />
              <button type="button" className={cta} disabled={!ack} onClick={finish}>
                I&apos;m in
              </button>
            </div>
          )}
        </div>
      )}

      {/* READY */}
      {step === "ready" && (
        <div className="screen-enter mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-8 pt-16">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/patch.png" alt="" width={120} height={92} className="mx-auto mt-8 h-auto w-[120px]" />

          <p className="mt-8 text-center font-label text-xs uppercase tracking-[0.22em] text-[#FF5A5F]">
            Station {station ?? 1} · {level}
          </p>
          <h1 className="mt-2 text-center font-display text-[56px] font-extrabold uppercase leading-[0.92]">
            Let&apos;s go, {greet}
          </h1>
          <p className="mt-3.5 text-center text-[17px] text-[#C9CFD3]">
            {started ? `Week ${week} is live` : `Week 1 starts ${startDate.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}`}
          </p>

          {error && (
            <p role="alert" className="mt-5 rounded-xl border border-[var(--brand-red)] p-3 text-sm">
              This browser wouldn&apos;t save your answers. You can still train.
            </p>
          )}

          <div className="flex-1" />
          <Link href={`/workouts/${firstWorkout.id}`} className={cta}>
            {started ? "Start training" : "Preview workout 1"}
          </Link>
          <Link
            href="/"
            className="mt-3 flex min-h-11 items-center justify-center font-label text-xs tracking-[0.14em] text-[#9AA3A9]"
          >
            GO TO HOME
          </Link>
        </div>
      )}
    </main>
  );
}
