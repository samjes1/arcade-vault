# SPEC {{NN}} — Juego real {{TITLE}}

> **Estado:** borrador
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** {{FECHA}}
> **Objetivo:** Hacer jugable `/juegos/{{id}}/jugar` {{portando `references/templates/started-games/{{carpeta}}/game.js`| implementando desde cero}} a un engine TypeScript montado en el CRT, registrado en el catálogo`games` y con puntajes guardados en el leaderboard existente.

## Por qué existe esta spec

{{Motivo en 2–3 líneas. Mencionar que reutiliza el patrón de SPEC 05 (engine + registro + callbacks) y que, al estar en `games` y en el registro, hereda guardado y ranking de SPEC 07 sin cambios en `scores`.}}

## Alcance

**Dentro:**

<!-- CONDICIONAL: solo si Fase 3 detectó plataforma no genérica que este juego necesita -->

- Paso 0 — plataforma genérica (sin cambiar el comportamiento de juegos ya registrados):
  - {{p.ej. Registro `GAME_ENGINES: Record<string, GameEntry>` con `{ factory, controls }`; `getEngine` devuelve la entrada.}}
  - {{p.ej. Overlay de inicio en `components/game-player.tsx` muestra `controls` del registro en lugar del texto fijo de ASTEROIDS.}}
  - {{p.ej. `GameStats.lives` opcional; React no asume vidas.}}
  - {{p.ej. Assets estáticos en `public/games/<id>/`.}}
  - {{p.ej. Teclas extra en `GAME_KEYS` (`ArrowDown`, …).}}

<!-- /CONDICIONAL -->

- Catálogo:
  <!-- Una de las dos -->
  - {{Reemplazo: la entrada mock `{{id_mock}}`pasa a ser el juego real:`id` `{{id_mock}}`→`{{id}}`, `title`→`{{TITLE}}`; `short`, `long`, `cat`, `cover`, `color`, `sort_order`{{sin cambios | cambios}}.`/juegos/{{id_mock}}`y`/juegos/{{id_mock}}/jugar` pasan a 404 (sin redirección).}}
  - {{Nueva: entrada `{{id}}`con`title`, `short`, `long`, `cat` `{{cat}}`, `color` `{{color}}`, `cover` `{{cover}}`, `sort_order` {{max+1}}.}}
  - Migración `supabase/migrations/YYYYMMDDHHMMSS_{{id}}_game.sql` con el `insert`/`update` (y `delete` de la fila vieja y sus `scores` si cambia el id), aplicada al remoto.
  - `FALLBACK_GAMES` en `lib/games.ts` refleja el mismo cambio.
  - {{Si cover nueva: clase `.{{cover}}`en`app/globals.css` en el estilo de las covers existentes.}}
- Engine en `lib/games/{{id}}/`:
  - {{Clases/módulos portados con `update(dt)` / `draw(ctx)`.}}
  - Sin variables globales ni `document.getElementById`; `ctx` por parámetro; todo el estado en el closure de `create{{Pascal}}Game`.
  - Listeners registrados en `start` y eliminados en `destroy`; `blur` suelta teclas.
  - Loop `requestAnimationFrame` con `dt` limitado a 50 ms; se cancela en `destroy` (idempotente).
- Mecánicas {{idénticas al original | con estos cambios}}:
  - {{Puntuación exacta.}}
  - {{Vidas / niveles / velocidad.}}
  - {{Power-ups, piezas, niveles, etc. con nombres de constantes.}}
- Presentación:
  - Resolución lógica {{W×H}} dentro del CRT 4:3 {{layout: tablero + panel lateral, etc.}}; escalado según `canvas.width` y DPR (lo gestiona `components/game-canvas.tsx`).
  - Estilo neón: {{mapeo de colores}} con colores de las variables CSS de `app/globals.css` y glow con `shadowBlur`; fuente `--pixel`.
  - Fondo transparente/negro para ver scanline y viñeta de `.crt-screen`.
  - HUD propio en el canvas: {{SCORE, LÍNEAS, NIVEL, vidas…}}.
  - Overlay `GAME OVER` + `PUNTAJE: N` en el canvas (sin texto de reinicio propio).
- Controles:
  - {{Teclas → acción.}}
  - {{Ratón sobre el canvas, si aplica.}}
  - `P`/`Esc`, botón PAUSA/REANUDAR, pausa en `visibilitychange`, `preventDefault` de teclas de juego y "REQUIERE TECLADO" bajo 840 px: los da `components/game-player.tsx` (SPEC 05), el engine no los duplica.
- Callbacks: `onStats` ({{stats}}) solo al cambiar y en `restart()`; `onGameOver` ~1 s después de dibujar `GAME OVER`; `end()` (botón FIN) dibuja `GAME OVER` sin emitir `onGameOver`.
- Puntajes y ranking (heredados de SPEC 07, sin código nuevo):
  - GUARDAR PUNTUACIÓN del modal llama la Server Action `saveScore` existente con `gameId: "{{id}}"`.
  - Detalle `/juegos/{{id}}`, Salón y card muestran ranking/`best` reales vía `lib/scores.ts`.
- Registro: `{{id}}` añadido a `lib/games/registry.ts`.

<!-- CONDICIONAL: assets -->

- Assets: {{sonidos/sprites}} copiados a `public/games/{{id}}/` y cargados por URL absoluta; {{volumen/mute}}.

<!-- /CONDICIONAL -->

**Fuera de alcance (specs futuras):**

- {{Mecánicas/modos del template que no se portan.}}
- Controles táctiles / móvil jugable.
- {{Sonido, si se descarta.}}
- Cambios en otros juegos del catálogo.
- Cambios en `scores`, vistas, `lib/scores.ts` o la Server Action.
- Tests automatizados.

## Modelo de datos

Sin tablas ni claves de `localStorage` nuevas. Se reutiliza el contrato `GameEngine` de `lib/games/types.ts` {{y la extensión del Paso 0}}.

Fila de `games`:

```sql
{{insert into public.games (id, title, short, long, cat, cover, color, sort_order) values (...);
-- o update/delete según reemplazo}}
```

Estado interno del engine (no expuesto):

```ts
type Phase = {{"ready" | "playing" | "paused" | "gameover" | ...}};
```

Convenciones:

- Coordenadas lógicas {{W×H}}, origen arriba-izquierda; velocidades en px/s.
- `GameStats` emitido: {{campos}}.

Estructura de archivos resultante:

```
supabase/migrations/YYYYMMDDHHMMSS_{{id}}_game.sql
lib/supabase/database.types.ts      (regenerado si cambia)
lib/games.ts                        (FALLBACK_GAMES)
lib/games/{{id}}/index.ts           (create{{Pascal}}Game)
lib/games/{{id}}/entities.ts
lib/games/{{id}}/constants.ts
lib/games/registry.ts               (modificado)
{{components/game-player.tsx / lib/games/types.ts  (Paso 0)}}
{{app/globals.css                   (cover nueva)}}
{{public/games/{{id}}/...           (assets)}}
```

## Plan de implementación

<!-- CONDICIONAL -->

0. Plataforma genérica: {{cambios}}. Verificar: build pasa; `/juegos/asteroids/jugar` igual que antes.

<!-- /CONDICIONAL -->

1. Migración del catálogo + `FALLBACK_GAMES` {{+ cover}}. Aplicar con MCP `apply_migration` (renombrar archivo local a la versión remota) y `npm run db:types`. Verificar: `list_tables`/`execute_sql` muestran la fila; Biblioteca muestra la card.
2. `lib/games/{{id}}/constants.ts` con valores del original y paleta neón. Verificar: build pasa.
3. `lib/games/{{id}}/entities.ts`. Verificar: build y lint pasan.
4. `lib/games/{{id}}/index.ts` con `create{{Pascal}}Game` (input, loop, fases, reglas, HUD, overlays, callbacks, `destroy`). Verificar: build pasa.
5. Registrar en `lib/games/registry.ts`. Verificar manualmente: `/juegos/{{id}}/jugar` jugable de inicio a GAME OVER.
6. Guardar puntaje y comprobar ranking en Detalle y Salón.
7. Revisión visual con `/frontend-design`; `npm run lint` y `npm run build` finales.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` sin errores nuevos en `lib/`, `components/`, `app/`.
- [ ] La fila `{{id}}` existe en `public.games` (remoto) y en `FALLBACK_GAMES`; Biblioteca muestra la card {{TITLE}} y enlaza a `/juegos/{{id}}`.
- [ ] {{Si reemplazo: `/juegos/{{id_mock}}`y`/juegos/{{id_mock}}/jugar` responden 404.}}
- [ ] `/juegos/{{id}}/jugar` muestra el canvas en el CRT con overlay de inicio {{y los controles de este juego}}, sin errores en consola.
- [ ] Espacio o click en el canvas inicia la partida.
- [ ] {{Criterios de mecánica: uno por regla, con números exactos.}}
- [ ] El HUD del canvas muestra {{stats}}; la barra React solo Jugador y PAUSA/FIN/SALIR.
- [ ] El canvas se ve nítido con DPR 2 y mantiene 4:3 al redimensionar.
- [ ] PAUSA, `P` y `Esc` congelan y muestran "EN PAUSA"; cambiar de pestaña pausa.
- [ ] Las teclas del juego no hacen scroll de la página.
- [ ] Al perder, el canvas dibuja `GAME OVER` + `PUNTAJE: N` y ~1 s después se abre el modal con la puntuación real; Espacio no reinicia.
- [ ] FIN a mitad de partida detiene el engine y abre el modal con la puntuación actual.
- [ ] GUARDAR PUNTUACIÓN crea una fila `{ game_id: "{{id}}", name, score }` en `scores`.
- [ ] Tras guardar, el puntaje aparece en `/juegos/{{id}}`, en el tab {{TITLE}} de `/salon` y en el `best` de la card sin esperar expiración de caché.
- [ ] JUGAR DE NUEVO deja el HUD en el estado inicial y vuelve al overlay de inicio.
- [ ] Salir y volver no duplica listeners ni loops (una pulsación = una acción).
- [ ] Bajo 840 px se muestra "REQUIERE TECLADO" y el juego no arranca.
- [ ] Los demás juegos (incluido ASTEROIDS) se comportan igual que antes.
- [ ] No hay globals de juego ni listeners en `window`/`document` fuera del ciclo `start`/`destroy`.

## Decisiones

- **Sí:** {{catálogo: reemplazo de `{{id_mock}}` | entrada nueva}}. {{Motivo.}}
- **Sí:** engine TS con factory y `destroy()`, registrado por `id`. Patrón de SPEC 05.
- **Sí:** {{mecánicas idénticas | cambios}}. {{Motivo.}}
- **Sí:** leaderboard heredado de SPEC 07 sin cambios en `scores`.
- **No:** {{alternativas descartadas en las preguntas}}.

## Riesgos

| Riesgo                                                           | Mitigación                                                      |
| ---------------------------------------------------------------- | --------------------------------------------------------------- |
| Fugas de rAF/listeners en Strict Mode                            | `destroy()` idempotente; criterio "una pulsación = una acción". |
| `shadowBlur` caro                                                | Glow solo en trazos principales.                                |
| {{Riesgo propio del juego (layout, assets, autoplay de audio…)}} | {{Mitigación}}                                                  |

## Qué **no** entra en esta spec

- {{Resumen de fuera de alcance.}}
- Controles táctiles, tests automatizados.

Cada uno, si llega, va en su propia spec.
