# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Proyecto

Arcade Vault: plataforma retro/CRT para jugar online y competir por mayor puntaje. UI en español.

Estado (SPEC 01–10 implementadas): Home landing, biblioteca, detalle de juego, reproductor con 4 juegos reales (ASTEROIDS, TETROMINÓS, BLOQUE BUSTER, SERPENTINA), salón de la fama con leaderboard en Supabase, página Acerca con formulario de contacto (Resend), auth mock local.

## Flujo de trabajo (Spec Driven Design)

- Escribir/actualizar spec en `specs/NN-slug.md` antes de implementar. Numeración secuencial (última: `10-juego-serpentina.md`).
- `/spec` — crea spec (template en `.claude/skills/spec/template.md`).
- `/spec-impl <NN-slug>` — implementa spec; crea rama `spec-NN-slug` (ver `specs/.spec-config.yml`: `AutoCreateBranch: true`, `AutoCommitSteps: false`). Al terminar marcar estado `implemented` en la spec.
- `/add-game <carpeta started-games | descripción>` — skill propio: escribe spec de juego real (engine + fila catálogo + leaderboard). Solo spec; luego `/spec-impl`. Checklist de port y trampas en `.claude/skills/add-game/reference.md`.
- `/frontend-design` — usar siempre para diseñar UI.
- Sugerencias de juegos: cada vez que alguien sugiera un juego, añadirla/actualizarla en `references/game-suggestions-todo.md` (TODO con estados).
- Skills `spec`/`spec-impl` vienen de [Klerith/fernando-skills](https://github.com/Klerith/fernando-skills) (`skills-lock.json`; copias en `.claude/skills/` y `.agents/skills/`).
- PRs por spec, merge a `main`.

## Comandos

- `npm run dev` — servidor dev (Turbopack)
- `npm run build` — build producción (también valida tipos)
- `npm run lint` — ESLint (flat config, `eslint-config-next` core-web-vitals + typescript + `eslint-config-prettier`)
- `npm run format` — Prettier sobre todo el repo
- `npm run db:link` / `db:push` / `db:types` — CLI Supabase: enlazar proyecto, aplicar migraciones remotas, regenerar `lib/supabase/database.types.ts` (correr tras cada migración)
- No hay framework de tests configurado. Verificación visual vía MCP Playwright.

## Agentes (`.claude/agents/`)

- `game-planner` — planifica y decide qué juego nuevo encaja en la plataforma: analiza catálogo, huecos de categoría/color, viabilidad canvas y potencial de leaderboard; propone 3 candidatos puntuados, recomienda 1 y deja comando `/add-game` listo. No escribe código ni specs.
  - Memoria persistente (`memory: project`) en `.claude/agent-memory/game-planner/MEMORY.md`: sugerencias previas + estado + preferencias; no repite sugerencias.
  - Mantiene `references/game-suggestions-todo.md`.
  - Uso: "usa game-planner para sugerir el próximo juego" → luego `/add-game` → `/spec-impl`.

## Hooks y MCP

- Hook `PostToolUse` (Write|Edit) → `.claude/hooks/format-lint.mjs`: Prettier + `eslint --fix` sobre el archivo editado; errores ESLint bloquean (exit 2) → corregirlos.
- `.mcp.json`: MCP Supabase (proyecto `qjkqiagwpwxctrjmaqxn`).

## Rutas (`app/`)

- `/` home landing · `/biblioteca` catálogo con filtros · `/juegos/[id]` detalle + top · `/juegos/[id]/jugar` reproductor · `/salon` hall of fame (tabs por juego) · `/acerca` + contacto · `/auth` login mock · `/api/health` health check Supabase.
- Server Actions: `app/juegos/[id]/jugar/actions.ts` (`saveScore`), `app/acerca/actions.ts` (`sendContactMessage`, Resend).
- `proxy.ts` (ex-middleware) → `lib/supabase/proxy.ts` refresca sesión; sin rutas protegidas.

## Arquitectura

- **Juegos** (`lib/games/`): cada juego = carpeta `<id>/` (`index.ts` factory, `constants.ts`, `entities.ts`, opc. `levels.ts`) que implementa `GameEngine`/`GameEngineFactory` de `lib/games/types.ts` (start/pause/resume/end/restart/destroy; callbacks `onStats` solo al cambiar, `onGameOver`). Registro en `lib/games/registry.ts` (`GAME_ENGINES`: factory + texto de controles). Juego sin entrada en registro → arena falsa.
- `components/game-canvas.tsx` monta engine en canvas; `components/game-player.tsx` orquesta HUD, overlays y guardado de puntaje.
- Añadir juego: engine + entrada registry + migración insertando fila en `games` + entrada en `FALLBACK_GAMES` (`lib/games.ts`) + fila en `references/implemented-games.md`. Templates originales en `references/templates/started-games/`.
- Juegos implementados (ID, título, categoría, color, descripción breve): `references/implemented-games.md`. Consultarlo cuando haga falta saber qué juegos están implementados y antes de implementar uno nuevo (evitar duplicar ID/título/color).
- **Catálogo** `lib/catalog.ts` (solo servidor): lee tabla `games` con `"use cache"` + `cacheTag("games")`; fallback a `FALLBACK_GAMES` si Supabase no configurado/falla.
- **Puntajes** `lib/scores.ts`: vistas `leaderboard_best` y `game_stats`; caché etiquetada `scores:<id>` (`scoresTag`); `saveScore` valida (nombre `^[A-Z0-9 _-]{1,12}$`, score ≤ 9 999 999, juego con engine) e invalida con `updateTag`. `null` = ranking no disponible, `[]` = vacío.
- **Supabase** (`lib/supabase/`): `public.ts` cliente sin cookies (usable dentro de `"use cache"`, fetch `no-store`), `server.ts` (cookies), `client.ts` (navegador), `env.ts` (`getSupabaseEnv`/`requireSupabaseEnv`). Migraciones en `supabase/migrations/`; RLS lectura pública, insert público en `scores`.
- **Usuario**: `components/user-provider.tsx` — auth mock, solo nombre en `localStorage` (no Supabase Auth).
- Diseño de referencia (JSX/HTML/CSS originales) en `references/templates/`.

## Variables de entorno

Ver `.env.template` → copiar a `.env.local`: `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` (opc.), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_DB_PASSWORD` (solo CLI).

## Stack y particularidades

- Next.js 16.5 (App Router), React 19.3, TypeScript, Tailwind CSS v4, Supabase (`@supabase/ssr`, `supabase-js`), Resend. Versiones nuevas: consultar `node_modules/next/dist/docs/` antes de escribir código (ver AGENTS.md).
- `next.config.ts`:
  - `cacheComponents: true` — modelo Cache Components (`"use cache"`, `cacheLife`, `cacheTag`, `updateTag`); datos dinámicos requieren `<Suspense>`; route handlers dinámicos usan `await connection()`. No usar APIs de caché antiguas sin verificar docs.
  - `partialPrefetching: true`.
  - Tailwind vía loader Turbopack `@tailwindcss/turbopack` para `*.css` (no hay `postcss.config`).
  - `experimental.agentFeedback: true` — ver sección de feedback en AGENTS.md.
- Tailwind v4: config CSS-first en `app/globals.css` (`@import "tailwindcss"`, tokens en `@theme inline`); no existe `tailwind.config.*`.
- Tipos de rutas globales generados (`LayoutProps<"/">`, `PageProps`) — usar en lugar de tipar props manualmente.
- Alias import `@/*` → raíz del repo.
- Prettier: comillas dobles, punto y coma.
