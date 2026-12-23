"use client";

import Link from "next/link";
import AppHeader from "@/components/AppHeader";
import FirstRunGate from "@/components/FirstRunGate";
import { workoutLibrary } from "@/data/workouts";
import { useProfile } from "@/lib/profile";
import { useProgramStats } from "@/lib/programStats";
import { PROGRAM_START_DATE } from "@/lib/programWeek";
import { useCountUp } from "@/lib/useCountUp";
import { useCurrentWeek } from "@/lib/useCurrentWeek";
import { useStoredString } from "@/lib/useStoredString";
import { useToday } from "@/lib/useToday";
import { HISTORY_KEY, parseHistory } from "@/lib/workoutHistory";

const workoutOrder: Record<string, number> = {
  "Strength A": 0,
  "Strength B": 1,
  Conditioning: 2,
  "Functional Fitness": 3,
};

function sentenceCase(text: string) {
  const lower = text.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function startLabel() {
  const [y, m, d] = PROGRAM_START_DATE.split("-").map(Number);
  return new Date(y, m - 1, d)
    .toLocaleDateString("en-US", { month: "short", day: "numeric" })
    .toUpperCase();
}

export default function HomePage() {
  const currentWeek = useCurrentWeek();
  const ready = currentWeek !== null;
  const week = currentWeek ?? 1;

  const profile = useProfile();
  const name = profile.status === "ready" ? profile.profile?.name : undefined;
  const station = profile.status === "ready" ? profile.profile?.station : undefined;

  const stored = useStoredString(HISTORY_KEY);
  const history = stored.status === "ready" ? parseHistory(stored.value) : null;
  const historyError = stored.status !== "loading" && history === null;
  const completed = new Set((history ?? []).map((session) => session.workoutId));

  const stats = useProgramStats();
  const prs = useCountUp(stats.prsThisMonth, stats.loaded);
  const percent = useCountUp(stats.percent, stats.loaded);

  const thisWeek = workoutLibrary
    .filter((workout) => workout.week === week)
    .sort((a, b) => (workoutOrder[a.title] ?? 99) - (workoutOrder[b.title] ?? 99));
  const doneCount = thisWeek.filter((workout) => completed.has(workout.id)).length;
  const next = thisWeek.find((workout) => !completed.has(workout.id));

  // Before Week 1 starts, Home shows Week 1 as a preview.
  const today = useToday();
  const preview = today !== null && today < PROGRAM_START_DATE;

  return (
    <main className="min-h-screen bg-[var(--brand-canvas)] pb-28 text-[var(--brand-ink)] md:pb-10">
      <div className={`mx-auto max-w-2xl px-5 pt-4 sm:px-8 ${ready ? "" : "invisible"}`}>
        <FirstRunGate />
        <AppHeader active="home" />

        {/* UP NEXT */}
        <section className="screen-enter">
          <p className="font-label text-xs uppercase tracking-[0.22em] text-[#FF5A5F]">
            {preview
              ? `Week 1 starts ${startLabel()}`
              : next
                ? `Up next${name ? `, ${name}` : ""}`
                : `Week ${week} done`}
          </p>

          <h1 className="mt-1.5 font-display text-7xl font-extrabold uppercase leading-[0.9]">
            {next ? next.title : "All four."}
          </h1>

          <p className="mt-2.5 text-[17px] text-[#C9CFD3]">
            {next
              ? `${sentenceCase(next.category)} · ${next.duration.toLowerCase()}`
              : "Rest up. New week Monday."}
          </p>

          <div className="mt-5 flex gap-1.5" aria-label={`${doneCount} of ${thisWeek.length} done this week`}>
            {thisWeek.map((workout, i) => (
              <span
                key={workout.id}
                className={`h-2 flex-1 rounded-full ${i < doneCount ? "bg-[#F4F5F3]" : "bg-[#2C343A]"}`}
              />
            ))}
          </div>
          <p className="mt-2 font-label text-[11px] tracking-[0.16em] text-[#9AA3A9]">
            {doneCount} OF {thisWeek.length} THIS WEEK
          </p>

          <Link
            href={next ? `/workouts/${next.id}` : "/progress"}
            className="mt-7 flex h-16 items-center justify-center gap-2.5 rounded-[18px] bg-[var(--brand-red)] font-display text-2xl font-extrabold uppercase tracking-[0.06em] text-white transition-colors hover:bg-[var(--brand-red-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand-red)]"
          >
            {next ? (preview ? "Preview" : "Start") : "See progress"}
            <span aria-hidden="true">→</span>
          </Link>
        </section>

        {historyError && (
          <p role="alert" className="mt-4 rounded-xl border border-[var(--brand-red)] p-3 text-sm">
            Your workout history couldn&apos;t be loaded. Nothing was changed.
          </p>
        )}

        {/* NUMBERS */}
        <section aria-label="Your numbers" className="mt-7 grid grid-cols-3 gap-2.5">
          <Link href="/progress" className="rounded-2xl bg-[#161A1D] px-3.5 py-4">
            <p className="font-display text-[40px] font-extrabold leading-none">{prs}</p>
            <p className="mt-1.5 font-label text-[10px] tracking-[0.14em] text-[#9AA3A9]">NEW PRS</p>
          </Link>
          <Link href="/progress" className="rounded-2xl bg-[#161A1D] px-3.5 py-4">
            <p className="font-display text-[40px] font-extrabold leading-none">{percent}%</p>
            <p className="mt-1.5 font-label text-[10px] tracking-[0.14em] text-[#9AA3A9]">PROGRAM</p>
          </Link>
          <Link href="/progress" className="rounded-2xl bg-[#161A1D] px-3.5 py-4">
            <p className="font-display text-[28px] font-extrabold uppercase leading-[40px] text-[#FF5A5F]">
              {stats.league.name}
            </p>
            <p className="mt-1.5 font-label text-[10px] tracking-[0.14em] text-[#9AA3A9]">
              {station ? `STATION ${station}` : "LEAGUE"}
            </p>
          </Link>
        </section>

        {/* THIS WEEK, ANY ORDER */}
        <section className="mt-7">
          <p className="mb-2 font-label text-[10px] tracking-[0.16em] text-[#9AA3A9]">
            THIS WEEK · ANY ORDER
          </p>
          <div className="border-t border-[#1F2529]">
            {thisWeek.map((workout) => {
              const isDone = completed.has(workout.id);
              const isNext = workout.id === next?.id;

              return (
                <Link
                  key={workout.id}
                  href={`/workouts/${workout.id}`}
                  className="flex min-h-[52px] items-center justify-between border-b border-[#1F2529] font-semibold"
                >
                  <span className={isDone ? "text-[#7F8A92] line-through" : ""}>
                    {workout.title}
                  </span>
                  {isNext ? (
                    <span className="font-label text-[10px] tracking-[0.14em] text-[#FF5A5F]">NEXT</span>
                  ) : isDone ? (
                    <span className="text-[#9AA3A9]" aria-label="Done">✓</span>
                  ) : (
                    <span className="text-[#9AA3A9]" aria-hidden="true">→</span>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
