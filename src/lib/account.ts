"use client";

import { stopSyncAndClear } from "@/lib/cloudSync";
import { clearPin } from "@/lib/pin";
import { supabase } from "@/lib/supabase";

// Signs out and clears this member's data and PIN off the phone.
// Everything stays safe in their account for next time.
export async function signOut() {
  stopSyncAndClear();
  clearPin();
  await supabase?.auth.signOut();

  // Start fresh from the front door, whatever screen they were on.
  window.location.replace("/");
}
