"use client";

import { useEffect, useState, type ReactNode } from "react";
import Embers from "@/components/Embers";
import PinPad from "@/components/PinPad";
import SignInScreen from "@/components/SignInScreen";
import { signOut } from "@/lib/account";
import { syncDown } from "@/lib/cloudSync";
import { checkPin, hasPin, isUnlocked, markUnlocked, savePin } from "@/lib/pin";
import { WELCOMED_KEY, useProfile } from "@/lib/profile";
import { useAuth } from "@/lib/useAuth";
import { useToday } from "@/lib/useToday";
import { welcomeLine } from "@/lib/welcomeLines";

/*
  The front door once accounts are on:
    signed out          -> sign in with email (no password)
    first time on phone -> pick a 4-digit PIN
    each visit          -> "Welcome back" + PIN, then the patch burns away
  Without Supabase keys the app runs on the phone only, like before.
*/

const MAX_TRIES = 5;

function Blank() {
  return <div className="fixed inset-0 z-[90] bg-[#0B0D0F]" aria-busy="true" />;
}

export default function AuthGate({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const userId = auth.status === "signedIn" ? auth.user.id : null;
  const [syncedFor, setSyncedFor] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const rerender = () => setTick((n) => n + 1);

  // After sign-in: pull the account's data and merge it with the phone.
  useEffect(() => {
    if (!userId || syncedFor === userId) return;
    let cancelled = false;
    void syncDown(userId).finally(() => {
      if (!cancelled) setSyncedFor(userId);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, syncedFor]);

  if (auth.status === "disabled") return <>{children}</>;
  if (auth.status === "loading") return <Blank />;
  if (auth.status === "signedOut") return <SignInScreen />;
  if (syncedFor !== auth.user.id) return <Blank />;

  const id = auth.user.id;
  const needsPin = !hasPin(id);
  const locked = needsPin || !isUnlocked(id);

  return (
    <>
      <div inert={locked || undefined}>{children}</div>
      {needsPin ? (
        <PinSetup userId={id} onDone={rerender} />
      ) : locked ? (
        <PinLock userId={id} onUnlock={rerender} />
      ) : null}
    </>
  );
}

function PinSetup({ userId, onDone }: { userId: string; onDone: () => void }) {
  const [first, setFirst] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [mismatch, setMismatch] = useState(false);

  async function handle(next: string) {
    setPin(next);
    if (next.length < 4) return;

    if (first === null) {
      setFirst(next);
      setPin("");
      setMismatch(false);
      return;
    }

    if (next !== first) {
      setFirst(null);
      setPin("");
      setMismatch(true);
      return;
    }

    await savePin(userId, next);
    markUnlocked(userId);
    try {
      window.sessionStorage.setItem(WELCOMED_KEY, "1");
    } catch {
      // Storage blocked; fine.
    }
    onDone();
  }

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-[#0B0D0F] text-[#F4F5F3]">
      <div className="screen-enter mx-auto flex min-h-dvh max-w-md flex-col items-center px-6 pb-10 pt-20">
        <h1 className="text-center font-display text-[46px] font-extrabold uppercase leading-[0.95]">
          {first === null ? "Pick a 4-digit PIN" : "Once more"}
        </h1>
        <p className={`mt-3 text-center text-[17px] ${mismatch ? "text-[#FF5A5F]" : "text-[#C9CFD3]"}`}>
          {mismatch
            ? "Those didn't match. Start again."
            : first === null
              ? "It unlocks the app on this phone."
              : "Enter the same PIN to confirm."}
        </p>
        <div className="mt-10 w-full flex justify-center">
          <PinPad value={pin} onChange={(next) => void handle(next)} />
        </div>
      </div>
    </div>
  );
}

function PinLock({ userId, onUnlock }: { userId: string; onUnlock: () => void }) {
  const profile = useProfile();
  const today = useToday();
  const name = profile.status === "ready" ? profile.profile?.name : undefined;

  const [pin, setPin] = useState("");
  const [tries, setTries] = useState(0);
  const [shake, setShake] = useState(false);
  const [burning, setBurning] = useState(false);
  const [forgot, setForgot] = useState(false);

  async function handle(next: string) {
    setPin(next);
    setShake(false);
    if (next.length < 4) return;

    if (await checkPin(userId, next)) {
      markUnlocked(userId);
      try {
        window.sessionStorage.setItem(WELCOMED_KEY, "1");
      } catch {
        // Storage blocked; fine.
      }

      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        onUnlock();
        return;
      }
      setBurning(true);
      window.setTimeout(onUnlock, 1500);
      return;
    }

    const used = tries + 1;
    setTries(used);
    setPin("");
    setShake(true);
    if (used >= MAX_TRIES) setForgot(true);
  }

  if (forgot) {
    return (
      <div className="fixed inset-0 z-[90] overflow-y-auto bg-[#0B0D0F] text-[#F4F5F3]">
        <div className="screen-enter mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-8 pt-20">
          <h1 className="font-display text-[46px] font-extrabold uppercase leading-[0.95]">
            {tries >= MAX_TRIES ? "Too many tries" : "Forgot your PIN?"}
          </h1>
          <p className="mt-3 text-[17px] text-[#C9CFD3]">
            Sign in with your email and pick a new one. Your workouts are
            saved to your account.
          </p>
          <div className="flex-1" />
          <button
            type="button"
            onClick={() => void signOut()}
            className="flex h-[60px] w-full items-center justify-center rounded-2xl bg-[var(--brand-red)] font-display text-[22px] font-extrabold uppercase tracking-[0.06em] text-white"
          >
            Sign in with email
          </button>
          {tries < MAX_TRIES && (
            <button
              type="button"
              onClick={() => setForgot(false)}
              className="mt-3 flex min-h-11 items-center justify-center font-label text-xs tracking-[0.14em] text-[#9AA3A9]"
            >
              BACK
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 z-[90] overflow-y-auto bg-[#0B0D0F] text-[#F4F5F3] ${
        burning ? "splash-exit" : ""
      }`}
    >
      <Embers />
      <div className="relative mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 py-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/patch.png"
          alt=""
          width={170}
          height={131}
          className={`h-auto w-[170px] ${burning ? "patch-burn" : "patch-breathe"}`}
        />

        <h1 className="pop-in mt-6 text-center font-display text-[44px] font-extrabold uppercase leading-[0.92]">
          Welcome back{name ? "," : ""}
          {name && (
            <>
              <br />
              {name}
            </>
          )}
        </h1>
        <p className="mt-2 text-center text-lg text-[#C9CFD3]">{welcomeLine(today)}</p>

        <div className={`mt-8 flex w-full justify-center ${burning ? "invisible" : ""}`}>
          <PinPad
            value={pin}
            shake={shake}
            onChange={(next) => void handle(next)}
            corner={
              <button
                type="button"
                onClick={() => setForgot(true)}
                className="flex h-16 items-center justify-center rounded-2xl font-label text-[11px] tracking-[0.1em] text-[#9AA3A9]"
              >
                FORGOT?
              </button>
            }
          />
        </div>
      </div>
    </div>
  );
}
