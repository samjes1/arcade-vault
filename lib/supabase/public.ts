// Cliente Supabase público, sin cookies ni sesión: usable dentro de "use cache".
// Solo para datos públicos (RLS de lectura anon).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { getSupabaseEnv } from "./env";

export function createPublicClient(): SupabaseClient<Database> | null {
  const env = getSupabaseEnv();
  if (!env) return null;
  return createClient<Database>(env.url, env.key, {
    auth: { persistSession: false, autoRefreshToken: false },
    // La caché la controla "use cache" (cacheLife/cacheTag); sin esto Next guarda
    // también la respuesta en su fetch cache, que persiste entre builds.
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
}
