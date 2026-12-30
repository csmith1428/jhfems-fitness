"use client";

import { useEffect, useState } from "react";
import Embers from "@/components/Embers";
import { supabase } from "@/lib/supabase";

/*
  Signing in, with no password: tap the patch, enter your email, then
  type the 6-digit code from the email. Works the same for a brand-new
  member and someone on a new phone.

  Code only, no link: work email systems often "pre-click" links to
  scan them, which used up the one-time pass before the member saw it.
*/

type Step = "patch" | "burning" | "email" | "sent";

const heading = "font-display text-[46px] font-extrabold uppercase leading-[0.95]";
const field =
  "mt-2 h-[60px] w-full rounded-2xl border-[1.5px] border-[#2C343A] bg-[#161A1D] px-4 text-xl font-semibold text-[#F4F5F3] placeholder:text-[#7F8A92] focus:border-[var(--brand-red)] focus:outline-none";
const cta =
  "flex h-[60px] w-full items-center justify-center rounded-2xl bg-[var(--brand-red)] font-display text-[22px] font-extrabold uppercase tracking-[0.06em] text-white transition-colors hover:bg-[var(--brand-red-hover)] disabled:bg-[#3A2A2C] disabled:text-[#9AA3A9] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand-red)]";
const label = "font-label text-[11px] tracking-[0.2em] text-[#9AA3A9]";

const RESEND_SECONDS = 60;

function friendly(message: string) {
  if (/rate|too many|seconds/i.test(message)) {
    return "Wait a minute before asking for another code.";
  }
  if (/expired|invalid|token/i.test(message)) {
    return "That code didn't work. Use the newest code, or send a new one below.";
  }
  return "Something went wrong. Check your signal and try again.";
}

export default function SignInScreen() {
  const [step, setStep] = useState<Step>("patch");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentAt, setSentAt] = useState(0);
  const [now, setNow] = useState(0);
  const [resent, setResent] = useState(false);

  // Ticks once a second while the "Send a new code" countdown runs.
  useEffect(() => {
    if (!sentAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [sentAt]);

  const waitLeft = sentAt
    ? Math.max(0, RESEND_SECONDS - Math.floor(((now || sentAt) - sentAt) / 1000))
    : 0;

  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());

  function begin() {
    if (step !== "patch") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setStep("email");
      return;
    }
    setStep("burning");
    window.setTimeout(() => setStep("email"), 1300);
  }

  async function sendEmail() {
    if (!supabase || !validEmail || busy) return;
    setBusy(true);
    setError("");

    const { error: sendError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: true,
        emailRedirectTo: window.location.origin,
      },
    });

    setBusy(false);
    if (sendError) {
      setError(friendly(sendError.message));
      return;
    }
    setResent(step === "sent");
    setCode("");
    setSentAt(Date.now());
    setNow(Date.now());
    setStep("sent");
  }

  async function verifyCode() {
    if (!supabase || code.length < 6 || busy) return;
    setBusy(true);
    setError("");

    // A brand-new member's first code is a sign-up code, which Supabase
    // files differently from a regular sign-in code. Try each kind; a
    // wrong guess doesn't use the code up.
    const token = code;
    const address = email.trim();
    let verifyError: { message: string } | null = null;

    for (const type of ["email", "signup", "magiclink"] as const) {
      const { error } = await supabase.auth.verifyOtp({
        email: address,
        token,
        type,
      });
      verifyError = error;
      if (!error) break;
    }

    setBusy(false);
    // On success the app moves on by itself (it hears the sign-in).
    if (verifyError) setError(friendly(verifyError.message));
  }

  return (
    <main className="fixed inset-0 z-[90] overflow-y-auto bg-[#0B0D0F] text-[#F4F5F3]">
      {(step === "patch" || step === "burning") && (
        <>
          <Embers />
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
            <p className="font-label text-xs tracking-[0.24em] text-[#9AA3A9]">TAP THE PATCH</p>
          </div>
        </>
      )}

      {step === "email" && (
        <form
          className="screen-enter mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-8 pt-20"
          onSubmit={(event) => {
            event.preventDefault();
            void sendEmail();
          }}
        >
          <h1 className={heading}>Sign in</h1>
          <p className="mt-3 text-[17px] text-[#C9CFD3]">No password. We&apos;ll email you a 6-digit code.</p>

          <label htmlFor="email" className={`mt-8 ${label}`}>EMAIL</label>
          <input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className={field}
          />

          {error && <p role="alert" className="mt-3 text-sm text-[#FF5A5F]">{error}</p>}

          <div className="flex-1" />
          <button type="submit" className={cta} disabled={!validEmail || busy}>
            {busy ? "Sending…" : "Email me a code"}
          </button>
        </form>
      )}

      {step === "sent" && (
        <form
          className="screen-enter mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-8 pt-20"
          onSubmit={(event) => {
            event.preventDefault();
            void verifyCode();
          }}
        >
          <h1 className={heading}>Check your email</h1>
          <p className="mt-3 text-[17px] text-[#C9CFD3]">
            Sent to <span className="font-semibold text-[#F4F5F3]">{email.trim()}</span>.
            Enter the 6-digit code.
          </p>

          <label htmlFor="code" className={`mt-8 ${label}`}>CODE</label>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            placeholder="123456"
            className={`${field} font-display text-3xl tracking-[0.3em]`}
          />

          {error && <p role="alert" className="mt-3 text-sm text-[#FF5A5F]">{error}</p>}

          <p className="mt-4 text-sm text-[#9AA3A9]">
            {resent ? "New code sent. Only the newest one works. " : ""}
            Not there in a minute? Check spam or junk.
          </p>

          <button
            type="button"
            disabled={waitLeft > 0 || busy}
            onClick={() => void sendEmail()}
            className="mt-2 flex min-h-11 items-center font-label text-xs tracking-[0.14em] text-[#FF5A5F] disabled:text-[#7F8A92]"
          >
            {waitLeft > 0 ? `SEND A NEW CODE IN ${waitLeft}s` : "SEND A NEW CODE"}
          </button>

          <div className="flex-1" />
          <button type="submit" className={cta} disabled={code.length < 6 || busy}>
            {busy ? "Checking…" : "Sign in"}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep("email");
              setCode("");
              setError("");
            }}
            className="mt-3 flex min-h-11 items-center justify-center font-label text-xs tracking-[0.14em] text-[#9AA3A9]"
          >
            USE A DIFFERENT EMAIL
          </button>
        </form>
      )}
    </main>
  );
}
