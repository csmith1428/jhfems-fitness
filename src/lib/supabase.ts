"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/*
  The connection to Supabase (accounts + saved data).

  The two values come from Vercel's Environment Variables. Both are
  safe to be public: the publishable key only allows what the
  database's Row Level Security rules allow.

  If they're missing (for example on a laptop without them set), this
  is null and the app runs the old way, saving on the device only.
*/

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          // "implicit" lets the email link work even if it opens in a
          // different browser than the one the member started in.
          flowType: "implicit",
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;

export const accountsEnabled = supabase !== null;
