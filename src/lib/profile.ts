"use client";

import {
  useStoredString,
  writeStoredString,
} from "@/lib/useStoredString";

/*
  Who the member is, from the first-open questions. Saved in this
  browser for now; it moves to their account once logins exist.
*/

export type Crew = "career" | "volunteer";

export type Profile = {
  name: string;
  crew: Crew;
  station: number; // 1 to 6
  acknowledgedAt: string; // when they accepted the participation lines
};

export const PROFILE_KEY = "jhfems-profile";

// Set once the welcome screen has shown in this visit (sessionStorage).
export const WELCOMED_KEY = "jhfems-welcomed";

// The department has no Station 5.
export const STATIONS = [1, 2, 3, 4, 6, 7];

function isProfile(value: unknown): value is Profile {
  if (!value || typeof value !== "object") return false;

  const item = value as Partial<Profile>;

  return (
    typeof item.name === "string" &&
    (item.crew === "career" || item.crew === "volunteer") &&
    typeof item.station === "number" &&
    typeof item.acknowledgedAt === "string"
  );
}

export function parseProfile(saved: string | null): Profile | null {
  if (!saved) return null;

  try {
    const parsed: unknown = JSON.parse(saved);
    return isProfile(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function useProfile():
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ready"; profile: Profile | null } {
  const stored = useStoredString(PROFILE_KEY);

  if (stored.status === "loading") return { status: "loading" };
  if (stored.status === "unavailable") return { status: "unavailable" };

  return { status: "ready", profile: parseProfile(stored.value) };
}

// Returns false if the browser refused to save.
export function saveProfile(profile: Profile) {
  try {
    writeStoredString(PROFILE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}
