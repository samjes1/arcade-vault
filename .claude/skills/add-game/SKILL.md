---
name: add-game
description: Diseña la spec para añadir un juego real jugable a Arcade Vault (engine TS en el CRT + fila en el catálogo `games` + leaderboard heredado de `scores`), partiendo de un template de references/templates/started-games o de un juego nuevo desde cero. Sigue el patrón de SPEC 05, 06 y 07. Solo escribe la spec; se implementa con /spec-impl.
disable-model-invocation: true
argument-hint: "<carpeta de started-games (p.ej. 03-tetris) | descripción del juego>"
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(cat:*), Bash(date:*)
---

# /add-game — Spec de un juego real con leaderboard

## Contexto de sesión

Fecha de hoy (úsala en el header, nunca la inventes):
!`date +%F`

Specs existentes:
!`ls specs/ 2>/dev/null || echo "No existe specs/"`

Templates disponibles:
!`ls references/templates/started-games/ 2>/dev/null || echo "No hay templates"`

Registro de engines actual:
!`cat lib/games/registry.ts 2>/dev/null || echo "No existe lib/games/registry.ts"`

Migraciones:
!`ls supabase/migrations/ 2>/dev/null || echo "No hay migraciones"`

Capa de puntajes (SPEC 07):
!`ls lib/scores.ts app/juegos/[id]/jugar/actions.ts 2>/dev/null || echo "FALTA SPEC 07"`

Skill `/spec` de referencia:
!`ls .claude/skills/spec/SKILL.md .claude/skills/spec/template.md 2>/dev/null || echo "FALTA SKILL /spec"`

---

Este skill produce **una spec** (`specs/NN-juego-<id>.md`) para integrar un juego real en la plataforma. **No escribe código.** Es una especialización de `/spec`: sigue su método (preguntar antes de escribir, reglas de numeración, estado, fecha, config y cierre), pero con la estructura ya fijada por SPEC 05/06/07, así que las preguntas se centran en lo que cambia de un juego a otro.

Archivos de referencia:

- `.claude/skills/spec/SKILL.md` — método del skill `/spec` (fases, cómo preguntar, cómo escribir y guardar la spec, reglas duras). **Fuente de verdad del proceso**: si algo de este skill no lo cubre, se hace como dice `/spec`.
- `.claude/skills/spec/template.md` — estructura base de cualquier spec del repo.
- `template-juego.md` (este directorio) — esa misma estructura especializada para juegos, con placeholders `{{...}}`.
- `reference.md` (este directorio) — checklist de port y patrones reales del repo (engine, canvas, catálogo, leaderboard, trampas conocidas).

Si `template-juego.md` y `.claude/skills/spec/template.md` difieren en secciones u orden, manda `.claude/skills/spec/template.md` (el de juegos solo añade contenido específico).

Responde en el idioma del prompt inicial (normalmente español).

## Fase 1 — Prerrequisitos y contexto

1. Si el contexto de sesión muestra `FALTA SPEC 07`, o no existe `supabase/migrations/*_create_scores.sql`: **para** y di "SPEC 07 (leaderboard) no está implementada. Ejecuta `/spec-impl 07-leaderboard-puntajes-supabase` antes de añadir juegos." No sigas.
2. Si el contexto muestra `FALTA SKILL /spec`: **para** y pide instalarlo (`npx skills@latest add Klerith/fernando-skills`). No sigas.
3. Lee **completos** `.claude/skills/spec/SKILL.md` y `.claude/skills/spec/template.md` antes que nada: aplica su método en todas las fases siguientes (Fase 2 de `/spec` = Fase 4 aquí; Fases 3–4 de `/spec` = Fase 5 aquí).
4. Lee `CLAUDE.md`, `reference.md`, `template-juego.md`, y las specs `05-juego-asteroids.md`, `06-catalogo-juegos-supabase.md`, `07-leaderboard-puntajes-supabase.md`, más la spec más reciente si es otra (idioma, palabras de estado, encabezados).
5. Lee el catálogo actual: `lib/games.ts` (`FALLBACK_GAMES`) y la última migración que toque `games`, para conocer ids, `sort_order` y qué entradas siguen siendo mock (las que no están en el registro).

## Fase 2 — Origen del juego

**Si `$ARGUMENTS` coincide con una carpeta de `references/templates/started-games/`** (nombre completo, número o slug):

- Lee `game.js` completo, `index.html`, `README.md`, `CLAUDE.md`, archivos JS auxiliares (`levels.js`, `assets/*.js`), `style.css` y specs internas si existen. Lista los assets (`assets/**`).
- Inventaría y anota (lo usarás en la spec):
  - Globals, `document.getElementById`, HUD en DOM (que pasará a canvas), overlays/botones en DOM.
  - Listeners (`window`/`document`/`canvas`), teclas y ratón usados.
  - Resolución del canvas y canvases secundarios (p.ej. "next piece").
  - Constantes de mecánica (velocidades, puntos, niveles, vidas, power-ups).
  - Condición de game over, reinicio, pausa propia, temas/toggles.
  - `new Audio`, `new Image`, spritesheets.

**Si no coincide** (o `$ARGUMENTS` está vacío): pide una descripción de **una frase** del juego y sus mecánicas principales. Debe ser un juego original o de un género conocido con mecánicas propias; no la recreación de un juego comercial concreto (nombre, personajes, arte, niveles). Si la descripción no cabe en una frase, propone dividir.

## Fase 3 — Detectar si la plataforma ya es genérica

Asteroids fijó una plataforma con supuestos propios. Comprueba con Grep/Read:

| Comprobación      | Dónde                            | No genérico si…                                               |
| ----------------- | -------------------------------- | ------------------------------------------------------------- |
| Hint de controles | `components/game-player.tsx`     | texto fijo tipo `ROTAR · ↑ PROPULSAR` en el overlay de inicio |
| Stats             | `lib/games/types.ts`             | `lives` / `level` obligatorios y el juego no los tiene        |
| Registro          | `lib/games/registry.ts`          | mapa `id → factory` sin metadata (controles, etc.)            |
| Teclas sin scroll | `GAME_KEYS` en `game-player.tsx` | faltan teclas que el juego usa                                |
| Assets            | `public/games/`                  | el juego usa sonidos/imágenes y no hay convención             |
| Ratón             | engine/`game-canvas.tsx`         | el juego usa ratón y no hay patrón de listeners en canvas     |

Cada punto no genérico que **este juego necesite** entra como **Paso 0 — plataforma** en la spec (ver `reference.md`, sección "Generalización"), con criterio de aceptación de que los juegos ya registrados siguen igual. No propongas refactors que el juego no necesita.

## Fase 4 — Preguntas

Bloques de 3–5 preguntas con `AskUserQuestion`, recomendación primero y marcada. Espera respuesta entre bloques. Categorías obligatorias:

1. **Catálogo** — ¿reemplaza una entrada mock afín (p.ej. tetris → `caida`, arkanoid → `bloque-buster`) o es entrada nueva? `id` (kebab-case, = URL `/juegos/<id>`), `title`, `short`, `long`, `cat` (`ARCADE|PUZZLE|SHOOTER|VERSUS`), `color` (`cyan|magenta|yellow|green`), `cover` (reusar clase existente o nueva en `app/globals.css`). Si se reemplaza cambiando `id`: el id viejo pasa a 404, sin redirección (precedente SPEC 05).
2. **Fidelidad** — mecánicas idénticas al template (recomendado) o cambios concretos; qué queda fuera (sonido, modos, toggles de tema, etc.).
3. **Presentación** — layout dentro del CRT 4:3 (resolución lógica; tableros verticales → tablero + panel lateral con HUD), qué dibuja el HUD del canvas, mapeo de colores neón.
4. **Input y assets** — teclas, ratón (solo sobre el canvas), sonidos/imágenes en `public/games/<id>/` o descartados.
5. **Fin de partida** — qué es game over, qué stats van en `GameStats`, tope de puntaje 9 999 999 (CHECK de `scores`).

Para con las preguntas cuando sepas sin suponer: qué archivos aparecen/cambian, primer y último paso, y cómo se verifica.

## Fase 5 — Escribir la spec

**Antes de crear el archivo**, vuelve a leer las secciones "Phase 3 — Write the spec", "Phase 4 — Save the spec" y "Hard rules" de `.claude/skills/spec/SKILL.md` y aplícalas: escribir la spec completa si no falta información (sección a sección solo si falta), objetivo de una frase, criterios booleanos verificables, sección de decisiones obligatoria, dependencias existentes en `specs/`, sembrar `specs/.spec-config.yml` si no existe, y no proponer implementar al terminar. Lo que sigue concreta esas reglas para juegos:

1. Número: el más alto de `specs/` + 1, dos dígitos. Slug: `juego-<id>`.
2. Rellena `template-juego.md` entero: sustituye **todos** los `{{...}}`, borra las secciones condicionales que no apliquen (Paso 0, reemplazo de mock, assets). Mantén los criterios genéricos y añade los de mecánica concretos y verificables (puntos exactos, condiciones de nivel, etc.).
3. Estado `borrador` (o la palabra equivalente de las specs existentes), fecha del contexto de sesión, `Depende de: SPEC 05, SPEC 06, SPEC 07`.
4. Escribe `specs/NN-juego-<id>.md` sin pedir permiso (solo pregunta si ya existe).
5. Confirma: ruta, estado borrador, siguiente paso "revisa, cambia a aprobado y ejecuta `/spec-impl NN-juego-<id>`". **Para aquí.**

## Reglas

- Las "Hard rules" de `.claude/skills/spec/SKILL.md` aplican aquí también.
- Nunca escribas código ni migraciones; solo el `.md` de la spec.
- Nunca supongas decisiones no confirmadas (catálogo, fidelidad, layout, assets).
- No reabras decisiones cerradas en SPEC 05/06/07 (contrato `GameEngine`, Server Action `saveScore`, tag `scores:<id>`, fallback `FALLBACK_GAMES`, migraciones por MCP `apply_migration`).
- Un juego por spec. Si piden varios, una spec por juego (el Paso 0 de plataforma solo en la primera).
