# SPEC 08 — Juego real TETROMINÓS

> **Estado:** implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-06
> **Objetivo:** Hacer jugable `/juegos/tetrominos/jugar` portando `references/templates/started-games/03-tetris/game.js` a un engine TypeScript montado en el CRT, registrado en el catálogo `games` (reemplaza la entrada mock `caida`) y con puntajes guardados en el leaderboard existente.

## Por qué existe esta spec

Es el segundo juego real y el primero sin vidas, así que obliga a generalizar dos supuestos que ASTEROIDS dejó fijos: el texto de controles del overlay de inicio y `GameStats.lives` obligatorio. Reutiliza el patrón de SPEC 05 (engine + registro + callbacks). Al estar en `games` y en el registro, hereda guardado y ranking de SPEC 07 sin cambios en `scores`.

## Alcance

**Dentro:**

- Paso 0 — plataforma genérica (sin cambiar el comportamiento de ASTEROIDS):
  - Registro `GAME_ENGINES: Partial<Record<string, GameEntry>>` con `GameEntry = { factory, controls }`; `getEngine(id)` devuelve la entrada.
  - `asteroids` registrado con `controls: "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR"` (texto actual).
  - Overlay de inicio de `components/game-player.tsx` muestra `entry.controls` en lugar del texto fijo.
  - `GameStats` pasa a `{ score: number; lives?: number; level?: number; lines?: number }`; React solo usa `score` en el modal.
  - Consumidores de `getEngine` adaptados: `components/game-player.tsx` (usa `entry.factory`) y `app/juegos/[id]/jugar/actions.ts` (sigue comprobando existencia; sin cambio de comportamiento).
  - `GAME_KEYS` sin cambios: ya incluye `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`, `Space`; `KeyX` no hace scroll.
- Catálogo:
  - Reemplazo: la entrada mock `caida` pasa a ser el juego real: `id` `caida` → `tetrominos`, `title` `CAÍDA` → `TETROMINÓS`.
  - `short`, `long`, `cat` (`PUZZLE`), `cover` (`cover-tetro`), `color` (`magenta`) y `sort_order` (`2`) sin cambios.
  - `/juegos/caida` y `/juegos/caida/jugar` pasan a 404 (sin redirección).
  - Migración `supabase/migrations/YYYYMMDDHHMMSS_tetrominos_game.sql`: `delete` de la fila `caida` (cascada borra sus `scores`, hoy ninguno porque los mock no guardan) + `insert` de `tetrominos`, aplicada al remoto.
  - `FALLBACK_GAMES` en `lib/games.ts` refleja el mismo cambio, en la misma posición.
- Engine en `lib/games/tetrominos/`:
  - Funciones puras portadas: `createBoard`, `randomPiece`, `collide`, `rotateCW`, `ghostY`, `clearLines`; dibujo con `drawBlock(ctx, …)`.
  - Sin variables globales ni `document.getElementById`; `ctx` por parámetro; todo el estado en el closure de `createTetrominosGame`.
  - Un solo canvas: el "next" se dibuja en el panel del mismo canvas (sin `next-canvas`).
  - Listeners `keydown`/`keyup` en `window` registrados en `start` y eliminados en `destroy`; `blur` suelta teclas.
  - Loop `requestAnimationFrame` con `dt` limitado a 50 ms; se cancela en `destroy` (idempotente).
- Mecánicas idénticas al original:
  - Tablero `COLS = 10` × `ROWS = 20`.
  - 8 piezas: I, O, T, S, Z, J, L y N "tuerca" (anillo 3×3 con hueco central), mismas matrices de `PIECES`.
  - Sorteo uniforme: `type = floor(random() * 8) + 1` (sin bolsa).
  - Aparición en `x = floor(COLS / 2) − floor(ancho / 2)`, `y = 0`.
  - Rotación horaria `rotateCW` con wall kicks en orden `[0, −1, 1, −2, 2]`; si todos chocan, no rota.
  - Caída automática por acumulador: al superar `dropInterval` baja 1 fila o fija la pieza, y el acumulador vuelve a 0.
  - Puntuación: `LINE_SCORES = [0, 100, 300, 500, 800]` × nivel actual (nivel antes de recalcular); soft drop +1 por fila; hard drop +2 por celda recorrida.
  - Nivel `floor(lines / 10) + 1`; `dropInterval = max(100, 1000 − (nivel − 1) × 90)` ms.
  - Soft drop sobre una pieza apoyada la fija inmediatamente (como el original).
  - Pieza fantasma en `ghostY()` con `globalAlpha = 0.2`.
  - Game over cuando la pieza recién aparecida colisiona.
  - Score acotado: `score = min(score, 9_999_999)` tras cada suma; la partida sigue.
  - Movimiento con tecla mantenida por autorrepetición del SO (cada `keydown` mueve 1 celda).
- Presentación:
  - Resolución lógica 800×600 dentro del CRT 4:3; escalado según `canvas.width` y DPR (lo gestiona `components/game-canvas.tsx`).
  - Celda `BLOCK = 27` → tablero 270×540 centrado: origen `(265, 30)`.
  - Panel derecho (x ≈ 575–760): `SCORE`, `LINES`, `LEVEL` y `NEXT` (preview 4×4 centrada, misma celda 27). Lado izquierdo vacío.
  - Grilla tenue (`--ink-faint` con alpha) y borde del tablero cyan con glow.
  - Colores neón por pieza: I `#00f5ff` (`--cyan`), O `#f5ff00` (`--yellow`), T `#ff006e` (`--magenta`), S `#00ff88` (`--green`), Z `#ff3355`, J `#3d7bff`, L `#ff7700` (naranja de `.cover-tetro`), N tuerca `#c7d0e0` (`--silver`).
  - Glow con `shadowBlur` solo en pieza actual y borde del tablero; bloques fijados y fantasma sin blur. `shadowBlur` vuelve a 0 tras dibujar.
  - Fuente `--pixel` (fallback `monospace`).
  - Fondo transparente para ver scanline y viñeta de `.crt-screen`.
  - Overlay `GAME OVER` + `PUNTAJE: N` en el canvas (sin botón ni texto de reinicio propio).
- Controles:
  - `←` / `→` mover; `↑` o `X` rotar; `↓` soft drop; `Espacio` hard drop.
  - `controls` del registro: `"← → MOVER · ↑/X ROTAR · ↓ BAJAR · ESPACIO SOLTAR"`.
  - La pulsación de `Espacio` que inicia la partida no suelta la primera pieza: el engine ignora `Space` hasta el primer `keyup` de `Space` tras `start()`.
  - Input ignorado en fases `ready`, `paused` y `gameover`.
  - `P`/`Esc`, botón PAUSA/REANUDAR, pausa en `visibilitychange`, `preventDefault` de teclas de juego y "REQUIERE TECLADO" bajo 840 px: los da `components/game-player.tsx` (SPEC 05), el engine no los duplica (se elimina el `KeyP` propio del original).
- Callbacks: `onStats` (`{ score, level, lines }`) solo al cambiar y en `restart()` con `{ score: 0, level: 1, lines: 0 }`; `onGameOver` ~1 s (`GAME_OVER_DELAY`) después de dibujar `GAME OVER`, una sola vez; `end()` (botón FIN) dibuja `GAME OVER` sin emitir `onGameOver`.
- Puntajes y ranking (heredados de SPEC 07, sin código nuevo):
  - GUARDAR PUNTUACIÓN del modal llama la Server Action `saveScore` existente con `gameId: "tetrominos"`.
  - Detalle `/juegos/tetrominos`, Salón y card muestran ranking/`best` reales vía `lib/scores.ts`.
- Registro: `tetrominos` añadido a `lib/games/registry.ts` con su `controls`.

**Fuera de alcance (specs futuras):**

- Toggle de tema claro/oscuro y la clave `tetris-theme` de `localStorage`.
- Lista CONTROLS en el panel del canvas (los controles van en el overlay de inicio).
- Botón "Reiniciar" propio (reinicio = JUGAR DE NUEVO del modal).
- Bolsa de 7, hold, DAS/ARR propio, SRS, T-spins, animación de limpieza de líneas.
- Sonido (el template no tiene).
- Controles táctiles / móvil jugable.
- Redirección de `/juegos/caida` a `/juegos/tetrominos`.
- Cambios en `short`, `long`, cover o color de la entrada.
- Cambios en otros juegos del catálogo.
- Cambios en `scores`, vistas, `lib/scores.ts` o la Server Action (salvo adaptar la llamada a `getEngine`).
- Tests automatizados.

## Modelo de datos

Sin tablas ni claves de `localStorage` nuevas. Se reutiliza el contrato `GameEngine` de `lib/games/types.ts` con la extensión del Paso 0.

Contrato (`lib/games/types.ts`, cambio del Paso 0):

```ts
export interface GameStats {
  score: number;
  lives?: number;
  level?: number;
  lines?: number;
}
```

Registro (`lib/games/registry.ts`):

```ts
export interface GameEntry {
  factory: GameEngineFactory;
  controls: string; // texto del overlay de inicio
}
export const GAME_ENGINES: Partial<Record<string, GameEntry>> = {
  asteroids: {
    factory: createAsteroidsGame,
    controls: "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR",
  },
  tetrominos: {
    factory: createTetrominosGame,
    controls: "← → MOVER · ↑/X ROTAR · ↓ BAJAR · ESPACIO SOLTAR",
  },
};
export function getEngine(id: string): GameEntry | undefined;
```

Fila de `games`:

```sql
delete from public.games where id = 'caida';
insert into public.games (id, title, short, long, cat, cover, color, sort_order) values
  ('tetrominos', 'TETROMINÓS', 'Encaja las piezas antes de que el techo te aplaste.',
   'Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.',
   'PUZZLE', 'cover-tetro', 'magenta', 2);
```

Estado interno del engine (no expuesto):

```ts
type Phase = "ready" | "playing" | "paused" | "gameover";
interface Piece {
  type: number;
  shape: number[][];
  x: number;
  y: number;
}
// board: number[ROWS][COLS]; 0 = vacía, 1–8 = índice de pieza/color
```

Convenciones:

- Coordenadas lógicas 800×600, origen arriba-izquierda; tablero en celdas, dibujado en `(265 + c × 27, 30 + r × 27)`.
- Tiempos de caída en ms (`dropAccum += dt × 1000`).
- `GameStats` emitido: `{ score, level, lines }` (sin `lives`).

Estructura de archivos resultante:

```
supabase/migrations/YYYYMMDDHHMMSS_tetrominos_game.sql
lib/supabase/database.types.ts        (regenerado si cambia)
lib/games.ts                          (FALLBACK_GAMES)
lib/games/types.ts                    (Paso 0: GameStats)
lib/games/registry.ts                 (Paso 0: GameEntry + tetrominos)
lib/games/tetrominos/index.ts         (createTetrominosGame)
lib/games/tetrominos/entities.ts      (board, piezas, colisión, rotación, drawBlock)
lib/games/tetrominos/constants.ts     (COLS, ROWS, BLOCK, PIECES, LINE_SCORES, COLORS, layout)
components/game-player.tsx            (Paso 0: controls + entry.factory)
components/game-canvas.tsx            (FALLBACK_STATS sin lives obligatorio)
app/juegos/[id]/jugar/actions.ts      (adaptado a GameEntry)
```

## Plan de implementación

0. Plataforma genérica: `GameStats` con opcionales, `GameEntry { factory, controls }` en el registro, overlay de inicio con `entry.controls`, adaptar `game-player.tsx`, `game-canvas.tsx` y `actions.ts`. Verificar: build pasa; `/juegos/asteroids/jugar` muestra el mismo texto de controles y juega igual; guardar puntaje de ASTEROIDS sigue funcionando.
1. Migración del catálogo (`delete caida` + `insert tetrominos`) + `FALLBACK_GAMES`. Aplicar con MCP `apply_migration` (renombrar archivo local a la versión remota) y `npm run db:types`. Verificar: `execute_sql` muestra `tetrominos` con `sort_order` 2 y sin `caida`; Biblioteca muestra la card TETROMINÓS; `/juegos/caida` da 404; `/juegos/tetrominos/jugar` muestra aún la arena falsa.
2. `lib/games/tetrominos/constants.ts` con valores del original, layout y paleta neón. Verificar: build pasa.
3. `lib/games/tetrominos/entities.ts` (tablero, piezas, `collide`, `rotateCW`, kicks, `ghostY`, `clearLines`, `drawBlock`). Verificar: build y lint pasan.
4. `lib/games/tetrominos/index.ts` con `createTetrominosGame` (input, guarda de `Space` inicial, loop, fases, puntuación con tope, HUD/panel, NEXT, fantasma, overlays, callbacks, `destroy`). Verificar: build pasa.
5. Registrar `tetrominos` en `lib/games/registry.ts`. Verificar manualmente: `/juegos/tetrominos/jugar` jugable de inicio a GAME OVER.
6. Guardar puntaje y comprobar ranking en Detalle y Salón.
7. Revisión visual con `/frontend-design`; `npm run lint` y `npm run build` finales.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` sin errores nuevos en `lib/`, `components/`, `app/`.
- [ ] La fila `tetrominos` existe en `public.games` (remoto) con `sort_order` 2 y en `FALLBACK_GAMES`; no existe `caida` en ninguno de los dos.
- [ ] Biblioteca muestra la card TETROMINÓS (cover `cover-tetro`, categoría PUZZLE) y enlaza a `/juegos/tetrominos`.
- [ ] `/juegos/caida` y `/juegos/caida/jugar` responden 404.
- [ ] `/juegos/tetrominos/jugar` muestra el canvas en el CRT con overlay "PULSA ESPACIO PARA EMPEZAR" y el texto "← → MOVER · ↑/X ROTAR · ↓ BAJAR · ESPACIO SOLTAR", sin errores en consola.
- [ ] `/juegos/asteroids/jugar` sigue mostrando "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR".
- [ ] Espacio o click en el canvas inicia la partida; la pulsación de Espacio que inicia no suelta la primera pieza.
- [ ] El tablero tiene 10 columnas × 20 filas, centrado, con panel derecho SCORE / LINES / LEVEL / NEXT.
- [ ] Aparecen las 8 piezas, incluida la tuerca (anillo 3×3 con hueco).
- [ ] `←`/`→` mueven 1 celda y no atraviesan paredes ni bloques; mantenerlas mueve de forma continua.
- [ ] `↑` y `X` rotan en sentido horario; pegada a la pared, la pieza rota desplazándose hasta 2 columnas si cabe.
- [ ] `↓` baja 1 fila y suma 1 punto; sobre una pieza apoyada la fija.
- [ ] Espacio suelta la pieza hasta el fantasma y suma 2 puntos por fila recorrida.
- [ ] La pieza fantasma se dibuja translúcida donde aterrizará la pieza actual.
- [ ] El panel NEXT muestra la pieza que aparece a continuación.
- [ ] Limpiar 1/2/3/4 líneas a la vez en nivel 1 suma 100/300/500/800; en nivel 2 suma el doble.
- [ ] LINES suma las filas limpiadas; al llegar a 10 líneas LEVEL pasa a 2 y la caída automática es más rápida (910 ms por fila).
- [ ] El score nunca supera 9 999 999.
- [ ] Las piezas usan colores neón con glow en la pieza actual.
- [ ] El HUD del canvas muestra SCORE, LINES y LEVEL; la barra React solo Jugador y PAUSA/FIN/SALIR.
- [ ] El canvas se ve nítido con DPR 2 y mantiene 4:3 al redimensionar.
- [ ] PAUSA, `P` y `Esc` congelan la caída y muestran "EN PAUSA"; las teclas de juego no mueven la pieza en pausa; cambiar de pestaña pausa.
- [ ] Las flechas y Espacio no hacen scroll de la página.
- [ ] Cuando una pieza nueva no cabe al aparecer, el canvas dibuja `GAME OVER` + `PUNTAJE: N` y ~1 s después se abre el modal con la puntuación real; Espacio no reinicia.
- [ ] FIN a mitad de partida detiene el engine y abre el modal con la puntuación actual.
- [ ] GUARDAR PUNTUACIÓN crea una fila `{ game_id: "tetrominos", name, score }` en `scores`.
- [ ] Tras guardar, el puntaje aparece en `/juegos/tetrominos`, en el tab TETROMINÓS de `/salon` y en el `best` de la card sin esperar expiración de caché.
- [ ] JUGAR DE NUEVO deja el HUD en 0 / 0 líneas / nivel 1 con tablero vacío y vuelve al overlay de inicio.
- [ ] Salir y volver no duplica listeners ni loops (una pulsación de `→` = una celda).
- [ ] Bajo 840 px se muestra "REQUIERE TECLADO" y el juego no arranca.
- [ ] ASTEROIDS y los juegos mock (p.ej. `/juegos/serpentina/jugar`, modo demo) se comportan igual que antes.
- [ ] No hay globals de juego ni listeners en `window`/`document` fuera del ciclo `start`/`destroy`.

## Decisiones

- **Sí:** reemplazar la entrada mock `caida`. Ya describe este juego (PUZZLE, `cover-tetro`, "cada 10 líneas"); evita un duplicado mock.
- **Sí:** cambiar id a `tetrominos` y título a `TETROMINÓS`. Pedido explícito; término geométrico genérico.
- **No:** nombre "Tetris". Marca registrada; la plataforma usa nombres propios.
- **No:** mantener `caida` / CAÍDA. Descartado por el usuario.
- **No:** redirección desde `/juegos/caida`. Precedente SPEC 05; 404 nativo.
- **Sí:** migración `delete` + `insert` en lugar de `update`. `scores.game_id` no tiene `on update cascade` (SPEC 07); `sort_order` único obliga a borrar antes de insertar.
- **Sí:** `short`, `long`, `cat`, `cover`, `color`, `sort_order` sin cambios.
- **Sí:** mecánicas idénticas al template, incluida la pieza tuerca y el sorteo uniforme de 8. Port fiel.
- **No:** solo 7 piezas estándar ni bolsa de 7.
- **Sí:** autorrepetición del SO para tecla mantenida. Fidelidad; **No:** DAS/ARR propio.
- **Sí:** engine TS con factory y `destroy()`, registrado por `id`. Patrón de SPEC 05.
- **Sí:** Paso 0 con registro `{ factory, controls }`. El texto de controles es metadata del juego; **No:** mapa de hints aparte en `game-player.tsx`.
- **Sí:** `lives`, `level` opcionales y `lines` opcional en `GameStats`. Este juego no tiene vidas; React solo usa `score`. **No:** solo `lives` opcional.
- **Sí:** tablero centrado (celda 27) + panel derecho en 800×600. Encaja en el CRT 4:3 con margen; **No:** tablero a la izquierda ni paneles a ambos lados.
- **Sí:** paleta neón de la plataforma con glow limitado; **No:** colores pastel originales.
- **Sí:** un solo canvas con NEXT dibujado en el panel. `game-canvas.tsx` monta un canvas; **No:** segundo `<canvas>`.
- **Sí:** ignorar `Space` hasta su primer `keyup` tras `start()`. Evita que la pulsación que inicia suelte la primera pieza.
- **Sí:** acotar score con `min(score, 9_999_999)`. Respeta el `CHECK` de `scores`; **No:** game over al tope.
- **Sí:** fuera toggle de tema, lista CONTROLS en panel y botón Reiniciar propio. La plataforma ya cubre estilo, controles y reinicio.
- **Sí:** leaderboard heredado de SPEC 07 sin cambios en `scores`.
- **Sí:** los criterios que usaban `/juegos/caida/jugar` como ejemplo de mock pasan a usar otro mock (`serpentina`).

## Riesgos

| Riesgo                                                          | Mitigación                                                                      |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Fugas de rAF/listeners en Strict Mode                           | `destroy()` idempotente; criterio "una pulsación = una celda".                  |
| `shadowBlur` caro con 200 celdas                                | Glow solo en pieza actual y borde; bloques fijados sin blur.                    |
| Cambiar la firma de `getEngine` rompe `actions.ts` o ASTEROIDS  | Paso 0 aislado con verificación de ASTEROIDS (jugar y guardar) antes de seguir. |
| Espacio del overlay de inicio dispara hard drop                 | Guarda de `Space` hasta `keyup`; criterio de aceptación.                        |
| `dt` limitado a 50 ms ralentiza la caída si el tab va a tirones | Aceptado; `dropInterval` mínimo 100 ms > 50 ms, la caída nunca se salta filas.  |
| Enlaces externos a `/juegos/caida`                              | Aceptado: sin usuarios reales; 404 nativo.                                      |

## Qué **no** entra en esta spec

- Toggle de tema, lista CONTROLS en panel, botón Reiniciar propio.
- Bolsa de 7, hold, DAS/ARR, SRS, T-spins, animación de líneas, sonido.
- Redirección de `/juegos/caida`, cambios en textos/cover de la entrada.
- Cambios en otros juegos, en `scores` o en `lib/scores.ts`.
- Controles táctiles, tests automatizados.

Cada uno, si llega, va en su propia spec.
