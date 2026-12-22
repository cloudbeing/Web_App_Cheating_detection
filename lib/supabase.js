// Supabase client for server-side RPC calls (supabase.rpc()).
// Uses the secret (service role) key, so it must never be imported by a
// client component. Returns null when the keys are not set (local dev),
// and callers then use the pg pool instead.
import { createClient } from '@supabase/supabase-js';

let client;

export function getSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  if (!client) {
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}
