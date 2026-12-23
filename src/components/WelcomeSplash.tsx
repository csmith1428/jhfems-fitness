"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Embers from "@/components/Embers";
import { WELCOMED_KEY, useProfile } from "@/lib/profile";
import { useToday } from "@/lib/useToday";

/*
  The welcome screen a member sees each time they open the app: the
  patch with embers, their name and a short line. The patch burns away
  into Home on its own after a moment, or right away on a tap. It shows
  once per visit, not every time they come back to Home.
*/

const AUTO_START_MS = 1800;
const BURN_MS = 1500;

// A different line each day.
const LINES = [
  "Let's get after it.",
  "Time to go to work.",
  "Earn it today.",
  "Stronger every shift.",
  "Your crew is counting on you.",
  "Show up. Put in the work.",
  "No easy days on the line.",
];

function noSubscribe() {
  return () => {};
}

function readSeen() {
  try {
    return window.sessionStorage.getItem(WELCOMED_KEY);
  } catch {
    return "blocked"; // storage blocked: skip the splash
  }
}

function lineFor(today: string | null) {
  if (!today) return LINES[0];
  const [y, m, d] = today.split("-").map(Number);
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  return LINES.at(dayNumber % LINES.length) ?? LINES[0];
}

export default function WelcomeSplash() {
  const profile = useProfile();
  const today = useToday();
  const seen = useSyncExternalStore(noSubscribe, readSeen, () => "server");
  const [phase, setPhase] = useState<"show" | "burning" | "gone">("show");

  const name = profile.status === "ready" ? profile.profile?.name : undefined;
  const visible =
    Boolean(name) &&
    (phase === "burning" || (phase === "show" && seen === null));

  function start() {
    if (phase !== "show") return;

    try {
      window.sessionStorage.setItem(WELCOMED_KEY, "1");
    } catch {
      // Storage blocked; it just shows again next visit.
    }

    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setPhase("gone");
      return;
    }

    setPhase("burning");
    window.setTimeout(() => setPhase("gone"), BURN_MS);
  }

  // Moves on by itself so nobody has to tap to get to their workout.
  useEffect(() => {
    if (!visible || phase !== "show") return;
    const timer = window.setTimeout(start, AUTO_START_MS);
    return () => window.clearTimeout(timer);
  });

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[80] overflow-hidden bg-[#0B0D0F] text-[#F4F5F3] ${
        phase === "burning" ? "splash-exit" : ""
      }`}
    >
      <Embers />

      <button
        type="button"
        onClick={start}
        aria-label={`Welcome back, ${name}. Continue to home.`}
        className="relative flex h-full w-full flex-col items-center justify-center gap-9 px-6 focus-visible:outline-none"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/patch.png"
          alt=""
          width={260}
          height={200}
          className={`h-auto w-[260px] max-w-[70vw] ${
            phase === "burning" ? "patch-burn" : "patch-breathe"
          }`}
        />

        <span className="pop-in block text-center [animation-delay:200ms]">
          <span className="block font-display text-[52px] font-extrabold uppercase leading-[0.92]">
            Welcome back,
            <br />
            {name}
          </span>
          <span className="mt-3 block text-lg text-[#C9CFD3]">
            {lineFor(today)}
          </span>
        </span>
      </button>
    </div>
  );
}
