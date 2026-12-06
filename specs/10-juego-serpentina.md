# SPEC 10 — Juego real SERPENTINA

> **Estado:** implementado
> **Depende de:** SPEC 05, SPEC 06, SPEC 07
> **Fecha:** 2026-12-06
> **Objetivo:** Hacer jugable `/juegos/serpentina/jugar` implementando desde cero un engine TypeScript de serpiente en rejilla montado en el CRT, registrado en el catálogo `games` (entrada nueva) y con puntajes guardados en el leaderboard existente.

## Por qué existe esta spec

Es el cuarto juego real y el primero sin template de código: las mecánicas se definen aquí en lugar de portarse. Reutiliza el patrón de SPEC 05 (engine + registro + callbacks), la plataforma generalizada en SPEC 08 (`GameEntry { factory, controls }`, `GameStats` con opcionales) y no necesita assets (SPEC 09). Al estar en `games` y en el registro, hereda guardado y ranking de SPEC 07 sin cambios en `scores`.

## Alcance

**Dentro:**

- Catálogo:
  - Nueva: entrada `serpentina` con `title` `SERPENTINA`, `short` y `long` del mock eliminado en `e1649c4`, `cat` `ARCADE`, `color` `green`, `cover` `cover-snake` (ya existe en `app/globals.css`), `sort_order` `4`.
  - Migración `supabase/migrations/YYYYMMDDHHMMSS_serpentina_game.sql` con el `insert`, aplicada al remoto.
  - `FALLBACK_GAMES` en `lib/games.ts` añade la misma entrada al final (tras `bloque-buster`).
- Engine en `lib/games/serpentina/`:
  - Lógica de rejilla pura en `entities.ts`: avance de un paso, colisión, crecimiento, aparición de fruta; dibujo con `ctx` por parámetro.
  - Sin variables globales ni `document.getElementById`; todo el estado en el closure de `createSerpentinaGame`.
  - Listeners `keydown`/`blur` en `window`, registrados en `start` y eliminados en `destroy`; `blur` vacía la cola de giros.
  - Loop `requestAnimationFrame` con `dt` limitado a 50 ms y acumulador de pasos fijos; se cancela en `destroy` (idempotente).
- Mecánicas:
  - Tablero de `32×22` celdas de `24` px (`768×528`), origen `(16, 56)` en el lienzo lógico.
  - Serpiente inicial de 3 segmentos en las celdas `(14,11)`, `(13,11)`, `(12,11)` (cabeza primero), dirección derecha; quieta en `ready`, empieza a moverse al llamar `start()`.
  - Avance por pasos discretos: velocidad `8` pasos/s en nivel 1, `+1` paso/s por nivel, tope `20` pasos/s (`min(8 + nivel − 1, 20)`).
  - Nivel = `1 + floor(frutasComidas / 5)`.
  - Comer fruta (cabeza entra en su celda): `+10` puntos, la serpiente crece 1 segmento (la cola no avanza ese paso) y aparece una fruta nueva en una celda libre aleatoria uniforme.
  - Tipo de fruta aleatorio entre 6 (`apple`, `cherry`, `lemon`, `orange`, `grape`, `blueberry`); solo cambia el dibujo, todas valen lo mismo.
  - Muerte: la cabeza sale del tablero (muro) o entra en una celda ocupada por el cuerpo; la celda de la cola cuenta como libre si la cola avanza en ese paso (no hay crecimiento). Una sola vida.
  - Victoria: la serpiente ocupa las 704 celdas → fase `win`, mismo flujo que game over con texto `¡COMPLETADO!`.
  - Cola de giros de hasta 2 entradas: cada paso consume una; un giro de 180° o igual a la dirección previa (respecto al último giro encolado) se descarta.
  - Puntaje máximo posible 7 010 (701 frutas × 10), bajo el tope 9 999 999: sin acotado extra.
- Presentación:
  - Resolución lógica 800×600 (ya 4:3) dentro del CRT; escalado según `canvas.width` y DPR (lo gestiona `components/game-canvas.tsx`).
  - Franja HUD de 56 px arriba: `SCORE N` a la izquierda y `NIVEL N` a la derecha; fuente `--pixel` (fallback `monospace`).
  - Tablero con borde `--green` y rejilla tenue `--line-2`; fondo transparente para ver scanline y viñeta de `.crt-screen`.
  - Serpiente: segmentos `fillRect` con 2 px de margen interior en `--green`; cabeza más clara con dos ojos orientados a la dirección.
  - Frutas vectoriales neón (círculos/formas simples con `arc`/`fillRect`): `apple` `#ff3355` con hoja `--green`, `cherry` par de círculos `--magenta`, `lemon` óvalo `--yellow`, `orange` círculo `--bronze`, `grape` racimo `#ff6ec7`, `blueberry` círculo `--cyan`.
  - Glow con `shadowBlur` solo en cabeza y fruta; cuerpo sin blur. `shadowBlur` vuelve a 0 tras dibujar.
  - Al morir, la serpiente se dibuja en `--ink-faint`.
  - Overlay `GAME OVER` (o `¡COMPLETADO!`) + `PUNTAJE: N` en el canvas (sin texto de reinicio propio).
- Controles:
  - `↑ ↓ ← →` y `W A S D` giran la serpiente; sin ratón.
  - `controls` del registro: `"← ↑ → ↓ / WASD GIRAR"`.
  - Input ignorado en fases `ready`, `paused`, `gameover` y `win`.
  - `P`/`Esc`, botón PAUSA/REANUDAR, pausa en `visibilitychange`, `preventDefault` de teclas de juego y "REQUIERE TECLADO" bajo 840 px: los da `components/game-player.tsx` (SPEC 05), el engine no los duplica. `GAME_KEYS` ya incluye las 4 flechas; WASD no hace scroll y no se añade.
- Callbacks: `onStats` (`{ score, level }`) solo al cambiar y en `restart()` con `{ score: 0, level: 1 }`; `onGameOver` ~1 s (`GAME_OVER_DELAY`) después de dibujar `GAME OVER` o `¡COMPLETADO!`, una sola vez; `end()` (botón FIN) dibuja `GAME OVER` sin emitir `onGameOver`.
- Puntajes y ranking (heredados de SPEC 07, sin código nuevo):
  - GUARDAR PUNTUACIÓN del modal llama la Server Action `saveScore` existente con `gameId: "serpentina"`.
  - Detalle `/juegos/serpentina`, Salón y card muestran ranking/`best` reales vía `lib/scores.ts`.
- Registro: `serpentina` añadido a `lib/games/registry.ts` con su `controls`.

**Fuera de alcance (specs futuras):**

- `references/snake-assets/` (`fruits.png`, `sprites.js`): no se copia a `public/` ni se usa.
- Sprites de fruta (propios), frutas con puntos distintos o especiales.
- Bordes atravesables (wrap), obstáculos, modos de juego.
- Sonido y música.
- Vidas múltiples.
- Controles táctiles / móvil jugable.
- Cambios en otros juegos del catálogo.
- Cambios en `scores`, vistas, `lib/scores.ts` o la Server Action.
- Tests automatizados.

## Modelo de datos

Sin tablas ni claves de `localStorage` nuevas. Se reutiliza el contrato `GameEngine` de `lib/games/types.ts` y el registro `GameEntry` de SPEC 08 sin cambios.

Registro (`lib/games/registry.ts`, entrada nueva):

```ts
serpentina: {
  factory: createSerpentinaGame,
  controls: "← ↑ → ↓ / WASD GIRAR",
},
```

Fila de `games`:

```sql
insert into public.games (id, title, short, long, cat, cover, color, sort_order) values
  ('serpentina', 'SERPENTINA', 'Crece sin morder tu propia cola.',
   'Una serpiente de luz recorre la grilla buscando núcleos magenta. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.',
   'ARCADE', 'cover-snake', 'green', 4);
```

Estado interno del engine (no expuesto):

```ts
type Phase = "ready" | "playing" | "paused" | "gameover" | "win";
type Dir = "up" | "down" | "left" | "right";
type FruitType =
  "apple" | "cherry" | "lemon" | "orange" | "grape" | "blueberry";
interface Cell {
  col: number;
  row: number;
}
interface Fruit extends Cell {
  type: FruitType;
}
// snake: Cell[] (cabeza en [0]); dir: Dir; turnQueue: Dir[] (máx. 2)
// fruitsEaten, score, level; stepAcc (s acumulados hacia el siguiente paso)
```

Convenciones:

- Coordenadas lógicas 800×600, origen arriba-izquierda; posiciones de juego en celdas (`col` 0–31, `row` 0–21); celda → px: `(16 + col × 24, 56 + row × 24)`.
- Velocidad en pasos/s; intervalo de paso `1 / velocidad` s.
- `GameStats` emitido: `{ score, level }`.

Estructura de archivos resultante:

```
supabase/migrations/YYYYMMDDHHMMSS_serpentina_game.sql
lib/supabase/database.types.ts        (regenerado si cambia)
lib/games.ts                          (FALLBACK_GAMES)
lib/games/serpentina/index.ts         (createSerpentinaGame)
lib/games/serpentina/entities.ts      (paso, colisión, spawn de fruta, dibujo de tablero/serpiente/frutas)
lib/games/serpentina/constants.ts     (rejilla, velocidades, puntos, COLORS, FRUIT_TYPES)
lib/games/registry.ts                 (modificado)
```

## Plan de implementación

1. Migración del catálogo (`insert serpentina`) + `FALLBACK_GAMES`. Aplicar con MCP `apply_migration` (renombrar archivo local a la versión remota) y `npm run db:types`. Verificar: `execute_sql` muestra `serpentina` con `sort_order` 4; Biblioteca muestra la card SERPENTINA; `/juegos/serpentina/jugar` muestra aún la arena falsa.
2. `lib/games/serpentina/constants.ts` con rejilla, velocidades, puntos y paleta neón. Verificar: build pasa.
3. `lib/games/serpentina/entities.ts` con lógica de paso/colisión/spawn y funciones de dibujo. Verificar: build y lint pasan.
4. `lib/games/serpentina/index.ts` con `createSerpentinaGame` (input y cola de giros, loop con acumulador, fases, crecimiento, niveles, victoria, HUD, overlays, callbacks, `destroy`). Verificar: build pasa.
5. Registrar `serpentina` en `lib/games/registry.ts`. Verificar manualmente: `/juegos/serpentina/jugar` jugable de inicio a GAME OVER.
6. Guardar puntaje y comprobar ranking en Detalle y Salón.
7. Revisión visual con `/frontend-design`; `npm run lint` y `npm run build` finales.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores.
- [ ] `npm run lint` sin errores nuevos en `lib/`, `components/`, `app/`.
- [ ] La fila `serpentina` existe en `public.games` (remoto) con `sort_order` 4 y en `FALLBACK_GAMES`.
- [ ] Biblioteca muestra la card SERPENTINA (cover `cover-snake`, categoría ARCADE, color green) y enlaza a `/juegos/serpentina`.
- [ ] `/juegos/serpentina/jugar` muestra el canvas en el CRT con overlay "PULSA ESPACIO PARA EMPEZAR" y el texto "← ↑ → ↓ / WASD GIRAR", sin errores en consola.
- [ ] Los demás juegos siguen mostrando sus textos de controles.
- [ ] Antes de empezar se ve la serpiente de 3 segmentos quieta en el centro mirando a la derecha y una fruta; pulsar flechas no la mueve.
- [ ] Espacio o click en el canvas inicia la partida y la serpiente avanza hacia la derecha a 8 pasos/s.
- [ ] Flechas y WASD giran la serpiente; el giro de 180° se ignora.
- [ ] Pulsar dos giros rápidos dentro del mismo paso (p.ej. `↑` y `←` yendo a la derecha) los aplica en pasos consecutivos sin que la serpiente muera.
- [ ] Comer una fruta suma exactamente 10 puntos, alarga la serpiente 1 segmento y hace aparecer otra fruta en una celda libre.
- [ ] Las frutas varían entre los 6 tipos y se dibujan como formas vectoriales neón.
- [ ] Tras 5 frutas el HUD muestra NIVEL 2 y la serpiente va visiblemente más rápida (9 pasos/s); la velocidad no supera 20 pasos/s.
- [ ] Chocar con el borde del tablero termina la partida.
- [ ] Morder el propio cuerpo termina la partida; moverse a la celda que la cola deja libre en ese paso no.
- [ ] Al perder, la serpiente pasa a gris, el canvas dibuja `GAME OVER` + `PUNTAJE: N` y ~1 s después se abre el modal con la puntuación real; Espacio no reinicia.
- [ ] El HUD del canvas muestra SCORE y NIVEL en la franja superior sin solaparse con el tablero; la barra React solo Jugador y PAUSA/FIN/SALIR.
- [ ] Glow solo en cabeza y fruta.
- [ ] El canvas se ve nítido con DPR 2 y mantiene 4:3 al redimensionar.
- [ ] PAUSA, `P` y `Esc` congelan la serpiente y muestran "EN PAUSA"; los giros pulsados en pausa no se aplican al reanudar; cambiar de pestaña pausa.
- [ ] Las flechas no hacen scroll de la página.
- [ ] FIN a mitad de partida detiene el engine y abre el modal con la puntuación actual.
- [ ] GUARDAR PUNTUACIÓN crea una fila `{ game_id: "serpentina", name, score }` en `scores`.
- [ ] Tras guardar, el puntaje aparece en `/juegos/serpentina`, en el tab SERPENTINA de `/salon` y en el `best` de la card sin esperar expiración de caché.
- [ ] JUGAR DE NUEVO deja el HUD en SCORE 0 / NIVEL 1 con la serpiente inicial y vuelve al overlay de inicio.
- [ ] Salir y volver no duplica listeners ni loops (la serpiente avanza a la misma velocidad; un giro = un giro).
- [ ] Bajo 840 px se muestra "REQUIERE TECLADO" y el juego no arranca.
- [ ] ASTEROIDS, TETROMINÓS y BLOQUE BUSTER se comportan igual que antes.
- [ ] No hay globals de juego ni listeners en `window`/`document` fuera del ciclo `start`/`destroy`.
- [ ] `references/snake-assets/` no se importa ni se copia a `public/`.

## Decisiones

- **Sí:** entrada nueva `serpentina` / SERPENTINA con los textos, cover y color del mock eliminado en `e1649c4`. Ya describía este juego y `cover-snake` sigue en `app/globals.css`.
- **No:** id o título `snake`. La plataforma usa nombres propios en español (precedente TETROMINÓS, BLOQUE BUSTER).
- **Sí:** `sort_order` 4, al final del catálogo. No altera el orden existente.
- **Sí:** implementación desde cero, sin template. No hay código de referencia; las mecánicas quedan fijadas en esta spec.
- **Sí:** frutas vectoriales neón dibujadas en canvas. Coherente con los otros juegos; sin carga asíncrona de imágenes.
- **No:** `references/snake-assets/fruits.png`. Según `sprites.js`, es arte extraído del Snake de Google; no se distribuye arte de otro juego en la plataforma.
- **Sí:** todas las frutas +10; el tipo es solo visual. **No:** puntos por tipo ni escalados por velocidad.
- **Sí:** bordes como muro. **No:** wrap.
- **Sí:** rejilla 32×22 de 24 px con franja HUD de 56 px. **No:** 40×30 con HUD superpuesto (tapa el juego).
- **Sí:** velocidad 8 → 20 pasos/s, +1 por nivel cada 5 frutas. Da progresión sin hacerse injugable.
- **Sí:** flechas + WASD con cola de 2 giros. Permite giros en U rápidos sin morirse por perder entradas. **No:** ratón.
- **Sí:** una vida, stats `{ score, level }`. **No:** 3 vidas.
- **Sí:** victoria al llenar el tablero con `¡COMPLETADO!` (precedente BLOQUE BUSTER).
- **No:** sonido. No hay assets propios; spec futura si hace falta.
- **Sí:** sin acotado de score. El máximo alcanzable (7 010) está muy por debajo del `CHECK` de `scores`.
- **Sí:** sin Paso 0. La plataforma ya es genérica tras SPEC 08/09; WASD no necesita `preventDefault`.
- **Sí:** engine TS con factory y `destroy()`, registrado por `id`. Patrón de SPEC 05.
- **Sí:** leaderboard heredado de SPEC 07 sin cambios en `scores`.

## Riesgos

| Riesgo                                                        | Mitigación                                                                                      |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Fugas de rAF/listeners en Strict Mode                         | `destroy()` idempotente; criterio "misma velocidad al volver".                                  |
| `shadowBlur` caro con cientos de segmentos                    | Glow solo en cabeza y fruta.                                                                    |
| Pasos perdidos o dobles con `dt` variable                     | Acumulador: `while (stepAcc >= interval)` ejecuta tantos pasos como correspondan; `dt` ≤ 50 ms. |
| Giro inverso por dos teclas en el mismo paso (muerte injusta) | Validar cada giro contra el último encolado, no contra la dirección actual.                     |
| Spawn de fruta lento con tablero casi lleno                   | Elegir al azar entre la lista de celdas libres (máx. 704), no reintentar celdas aleatorias.     |
| Espacio del overlay de inicio interpretado como giro          | El engine no mapea Espacio; `game-player.tsx` ya lo usa solo para `start()`.                    |

## Qué **no** entra en esta spec

- Sprites (de Google o propios), frutas con puntos distintos, wrap, obstáculos, modos.
- Sonido, vidas múltiples.
- Cambios en otros juegos, en `scores` o en `lib/scores.ts`.
- Controles táctiles, tests automatizados.

Cada uno, si llega, va en su propia spec.
