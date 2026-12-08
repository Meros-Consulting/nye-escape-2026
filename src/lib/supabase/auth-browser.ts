import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let authBrowserClient: SupabaseClient | null | undefined;

export function getSupabaseAuthBrowserClient(): SupabaseClient | null {
  if (authBrowserClient !== undefined) return authBrowserClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    authBrowserClient = null;
    return null;
  }
  authBrowserClient = createBrowserClient(url, anonKey);
  return authBrowserClient;
}
