"use client";

import type { ReactNode } from "react";

// Four dots and a phone-style keypad. Calls onChange with the digits
// typed so far; the screen using it decides what happens at 4.
export default function PinPad({
  value,
  onChange,
  shake = false,
  corner,
}: {
  value: string;
  onChange: (next: string) => void;
  shake?: boolean;
  corner?: ReactNode; // optional bottom-left key, like "Forgot?"
}) {
  const press = (digit: string) => {
    if (value.length < 4) onChange(value + digit);
  };

  const key =
    "flex h-16 items-center justify-center rounded-2xl bg-[#161A1D] font-display text-3xl font-extrabold text-[#F4F5F3] transition-colors active:bg-[#2C343A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-red)]";

  return (
    <div className="w-full max-w-[300px]">
      <div
        className={`flex justify-center gap-4 ${shake ? "pin-shake" : ""}`}
        aria-label={`${value.length} of 4 digits entered`}
        role="status"
      >
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full border-2 ${
              i < value.length
                ? "border-[var(--brand-red)] bg-[var(--brand-red)]"
                : "border-[#4A545B]"
            }`}
          />
        ))}
      </div>

      <div className="mt-7 grid grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
          <button key={digit} type="button" className={key} onClick={() => press(digit)}>
            {digit}
          </button>
        ))}

        {corner ?? <span />}

        <button type="button" className={key} onClick={() => press("0")}>
          0
        </button>

        <button
          type="button"
          aria-label="Delete last digit"
          className={`${key} bg-transparent`}
          onClick={() => onChange(value.slice(0, -1))}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M21 5H9l-6 7 6 7h12zM17 9l-6 6M11 9l6 6" />
          </svg>
        </button>
      </div>
    </div>
  );
}
