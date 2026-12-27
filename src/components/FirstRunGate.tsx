"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { LEVEL_KEY, isLevel } from "@/lib/level";
import { useProfile } from "@/lib/profile";
import { useStoredString } from "@/lib/useStoredString";

// Sends someone who hasn't finished the first-open questions to the
// setup screen, from whichever screen they land on. If the browser
// blocks storage we can't remember their answers, so we leave them be
// instead of sending them in circles.
export default function FirstRunGate() {
  const router = useRouter();
  const pathname = usePathname();
  const stored = useStoredString(LEVEL_KEY);
  const profile = useProfile();
  const needsSetup =
    pathname !== "/setup" &&
    ((stored.status === "ready" && !isLevel(stored.value)) ||
      (profile.status === "ready" && profile.profile === null));

  useEffect(() => {
    if (needsSetup) router.replace("/setup");
  }, [needsSetup, router]);

  return null;
}
