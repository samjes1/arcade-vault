# SPEC 05 — Juego real ASTEROIDS

> **Estado:** implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-06
> **Objetivo:** Hacer jugable `/juegos/asteroids/jugar` portando `references/templates/started-games/02-asteroids/game.js` a un engine TypeScript montado en el CRT, que conserva su canvas, controles y HUD propios y notifica a React para guardar la puntuación.

## Por qué existe esta spec

Es el primer juego real de la plataforma. Además del juego, fija el patrón que seguirán los siguientes (`03-tetris`, `04-arkanoid`): engine TS sin globals, registro por `id` y comunicación engine → React por callbacks. Los juegos sin engine registrado siguen con la arena falsa de SPEC 01.

## Alcance

**Dentro:**

- La entrada existente `rocas` de `lib/games.ts` se convierte en el juego real:
  - `id`: `rocas` → `asteroids`. URLs: `/juegos/asteroids` y `/juegos/asteroids/jugar`.
  - `title`: `ROCAS` → `ASTEROIDS`.
  - `short`, `long`, `cat`, `cover` (`cover-rocas`), `color`, `best`, `plays` sin cambios.
  - `/juegos/rocas` y `/juegos/rocas/jugar` pasan a responder 404 (sin redirección).
- Port de `game.js` a TypeScript en `lib/games/asteroids/`:
  - Clases `Bullet`, `Asteroid`, `Ship`, `Particle`, `PowerUp` con `update(dt)` / `draw(ctx)` y flag `dead`.
  - Sin variables globales ni `document.getElementById`; el `ctx` se pasa por parámetro.
  - Listeners `keydown`/`keyup` registrados en `start` y eliminados en `destroy`.
  - Loop `requestAnimationFrame` con `dt` limitado a 50 ms; se cancela en `destroy`.
- Mecánicas idénticas al original:
  - Puntos: grande 20, mediano 50, pequeño 100.
  - 3 vidas, invencibilidad 3 s con parpadeo al reaparecer, `deadTimer` entre vidas.
  - Niveles: nivel N genera `3 + N` asteroides grandes (nivel 1: 4); zona segura de 130 px al centro.
  - Power-up triple disparo (`3x`): mismas constantes `POWERUP_DROP_CHANCE`, `POWERUP_DURATION`, `POWERUP_TTL`, `TRIPLE_SPREAD` y misma lógica de aparición.
  - Física, velocidades, cooldown de disparo, wrapping toroidal y colisión con fudge `0.82` sin cambios.
- Estilo neón de la plataforma en el canvas (colores tomados de las variables CSS de `app/globals.css`, glow con `shadowBlur`):
  - Nave cyan, asteroides magenta, balas y power-up amarillo, partículas que heredan el color del objeto, llama del propulsor naranja.
  - Fondo transparente/negro para que se vean el scanline y viñeta del `.crt-screen`.
- HUD propio dibujado en el canvas, como `drawHUD` del original, en estilo neón: `SCORE`, iconos de nave por vida y nivel.
- Overlay `GAME OVER` + `PUNTAJE: N` dibujado en el canvas al perder la última vida (sin el texto "ESPACIO PARA REINICIAR": reiniciar es JUGAR DE NUEVO del modal).
- El engine notifica a React por callbacks: `onStats` (score, vidas, nivel) y `onGameOver` ~1 s después de dibujar `GAME OVER`.
- En juegos con engine, la barra React encima del CRT muestra solo Jugador y los botones PAUSA/REANUDAR, FIN y SALIR (sin Puntuación/Vidas/Nivel, para no duplicar el HUD del canvas).
- Canvas con resolución lógica 800×600, escalado por CSS al ancho del CRT manteniendo 4:3; backing store multiplicado por `devicePixelRatio` para nitidez.
- Pantalla de inicio en el CRT (overlay React): "PULSA ESPACIO PARA EMPEZAR". La partida arranca con Espacio o click en el canvas.
- Controles:
  - `←` `→` rotar, `↑` propulsar, `Espacio` disparar (como el original).
  - `P` o `Esc` alternan pausa; botón PAUSA/REANUDAR de la barra React hace lo mismo y muestra el overlay "EN PAUSA" existente.
  - `preventDefault` en flechas y Espacio mientras el juego está montado (sin scroll de página).
  - Pausa automática al ocultarse la pestaña (`visibilitychange`).
- Fin de partida:
  - Vidas = 0 o botón FIN → engine se detiene y se abre el modal "FIN DEL JUEGO" existente con el score real.
  - GUARDAR PUNTUACIÓN usa `saveScore` existente (`av_scores` en `localStorage`).
  - JUGAR DE NUEVO llama `restart()` del engine (score 0, vidas 3, nivel 1) y vuelve a la pantalla de inicio.
- Registro de engines `lib/games/registry.ts`: mapa `id → factory`. Solo `asteroids` registrado.
- `components/game-player.tsx`: si el juego tiene engine registrado, monta `components/game-canvas.tsx` en `.crt-screen`, oculta los stats de la barra React y recibe los callbacks; si no, mantiene arena falsa + ticker de SPEC 01 sin cambios.
- Bajo 840 px de ancho (o sin teclado detectable por `(pointer: coarse)`), el CRT de un juego real muestra el aviso "REQUIERE TECLADO" en lugar de la pantalla de inicio.

**Fuera de alcance (specs futuras):**

- Port de Tetris (`03-tetris`) y Arkanoid (`04-arkanoid`).
- Controles táctiles / móvil jugable.
- Sonido (el template no tiene).
- Guardar puntajes en Supabase, ranking real en Salón/Detalle, auth real.
- OVNIs (mencionados en el texto `long` de la entrada, no existen en el template).
- Cambios en `short`, `long`, cover o stats mock de la entrada en `lib/games.ts` (solo cambian `id` y `title`).
- Redirección de `/juegos/rocas` a `/juegos/asteroids`.
- Cambios en los otros 7 juegos mock.
- Tests automatizados.

## Modelo de datos

No hay claves de `localStorage` nuevas ni tablas. Se reutiliza `av_scores` de SPEC 01.

Contrato engine ↔ React (`lib/games/types.ts`):

```ts
export interface GameStats {
  score: number;
  lives: number;
  level: number;
}

export interface GameCallbacks {
  onStats: (s: GameStats) => void; // solo cuando cambia algún valor
  onGameOver: (s: GameStats) => void; // vidas = 0, ~1 s después de dibujar GAME OVER
}

export interface GameEngine {
  start(): void; // sale de la pantalla de inicio y arranca el loop
  pause(): void;
  resume(): void;
  end(): GameStats; // botón FIN: detiene y devuelve stats finales
  restart(): void; // reinicia estado; queda esperando start()
  destroy(): void; // cancela rAF y quita listeners
}

export type GameEngineFactory = (
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
) => GameEngine;
```

Registro (`lib/games/registry.ts`):

```ts
export const GAME_ENGINES: Partial<Record<string, GameEngineFactory>> = {
  asteroids: createAsteroidsGame,
};
export function getEngine(id: string): GameEngineFactory | undefined;
```

Estado interno del engine (no expuesto):

```ts
type Phase = "ready" | "playing" | "dead" | "paused" | "gameover";
```

Convenciones:

- Coordenadas lógicas 800×600, origen arriba-izquierda; velocidades en px/s.
- React guarda el último `GameStats` recibido (para el modal tras FIN); el HUD visible lo dibuja el canvas.
- `onStats` se emite también al hacer `restart()` con `{ score: 0, lives: 3, level: 1 }`.

Estructura de archivos resultante:

```
lib/games/types.ts
lib/games/registry.ts
lib/games/asteroids/index.ts      (createAsteroidsGame)
lib/games/asteroids/entities.ts   (Bullet, Asteroid, Ship, Particle, PowerUp)
lib/games/asteroids/constants.ts  (W, H, RADII, SPEEDS, POINTS, POWERUP_*, colores)
components/game-canvas.tsx        ("use client")
components/game-player.tsx        (modificado)
```

## Plan de implementación

1. En `lib/games.ts` cambiar `id` `rocas` → `asteroids` y `title` `ROCAS` → `ASTEROIDS`. Crear `lib/games/types.ts` y `lib/games/asteroids/constants.ts` con valores del original y paleta neón. Verificar: `npm run build` pasa.
2. Crear `lib/games/asteroids/entities.ts` portando las 5 clases con `draw(ctx)` y colores neón. Verificar: build y lint pasan.
3. Crear `lib/games/asteroids/index.ts` con `createAsteroidsGame` (input local, loop, fases, colisiones, niveles, power-up, callbacks, `destroy`). Verificar: build pasa.
4. Crear `lib/games/registry.ts` con `asteroids` registrado y `getEngine`. Verificar: build pasa.
5. Crear `components/game-canvas.tsx`: canvas 800×600 escalado con DPR, crea el engine en `useEffect`, lo destruye al desmontar, expone control (pausa/fin/restart) vía ref o props. Verificar: build pasa.
6. Modificar `components/game-player.tsx`: si `getEngine(game.id)` existe, montar `GameCanvas`, overlay de inicio, barra React solo con Jugador y botones, último `GameStats` desde `onStats`, PAUSA/FIN/JUGAR DE NUEVO conectados, modal desde `onGameOver`; si no, comportamiento SPEC 01 intacto. Verificar manualmente: `/juegos/asteroids/jugar` jugable; `/juegos/caida/jugar` igual que antes.
7. Añadir P/Esc, `preventDefault` de flechas/Espacio, pausa en `visibilitychange` y aviso "REQUIERE TECLADO". Verificar: cambiar de pestaña pausa; la página no hace scroll con flechas.
8. Revisar con `/frontend-design` el canvas neón dentro del CRT y overlays; `npm run lint` y `npm run build` finales.

## Criterios de aceptación

- [x] `npm run build` termina sin errores.
- [ ] `npm run lint` termina sin errores. _(Falla solo por errores previos en `references/templates/`; `lib/`, `components/` y `app/` sin errores.)_
- [x] La Biblioteca muestra la card ASTEROIDS (cover `cover-rocas`) y enlaza a `/juegos/asteroids`.
- [x] `/juegos/rocas` y `/juegos/rocas/jugar` responden 404.
- [x] `/juegos/asteroids/jugar` muestra un canvas dentro del CRT con overlay "PULSA ESPACIO PARA EMPEZAR" y sin errores en consola.
- [x] Pulsar Espacio o click en el canvas inicia la partida con 4 asteroides grandes y la nave en el centro.
- [x] `←` `→` rotan, `↑` propulsa, Espacio dispara; flechas y Espacio no hacen scroll de la página.
- [x] Destruir un asteroide grande suma 20, mediano 50, pequeño 100 en el HUD del canvas.
- [x] Un asteroide grande se parte en 2 medianos, un mediano en 2 pequeños, un pequeño desaparece.
- [x] Chocar con un asteroide resta un icono de vida en el HUD del canvas; la nave reaparece en el centro parpadeando y es invulnerable durante el parpadeo.
- [x] Limpiar todos los asteroides sube el nivel en el HUD del canvas y genera `3 + nivel` asteroides grandes.
- [x] El power-up `3x` aparece, se recoge y dispara 3 balas durante 5 s.
- [x] Los objetos que salen por un borde aparecen por el opuesto.
- [x] Nave, asteroides y balas se dibujan con colores neón y glow.
- [x] El canvas dibuja `SCORE`, iconos de vida y nivel; la barra React de `/juegos/asteroids/jugar` muestra solo Jugador y botones PAUSA/FIN/SALIR.
- [x] Al perder la última vida el canvas dibuja `GAME OVER` y `PUNTAJE: N`; pulsar Espacio en ese estado no reinicia.
- [x] El canvas se ve nítido (sin blur) en pantallas con `devicePixelRatio` 2 y mantiene proporción 4:3 al cambiar el ancho de la ventana.
- [x] PAUSA, `P` y `Esc` congelan el juego y muestran "EN PAUSA"; REANUDAR o la misma tecla lo reanudan.
- [x] Cambiar de pestaña pausa la partida.
- [x] ~1 s después de `GAME OVER` en el canvas se abre el modal "FIN DEL JUEGO" con la puntuación real.
- [x] El botón FIN a mitad de partida detiene el engine y abre el modal con la puntuación actual.
- [x] GUARDAR PUNTUACIÓN añade `{ game: "asteroids", score, name, at }` a `av_scores`.
- [x] JUGAR DE NUEVO deja el HUD del canvas en 0 / 3 vidas / nivel 1 y vuelve al overlay de inicio.
- [x] Salir de la página (SALIR o VOLVER AL VAULT) y volver no duplica listeners ni loops (una pulsación de Espacio = un disparo).
- [x] Bajo 840 px de ancho, `/juegos/asteroids/jugar` muestra "REQUIERE TECLADO" y no arranca el juego.
- [x] `/juegos/caida/jugar` (y los otros 6 mock) conservan arena falsa y ticker de SPEC 01.
- [x] No hay variables globales de juego ni listeners en `window` fuera del ciclo `start`/`destroy` del engine.

## Decisiones

- **Sí:** reutilizar la entrada `rocas` existente, renombrada a id `asteroids` y título `ASTEROIDS`. Ya describe el juego; pedido explícito de ruta `/juegos/asteroids/jugar`. Cambio tras primera versión del borrador (antes se mantenía `rocas`).
- **No:** entrada nueva. Dejaría un duplicado mock.
- **No:** ruta singular `/juego/asteroids/jugar`. Inconsistente con la carpeta `app/juegos/[id]` de los otros 7 juegos.
- **No:** redirección desde `/juegos/rocas`. App sin usuarios reales; 404 nativo suficiente.
- **Sí:** mantener la clase `cover-rocas`. Es CSS interno; renombrarla no aporta.
- **Sí:** engine TypeScript con factory y `destroy()`. Next monta/desmonta componentes; los globals y listeners del original se filtrarían entre navegaciones.
- **No:** copiar `game.js` casi literal. Sin tipos y con fugas de listeners.
- **Sí:** el juego conserva canvas, controles y HUD propios, y notifica a React por callbacks. Pedido explícito; React solo maneja guardar puntaje (`saveScore`) y controles de plataforma. Cambio tras primera versión del borrador (antes HUD solo en React).
- **Sí:** `GAME OVER` en canvas + modal React ~1 s después. Mantiene la sensación del original y permite guardar.
- **No:** reiniciar con Espacio en `GAME OVER`. Saltaría el modal de guardado.
- **No:** mostrar Puntuación/Vidas/Nivel también en la barra React. Duplicaría el HUD del canvas.
- **No:** HUD solo en React (versión inicial del borrador).
- **Sí:** registro por `id` (`lib/games/registry.ts`). Tetris y Arkanoid solo se registran; `lib/games.ts` no cambia.
- **No:** flag `playable` en `Game`. Mezcla datos de catálogo con código de engine.
- **Sí:** estilo neón (cyan/magenta/amarillo + glow). Encaja con el CRT; mecánicas intactas.
- **No:** vectores blancos originales.
- **Sí:** 800×600 lógico escalado por CSS con DPR. La lógica del original no cambia y se adapta al ancho.
- **Sí:** pantalla "PULSA ESPACIO". Asegura foco de teclado y evita perder vida antes de estar listo.
- **Sí:** P/Esc + pausa automática al cambiar de pestaña. Evita morir con la pestaña oculta.
- **Sí:** mecánicas idénticas, incluido power-up `3x`. Port fiel; sin sonido porque el template no tiene.
- **No:** OVNIs. Solo los menciona el texto mock; no existen en el template.
- **Sí:** puntajes solo en `av_scores` local. Supabase y ranking real van en spec propia.
- **No:** controles táctiles. Spec propia; en móvil se avisa "REQUIERE TECLADO".
- **Sí:** `export const instant = false` en `app/juegos/[id]/jugar/page.tsx`. Cambio durante la implementación: Next 16 marcaba en consola `params` fuera de `<Suspense>`; con `<Suspense>` el `notFound()` podría responder 200 en vez de 404.
- **Sí:** el engine suelta las teclas en `window.blur`. Cambio durante la implementación: evita teclas "pegadas" al perder el foco.
- **Sí:** el botón FIN también dibuja `GAME OVER` en el canvas (sin emitir `onGameOver`). Cambio durante la implementación.
- **Sí:** el overlay de pausa del juego real indica "PULSA P, ESC O REANUDAR PARA CONTINUAR". Cambio durante la revisión visual.

## Riesgos

| Riesgo                                                             | Mitigación                                                                                              |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Fugas de rAF/listeners al navegar o en Strict Mode (doble montaje) | `destroy()` idempotente llamado en el cleanup de `useEffect`; criterio de "una pulsación = un disparo". |
| `shadowBlur` caro en canvas y baja de FPS                          | Glow limitado a trazos principales; partículas sin blur si baja el rendimiento.                         |
| Teclas capturadas cuando el foco está en el input del modal        | Engine ignora input en fase `gameover`/`paused`; `preventDefault` solo si el foco no es un `input`.     |
| Re-renders de React en cada frame                                  | `onStats` solo emite cuando cambia un valor, no por frame.                                              |
| Leaderboard mock de Detalle/Salón cambia (semilla usa `id.length`) | Aceptado: son datos mock; criterio de SPEC 01 de determinismo sigue cumpliéndose.                       |
| Canvas usado en SSR                                                | `game-canvas.tsx` es `"use client"` y crea el engine solo en `useEffect`.                               |

## Qué **no** entra en esta spec

- Tetris, Arkanoid u otros juegos reales.
- Controles táctiles, sonido, OVNIs.
- Supabase, ranking real, auth real.
- Cambios en datos mock de `lib/games.ts`.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
