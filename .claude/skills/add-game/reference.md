# Referencia — integrar un juego real en Arcade Vault

Patrones reales del repo (SPEC 05/06/07). Úsalos para redactar la spec; no copies código en ella.

## Engine (`lib/games/<id>/`)

Modelo: `lib/games/asteroids/index.ts`, `entities.ts`, `constants.ts`.

- Contrato en `lib/games/types.ts`: `GameEngineFactory(canvas, { onStats, onGameOver }) → GameEngine { start, pause, resume, end, restart, destroy }`.
- Todo el estado vive en el closure de `create<Pascal>Game`; nada global, nada de `document.getElementById`.
- `type Phase = "ready" | "playing" | ... | "paused" | "gameover"`; `pausedFrom` para volver a la fase previa.
- Input: `keys` + `justPressed` locales; listeners en `window` añadidos en `start` y quitados en `destroy`; `blur` limpia teclas. Ignorar input en `paused`/`gameover`.
- Ratón (si aplica): listeners en el **canvas**, coordenadas convertidas a lógicas con `getBoundingClientRect()` y el factor `W / rect.width`.
- Loop rAF con `dt = min(dt, 0.05)`; `destroy()` cancela rAF, quita listeners y es idempotente (Strict Mode monta dos veces).
- `onStats` solo cuando cambia un valor (comparar con `lastStats`) y siempre en `restart()` con el estado inicial.
- `onGameOver` ~1 s (`GAME_OVER_DELAY`) después de empezar a dibujar `GAME OVER`, una sola vez.
- `end()` (botón FIN): detiene, dibuja `GAME OVER`, devuelve stats, **no** emite `onGameOver`.
- `restart()`: estado inicial, fase `ready`, espera `start()`.

## Canvas y estilo

- `components/game-canvas.tsx` ya gestiona backing store × DPR y `ResizeObserver`; el engine escala en cada frame con `setTransform(sx, 0, 0, sy, 0, 0)` donde `sx = canvas.width / W`, `sy = canvas.height / H` (ver `draw` en `lib/games/asteroids/index.ts`).
- El CRT es 4:3. Resoluciones lógicas no 4:3 (tablero vertical) → lienzo lógico 4:3 con tablero centrado y panel lateral para HUD/next.
- Colores: `COLORS` en `constants.ts` con los hex de las variables CSS de `app/globals.css`, comentando la var de origen (`"#00f5ff", // --cyan`), como en `lib/games/asteroids/constants.ts`.
- Fuente: variable `--pixel` (fallback `monospace`).
- Glow con `shadowBlur` solo en trazos principales; resetear a 0 tras dibujar.
- Fondo transparente o negro: se ven scanline y viñeta del `.crt-screen`.

## Plataforma (`components/game-player.tsx`)

Ya resuelto, el engine no lo duplica:

- Overlay "PULSA ESPACIO PARA EMPEZAR" (Espacio o click llama `start()`).
- `P`/`Esc` y botón PAUSA/REANUDAR; overlay "EN PAUSA".
- Pausa en `visibilitychange`.
- `preventDefault` de `GAME_KEYS` salvo si el foco está en un input (`isTyping`).
- "REQUIERE TECLADO" con `(max-width: 839px), (pointer: coarse)`.
- Modal FIN DEL JUEGO con GUARDAR (Server Action), JUGAR DE NUEVO (`restart()`), VOLVER AL VAULT.

### Generalización (Paso 0, solo si falta y el juego lo necesita)

- **Controles por juego:** registro con metadata `{ factory, controls: string }` y el overlay de inicio muestra `controls` (hoy texto fijo de ASTEROIDS).
- **Stats:** `lives`/`level` opcionales si el juego no los tiene (React solo usa `score` para el modal).
- **Teclas:** ampliar `GAME_KEYS` con las del juego (p.ej. `ArrowDown`, `KeyX`) o tomarlas del registro.
- **Assets:** `public/games/<id>/...`, cargados por URL absoluta `/games/<id>/...`; audio creado en `start` (gesto de usuario) y pausado en `destroy`.
- Criterio obligatorio: ASTEROIDS se comporta igual que antes.

## Catálogo (SPEC 06)

- Tabla `public.games` (`id, title, short, long, cat, cover, color, sort_order unique`), RLS solo `select`.
- Cambios **solo por migración** en `supabase/migrations/`; `FALLBACK_GAMES` (`lib/games.ts`) debe reflejar el mismo dato.
- Lectura: `lib/catalog.ts` (`getGames`, `getGame`, `"use cache"`, tag `games`); `generateStaticParams` sale de ahí, así que la ruta nueva aparece sola.
- Covers: clases CSS `cover-*` en `app/globals.css`.
- Reemplazo con cambio de id: `scores.game_id` tiene FK `on delete cascade` sin `on update cascade` → migración = `delete` de la fila vieja (borra sus scores) + `insert` de la nueva, o `update` si no cambia el id.

## Leaderboard (SPEC 07)

- `scores` con FK a `games`; Server Action `saveScore` en `app/juegos/[id]/jugar/actions.ts` rechaza ids sin engine (`getEngine`), por eso **registrar el engine habilita el guardado**.
- Lectura en `lib/scores.ts` (`getLeaderboard`, `getAllLeaderboards`, `getGameStats`), tag `scores:<id>`, `updateTag` tras guardar.
- Nombre `^[A-Z0-9 _-]{1,12}$`, score 0..9 999 999: el engine debe acotar (o la spec documentar) puntajes que puedan superar el tope.

## Trampas conocidas

- `export const instant = false` en `app/juegos/[id]/jugar/page.tsx` (no tocar).
- `supabase db push` da timeout al pooler → aplicar con MCP `apply_migration` y renombrar el archivo local a la versión remota.
- `npm run db:types` usa el fallback de Management API.
- `cookies()` no se puede usar dentro de `"use cache"`; el cliente público (`lib/supabase/public.ts`) sí.
- `npm run lint` tiene errores previos en `references/templates/`; el criterio es "sin errores nuevos en `lib/`, `components/`, `app/`".
- Next 16 con Cache Components: consultar `node_modules/next/dist/docs/` antes de tocar rutas o caché.
