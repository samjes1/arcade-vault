# SPEC 07 — Leaderboard y puntajes en Supabase (tabla `scores`)

> **Estado:** aprobado
> **Depende de:** SPEC 05, SPEC 06
> **Fecha:** 2026-12-06
> **Objetivo:** Guardar los puntajes de juegos con engine en una tabla `scores` de Supabase mediante una Server Action y mostrar el ranking real (mejor marca por jugador), `best`/`plays` y "TU MEJOR MARCA" en Salón, Detalle, Home y Biblioteca, reemplazando `av_scores` y `seededScores`.

## Por qué existe esta spec

Hasta ahora los rankings son mock deterministas y los puntajes se pierden en `localStorage`. Con el catálogo ya en Supabase (SPEC 06), esta spec cierra el ciclo jugar → guardar → competir. Sin auth real, la identidad es el nombre escrito en el modal.

## Alcance

**Dentro:**

- Migración SQL `supabase/migrations/YYYYMMDDHHMMSS_create_scores.sql`:
  - Tabla `public.scores`: `id`, `game_id` (FK `games.id`, `on delete cascade`), `name`, `score`, `created_at`.
  - `CHECK`: `name` ~ `^[A-Z0-9 _-]{1,12}$` y sin espacios al inicio/fin; `score` entre 0 y 9 999 999.
  - Índice `(game_id, score desc, created_at asc)`.
  - RLS: `SELECT` y `INSERT` para `anon` y `authenticated`; sin update/delete.
  - Vista `leaderboard_best` (`security_invoker = true`): una fila por `(game_id, name)` con su mejor score (empate → la más antigua) y `rank` (`row_number()` por juego, `score desc, created_at asc`).
  - Vista `game_stats` (`security_invoker = true`): `game_id`, `best` (max score), `plays` (count de filas en `scores`).
  - Función `player_best(p_game_id text, p_name text)` (`stable`, `security invoker`): devuelve `score`, `rank`, `created_at` de esa fila en `leaderboard_best`, o vacío.
  - Aplicada con `npm run db:push`; `npm run db:types` regenerado.
- Guardado:
  - Server Action `saveScore` en `app/juegos/[id]/jugar/actions.ts`:
    - Normaliza `name` (trim + mayúsculas) y valida igual que el `CHECK`; `score` entero 0..9 999 999.
    - Rechaza `gameId` sin engine registrado (`getEngine(gameId)` de `lib/games/registry.ts`).
    - Inserta con `createPublicClient()` (rol `anon`).
    - Tras insertar: `updateTag("scores:" + gameId)`.
  - `components/game-player.tsx`:
    - Juego con engine: GUARDAR PUNTUACIÓN llama la action; estados `guardando` (botón deshabilitado, texto "GUARDANDO…"), `guardado` (toast actual "▸ PUNTUACIÓN GUARDADA_") y `error` (mensaje en el modal y botón para reintentar).
    - Juegos mock (sin engine): el input y el botón GUARDAR no se muestran; en su lugar "▸ DEMO: ESTE PUNTAJE NO SE GUARDA".
    - Input del modal: límite 10 → 12 caracteres y filtra caracteres fuera de `A-Z 0-9 espacio _ -`.
  - `components/user-provider.tsx`: se eliminan `saveScore`, `ScoreEntry` y la clave `av_scores` (deja de escribirse; datos locales existentes se ignoran).
- Lectura (`lib/scores.ts`, solo servidor, `createPublicClient()` + `"use cache"`):
  - `getLeaderboard(gameId, limit)`: filas de `leaderboard_best` con `rank <= limit`; `cacheTag("scores:" + gameId)`.
  - `getAllLeaderboards(gameIds, limit)`: una query para todos los juegos; `cacheTag` de cada `scores:<id>`.
  - `getGameStats()`: mapa `game_id → { best, plays }` desde `game_stats`; `cacheTag` de cada `scores:<id>` del catálogo.
  - OK → `cacheLife("minutes")`; sin env o error → `null` con `cacheLife("seconds")` y `console.error` (salvo sin env).
- Pantallas:
  - **Detalle** (`app/juegos/[id]/page.tsx`): leaderboard top 10 real; stat-strip Partidas = `plays`, Mejor global = `best` (`0`/`—` sin datos).
  - **Salón** (`app/salon/page.tsx` → `components/hall-of-fame.tsx`): servidor precarga top 12 de los 8 juegos con `getAllLeaderboards` y pasa los datos por prop; tabs siguen en cliente sin navegación.
    - Podio con menos de 3 filas: huecos con `—`.
    - Fila "TU MEJOR MARCA": si hay `av_user`, el cliente llama `player_best(tab, user.name)` con `createClient()` de `lib/supabase/client.ts`; muestra rango, score y fecha reales; sin resultado o sin env → fila oculta.
  - **Home** y **Biblioteca**: `game-card` muestra `best` real desde `getGameStats()` (`—` si no hay puntajes o stats `null`).
  - Estados: juego sin puntajes → "SIN PUNTAJES TODAVÍA"; datos `null` → "RANKING NO DISPONIBLE".
  - Fecha de fila: `created_at` en formato `dd/mm/aaaa` (`es-ES`, zona UTC).
- `lib/games.ts`: se elimina `seededScores`; `ScoreRow` se mantiene como tipo de fila.

**Fuera de alcance (specs futuras):**

- Auth real, vincular puntajes a usuarios, nombres únicos/reservados.
- Anti-trampas (validación server-side de la partida, rate limiting, captcha).
- Moderación/borrado de puntajes o de nombres ofensivos.
- Migrar `av_scores` existentes a Supabase.
- Rankings por periodo (diario/semanal), paginación más allá del top.
- Top N en el modal FIN DEL JUEGO.
- Realtime (actualización en vivo sin recargar).
- Guardar puntajes de juegos mock.
- Tests automatizados.

## Modelo de datos

SQL:

```sql
create table public.scores (
  id          bigint generated always as identity primary key,
  game_id     text not null references public.games(id) on delete cascade,
  name        text not null check (name ~ '^[A-Z0-9 _-]{1,12}$' and name = btrim(name)),
  score       int  not null check (score between 0 and 9999999),
  created_at  timestamptz not null default now()
);
create index scores_game_rank_idx on public.scores (game_id, score desc, created_at asc);
alter table public.scores enable row level security;
create policy "scores_select_public" on public.scores for select to anon, authenticated using (true);
create policy "scores_insert_public" on public.scores for insert to anon, authenticated with check (true);

-- leaderboard_best: distinct on (game_id, name) order by score desc, created_at asc
--   + row_number() over (partition by game_id order by score desc, created_at asc) as rank
-- game_stats: game_id, max(score) as best, count(*) as plays
-- player_best(p_game_id text, p_name text) returns table(score int, rank bigint, created_at timestamptz)
```

Tipos (`lib/scores.ts`):

```ts
export interface GameStat {
  best: number;
  plays: number;
}
export async function getLeaderboard(
  gameId: string,
  limit: number,
): Promise<ScoreRow[] | null>;
export async function getAllLeaderboards(
  gameIds: string[],
  limit: number,
): Promise<Record<string, ScoreRow[]> | null>;
export async function getGameStats(): Promise<Record<string, GameStat> | null>;
```

Server Action (`app/juegos/[id]/jugar/actions.ts`):

```ts
export type SaveScoreResult =
  | { ok: true }
  | {
      ok: false;
      error: "invalid" | "not_playable" | "not_configured" | "db_error";
    };
export async function saveScore(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<SaveScoreResult>;
```

Convenciones:

- `null` = ranking no disponible; `[]` / ausencia en el mapa = sin puntajes.
- Tag por juego `scores:<gameId>`; la action solo invalida el del juego guardado.
- `plays` = partidas guardadas, no jugadas.
- `av_user` sigue siendo la fuente del nombre por defecto en el modal y de "TU MEJOR MARCA".

Estructura de archivos resultante:

```
supabase/migrations/YYYYMMDDHHMMSS_create_scores.sql
lib/supabase/database.types.ts        (regenerado)
lib/scores.ts
lib/games.ts                          (sin seededScores)
app/juegos/[id]/jugar/actions.ts
app/juegos/[id]/page.tsx              (modificado)
app/salon/page.tsx                    (modificado)
app/page.tsx                          (modificado)
app/biblioteca/page.tsx               (modificado)
components/hall-of-fame.tsx           (modificado)
components/game-card.tsx              (modificado)
components/library.tsx                (modificado)
components/game-player.tsx            (modificado)
components/user-provider.tsx          (modificado)
```

## Plan de implementación

1. Leer `node_modules/next/dist/docs/` sobre Server Actions, `updateTag` y `cacheTag`. Escribir la migración (tabla, índice, RLS, vistas, función); `npm run db:push`; `npm run db:types`. Verificar: `list_tables` muestra `scores` con RLS; `select * from leaderboard_best` y `player_best('asteroids','X')` ejecutan sin error; MCP `get_advisors` sin alertas de seguridad nuevas.
2. Crear `lib/scores.ts`. Verificar: build y lint pasan.
3. Crear `app/juegos/[id]/jugar/actions.ts` y conectar el modal de `game-player.tsx` (estados guardando/guardado/error, modo demo en mock, input 12 chars); eliminar `saveScore`/`av_scores` de `user-provider.tsx`. Verificar: guardar en `/juegos/asteroids/jugar` crea fila en `scores`; `/juegos/caida/jugar` muestra el texto demo.
4. Detalle: top 10 real + stat-strip real + estados vacío/no disponible. Verificar: el puntaje guardado aparece en `/juegos/asteroids` al volver.
5. Salón: precarga en servidor, props a `hall-of-fame.tsx`, podio con huecos, "TU MEJOR MARCA" vía `player_best`. Verificar: tabs cambian sin navegación; fila propia con rango real.
6. Home y Biblioteca: `best` real en `game-card`. Eliminar `seededScores`. Verificar: no quedan imports de `seededScores`.
7. Probar degradado (sin env y key inválida) y validaciones (nombre inválido, score fuera de rango, juego mock vía llamada directa a la action). `npm run lint` y `npm run build` finales.

## Criterios de aceptación

- [ ] Existe `supabase/migrations/*_create_scores.sql` aplicada en remoto; `database.types.ts` incluye `scores`, `leaderboard_best`, `game_stats`, `player_best`; `npm run db:types` sin diff.
- [ ] Con publishable key: `select` e `insert` en `scores` funcionan; `update` y `delete` fallan.
- [ ] Insert con `name` en minúsculas, vacío, de 13+ caracteres o `score` negativo / > 9 999 999 falla por `CHECK`.
- [ ] `npm run build` termina sin errores con y sin env vars de Supabase.
- [ ] `npm run lint` sin errores nuevos en `lib/`, `components/`, `app/`.
- [ ] En `/juegos/asteroids/jugar`, GUARDAR PUNTUACIÓN muestra "GUARDANDO…", luego "▸ PUNTUACIÓN GUARDADA_", y crea una fila `{ game_id: "asteroids", name, score }`.
- [ ] Nombre ` abc` se guarda como `ABC`; el input no acepta más de 12 caracteres ni símbolos fuera de `A-Z 0-9 espacio _ -`.
- [ ] Con Supabase caído o sin env, GUARDAR muestra un error en el modal y permite reintentar; no escribe en `av_scores`.
- [ ] En juegos mock (`/juegos/caida/jugar`) el modal muestra "▸ DEMO: ESTE PUNTAJE NO SE GUARDA" y no hay botón GUARDAR.
- [ ] Llamar la action con `gameId: "caida"` devuelve `{ ok: false, error: "not_playable" }` y no inserta.
- [ ] Tras guardar y navegar a `/juegos/asteroids` o `/salon`, el nuevo puntaje aparece sin esperar expiración de caché.
- [ ] Un mismo nombre con varias partidas aparece una sola vez en el ranking, con su mejor score; con empate gana la más antigua.
- [ ] Detalle muestra top 10 real; Partidas y Mejor global coinciden con `count`/`max` de `scores` del juego.
- [ ] Salón muestra top 12 real por tab; cambiar de tab no navega ni hace petición al servidor.
- [ ] Podio con menos de 3 jugadores muestra `—` en los huecos.
- [ ] Juego sin puntajes muestra "SIN PUNTAJES TODAVÍA" en Detalle y Salón.
- [ ] Sin env vars o key inválida, Detalle y Salón muestran "RANKING NO DISPONIBLE" y las cards muestran `—`; sin errores en consola del navegador.
- [ ] Con `av_user` cuyo nombre tiene puntajes, "TU MEJOR MARCA" muestra el rango, score y fecha reales; sin puntajes o sin usuario, la fila no aparece.
- [ ] Cards de Home y Biblioteca muestran `best` real o `—`.
- [ ] No quedan referencias a `seededScores`, `av_scores` ni `saveScore` del `UserProvider`.

## Decisiones

- **Sí:** Server Action + RLS para guardar. Pedido explícito; valida en código y en SQL.
- **No:** insert directo desde el navegador. Más fácil de spamear y sin validación de engine.
- **Sí:** insert con rol `anon` (cliente público). No hay auth; la action no necesita privilegios extra.
- **No:** cliente `service_role`. Riesgo innecesario (decisión de SPEC 04).
- **Sí:** reemplazar `av_scores` por Supabase, sin migrar datos locales. Pedido explícito.
- **Sí:** solo juegos con engine guardan. Los mock tienen score simulado; modo demo visible en el modal.
- **Sí:** ranking por mejor marca por nombre, empate al más antiguo. Pedido explícito; evita que un jugador llene la tabla.
- **No:** todas las partidas en el ranking.
- **Sí:** `best`/`plays` derivados de `scores` (vista `game_stats`). Pedido explícito; `plays` cuenta partidas guardadas.
- **Sí:** Salón y Detalle con datos reales; Home/Biblioteca solo `best`. Pedido explícito.
- **No:** top N en el modal FIN DEL JUEGO.
- **Sí:** `"use cache"` + tag por juego + `updateTag` tras guardar. Pedido explícito; read-your-own-writes sin consultar en cada request.
- **No:** páginas siempre dinámicas.
- **Sí:** Salón precarga todos los rankings en servidor; tabs en cliente. Pedido explícito; 8 × 12 filas es poco.
- **No:** search param `?juego=` por tab.
- **Sí:** nombre 1–12 chars `A-Z 0-9 espacio _ -`, score 0..9 999 999, validado en action y `CHECK`. Pedido explícito.
- **Sí:** "TU MEJOR MARCA" real por nombre vía RPC `player_best` desde el navegador. Pedido explícito; el nombre vive en cliente (`av_user`).
- **No:** Server Action de lectura para la fila propia.
- **Sí:** degradado "RANKING NO DISPONIBLE" / `—` / error al guardar. Mismo criterio que SPEC 06: build y navegación nunca dependen de Supabase.
- **Sí:** vistas con `security_invoker = true`. Respetan RLS del usuario que consulta.
- **Sí:** `export const instant = false` en `app/juegos/[id]/page.tsx`. Cambio durante la implementación: Next 16 marcaba en consola `params` fuera de `<Suspense>` (aviso previo, mismo caso que Jugar en SPEC 05); con `<Suspense>` el `notFound()` podría responder 200 en vez de 404.
- **Sí:** ranking y stat-strip de Detalle dentro de `<Suspense>`. Cambio durante la implementación: la rama `null` usa `cacheLife("seconds")`, que Next excluye del prerender.
- **Sí:** `getGameStat(gameId)` en `lib/scores.ts` para el stat-strip de Detalle (`getGameStats()` queda para Biblioteca). Cambio durante la implementación: con Supabase caído o sin env, la caché corta de `getGameStats()` compartida por las 8 páginas `/juegos/[id]` hacía que el build imprimiera "Unexpected cache miss after cache warming phase"; con clave por juego desaparece y además lee 1 fila en vez de 8.
- **No:** cambios en Home (`app/page.tsx`). Cambio durante la implementación: su preview usa `MiniCard` (cover, título, categoría), que nunca mostró mejor marca; el `best` real queda en las `GameCard` de Biblioteca.
- **Sí:** helper `formatScoreDate` en `lib/games.ts`. Cambio durante la implementación: lo usan servidor (`lib/scores.ts`) y cliente ("TU MEJOR MARCA"); `lib/scores.ts` no es importable en cliente.

## Riesgos

| Riesgo                                                                   | Mitigación                                                                                      |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Puntajes falsos o spam (insert `anon` abierto, sin auth)                 | Aceptado hasta spec de auth/anti-trampas; `CHECK` acota valores; FK impide juegos inexistentes. |
| Insert directo vía API con publishable key salta la validación de engine | Aceptado (datos de juegos mock serían visibles en su tab); se cierra en spec de auth.           |
| Suplantación de nombre (cualquiera escribe el nombre de otro)            | Aceptado: sin auth; documentado en "Fuera de alcance".                                          |
| `updateTag` no refresca el Salón si sus datos no llevan el tag           | `getAllLeaderboards` y `getGameStats` etiquetan con cada `scores:<id>`; criterio de aceptación. |
| Fallo de Supabase cacheado como "no disponible"                          | Rama `null` con `cacheLife("seconds")`.                                                         |
| Vistas sin `security_invoker` saltan RLS                                 | Criterio: `get_advisors` sin alertas; vistas declaradas `security_invoker = true`.              |
| Usuarios con `av_scores` locales pierden su historial                    | Aceptado: datos de prueba local; sin usuarios reales.                                           |
| Nombres ofensivos en el ranking                                          | Aceptado; moderación en spec futura.                                                            |

## Qué **no** entra en esta spec

- Auth real, anti-trampas, rate limiting, moderación.
- Migración de `av_scores`, rankings por periodo, realtime.
- Top N en el modal, puntajes de juegos mock.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
