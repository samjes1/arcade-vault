// Health check de la integración con Supabase. Sin tablas: consulta el servicio Auth.
import { connection } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

type HealthResponse =
  | { ok: true; latencyMs: number }
  | { ok: false; error: "not_configured" | "unreachable" }
  | { ok: false; error: "supabase_error"; status: number };

const TIMEOUT_MS = 5000;

function json(body: HealthResponse, status: number) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET() {
  // Fuerza render por request: con Cache Components un GET sin datos de runtime se prerenderiza.
  await connection();

  const env = getSupabaseEnv();
  if (!env) return json({ ok: false, error: "not_configured" }, 503);

  const start = performance.now();
  try {
    const res = await fetch(`${env.url}/auth/v1/health`, {
      headers: { apikey: env.key },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const latencyMs = Math.round(performance.now() - start);

    if (!res.ok)
      return json(
        { ok: false, error: "supabase_error", status: res.status },
        502,
      );
    return json({ ok: true, latencyMs }, 200);
  } catch (err) {
    console.error("[health] Supabase inalcanzable:", err);
    return json({ ok: false, error: "unreachable" }, 502);
  }
}
