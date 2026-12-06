# SPEC 09 — Juego real BLOQUE BUSTER

> **Estado:** implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-06
> **Objetivo:** Hacer jugable `/juegos/bloque-buster/jugar` portando `references/templates/started-games/04-arkanoid/game.js` a un engine TypeScript montado en el CRT, registrado en el catálogo `games` (entrada nueva) y con puntajes guardados en el leaderboard existente.

## Por qué existe esta spec

Es el tercer juego real y el primero con ratón y sonido, así que fija la convención de assets estáticos en `public/games/<id>/` y el patrón de listeners de ratón en el canvas. Reutiliza el patrón de SPEC 05 (engine + registro + callbacks) y la plataforma ya generalizada en SPEC 08 (`GameEntry { factory, controls }`, `GameStats` con opcionales). Al estar en `games` y en el registro, hereda guardado y ranking de SPEC 07 sin cambios en `scores`.

## Alcance

**Dentro:**

- Paso 0 — convención de assets (sin cambiar el comportamiento de ASTEROIDS ni TETROMINÓS):
  - Assets estáticos de juegos en `public/games/<id>/`, cargados por URL absoluta `/games/<id>/...`.
  - Audio creado en `start()` (primer gesto de usuario) y nunca a nivel de módulo; `destroy()` suelta las referencias.
  - Sin cambios en `components/game-player.tsx`, `lib/games/types.ts` ni `GAME_KEYS` (ya incluye `ArrowLeft`/`ArrowRight`; el juego no usa más teclas).
- Catálogo:
  - Nueva: entrada `bloque-buster` con `title` `BLOQUE BUSTER`, `short` y `long` del mock eliminado en `e1649c4`, `cat` `ARCADE`, `color` `cyan`, `cover` `cover-bricks` (ya existe en `app/globals.css`), `sort_order` `3`.
  - Migración `supabase/migrations/YYYYMMDDHHMMSS_bloque_buster_game.sql` con el `insert`, aplicada al remoto.
  - `FALLBACK_GAMES` en `lib/games.ts` añade la misma entrada al final (tras `asteroids`).
- Engine en `lib/games/bloque-buster/`:
  - Datos de niveles portados de `levels.js` a `levels.ts` (`LEVELS`, 5 niveles con `speed` y `blocks[]`).
  - Funciones portadas: `loadLevel`, `initBall`, `collideAABB`; dibujo vectorial con `ctx` por parámetro.
  - Sin variables globales ni `document.getElementById`; todo el estado en el closure de `createBloqueBusterGame`.
  - Listeners `keydown`/`keyup`/`blur` en `window` y `mousemove` en el **canvas**, registrados en `start` y eliminados en `destroy`; `blur` suelta teclas.
  - Loop `requestAnimationFrame` con `dt` limitado a 50 ms; se cancela en `destroy` (idempotente).
- Mecánicas idénticas al original:
  - Paddle `81×14` en `y = 560`, centrado al iniciar; `PADDLE_SPEED = 400` px/s con flechas; acotado a `[0, 800 − 81]`.
  - Pelota `16×16`; velocidad base `BASE_BALL_VX = 200`, `BASE_BALL_VY = −300` px/s multiplicada por `LEVELS[n].speed`.
  - La pelota sale desde encima del centro del paddle en cuanto empieza la partida (sin saque manual), igual tras perder vida y al cambiar de nivel.
  - Rebote en paredes izquierda, derecha y techo forzando el signo de `vx`/`vy` y recolocando la pelota dentro.
  - Rebote en paddle si `vy > 0`, hay solape horizontal y el borde inferior de la pelota está entre `paddle.y` y `paddle.y + 14 + 8`: recoloca encima y `vy = −|vy|` (`vx` no cambia).
  - Bloques `64×24`, rejilla 10×6 con origen `(80, 80)`; colisión AABB, máximo 1 bloque por frame (el de mayor solape): el bloque muere, `+10` puntos, explosión, y la pelota rebota por el lado de impacto (menor penetración en la dirección de avance), recolocada fuera del bloque y con el signo de `vx` o `vy` forzado.
  - 5 niveles de `levels.js`: parrilla completa ×1.00, pirámide ×1.10, ajedrez ×1.21, filas con huecos ×1.33, marco + cruz ×1.46.
  - Al romper el último bloque: nivel siguiente (bloques nuevos, explosiones limpias, pelota recolocada; paddle, score y vidas se mantienen).
  - 3 vidas; pelota con `y > 600` resta 1 vida y se recoloca; con 0 vidas, game over.
  - Victoria al vaciar el nivel 5: fase `win`, mismo flujo que game over pero con texto `¡COMPLETADO!`.
  - Puntaje máximo posible 2 080 (208 bloques × 10), bajo el tope 9 999 999: sin acotado extra.
- Presentación:
  - Resolución lógica 800×600 (ya 4:3) dentro del CRT; escalado según `canvas.width` y DPR (lo gestiona `components/game-canvas.tsx`).
  - Dibujo vectorial neón en lugar del spritesheet: bloques `fillRect` con borde interior más oscuro; paddle cyan; pelota blanca/`--ink`.
  - Colores de bloque: `red` `#ff3355`, `yellow` `#f5ff00` (`--yellow`), `cyan` `#00f5ff` (`--cyan`), `magenta` `#ff006e` (`--magenta`), `hotpink` `#ff6ec7`, `green` `#00ff88` (`--green`), `gray` `#c7d0e0` (`--silver`).
  - Explosión: 4 frames en `EXPLOSION_DURATION = 150` ms, rectángulo del color del bloque que se expande y se desvanece (frame = `min(floor(elapsed / 150 × 4), 3)`).
  - Glow con `shadowBlur` solo en paddle y pelota; bloques y explosiones sin blur. `shadowBlur` vuelve a 0 tras dibujar.
  - HUD como el original: `SCORE N` arriba-izquierda, `NIVEL N` arriba-centro, vidas como pelotitas 16×16 arriba-derecha; fuente `--pixel` (fallback `monospace`).
  - Fondo transparente para ver scanline y viñeta de `.crt-screen`.
  - Overlay `GAME OVER` (o `¡COMPLETADO!`) + `PUNTAJE: N` en el canvas (sin texto de reinicio propio).
- Controles:
  - `←` / `→` mueven el paddle; `mousemove` sobre el canvas centra el paddle en el cursor (coords lógicas con `getBoundingClientRect()` y factor `800 / rect.width`).
  - `controls` del registro: `"← → O RATÓN MOVER"`.
  - Input (teclas y ratón) ignorado en fases `ready`, `paused`, `gameover` y `win`.
  - `P`/`Esc`, botón PAUSA/REANUDAR, pausa en `visibilitychange`, `preventDefault` de teclas de juego y "REQUIERE TECLADO" bajo 840 px: los da `components/game-player.tsx` (SPEC 05), el engine no los duplica (se elimina el `P`/`Escape` propio del original).
- Sonido:
  - `ball-bounce.mp3` y `break-sound.mp3` copiados a `public/games/bloque-buster/sounds/`.
  - Rebote (pared, techo, paddle) reproduce `ball-bounce`; romper bloque reproduce `break-sound`; vía `cloneNode().play()` con el rechazo de la promesa capturado.
  - Sin sonido en `ready`, `paused`, `gameover` ni `win`; sin control de volumen ni mute.
- Callbacks: `onStats` (`{ score, lives, level }`) solo al cambiar y en `restart()` con `{ score: 0, lives: 3, level: 1 }`; `onGameOver` ~1 s (`GAME_OVER_DELAY`) después de dibujar `GAME OVER` o `¡COMPLETADO!`, una sola vez; `end()` (botón FIN) dibuja `GAME OVER` sin emitir `onGameOver`.
- Puntajes y ranking (heredados de SPEC 07, sin código nuevo):
  - GUARDAR PUNTUACIÓN del modal llama la Server Action `saveScore` existente con `gameId: "bloque-buster"`.
  - Detalle `/juegos/bloque-buster`, Salón y card muestran ranking/`best` reales vía `lib/scores.ts`.
- Registro: `bloque-buster` añadido a `lib/games/registry.ts` con su `controls`.

**Fuera de alcance (specs futuras):**

- Selector "Saltar al nivel 1–5" del overlay de pausa original (permitiría inflar puntajes).
- Spritesheet `spritesheet-breakout.png` y `spritesheet.js`.
- Ángulo de rebote según punto de impacto en el paddle, power-ups, bloques multi-golpe.
- Bucle de niveles tras el nivel 5.
- Mute, volumen o música.
- Controles táctiles / móvil jugable.
- Cambios en otros juegos del catálogo.
- Cambios en `scores`, vistas, `lib/scores.ts` o la Server Action.
- Tests automatizados.

## Modelo de datos

Sin tablas ni claves de `localStorage` nuevas. Se reutiliza el contrato `GameEngine` de `lib/games/types.ts` y el registro `GameEntry` de SPEC 08 sin cambios.

Registro (`lib/games/registry.ts`, entrada nueva):

```ts
"bloque-buster": {
  factory: createBloqueBusterGame,
  controls: "← → O RATÓN MOVER",
},
```

Fila de `games`:

```sql
insert into public.games (id, title, short, long, cat, cover, color, sort_order) values
  ('bloque-buster', 'BLOQUE BUSTER', 'Rebota la pelota y destruye muros de neón.',
   'Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cada nivel reorganiza la grilla en patrones imposibles. ¿Hasta dónde llegará tu racha?',
   'ARCADE', 'cover-bricks', 'cyan', 3);
```

Estado interno del engine (no expuesto):

```ts
type Phase = "ready" | "playing" | "paused" | "gameover" | "win";
type BlockColor =
  "gray" | "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green";
interface Level {
  speed: number;
  blocks: { col: number; row: number; color: BlockColor }[];
}
interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
  color: BlockColor;
  alive: boolean;
}
interface Explosion {
  x: number;
  y: number;
  w: number;
  h: number;
  color: BlockColor;
  elapsed: number;
} // elapsed en ms
// paddle { x, y: 560, w: 81, h: 14 }; ball { x, y, w: 16, h: 16, vx, vy }
```

Convenciones:

- Coordenadas lógicas 800×600, origen arriba-izquierda; velocidades en px/s.
- `currentLevel` 1-indexado sobre `LEVELS` (como el original).
- `GameStats` emitido: `{ score, lives, level }`.

Estructura de archivos resultante:

```
supabase/migrations/YYYYMMDDHHMMSS_bloque_buster_game.sql
lib/supabase/database.types.ts           (regenerado si cambia)
lib/games.ts                             (FALLBACK_GAMES)
lib/games/bloque-buster/index.ts         (createBloqueBusterGame)
lib/games/bloque-buster/entities.ts      (loadLevel, initBall, collideAABB, dibujo de bloques/paddle/pelota/explosión)
lib/games/bloque-buster/levels.ts        (LEVELS)
lib/games/bloque-buster/constants.ts     (dimensiones, velocidades, puntos, COLORS, BLOCK_COLORS, sonidos)
lib/games/registry.ts                    (modificado)
public/games/bloque-buster/sounds/ball-bounce.mp3
public/games/bloque-buster/sounds/break-sound.mp3
```

## Plan de implementación

0. Convención de assets: crear `public/games/bloque-buster/sounds/` con los dos mp3 copiados del template. Verificar: `/games/bloque-buster/sounds/ball-bounce.mp3` responde 200 en `npm run dev`; build pasa; ASTEROIDS y TETROMINÓS sin cambios.
1. Migración del catálogo (`insert bloque-buster`) + `FALLBACK_GAMES`. Aplicar con MCP `apply_migration` (renombrar archivo local a la versión remota) y `npm run db:types`. Verificar: `execute_sql` muestra `bloque-buster` con `sort_order` 3; Biblioteca muestra la card BLOQUE BUSTER; `/juegos/bloque-buster/jugar` muestra aún la arena falsa.
2. `lib/games/bloque-buster/constants.ts` y `levels.ts` con valores del original y paleta neón. Verificar: build pasa.
3. `lib/games/bloque-buster/entities.ts`. Verificar: build y lint pasan.
4. `lib/games/bloque-buster/index.ts` con `createBloqueBusterGame` (input teclado/ratón, loop, fases, rebotes, bloques, niveles, vidas, victoria, sonido, HUD, overlays, callbacks, `destroy`). Verificar: build pasa.
5. Registrar `bloque-buster` en `lib/games/registry.ts`. Verificar manualmente: `/juegos/bloque-buster/jugar` jugable de inicio a GAME OVER.
6. Guardar puntaje y comprobar ranking en Detalle y Salón.
7. Revisión visual con `/frontend-design`; `npm run lint` y `npm run build` finales.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` sin errores nuevos en `lib/`, `components/`, `app/`.
- [ ] La fila `bloque-buster` existe en `public.games` (remoto) con `sort_order` 3 y en `FALLBACK_GAMES`.
- [ ] Biblioteca muestra la card BLOQUE BUSTER (cover `cover-bricks`, categoría ARCADE, color cyan) y enlaza a `/juegos/bloque-buster`.
- [ ] `/juegos/bloque-buster/jugar` muestra el canvas en el CRT con overlay "PULSA ESPACIO PARA EMPEZAR" y el texto "← → O RATÓN MOVER", sin errores en consola.
- [ ] `/juegos/asteroids/jugar` y `/juegos/tetrominos/jugar` siguen mostrando sus textos de controles.
- [ ] Espacio o click en el canvas inicia la partida y la pelota sale hacia arriba-derecha desde el centro del paddle.
- [ ] Antes de empezar, mover el ratón o pulsar flechas no mueve el paddle.
- [ ] `←`/`→` mueven el paddle sin salir del canvas.
- [ ] Mover el ratón sobre el canvas centra el paddle en el cursor, también con el CRT redimensionado.
- [ ] La pelota rebota en paredes laterales, techo y paddle, y suena `ball-bounce` en cada rebote.
- [ ] El nivel 1 muestra la parrilla completa 10×6 con filas red/yellow/cyan/magenta/hotpink/green.
- [ ] Romper un bloque suma exactamente 10 puntos, hace rebotar la pelota, suena `break-sound` y dibuja una explosión de ~150 ms.
- [ ] Cada contacto de la pelota con bloques rompe un solo bloque, también en golpes laterales o en la junta entre dos bloques; la pelota no atraviesa la fila rompiendo vecinos.
- [ ] Vaciar el nivel 1 carga el nivel 2 (pirámide) con NIVEL 2 en el HUD y la pelota un 10 % más rápida; score y vidas se mantienen.
- [ ] Los niveles 3, 4 y 5 muestran ajedrez, filas con huecos y marco + cruz.
- [ ] Dejar caer la pelota resta 1 vida (una pelotita menos en el HUD) y la pelota vuelve a salir del paddle.
- [ ] Perder la tercera vida dibuja `GAME OVER` + `PUNTAJE: N` y ~1 s después se abre el modal con la puntuación real; Espacio no reinicia.
- [ ] Vaciar el nivel 5 dibuja `¡COMPLETADO!` + `PUNTAJE: N` y ~1 s después se abre el modal con la puntuación real.
- [ ] Bloques, paddle y pelota se dibujan en colores neón, con glow solo en paddle y pelota.
- [ ] El HUD del canvas muestra SCORE, NIVEL y vidas; la barra React solo Jugador y PAUSA/FIN/SALIR.
- [ ] El canvas se ve nítido con DPR 2 y mantiene 4:3 al redimensionar.
- [ ] PAUSA, `P` y `Esc` congelan pelota y paddle y muestran "EN PAUSA"; ni teclas ni ratón mueven el paddle en pausa; cambiar de pestaña pausa.
- [ ] En pausa y tras GAME OVER no suena ningún efecto.
- [ ] Las flechas no hacen scroll de la página.
- [ ] FIN a mitad de partida detiene el engine y abre el modal con la puntuación actual.
- [ ] GUARDAR PUNTUACIÓN crea una fila `{ game_id: "bloque-buster", name, score }` en `scores`.
- [ ] Tras guardar, el puntaje aparece en `/juegos/bloque-buster`, en el tab BLOQUE BUSTER de `/salon` y en el `best` de la card sin esperar expiración de caché.
- [ ] JUGAR DE NUEVO deja el HUD en SCORE 0 / NIVEL 1 / 3 vidas con el nivel 1 completo y vuelve al overlay de inicio.
- [ ] Salir y volver no duplica listeners, loops ni sonidos (un rebote = un sonido; `→` mueve a la misma velocidad).
- [ ] Bajo 840 px se muestra "REQUIERE TECLADO" y el juego no arranca.
- [ ] ASTEROIDS y TETROMINÓS se comportan igual que antes.
- [ ] No hay globals de juego ni listeners en `window`/`document`/canvas fuera del ciclo `start`/`destroy`; no se crea `Audio` antes de `start()`.

## Decisiones

- **Sí:** entrada nueva `bloque-buster` / BLOQUE BUSTER con los textos, cover y color del mock eliminado en `e1649c4`. Ya describía este juego y `cover-bricks` sigue en `app/globals.css`.
- **No:** id o título `arkanoid`. Marca registrada; la plataforma usa nombres propios (precedente TETROMINÓS).
- **Sí:** `sort_order` 3, al final del catálogo. No altera el orden de los juegos existentes.
- **Sí:** mecánicas idénticas al template (paddle 81 px, rebote sin ángulo, 1 bloque/frame, 5 niveles, 3 vidas, 10 pts). Port fiel.
- **No:** ángulo de rebote según impacto en el paddle. Cambia el original.
- **Sí:** corregir el rebote contra bloques respecto al original (bug reportado en la implementación). `vy = −vy` sin recolocar dejaba la pelota dentro del hueco y rompía los bloques vecinos en golpes laterales o en juntas; ahora un contacto = un bloque roto + rebote.
- **Sí:** victoria tras nivel 5 termina la partida con `¡COMPLETADO!` y modal. Fiel al estado `win`; permite guardar puntaje.
- **No:** bucle de niveles infinito.
- **No:** selector de nivel en pausa. La pausa la da `game-player.tsx` y saltar niveles inflaría el leaderboard.
- **Sí:** dibujo vectorial neón con explosión dibujada en 4 frames. Coherente con ASTEROIDS/TETROMINÓS; sin carga asíncrona de imágenes.
- **No:** spritesheet original.
- **Sí:** sonidos incluidos con convención `public/games/<id>/` (Paso 0). Primer juego con assets; deja patrón para los siguientes.
- **Sí:** `Audio` creado en `start()` y `play()` con rechazo capturado. Respeta la política de autoplay sin errores en consola.
- **No:** mute/volumen. No pedido; spec futura si hace falta.
- **Sí:** ratón + flechas, con `mousemove` en el canvas. Fiel; la scanline de `.crt-screen` tiene `pointer-events: none`.
- **Sí:** HUD como el original (SCORE izquierda, NIVEL centro, vidas derecha) sobre 800×600. **No:** barra HUD separada que desplace los bloques.
- **Sí:** sin acotado de score. El máximo alcanzable (2 080) está muy por debajo del `CHECK` de `scores`.
- **Sí:** sin cambios en `game-player.tsx`, `types.ts` ni `GAME_KEYS`. La plataforma ya es genérica tras SPEC 08.
- **Sí:** engine TS con factory y `destroy()`, registrado por `id`. Patrón de SPEC 05.
- **Sí:** leaderboard heredado de SPEC 07 sin cambios en `scores`.

## Riesgos

| Riesgo                                                        | Mitigación                                                                                 |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Fugas de rAF/listeners en Strict Mode                         | `destroy()` idempotente; criterio "un rebote = un sonido".                                 |
| `shadowBlur` caro                                             | Glow solo en paddle y pelota.                                                              |
| Autoplay de audio bloqueado o `play()` rechazado              | `Audio` creado en `start()` tras gesto; promesa de `play()` con `catch` silencioso.        |
| Túnel de la pelota con `dt` de 50 ms                          | A ×1.46 la pelota avanza ≤ 22 px por frame, menos que el alto de bloque (24) y paddle + 8. |
| `mousemove` con coordenadas mal escaladas por DPR/redimensión | Conversión con `getBoundingClientRect()` y `800 / rect.width`, no con `canvas.width`.      |
| Overlay React de inicio/pausa tapa el canvas y no llega ratón | Esperado: ratón solo cuenta en `playing`, cuando no hay overlay.                           |

## Qué **no** entra en esta spec

- Selector de nivel en pausa, spritesheet, bucle de niveles.
- Ángulo de rebote, power-ups, bloques multi-golpe, mute/volumen/música.
- Cambios en otros juegos, en `scores` o en `lib/scores.ts`.
- Controles táctiles, tests automatizados.

Cada uno, si llega, va en su propia spec.
