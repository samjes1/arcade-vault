# SPEC 06 — Catálogo de juegos en Supabase (tabla `games`)

> **Estado:** aprobado
> **Depende de:** SPEC 01, SPEC 04
> **Fecha:** 2026-12-06
> **Objetivo:** Crear la tabla `games` en Supabase con los 8 juegos del catálogo y hacer que Home, Biblioteca, Detalle, Jugar y Salón lean el catálogo desde ella (con caché y fallback a datos estáticos), dejando `best`/`plays` como "—" hasta SPEC 07.

## Por qué existe esta spec

El leaderboard real (SPEC 07) necesita que `scores.game_id` referencie una tabla `games` por FK. Esta spec mueve solo el catálogo a Supabase y fija el patrón de lectura cacheada sin sesión (`"use cache"` + cliente público + fallback) que SPEC 07 reutiliza. Puntajes y ranking quedan fuera.

## Alcance

**Dentro:**

- Migración SQL en `supabase/migrations/` (nombre `YYYYMMDDHHMMSS_create_games.sql`):
  - Tabla `public.games`: `id`, `title`, `short`, `long`, `cat`, `cover`, `color`, `sort_order`, `created_at`.
  - `CHECK` de `cat` (`ARCADE`, `PUZZLE`, `SHOOTER`, `VERSUS`) y `color` (`cyan`, `magenta`, `yellow`, `green`); `sort_order` único.
  - RLS activado; policy `SELECT` para `anon` y `authenticated`; sin policies de insert/update/delete.
  - Seed con los 8 juegos actuales de `lib/games.ts` (mismos `id`, textos, `cover`, `color`), `sort_order` 1..8 en el orden actual.
  - Aplicada al proyecto remoto con `npm run db:push`.
- `lib/supabase/database.types.ts` regenerado con `npm run db:types`.
- `lib/supabase/public.ts`: `createPublicClient()` con `createClient<Database>` de `@supabase/supabase-js`, sin cookies ni sesión (`persistSession: false`, `autoRefreshToken: false`); devuelve `null` si `getSupabaseEnv()` es `null`. Usable dentro de `"use cache"`.
- `lib/catalog.ts` (solo servidor):
  - `getGames()`: `"use cache"`, `cacheTag("games")`, `select` ordenado por `sort_order`, mapea filas a `Game`.
    - OK → `cacheLife("hours")`.
    - Sin env vars, error o 0 filas → `console.error` (salvo sin env) + devuelve `FALLBACK_GAMES` con `cacheLife("minutes")`.
  - `getGame(id)`: busca en `getGames()`.
- `lib/games.ts`:
  - `GAMES` → `FALLBACK_GAMES` (fuente del seed y fallback).
  - `best` y `plays` se eliminan de la interfaz `Game` y de los datos.
  - `getGame` se elimina (pasa a `lib/catalog.ts`).
  - `CATS`, `ScoreRow` y `seededScores` sin cambios (SPEC 07 retira `seededScores`).
- Consumidores pasan a `lib/catalog.ts`:
  - `app/page.tsx`: preview con los 6 primeros de `getGames()`.
  - `app/biblioteca/page.tsx` → `components/library.tsx` recibe `games` por prop (sigue siendo cliente para filtros).
  - `app/juegos/[id]/page.tsx` y `app/juegos/[id]/jugar/page.tsx`: `generateStaticParams` y `getGame` desde `getGames()`; id desconocido → 404.
  - `app/salon/page.tsx` → `components/hall-of-fame.tsx` recibe `games` por prop para los tabs; filas siguen mock (`seededScores`).
- `best` / `plays` se muestran como `—`: `components/game-card.tsx` (mejor marca) y stat-strip de Detalle (Partidas, Mejor global).

**Fuera de alcance (specs futuras):**

- Tabla `scores`, leaderboard real, guardar puntajes, `best`/`plays` reales (SPEC 07).
- Retirar `seededScores` o `av_scores`.
- UI de administración del catálogo o escritura en `games` desde la app (cambios solo por migración).
- Invalidación del tag `games` (no hay escritura aún).
- Covers como imágenes en Storage (siguen siendo clases CSS).
- Auth real.
- Tests automatizados.

## Modelo de datos

Tabla (SQL):

```sql
create table public.games (
  id          text primary key,
  title       text not null,
  short       text not null,
  long        text not null,
  cat         text not null check (cat in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover       text not null,
  color       text not null check (color in ('cyan','magenta','yellow','green')),
  sort_order  int  not null unique,
  created_at  timestamptz not null default now()
);
alter table public.games enable row level security;
create policy "games_select_public" on public.games
  for select to anon, authenticated using (true);
```

Tipo de dominio (`lib/games.ts`, sin `best`/`plays`):

```ts
export interface Game {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string;
  color: AccentColor;
}
export const FALLBACK_GAMES: Game[];
```

Acceso (`lib/catalog.ts`):

```ts
export async function getGames(): Promise<Game[]>; // "use cache", tag "games"
export async function getGame(id: string): Promise<Game | undefined>;
```

Cliente público (`lib/supabase/public.ts`):

```ts
export function createPublicClient(): SupabaseClient<Database> | null;
```

Convenciones:

- Mapeo fila → `Game` descarta `sort_order` y `created_at`; `cat`/`color` se validan contra los literales (fila inválida → se omite con `console.error`).
- `sort_order` define el orden en Home, Biblioteca y tabs del Salón.

Estructura de archivos resultante:

```
supabase/migrations/YYYYMMDDHHMMSS_create_games.sql
lib/supabase/database.types.ts   (regenerado)
lib/supabase/public.ts
lib/catalog.ts
lib/games.ts                     (modificado)
app/page.tsx                     (modificado)
app/biblioteca/page.tsx          (modificado)
app/juegos/[id]/page.tsx         (modificado)
app/juegos/[id]/jugar/page.tsx   (modificado)
app/salon/page.tsx               (modificado)
components/library.tsx           (modificado)
components/hall-of-fame.tsx      (modificado)
components/game-card.tsx         (modificado)
```

## Plan de implementación

1. Leer `node_modules/next/dist/docs/` sobre `"use cache"`, `cacheTag`, `cacheLife` (incluida "conditional cache lifetimes") y `generateStaticParams` con `cacheComponents`. Escribir la migración con tabla, RLS, policy y seed; `npm run db:push`; `npm run db:types`. Verificar: MCP `list_tables` muestra `games` con 8 filas y RLS activo; build pasa.
2. Crear `lib/supabase/public.ts` y `lib/catalog.ts`. Verificar: build y lint pasan.
3. En `lib/games.ts` renombrar a `FALLBACK_GAMES`, quitar `best`/`plays` y `getGame`; adaptar `game-card` y Detalle a `—`. Verificar: build pasa.
4. Migrar consumidores (`app/page.tsx`, Biblioteca + `library.tsx`, Detalle, Jugar, Salón + `hall-of-fame.tsx`) a `getGames()`/`getGame()`. Verificar: todas las rutas cargan igual que antes salvo `—` en best/plays.
5. Probar degradado: sin env vars y con key inválida, las rutas muestran el catálogo de `FALLBACK_GAMES`; con key inválida el servidor registra el error. Verificar `/juegos/no-existe` → 404.
6. `npm run lint` y `npm run build` finales, con y sin `.env.local`.

## Criterios de aceptación

- [x] Existe `supabase/migrations/*_create_games.sql` y está aplicada en el proyecto remoto. _(Aplicada vía MCP `apply_migration`.)_
- [x] `public.games` tiene 8 filas con los mismos `id`, `title`, `short`, `long`, `cat`, `cover`, `color` que el antiguo `GAMES`, y `sort_order` 1..8.
- [x] RLS activo en `games`: `select` con publishable key funciona; `insert`/`update`/`delete` con publishable key fallan.
- [x] `database.types.ts` incluye `games`; `npm run db:types` no produce diff. _(La CLI genera vía Management API por timeout al pooler.)_
- [x] `npm run build` termina sin errores con y sin env vars de Supabase.
- [x] `npm run lint` sin errores nuevos en `lib/`, `components/`, `app/`.
- [x] Home, Biblioteca, Detalle, Jugar y tabs del Salón muestran los 8 juegos en orden `sort_order`.
- [x] Cambiar el `title` de un juego en Supabase y reiniciar `npm run dev` muestra el nuevo título en Biblioteca (prueba revertida después). _(Verificado con `npm run build`.)_
- [x] Sin env vars, todas las rutas muestran el catálogo de `FALLBACK_GAMES` sin errores en consola del navegador.
- [x] Con publishable key inválida, las rutas muestran `FALLBACK_GAMES` y el servidor registra un `console.error`.
- [x] `/juegos/no-existe` y `/juegos/no-existe/jugar` responden 404. _(En `next dev` siempre; en `next start` la primera visita a un id desconocido responde 200 y las siguientes 404: ver Riesgos.)_
- [x] Cards de juego y stat-strip de Detalle muestran `—` en mejor marca y partidas.
- [x] `/juegos/asteroids/jugar` sigue jugable como en SPEC 05.
- [x] No queda ningún import de `GAMES` ni de `getGame` desde `lib/games.ts`.

## Decisiones

- **Sí:** dividir catálogo (06) y puntajes/leaderboard (07). Pedido explícito; el catálogo toca 5 pantallas y conviene aislarlo.
- **Sí:** catálogo completo en BD (textos, cover, color, orden). Fuente de verdad única para el FK de `scores` y futuras ediciones.
- **No:** tabla mínima `id` + `title`. Duplicaría ids entre código y BD.
- **Sí:** conservar los datos estáticos como `FALLBACK_GAMES`. Pedido explícito de degradado: la app y el build nunca dependen de Supabase.
- **No:** fallar o mostrar error sin Supabase. Mismo criterio que SPEC 03/04.
- **Sí:** `best`/`plays` mostrados como `—` en esta spec. Pedido explícito; SPEC 07 los deriva de `scores`.
- **No:** columnas estáticas `best`/`plays` en `games`. Serían mock en BD; SPEC 07 las calcula.
- **Sí:** `cat` y `color` como `text` + `CHECK`. Tipos generados simples; añadir valores es una migración pequeña.
- **No:** enums de Postgres. Más fricción al migrar sin beneficio.
- **Sí:** cliente público sin cookies (`lib/supabase/public.ts`). `cookies()` no puede usarse dentro de `"use cache"`; el catálogo es público.
- **Sí:** `"use cache"` + `cacheTag("games")` + `cacheLife("hours")`, y `"minutes"` en fallback. El catálogo casi no cambia; el fallback se reintenta pronto.
- **Sí:** solo lectura desde la app; cambios por migración. Sin auth no hay quién edite.
- **Sí:** `seededScores` y filas mock del Salón/Detalle intactas. Se reemplazan en SPEC 07.
- **Sí:** migración aplicada con MCP `apply_migration` y archivo local renombrado a la versión remota (`20261206054034`). Cambio durante la implementación: `supabase db push` da timeout al conectar con el pooler de Postgres.
- **Sí:** script `db:push` → `supabase db push --remote`. Cambio durante la implementación: la CLI 3.5 apunta al stack local por defecto.
- **Sí:** cliente público con `fetch` `cache: "no-store"`. Cambio durante la implementación: dentro de `"use cache"` Next guardaba también la respuesta en su fetch cache (`.next/cache/fetch-cache`), que persiste entre builds y ocultaba cambios del catálogo; la caché queda solo en `"use cache"`.
- **No:** paquete `server-only` en `lib/catalog.ts`. No está instalado; no se añadió dependencia.

## Riesgos

| Riesgo                                                                          | Mitigación                                                                                                                |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Fallback cacheado horas si Supabase falla en build                              | `cacheLife("minutes")` en la rama de fallback (cacheLife condicional permitido por docs).                                 |
| `generateStaticParams` depende de la red en build                               | Usa `getGames()`, que cae a `FALLBACK_GAMES`; build sin env vars es criterio de aceptación.                               |
| Catálogo en BD y `FALLBACK_GAMES` divergen con el tiempo                        | Aceptado: fallback es solo degradado; seed inicial sale de los mismos datos.                                              |
| Fila con `cat`/`color` fuera de los literales rompe tipos en UI                 | `CHECK` en SQL + validación en el mapeo (fila omitida con `console.error`).                                               |
| APIs de caché de Next 16 distintas a lo conocido                                | Paso 1 obliga a leer `node_modules/next/dist/docs/`.                                                                      |
| En `next start`, la primera visita a un id desconocido responde 200 (luego 404) | Aceptado durante la implementación; `dynamicParams` no existe con Cache Components. Corrección en spec futura si importa. |
| `supabase db push` / `db:types` no conectan al pooler (timeout)                 | Migraciones vía MCP; `db:types` usa el fallback de Management API (desaparece en la próxima major de la CLI).             |

## Qué **no** entra en esta spec

- Tabla `scores`, leaderboard real, guardado de puntajes, `best`/`plays` reales.
- Admin del catálogo, escritura en `games`, covers en Storage.
- Auth real.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
