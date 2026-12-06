# SPEC 02 — Home: landing page de Arcade Vault

> **Estado:** implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-05
> **Objetivo:** Crear la landing Home en `/` portando `references/templates/home-about/home.jsx` y mover la Biblioteca actual a `/biblioteca`.

## Por qué existe esta spec

Hoy `/` es la Biblioteca. El nuevo template `home-about` define una landing como primera pantalla del sitio. Esto obliga a mover la Biblioteca de ruta y a revisar todos los links que hoy apuntan a `/`. La página About/Contacto del mismo template queda para otra spec.

## Alcance

**Dentro:**

- Nueva ruta `/` → Home, con las 7 secciones de `home.jsx` en este orden:
  1. Hero: siluetas pixel flotantes (8 SVG), eyebrow "▸ INSERTA UNA MONEDA_", título en 3 líneas "EL ARCADE / CLÁSICO ESTÁ / DE VUELTA", subtítulo, CTAs "▶ EXPLORAR JUEGOS" y "✦ CREAR CUENTA", indicador "DESLIZA ▼".
  2. `// 01` "¿POR QUÉ ARCADE VAULT?": 4 feature cards con icono pixel (GAMEPAD, FREE, TROPHY, ROCKET).
  3. `// 02` "JUEGOS DISPONIBLES AHORA": rail de 6 mini cards (`GAMES.slice(0, 6)`) + botón "VER TODOS LOS JUEGOS →".
  4. Stats: 3 bloques ("8+ JUEGOS", "MILES DE PARTIDAS", "GLOBAL RANKING").
  5. `// 03` "ACTIVIDAD EN VIVO": "▸ ÚLTIMAS PUNTUACIONES" (7 filas) y "▸ TOP JUGADORES · HOY" (5 filas con barra) + link "VER SALÓN →".
  6. `// 04` "PRECIOS": tarjeta "JUGADOR VAULT $0 / SIEMPRE" con lista, botón "EMPEZAR GRATIS →", sello "FREE PLAY", y 3 FAQ.
  7. CTA final "¿LISTO PARA JUGAR?" + botón "INSERTAR MONEDA →".
- Textos adaptados donde el template no encaja con el proyecto:
  - Feature "JUEGOS CLÁSICOS": "Bloque Buster, Caída, Serpentina y muchos más. Los mejores arcades reinventados en un solo lugar." (sin marcas ajenas).
  - Stat "12+" → "8+" (hay 8 juegos en `GAMES`).
  - El resto de textos, idénticos al template.
- Destinos de los botones de Home:
  - EXPLORAR JUEGOS, VER TODOS LOS JUEGOS, INSERTAR MONEDA → `/biblioteca`.
  - CREAR CUENTA, EMPEZAR GRATIS → `/auth`.
  - Mini card → `/juegos/[id]`.
  - VER SALÓN → `/salon`.
- Los CTAs de cuenta se muestran siempre, haya sesión o no (como el template).
- Scroll-reveal: secciones con clase `.reveal` reciben `.in` al entrar en viewport (IntersectionObserver, threshold 0.12, se desobserva tras aparecer).
- `prefers-reduced-motion: reduce`: `.reveal` visible sin transición; siluetas, `pulse`, `blink` y flecha de "DESLIZA" sin animación.
- Biblioteca movida a `/biblioteca`: el hero actual (`av-hero` "ARCADE VAULT") + `<Library />` pasan tal cual de `app/page.tsx` a `app/biblioteca/page.tsx`.
- Nav (desktop y panel móvil):
  - Nuevo link "Inicio" → `/`, primero en la lista.
  - "Biblioteca" → `/biblioteca`.
  - Activo: Inicio solo en `/`; Biblioteca en `/biblioteca` y `/juegos/*`; Salón en `/salon`.
  - Logo sigue llevando a `/`.
- Links existentes que cambian:
  - "VOLVER AL VAULT" en `app/juegos/[id]/page.tsx` y `components/game-player.tsx` → `/biblioteca`.
  - "VOLVER A LA BIBLIOTECA" en `components/hall-of-fame.tsx` → `/biblioteca`.
  - Redirect tras login e invitado en `components/auth-form.tsx` se queda en `/` (ahora Home).
- CSS de Home portado al final de `app/globals.css`: bloques `/* ===== HOME PAGE ===== */`, `/* ===== ACTIVITY ... ===== */` y `/* ===== PRICING ===== */` de `references/templates/home-about/styles.css`, más reglas de reduced-motion.

**Fuera de alcance (specs futuras):**

- Página About / Contacto (`about.jsx`) y link "Acerca de" en el Nav.
- Datos reales en "ACTIVIDAD EN VIVO" (`seededScores`, `av_scores` o backend).
- Ticker animado / auto-actualizado de puntuaciones.
- Cambiar CTAs según sesión del usuario.
- Contadores reales en Stats.
- Gamepad, temas y demás bloques de `styles.css` ajenos a Home.
- Metadata/SEO específica por página.
- Redirect de URLs antiguas (no hay usuarios con `/` marcado como Biblioteca).
- Tests automatizados.

## Modelo de datos

No hay estado nuevo ni claves de `localStorage`. Se añaden constantes mock tipadas en `lib/home-data.ts`:

```ts
import type { AccentColor } from "@/lib/games";

export interface Feature {
  icon: "GAMEPAD" | "FREE" | "TROPHY" | "ROCKET";
  title: string;
  desc: string;
  color: AccentColor;
}

export interface Stat { n: string; u: string; s: string }

export interface RecentScore {
  player: string;   // "NEONFOX"
  game: string;     // "Caída"
  score: number;
  ago: string;      // "hace 2 min"
  color: AccentColor;
}

export interface TopPlayer { rank: number; player: string; score: number }

export interface Faq { q: string; a: string }

export const FEATURES: Feature[];          // 4
export const STATS: Stat[];                // 3
export const RECENT_SCORES: RecentScore[]; // 7, valores del template
export const TOP_PLAYERS: TopPlayer[];     // 5, valores del template
export const PRICING_PERKS: string[];      // 6
export const FAQS: Faq[];                  // 3
```

Convenciones:

- Números con `toLocaleString("es-ES")`, como SPEC 01.
- Ancho de barra de top jugadores: `100 - i * 16` %, como el template.
- Reutiliza `GAMES` y `Game` de `lib/games.ts` para el rail.

## Plan de implementación

1. Mover Biblioteca: crear `app/biblioteca/page.tsx` con el contenido actual de `app/page.tsx`; dejar `app/page.tsx` como placeholder mínimo "HOME". Actualizar Nav ("Inicio" + "Biblioteca" → `/biblioteca`, lógica de activo) y los 3 links "VOLVER…" → `/biblioteca`. Verificar: `/biblioteca` filtra igual que antes; Nav marca activo correcto en `/`, `/biblioteca`, `/juegos/caida`.
2. Portar CSS de Home (HOME PAGE, ACTIVITY, PRICING) al final de `app/globals.css`, más bloque `@media (prefers-reduced-motion: reduce)`. Verificar: `npm run build` pasa; resto de pantallas sin cambios visuales.
3. Crear `lib/home-data.ts` con tipos y constantes (textos adaptados). Verificar: `npm run build` pasa.
4. Crear `components/home-silhouettes.tsx` (8 SVG decorativos, `aria-hidden`) y `components/feature-icon.tsx` (4 iconos). Ambos server components. Implementar sección Hero en `app/page.tsx` con `next/link` en CTAs. Verificar: hero visible, siluetas animadas, CTAs navegan.
5. Crear `components/reveal-observer.tsx` (`"use client"`, `useEffect` con IntersectionObserver sobre `.reveal`, render `null`) y montarlo en Home. Añadir secciones `// 01` y `// 02` con `components/mini-card.tsx` (`Link` a `/juegos/[id]`). Verificar: secciones aparecen al hacer scroll; mini card lleva al detalle.
6. Añadir Stats y `// 03` Actividad en vivo. Verificar: 7 filas de puntuaciones, 5 de top con top 1-3 destacados; VER SALÓN → `/salon`.
7. Añadir `// 04` Precios y CTA final. Verificar: EMPEZAR GRATIS → `/auth`; INSERTAR MONEDA → `/biblioteca`.
8. Revisar con `/frontend-design` la paridad visual contra el template (desktop y < 840px), ajustar detalles y pasar `npm run lint`.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores de tipos ni de prerender.
- [ ] `npm run lint` termina sin errores.
- [ ] Abrir `/` muestra la Home (hero "EL ARCADE CLÁSICO ESTÁ DE VUELTA"), no la Biblioteca.
- [ ] `/biblioteca` muestra el hero "ARCADE VAULT" y las 8 cards; la búsqueda y los chips funcionan como en SPEC 01.
- [ ] `/`, `/biblioteca`, `/juegos/caida`, `/salon`, `/auth` renderizan sin errores en consola (incluida hidratación).
- [ ] Home contiene las 7 secciones en el orden del alcance.
- [ ] El texto de Home no contiene "Arkanoid", "Tetris" ni "Snake", y el stat de juegos dice "8+".
- [ ] El rail muestra exactamente 6 mini cards; click en una navega a `/juegos/[id]` del juego correcto.
- [ ] EXPLORAR JUEGOS, VER TODOS LOS JUEGOS e INSERTAR MONEDA navegan a `/biblioteca`.
- [ ] CREAR CUENTA y EMPEZAR GRATIS navegan a `/auth`; VER SALÓN navega a `/salon`.
- [ ] CREAR CUENTA se ve igual con y sin sesión.
- [ ] Las secciones `.reveal` empiezan ocultas y aparecen al entrar en viewport.
- [ ] Con `prefers-reduced-motion: reduce` emulado, todas las secciones son visibles sin scroll-trigger y las siluetas no se mueven.
- [ ] Nav muestra "Inicio" y "Biblioteca" en desktop y en el panel móvil.
- [ ] "Inicio" activo solo en `/`; "Biblioteca" activo en `/biblioteca` y `/juegos/*`.
- [ ] "VOLVER AL VAULT" (Detalle y modal del Reproductor) y "VOLVER A LA BIBLIOTECA" (Salón) navegan a `/biblioteca`.
- [ ] Login con "neonfox" o JUGAR COMO INVITADO redirige a `/` (Home).
- [ ] Bajo 840px la Home no tiene scroll horizontal.

## Decisiones

- **Sí:** Home en `/`, Biblioteca en `/biblioteca`. La landing es la primera pantalla; el catálogo mantiene ruta propia y compartible.
- **No:** fusionar Biblioteca dentro de Home. Mezcla marketing con catálogo y alarga la landing.
- **Sí:** solo Home en esta spec. About/Contacto tiene formulario y lógica propia; va en su spec.
- **No:** link "Acerca de" deshabilitado en el Nav. Un link sin destino confunde.
- **Sí:** adaptar textos con marcas ajenas y el "12+". Evita marcas registradas y datos falsos.
- **Sí:** actividad en vivo como mock estático en `lib/home-data.ts`. Home queda estática/prerenderizable; datos reales llegan con backend.
- **No:** `seededScores` ni `av_scores` en Home. Añaden complejidad sin valor hasta tener puntajes reales.
- **Sí:** CTAs de cuenta siempre visibles. Home queda server component; sin riesgo de hidratación.
- **No:** CTAs condicionales con `useUser`. Convertiría la página en client por un detalle menor.
- **Sí:** `VOLVER AL VAULT` → `/biblioteca`. "Vault" es el catálogo; volver a la landing sería un salto raro.
- **Sí:** redirect de Auth a `/`. Igual que el template.
- **Sí:** `app/page.tsx` server component + `RevealObserver` client que solo añade clases. Minimiza JS cliente.
- **Sí:** CSS portado a `app/globals.css`, como SPEC 01. Mantiene una sola fuente de estilos.
- **No:** `app/home.css` aparte. Rompe la convención existente.
- **Sí:** respetar `prefers-reduced-motion`. La Home es muy animada; coste mínimo.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Contenido `.reveal` invisible si JS falla o el observer no corre | Reduced-motion lo muestra siempre; el observer corre en `useEffect` al montar la página. |
| Clases de `styles.css` nuevo chocan con las ya portadas en `globals.css` (`.btn`, `.kicker`, etc.) | Portar solo los bloques HOME/ACTIVITY/PRICING; comparar selectores repetidos antes de pegar. |
| Links olvidados apuntando a `/` esperando la Biblioteca | Paso 1 lista los 3 links; criterio de aceptación verifica cada uno. |
| Navegación client-side no re-dispara el observer al volver a Home | El componente se monta de nuevo en cada visita a `/`; verificar en paso 5 ida y vuelta. |

## Qué **no** entra en esta spec

- About / Contacto y link "Acerca de".
- Datos reales o animados en Actividad en vivo y Stats.
- CTAs según sesión.
- Gamepad, temas y bloques CSS ajenos a Home.
- Metadata por página y redirects de URLs antiguas.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
