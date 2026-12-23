"use client";

import { useState, type ReactNode } from "react";

// A small ⓘ button that shows extra explanation only for people who
// want it, so screens stay short.
export default function InfoTip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? `Hide: ${label}` : label}
        onClick={() => setOpen((value) => !value)}
        className={`-ml-2.5 flex h-11 w-11 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-red)] ${
          open ? "text-[#F4F5F3]" : "text-[#9AA3A9] hover:text-[#F4F5F3]"
        }`}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 8h.01" />
        </svg>
      </button>

      {open && (
        <div className="screen-enter rounded-xl bg-[#161A1D] p-3.5 text-sm leading-relaxed text-[#C9CFD3]">
          {children}
        </div>
      )}
    </div>
  );
}
