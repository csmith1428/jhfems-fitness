"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveLevel, useSavedLevel, type Level } from "@/lib/level";
import { STATIONS, saveProfile, useProfile, type Crew } from "@/lib/profile";

/*
  Change the answers from setup: name, career or volunteer, station and
  goal (which sets the level). One screen, one Save button.
*/

const GOALS: { label: string; level: Level }[] = [
  { label: "Build a base", level: "beginner" },
  { label: "Get stronger", level: "standard" },
  { label: "Push my limits", level: "advanced" },
];

const label = "font-label text-[11px] tracking-[0.2em] text-[#9AA3A9]";

function choice(selected: boolean) {
  return `flex min-h-14 items-center justify-center rounded-2xl border-[1.5px] px-3 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-red)] ${
    selected
      ? "border-[var(--brand-red)] bg-[#2A1416] text-[#F4F5F3]"
      : "border-[#2C343A] bg-[#161A1D] text-[#C9CFD3] hover:border-[#4A545B]"
  }`;
}

export default function ProfilePage() {
  const router = useRouter();
  const saved = useProfile();
  const savedLevel = useSavedLevel();
  const profile = saved.status === "ready" ? saved.profile : null;

  // null = not changed yet, so show what's saved.
  const [name, setName] = useState<string | null>(null);
  const [crew, setCrew] = useState<Crew | null>(null);
  const [station, setStation] = useState<number | null>(null);
  const [level, setLevel] = useState<Level | null>(null);
  const [error, setError] = useState(false);

  const shownName = name ?? profile?.name ?? "";
  const shownCrew = crew ?? profile?.crew ?? "career";
  const shownStation = station ?? profile?.station ?? 1;
  const shownLevel =
    level ?? (savedLevel.status === "ready" ? savedLevel.level : null) ?? "standard";

  const changed =
    name !== null || crew !== null || station !== null || level !== null;

  function save() {
    if (!shownName.trim()) return;

    const okProfile = saveProfile({
      name: shownName.trim(),
      crew: shownCrew,
      station: shownStation,
      acknowledgedAt: profile?.acknowledgedAt ?? new Date().toISOString(),
    });
    const okLevel = saveLevel(shownLevel);

    if (okProfile && okLevel) router.push("/progress");
    else setError(true);
  }

  return (
    <main className="min-h-screen bg-[var(--brand-canvas)] pb-32 text-[var(--brand-ink)] md:pb-10">
      <div className="mx-auto max-w-md px-5 pt-4 sm:px-8">
        <Link
          href="/progress"
          className="inline-flex min-h-11 items-center gap-2 font-label text-xs tracking-[0.14em] text-[#9AA3A9] hover:text-[#F4F5F3]"
        >
          ← PROGRESS
        </Link>

        <h1 className="mt-2 font-display text-5xl font-extrabold uppercase leading-none">
          Your profile
        </h1>

        <form
          className="mt-8 space-y-7"
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <div>
            <label htmlFor="name" className={label}>NAME</label>
            <input
              id="name"
              autoComplete="given-name"
              value={shownName}
              onChange={(event) => setName(event.target.value)}
              className="mt-2 h-14 w-full rounded-2xl border-[1.5px] border-[#2C343A] bg-[#161A1D] px-4 text-lg font-semibold text-[#F4F5F3] focus:border-[var(--brand-red)] focus:outline-none"
            />
          </div>

          <fieldset>
            <legend className={label}>CAREER OR VOLUNTEER</legend>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {(["career", "volunteer"] as Crew[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={shownCrew === option}
                  onClick={() => setCrew(option)}
                  className={choice(shownCrew === option)}
                >
                  {option === "career" ? "Career" : "Volunteer"}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className={label}>
              {shownCrew === "volunteer" ? "HOME STATION" : "STATION"}
            </legend>
            <div className="mt-2 grid grid-cols-3 gap-2.5">
              {STATIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={shownStation === option}
                  aria-label={`Station ${option}`}
                  onClick={() => setStation(option)}
                  className={`${choice(shownStation === option)} font-display text-3xl font-extrabold`}
                >
                  {option}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className={label}>GOAL</legend>
            <div className="mt-2 grid gap-2.5">
              {GOALS.map((goal) => (
                <button
                  key={goal.level}
                  type="button"
                  aria-pressed={shownLevel === goal.level}
                  onClick={() => setLevel(goal.level)}
                  className={`${choice(shownLevel === goal.level)} justify-between`}
                >
                  {goal.label}
                  <span className="font-label text-[10px] uppercase tracking-[0.16em] text-[#9AA3A9]">
                    {goal.level}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>

          {error && (
            <p role="alert" className="text-sm text-[#FF5A5F]">
              Couldn&apos;t save. Try again.
            </p>
          )}

          <button
            type="submit"
            disabled={!changed || !shownName.trim()}
            className="flex h-[60px] w-full items-center justify-center rounded-2xl bg-[var(--brand-red)] font-display text-[22px] font-extrabold uppercase tracking-[0.06em] text-white transition-colors hover:bg-[var(--brand-red-hover)] disabled:bg-[#3A2A2C] disabled:text-[#9AA3A9]"
          >
            Save
          </button>
        </form>
      </div>
    </main>
  );
}
