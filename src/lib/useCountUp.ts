"use client";

import { useEffect, useState } from "react";

// Counts a number up from 0 when it first appears. Shows the final
// number straight away for people who turn off motion.
export function useCountUp(target: number, ready: boolean, ms = 900) {
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    if (!ready) return;

    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const t = reduce ? 1 : Math.min(1, (now - start) / ms);
      setShown(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ready, ms]);

  return shown ?? 0;
}
