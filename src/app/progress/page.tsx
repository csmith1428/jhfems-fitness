"use client";

import Link from "next/link";
import AppHeader from "@/components/AppHeader";
import OneRepMaxTracker from "@/components/OneRepMaxTracker";
import { LEAGUES, useProgramStats } from "@/lib/programStats";
import { signOut } from "@/lib/account";
import { useProfile } from "@/lib/profile";
import { accountsEnabled } from "@/lib/supabase";
import { workoutLibrary } from "@/data/workouts";
import { useStoredString } from "@/lib/useStoredString";
import { HISTORY_KEY, parseHistory } from "@/lib/workoutHistory";

const workoutNames: Record<string, string> = {
  "strength-a": "Strength A",
  "strength-b": "Strength B",
  conditioning: "Conditioning",
  functional: "Functional Fitness",
};

const feelLabel = {
  easy: "Too easy",
  "just-right": "Just right",
  tough: "Too hard",
} as const;

function getWorkoutName(workoutId: string) {
  const workout = workoutLibrary.find(
    (item) => item.id === workoutId
  );

  return workout?.title ?? workoutNames[workoutId] ?? workoutId;
}

function formatDate(dateString: string) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function ProgressPage() {
  const stats = useProgramStats();
  const savedProfile = useProfile();
  const profile = savedProfile.status === "ready" ? savedProfile.profile : null;
  const stored = useStoredString(HISTORY_KEY);
  const loaded = stored.status !== "loading";
  const history =
    stored.status === "ready" ? parseHistory(stored.value) : null;
  const loadError = loaded && history === null;
  const sessions = history ?? [];

  const sortedSessions = [...sessions].sort(
    (a, b) =>
      new Date(b.completedAt).getTime() -
      new Date(a.completedAt).getTime()
  );

  return (
    <main className="min-h-screen bg-[var(--brand-canvas)] pb-28 text-[var(--brand-ink)] md:pb-10">
      <div className="mx-auto max-w-2xl px-5 pt-6 sm:px-8 sm:pt-9">
        <AppHeader active="progress" />

        {/* PAGE HEADING */}
        <section>
          <p className="font-label text-[11px] uppercase tracking-widest text-[var(--brand-muted)]">
            Only you can see this
          </p>

          <h1 className="mt-1 font-display text-5xl font-extrabold uppercase leading-none">
            My progress
          </h1>

          <Link
            href="/profile"
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-[#2C343A] px-4 text-sm font-semibold text-[#C9CFD3] hover:border-[#4A545B] hover:text-[#F4F5F3]"
          >
            {profile?.name ?? "Your profile"}
            {profile ? ` · Station ${profile.station}` : ""}
            <span className="font-label text-[10px] tracking-[0.14em] text-[#FF5A5F]">EDIT</span>
          </Link>
        </section>

        {/* LEAGUE THIS MONTH */}
        <section
          aria-label="Your league this month"
          className="pop-in mt-6 rounded-3xl border-[1.5px] border-[var(--brand-red)] bg-[#2A1416] p-5"
        >
          <p className="font-label text-[11px] tracking-[0.16em] text-[#FF9EA2]">
            YOUR LEAGUE · {stats.monthCount} WORKOUTS THIS MONTH
          </p>
          <p className="mt-2 font-display text-6xl font-extrabold uppercase leading-none">
            {stats.league.name}
          </p>
          <p className="mt-2 text-sm text-[#E4C9CA]">
            {stats.league.next
              ? `${stats.league.toNext} more to ${stats.league.next}`
              : "Top league. Hold it."}
          </p>
          <div className="mt-4 flex gap-1.5">
            {LEAGUES.map((league, i) => (
              <span
                key={league.name}
                className={`flex-1 rounded-lg py-2 text-center font-label text-[9px] tracking-[0.08em] ${
                  i === stats.league.index
                    ? "bg-[var(--brand-red)] text-white"
                    : i < stats.league.index
                      ? "bg-[#3A2023] text-[#E4C9CA]"
                      : "border border-dashed border-[#5A3A3D] text-[#C9A9AB]"
                }`}
              >
                {league.name.toUpperCase()}
              </span>
            ))}
          </div>
        </section>

        {!loaded ? (
          <section
            role="status"
            className="mt-6 rounded-2xl bg-[#161A1D] p-8 text-sm text-[var(--brand-muted)]"
          >
            Loading…
          </section>
        ) : loadError ? (
          <section
            role="alert"
            className="mt-6 rounded-2xl border border-[var(--brand-red)] bg-[#161A1D] p-8"
          >
            <h2 className="font-display text-2xl font-extrabold uppercase">
              Couldn&apos;t load your workouts
            </h2>

            <p className="mt-2 text-sm text-[var(--brand-muted)]">
              Nothing was changed. Close the app and open it again.
            </p>
          </section>
        ) : (
          <>
            {/* BIG NUMBERS */}
            <section className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-3xl bg-[var(--brand-night)] p-5 text-white">
                <p className="font-label text-[11px] uppercase tracking-widest text-[#AEB6BC]">
                  Workouts
                </p>

                <p className="mt-3 font-display text-6xl font-extrabold leading-none tabular-nums">
                  {sessions.length}
                </p>

                <p className="mt-2 text-xs text-[#C9CFD3]">
                  Finished
                </p>
              </div>

              <div className="rounded-3xl bg-[var(--brand-night)] p-5 text-white">
                <p className="font-label text-[11px] uppercase tracking-widest text-[#AEB6BC]">
                  Week streak
                </p>

                <p className="mt-3 font-display text-6xl font-extrabold leading-none tabular-nums">
                  {stats.streak}
                </p>

                <p className="mt-2 text-xs text-[#C9CFD3]">
                  Weeks in a row with 3+
                </p>
              </div>
            </section>

            {/* WORKOUT HISTORY */}
            <section className="mt-8">
              <div className="flex items-end justify-between gap-4 border-b-2 border-[#2C343A] pb-1.5">
                <h2 className="font-display text-2xl font-extrabold uppercase">
                  Workout history
                </h2>

                <span className="pb-0.5 font-label text-[11px] uppercase tracking-widest text-[var(--brand-muted)]">
                  {sessions.length} recorded
                </span>
              </div>

              {sortedSessions.length === 0 ? (
                <div className="py-10 text-center">
                  <h3 className="font-display text-2xl font-extrabold uppercase">
                    No workouts yet
                  </h3>

                  <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[var(--brand-muted)]">
                    Finish one and it shows up here.
                  </p>

                  <Link
                    href="/workouts"
                    className="mt-5 inline-flex min-h-12 items-center justify-center rounded-2xl bg-[var(--brand-red)] px-6 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-red-hover)]"
                  >
                    View workouts →
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-[#2C343A]">
                  {sortedSessions.map((session) => (
                    <article key={session.id} className="py-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <span
                            aria-hidden="true"
                            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-red)] text-sm font-bold text-white"
                          >
                            ✓
                          </span>

                          <div>
                            <h3 className="text-base font-semibold">
                              {getWorkoutName(session.workoutId)}
                            </h3>

                            {session.feel && (
                              <p className="font-label text-[11px] uppercase tracking-wide text-[var(--brand-muted)]">
                                Felt: {feelLabel[session.feel]}
                              </p>
                            )}
                          </div>
                        </div>

                        <time
                          dateTime={session.completedAt}
                          className="text-sm text-[var(--brand-muted)]"
                        >
                          {formatDate(session.completedAt)}
                        </time>
                      </div>

                      {session.notes && (
                        <div className="mt-3 rounded-xl bg-[#161A1D] p-4 sm:ml-10">
                          <p className="mb-1 font-label text-[11px] uppercase tracking-widest text-[var(--brand-muted)]">
                            Session notes
                          </p>

                          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                            {session.notes}
                          </p>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        <OneRepMaxTracker />

        <footer className="mt-12 border-t border-[#2C343A] pt-5">
          {accountsEnabled && (
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex min-h-11 items-center font-label text-xs tracking-[0.14em] text-[#9AA3A9] hover:text-[#F4F5F3]"
            >
              SIGN OUT OF THIS PHONE
            </button>
          )}
        </footer>
      </div>
    </main>
  );
}
