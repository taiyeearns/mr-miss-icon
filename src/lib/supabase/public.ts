import { createClient } from "@supabase/supabase-js";
import {
  getSupabasePublicEnv,
  hasSupabasePublicEnv,
} from "@/lib/supabase/env";
import type { Database } from "@/types/database";

/**
 * Unauthenticated public Supabase reader for published site settings,
 * contestants, categories, and nominees without touching request cookies.
 */
export function createPublicSupabaseClient() {
  if (!hasSupabasePublicEnv()) {
    return null;
  }

  const { url, anonKey } = getSupabasePublicEnv();
  return createClient<Database>(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
