# SPEC 04 — Integración base de Supabase

> **Estado:** implementado
> **Depende de:** —
> **Fecha:** 2026-12-05
> **Objetivo:** Dejar Supabase integrado en la app Next.js (SDK, clientes browser/servidor, proxy de sesión, tipos generados, carpeta de migraciones y ruta `/api/health`) sin implementar ninguna feature que lo use.

## Por qué existe esta spec

Las features futuras (auth real, puntajes, catálogo) dependen de Supabase. Esta spec monta solo la infraestructura una vez, para que cada spec posterior se limite a su feature sin re-tocar configuración. No cambia nada visible para el usuario.

## Alcance

**Dentro:**

- Dependencias: `@supabase/supabase-js` y `@supabase/ssr` (dependencies); `supabase` CLI (devDependency, versión fijada).
- Variables de entorno públicas nuevas: `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`). `SUPABASE_DB_PASSWORD` ya existente se mantiene (solo para CLI, nunca leída por la app).
  - Documentadas en `.env.template` (claves vacías) y en la sección "Variables de entorno" de `README.md`.
  - Valores reales en `.env.local` (obtenibles con MCP `get_project_url` / `get_publishable_keys`).
- `lib/supabase/env.ts`: lee ambas variables y expone `getSupabaseEnv()` que devuelve `{ url, key }` o `null` si falta alguna (sin lanzar).
- `lib/supabase/client.ts`: `createClient()` para Client Components con `createBrowserClient<Database>` de `@supabase/ssr`.
- `lib/supabase/server.ts`: `createClient()` async para Server Components, Server Actions y Route Handlers con `createServerClient<Database>` + `cookies()` de `next/headers` (`getAll`/`setAll`; `setAll` envuelto en `try/catch` porque falla en Server Components).
- Ambos `createClient()` lanzan un error claro (`"Supabase no configurado"`) si `getSupabaseEnv()` es `null`. Nadie los llama en esta spec salvo `/api/health`, que valida antes.
- `proxy.ts` en la raíz (convención nueva de Next 16, reemplaza `middleware.ts`) + helper `lib/supabase/proxy.ts` con `updateSession(request)`:
  - Crea `createServerClient` con cookies de request/response y llama `supabase.auth.getClaims()` para refrescar el token si existe.
  - Sin env vars → devuelve `NextResponse.next()` sin hacer nada.
  - Sin redirecciones ni rutas protegidas.
  - `matcher` excluye `_next/static`, `_next/image`, `favicon.ico` y archivos estáticos por extensión (svg, png, jpg, jpeg, gif, webp, ico, mp3, wav, ogg).
- Tipos: `lib/supabase/database.types.ts` generado con `supabase gen types typescript` (o MCP `generate_typescript_types`). Commiteado. Clientes tipados con `<Database>`.
- Supabase CLI sin Docker:
  - `supabase init` → carpeta `supabase/` (`config.jsonc`, `migrations/` vacía) versionada en git.
  - Scripts npm:
    - `db:link` → `supabase link --project-ref qjkqiagwpwxctrjmaqxn`
    - `db:types` → `supabase gen types typescript --linked > lib/supabase/database.types.ts`
    - `db:push` → `supabase db push`
  - Sin `supabase start` ni stack local.
- Route Handler `app/api/health/route.ts` (`GET`, siempre dinámico, sin caché):
  - Sin env vars → `503` `{ ok: false, error: "not_configured" }`.
  - Con env vars → `fetch` a `${NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health` con cabecera `apikey`, `cache: "no-store"`, timeout 5s (`AbortSignal.timeout(5000)`).
    - Respuesta 2xx → `200` `{ ok: true, latencyMs }`.
    - No 2xx (key inválida, 401) → `502` `{ ok: false, error: "supabase_error", status }`.
    - Excepción / timeout → `502` `{ ok: false, error: "unreachable" }` y `console.error` en servidor.
  - Nunca devuelve la key ni la URL en el body.

**Fuera de alcance (specs futuras):**

- Auth real (email/contraseña, OAuth, magic link), reemplazo de `av_user` y del login falso de `/auth`.
- Confirmación de email, rutas `/auth/confirm` o callback.
- Rutas protegidas / redirecciones en el proxy.
- Tablas, RLS y migraciones de schema (puntajes, perfiles, catálogo).
- Migrar `av_scores` o mostrar puntajes reales en Salón/Detalle.
- Anonymous sign-in / invitado en Supabase.
- Cliente `service_role` / admin.
- Stack local con Docker.
- Indicador de estado de Supabase en la UI.
- Tests automatizados.

## Modelo de datos

No hay tablas, claves de `localStorage` ni estructuras de dominio nuevas. `database.types.ts` se genera con el schema `public` vacío.

Tipos nuevos:

```ts
// lib/supabase/env.ts
export interface SupabaseEnv {
  url: string;
  key: string;
}
export function getSupabaseEnv(): SupabaseEnv | null;

// app/api/health/route.ts — body de respuesta
type HealthResponse =
  | { ok: true; latencyMs: number }
  | { ok: false; error: "not_configured" | "unreachable" }
  | { ok: false; error: "supabase_error"; status: number };
```

Estructura de archivos resultante:

```
proxy.ts
app/api/health/route.ts
lib/supabase/env.ts
lib/supabase/client.ts
lib/supabase/server.ts
lib/supabase/proxy.ts
lib/supabase/database.types.ts
supabase/config.jsonc
supabase/migrations/        (vacía, con .gitkeep)
```

## Plan de implementación

1. Leer `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md` y la guía de Route Handlers con `cacheComponents`. `npm i @supabase/supabase-js @supabase/ssr` y `npm i -D supabase`. Añadir las 2 variables a `.env.template` y a `README.md`. Verificar: `npm run build` pasa.
2. Crear `lib/supabase/env.ts`, `client.ts` y `server.ts` (sin genérico aún). Verificar: `npm run build` y `npm run lint` pasan; ningún import nuevo en páginas.
3. `npx supabase init`; añadir scripts `db:link`, `db:types`, `db:push`; generar `lib/supabase/database.types.ts` y tipar los clientes con `<Database>`. Verificar: build pasa; `supabase/` versionado sin secretos (`.gitignore` de `supabase/` respetado).
4. Crear `lib/supabase/proxy.ts` (`updateSession`) y `proxy.ts` con `matcher`. Verificar: navegar todas las rutas en dev sin errores; sin env vars la app funciona igual.
5. Crear `app/api/health/route.ts`. Verificar los 3 casos: con env válidas → 200 `ok:true`; key alterada → 502 `supabase_error`; sin env → 503 `not_configured`.
6. `npm run lint` y `npm run build` finales, con y sin `.env.local`.

## Criterios de aceptación

- [ ] `package.json` incluye `@supabase/supabase-js`, `@supabase/ssr` en dependencies y `supabase` en devDependencies.
- [ ] `package.json` incluye scripts `db:link`, `db:types`, `db:push`.
- [ ] `npm run build` termina sin errores con y sin las variables de Supabase definidas.
- [ ] `npm run lint` termina sin errores.
- [ ] `.env.template` contiene `NEXT_PUBLIC_SUPABASE_URL=` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=` vacías; `README.md` las documenta en "Variables de entorno".
- [ ] Existen `proxy.ts` en la raíz y no existe `middleware.ts`.
- [ ] Existen `lib/supabase/{env,client,server,proxy}.ts` y `lib/supabase/database.types.ts`; los clientes usan `<Database>`.
- [ ] Existe `supabase/config.jsonc` y `supabase/migrations/` en git.
- [ ] `npm run db:types` regenera `database.types.ts` sin diff tras `db:link`.
- [ ] Con env válidas, `GET /api/health` responde `200` con `{ ok: true, latencyMs: <número> }`.
- [ ] Con `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` inválida, `GET /api/health` responde `502` con `error: "supabase_error"`.
- [ ] Sin env vars, `GET /api/health` responde `503` con `error: "not_configured"`.
- [ ] Dos peticiones seguidas a `/api/health` devuelven `latencyMs` distintos (no cacheado).
- [ ] El body de `/api/health` nunca contiene la URL ni la key.
- [ ] Todas las rutas existentes (`/`, `/biblioteca`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/salon`, `/auth`, `/acerca`) cargan sin errores en consola ni cambios visuales, con y sin env vars.
- [ ] Peticiones a assets estáticos (`/_next/static/*`, imágenes, sonidos) no pasan por el proxy.
- [ ] `SUPABASE_DB_PASSWORD` no aparece en ningún archivo bajo `lib/`, `app/` ni en `.next/static`.

## Decisiones

- **Sí:** solo integración, sin auth ni features. Pedido explícito: auth, puntajes, etc. van en specs propias.
- **Sí:** `@supabase/ssr` con clientes separados browser/servidor. Patrón oficial para App Router con cookies; deja la sesión lista para la spec de auth.
- **Sí:** `proxy.ts` desde ya, solo refrescando sesión. Infra de sesión completa; la spec de auth no re-toca configuración.
- **No:** rutas protegidas en el proxy. No hay auth todavía.
- **No:** cliente `service_role`. Sin caso de uso; superficie de riesgo innecesaria.
- **Sí:** `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`). Formato actual de Supabase; las claves anon JWT son legacy.
- **No:** `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Legacy.
- **Sí:** sin env vars la app funciona y `/api/health` responde 503. Mismo patrón que Resend en SPEC 03: build nunca falla, fallo explícito donde importa.
- **No:** fallar al arrancar sin env vars. Rompería el build en entornos sin Supabase.
- **Sí:** tipos generados y commiteados en `lib/supabase/database.types.ts`. Clientes tipados desde el día uno; se regeneran con `db:types`.
- **Sí:** carpeta `supabase/` con migraciones versionadas, sin Docker. Historial de schema en git; aplicación directa al proyecto remoto.
- **No:** stack local Docker. Setup pesado sin beneficio aún.
- **Sí:** CLI como devDependency con scripts npm. Versión fijada para todo el equipo.
- **Sí:** `supabase/config.jsonc` en lugar de `config.toml`. Cambio durante la implementación: la CLI 3.5 genera JSONC.
- **Sí:** `lib/supabase/database.types.ts` en `.prettierignore`. Cambio durante la implementación: Prettier reformateaba el archivo generado y `db:types` siempre daría diff.
- **Sí:** `requireSupabaseEnv()` en `env.ts` para el error "Supabase no configurado" de los clientes. Cambio durante la implementación.
- **Sí:** `/api/health` vía `GET {URL}/auth/v1/health` con cabecera `apikey`. Valida conectividad y key sin necesitar tablas. Refinamiento de "auth.getClaims/getUser": sin sesión, ambos métodos responden localmente sin red, así que no prueban nada.
- **No:** tabla `health_check`. Crearía schema en una spec que no debe tener tablas.
- **No:** indicador en UI. La verificación es técnica, no de usuario.
- **Sí:** `av_user` / `av_scores` y "JUGAR COMO INVITADO" sin cambios. Se decidirá en la spec de auth (preferencia ya expresada: invitado local y borrar `av_user` al llegar auth real).

## Riesgos

| Riesgo                                                                                  | Mitigación                                                                                            |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Proxy añade latencia a cada request                                                     | `matcher` excluye estáticos; sin sesión `getClaims()` no hace red; sin env vars sale inmediato.       |
| `cookies().set` falla en Server Components                                              | `setAll` en `try/catch` (patrón oficial); el refresco real ocurre en el proxy.                        |
| `/api/health` cacheado por `cacheComponents`                                            | Handler dinámico + `fetch` con `cache: "no-store"`; criterio de `latencyMs` distintos.                |
| `SUPABASE_DB_PASSWORD` filtrada                                                         | Solo la usa la CLI; no se lee en código de la app; criterio busca en `lib/`, `app/` y `.next/static`. |
| `supabase init` genera archivos con datos locales                                       | Revisar `supabase/.gitignore` generado antes de commitear.                                            |
| APIs de Next 16 (`proxy`, Route Handlers con `cacheComponents`) distintas a lo conocido | Paso 1 obliga a leer `node_modules/next/dist/docs/` antes de escribir código.                         |
| `project_ref` hardcodeado en `db:link`                                                  | Es público (aparece en la URL); aceptado.                                                             |

## Qué **no** entra en esta spec

- Auth real, OAuth, confirmación de email, invitado anónimo.
- Tablas, RLS, puntajes, migración de `av_scores`.
- Rutas protegidas, cliente admin.
- Docker / stack local, indicador en UI.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
