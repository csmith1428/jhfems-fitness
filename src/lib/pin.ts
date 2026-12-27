"use client";

/*
  The 4-digit PIN that unlocks the app on this phone.

  It's a lock for the phone, not a password for the account: it keeps
  a crewmate who picks up your phone out. Only a scrambled version
  (a hash) is saved, never the PIN itself. Forgetting it just means
  signing in with your email again and picking a new one.
*/

const PIN_KEY = "jhfems-pin";
const UNLOCKED_KEY = "jhfems-unlocked";

type SavedPin = { userId: string; hash: string };

async function hashPin(pin: string, userId: string) {
  const text = `${userId}:${pin}:jhfems`;

  if (typeof crypto !== "undefined" && crypto.subtle) {
    const bytes = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(text)
    );
    return [...new Uint8Array(bytes)]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  // crypto.subtle only exists on https; this covers local testing.
  let h = 5381;
  for (const ch of text) h = (h * 33) ^ ch.charCodeAt(0);
  return `fallback-${(h >>> 0).toString(16)}`;
}

function readSaved(): SavedPin | null {
  try {
    const raw = window.localStorage.getItem(PIN_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof (parsed as SavedPin).userId === "string" &&
      typeof (parsed as SavedPin).hash === "string"
    ) {
      return parsed as SavedPin;
    }
  } catch {
    // Unreadable: treat as no PIN.
  }
  return null;
}

export function hasPin(userId: string) {
  return readSaved()?.userId === userId;
}

export async function savePin(userId: string, pin: string) {
  const hash = await hashPin(pin, userId);
  try {
    window.localStorage.setItem(PIN_KEY, JSON.stringify({ userId, hash }));
    return true;
  } catch {
    return false;
  }
}

export async function checkPin(userId: string, pin: string) {
  const saved = readSaved();
  if (!saved || saved.userId !== userId) return false;
  return saved.hash === (await hashPin(pin, userId));
}

export function clearPin() {
  try {
    window.localStorage.removeItem(PIN_KEY);
    window.sessionStorage.removeItem(UNLOCKED_KEY);
  } catch {
    // Storage blocked; nothing to clear.
  }
}

// Unlocked stays true until the app is fully closed.
export function isUnlocked(userId: string) {
  try {
    return window.sessionStorage.getItem(UNLOCKED_KEY) === userId;
  } catch {
    return false;
  }
}

export function markUnlocked(userId: string) {
  try {
    window.sessionStorage.setItem(UNLOCKED_KEY, userId);
  } catch {
    // Storage blocked: they'll be asked again next time.
  }
}
