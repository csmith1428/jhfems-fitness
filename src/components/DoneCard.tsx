"use client";

import FeelPicker from "@/components/FeelPicker";
import { useProfile } from "@/lib/profile";
import { useProgramStats } from "@/lib/programStats";
import { useCountUp } from "@/lib/useCountUp";
import type { Feel } from "@/lib/workoutHistory";

// The payoff after a workout is saved: the program bar fills, new
// personal records pop in, and the station and league get credit.
export default function DoneCard({
  title,
  level,
  week,
  weekDone,
  weekTotal,
  feel,
  onFeel,
}: {
  title: string;
  level?: string;
  week: number;
  weekDone: number;
  weekTotal: number;
  feel: Feel | undefined;
  onFeel: (feel: Feel) => void;
}) {
  const stats = useProgramStats();
  const profile = useProfile();
  const station = profile.status === "ready" ? profile.profile?.station : undefined;
  const shownDone = useCountUp(stats.done, stats.loaded, 1200);

  return (
    <div className="text-[#F4F5F3]">
      <p className="pop-in font-label text-xs tracking-[0.22em] text-[#FF5A5F]">
        WORKOUT {stats.done} OF {stats.total} DONE
      </p>

      <h2 className="pop-in mt-2 font-display text-6xl font-extrabold uppercase leading-[0.9] [animation-delay:100ms]">
        That&apos;s work.
      </h2>

      <p className="mt-3 font-label text-[11px] uppercase tracking-widest text-[#AEB6BC]">
        {title}
        {level ? ` · ${level}` : ""} · Week {week} · {weekDone}/{weekTotal} this week
      </p>

      {/* PROGRAM BAR FILLS */}
      <div className="mt-6 h-2.5 overflow-hidden rounded-full bg-[#2A3136]" aria-hidden="true">
        <div
          className="h-full rounded-full bg-[var(--brand-red)]"
          style={{ width: `${(shownDone / stats.total) * 100}%` }}
        />
      </div>

      {/* NEW PERSONAL RECORDS */}
      {stats.prsToday.map((record, i) => (
        <div
          key={record.lift}
          className="pop-in mt-4 flex items-center gap-3.5 rounded-2xl border-[1.5px] border-[var(--brand-red)] bg-[#2A1416] p-4"
          style={{ animationDelay: `${350 + i * 150}ms` }}
        >
          <span className="rounded-lg bg-[var(--brand-red)] px-2.5 py-1 font-display text-xl font-extrabold text-white">
            PR
          </span>
          <div>
            <p className="text-[17px] font-semibold">{record.label}</p>
            <p className="text-sm text-[#E4C9CA]">
              Est. max {record.value} lb, up {record.gain}
            </p>
          </div>
        </div>
      ))}

      {/* STATION + LEAGUE */}
      <div className="pop-in mt-3 grid grid-cols-2 gap-2.5 [animation-delay:600ms]">
        <div className="rounded-2xl bg-[#1D2226] p-4">
          <p className="font-display text-4xl font-extrabold leading-none">+1</p>
          <p className="mt-1.5 font-label text-[10px] tracking-[0.14em] text-[#AEB6BC]">
            {station ? `FOR STATION ${station}` : "FOR YOUR STATION"}
          </p>
        </div>
        <div className="rounded-2xl bg-[#1D2226] p-4">
          <p className="font-display text-4xl font-extrabold uppercase leading-none">
            {stats.league.next ? stats.league.toNext : stats.league.name}
          </p>
          <p className="mt-1.5 font-label text-[10px] tracking-[0.14em] text-[#AEB6BC]">
            {stats.league.next
              ? `MORE TO ${stats.league.next.toUpperCase()}`
              : "TOP LEAGUE THIS MONTH"}
          </p>
        </div>
      </div>

      <div className="mt-6">
        <FeelPicker value={feel} onChange={onFeel} />
      </div>
    </div>
  );
}
