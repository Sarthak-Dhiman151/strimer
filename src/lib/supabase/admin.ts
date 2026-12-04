import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Service-role client — SERVER ONLY. Bypasses RLS; used exclusively by
 * moderation flows (queue reads, hide/remove/verify decisions) and the
 * mod_actions audit log, whose tables have no end-user policies.
 * Never import from client components; the key never leaves the server.
 * Returns null when the env vars are absent (fresh clone / preview) —
 * callers degrade to a "moderation unavailable" state.
 */
export function createAdminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
