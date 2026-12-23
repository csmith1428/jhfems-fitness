"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useProgramStats } from "@/lib/programStats";

// The thin progress bar across the top of every screen: workouts
// finished out of the whole 12-week program.
export default function ProgramBar() {
  const pathname = usePathname();
  const stats = useProgramStats();

  if (pathname === "/setup") return null;

  return (
    <Link
      href="/progress"
      aria-label={`Program progress: ${stats.done} of ${stats.total} workouts`}
      className="sticky top-0 z-40 block bg-[#0B0D0F]/90 backdrop-blur-md"
      style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }}
    >
      <div className="mx-auto max-w-2xl px-5 pb-2 sm:px-8">
        <div className="h-1.5 overflow-hidden rounded-full bg-[#1F2529]">
          <div
            className="bar-fill h-full rounded-full bg-[var(--brand-red)]"
            style={{ width: stats.loaded ? `${Math.max(2, stats.percent)}%` : "0%" }}
          />
        </div>
        <p className="mt-1.5 font-label text-[10px] tracking-[0.18em] text-[#9AA3A9]">
          PROGRAM {stats.loaded ? stats.done : "–"} / {stats.total}
        </p>
      </div>
    </Link>
  );
}
