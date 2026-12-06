# SPEC 01 — MVP visual: pantallas de Arcade Vault

> **Estado:** implementado
> **Depende de:** —
> **Fecha:** 2026-12-05
> **Objetivo:** Portar a Next.js App Router las cinco pantallas de `references/templates/` (Biblioteca, Detalle, Reproductor, Auth, Salón de la Fama) con datos mock y la misma interactividad simulada, sin implementar ningún juego.

## Por qué existe esta spec

Los templates son un prototipo SPA (React UMD + Babel, ruteo por hash). Esta spec fija cómo traducirlo a la arquitectura real del proyecto (Next 16.5, `cacheComponents`, Tailwind v4) para que las features futuras (juegos reales, backend de puntajes, auth real) partan de rutas y componentes estables.

## Alcance

**Dentro:**

- Nombre de marca en la UI: **Arcade Vault** (no "The Arcade Bot").
- Rutas App Router reales:
  - `/` → Biblioteca.
  - `/juegos/[id]` → Detalle de juego.
  - `/juegos/[id]/jugar` → Reproductor (CRT con arena falsa).
  - `/salon` → Salón de la Fama.
  - `/auth` → Iniciar sesión / Crear cuenta.
- Nav sticky con links activos, contador de créditos, botón de sesión y panel móvil (hamburguesa).
- Footer `© 2026 ARCADE VAULT · HECHO CON PIXELES Y NEÓN · v2.6.0`.
- Datos mock portados de `data.jsx` a TypeScript (8 juegos, categorías, `seededScores`).
- Interactividad idéntica al template:
  - Biblioteca: búsqueda por nombre, chips de categoría, estado vacío "NO HAY RESULTADOS", tilt 3D de cards con el mouse.
  - Detalle: tags, stat strip, leaderboard top 10 generado con `seededScores`, botones JUGAR AHORA / VOLVER AL VAULT.
  - Reproductor: HUD (jugador, puntuación, vidas, nivel), puntuación que sube sola por intervalo, subida de nivel, PAUSA/REANUDAR con overlay, FIN abre modal "FIN DEL JUEGO", input de iniciales (mayúsculas, máx 10), GUARDAR PUNTUACIÓN con toast typewriter, JUGAR DE NUEVO, VOLVER AL VAULT, SALIR.
  - Auth: tabs INICIAR SESIÓN / CREAR CUENTA (campo correo solo en crear), submit hace login falso y redirige a `/`, JUGAR COMO INVITADO, botones sociales decorativos.
  - Salón: tabs por juego (estado local), podio 1-2-3, tabla de 12 filas con animación `rise`, fila "TU MEJOR MARCA" si hay usuario.
- Login falso persistido en `localStorage` (`av_user`); click en el botón de usuario en Nav cierra sesión.
- Puntajes guardados en `localStorage` (`av_scores`), solo escritura.
- `id` de juego inexistente en `/juegos/[id]` o `/juegos/[id]/jugar` → `notFound()`.
- Reutilizar las clases CSS ya portadas en `app/globals.css`; utilidades Tailwind solo para reemplazar los `style={{…}}` inline del template.

**Fuera de alcance (specs futuras):**

- Cualquier juego real (canvas, loop, controles, colisiones).
- Autenticación real, OAuth Google/GitHub, validación de formularios.
- Backend / base de datos de puntajes.
- Mostrar los puntajes de `av_scores` en Detalle o Salón.
- Sistema de créditos funcional (el contador "CRÉDITOS · 03" es decorativo).
- Menú desplegable de cuenta (el "▾" es decorativo; click = cerrar sesión, como el template).
- Página 404 personalizada (se usa la de Next por defecto).
- Tab del Salón en la URL (`?juego=`).
- Tests automatizados.

## Modelo de datos

`lib/games.ts`:

```ts
export type Category = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type AccentColor = "cyan" | "magenta" | "yellow" | "green";

export interface Game {
  id: string;          // slug, ej. "bloque-buster"
  title: string;
  short: string;
  long: string;
  cat: Category;
  cover: string;       // clase CSS: "cover-bricks", "cover-tetro", ...
  color: AccentColor;
  best: number;
  plays: string;       // "12.4K"
}

export interface ScoreRow {
  rank: number;
  name: string;
  score: number;
  date: string;        // "DD/MM/2026"
}

export const GAMES: Game[];                      // los 8 juegos de data.jsx, textos idénticos
export const CATS: ("TODOS" | Category)[];       // ["TODOS","ARCADE","PUZZLE","SHOOTER","VERSUS"]
export function getGame(id: string): Game | undefined;
export function seededScores(seed: number, count?: number): ScoreRow[]; // mismo algoritmo determinista
```

`components/user-provider.tsx`:

```ts
export interface User { name: string }          // máx 10 chars, mayúsculas

interface UserContextValue {
  user: User | null;
  login: (u: User | null) => void;               // escribe/borra av_user
  signOut: () => void;                           // borra av_user
  saveScore: (e: { game: string; score: number; name: string }) => void; // push a av_scores con `at: Date.now()`
}
export function useUser(): UserContextValue;
```

Claves `localStorage`:

- `av_user` → `User` serializado o ausente.
- `av_scores` → `Array<{ game: string; score: number; name: string; at: number }>`.

Convenciones:

- Números formateados con `toLocaleString("es-ES")`.
- Semillas de `seededScores` iguales al template: Detalle `id.length * 17 + 3` (10 filas), Salón `id.length * 23 + 7` (12 filas).
- `user` es `null` en el primer render y se hidrata desde `localStorage` en `useEffect` (evita mismatch SSR).

## Plan de implementación

1. Crear `lib/games.ts` con tipos, `GAMES`, `CATS`, `getGame`, `seededScores`. Verificar: `npm run build` pasa.
2. Crear `components/user-provider.tsx` (`"use client"`, Context + `useUser`) y envolver `{children}` en `app/layout.tsx`. Verificar: app arranca sin errores de hidratación.
3. Crear `components/nav.tsx` (`"use client"`, `next/link`, activo vía `usePathname`: Biblioteca activa en `/` y `/juegos/*`; panel móvil con backdrop) y `components/footer.tsx`. Montarlos en `app/layout.tsx` junto a `<main className="av-main">`. Verificar: nav visible en todas las rutas.
4. Crear `components/game-card.tsx` (`"use client"`, tilt con ref, click → `/juegos/[id]`) y `components/library.tsx` (`"use client"`, búsqueda + chips + estado vacío). Reemplazar `app/page.tsx` por hero + `<Library />`. Borrar contenido plantilla de create-next-app. Verificar: filtrar "ca" muestra solo CAÍDA; chip PUZZLE muestra solo CAÍDA.
5. Crear `app/juegos/[id]/page.tsx` (server component, `generateStaticParams` desde `GAMES`, `notFound()` si no existe) con cover, info, stat strip y leaderboard. Verificar: `/juegos/caida` renderiza; `/juegos/xyz` da 404.
6. Crear `components/game-player.tsx` (`"use client"`, HUD, ticker, pausa, modal fin, guardar puntaje vía `saveScore`) y `app/juegos/[id]/jugar/page.tsx` (server, resuelve juego, `generateStaticParams`, `notFound()`, pasa `game` como prop). Verificar: puntuación sube; PAUSA la detiene; FIN abre modal; guardar escribe `av_scores`.
7. Crear `components/auth-form.tsx` (`"use client"`, tabs, submit → `login` + `router.push("/")`, invitado → `login(null)`) y `app/auth/page.tsx`. Verificar: login con "neonfox" muestra "NEONFOX ▾" en nav y persiste tras recargar.
8. Crear `components/hall-of-fame.tsx` (`"use client"`, tabs, podio, tabla, fila de usuario) y `app/salon/page.tsx`. Verificar: cambiar tab cambia filas; con sesión aparece fila amarilla.
9. Revisar con `/frontend-design` que cada pantalla coincide con el template (paridad visual), ajustar detalles y pasar `npm run lint`.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores de tipos ni de prerender.
- [ ] `npm run lint` termina sin errores.
- [ ] Las rutas `/`, `/juegos/bloque-buster`, `/juegos/bloque-buster/jugar`, `/salon`, `/auth` renderizan sin errores en consola (incluidos errores de hidratación).
- [ ] `/juegos/no-existe` y `/juegos/no-existe/jugar` responden con la página 404.
- [ ] `app/page.tsx` ya no contiene contenido de la plantilla create-next-app.
- [ ] Biblioteca muestra 8 cards; escribir "ser" deja solo SERPENTINA; chip SHOOTER deja INVASORES y ROCAS; búsqueda sin coincidencias muestra "NO HAY RESULTADOS".
- [ ] Mover el mouse sobre una card la inclina; al salir vuelve a su posición.
- [ ] Click en card o en JUGAR navega a `/juegos/[id]`.
- [ ] Link "Biblioteca" del nav está activo en `/` y `/juegos/*`; "Salón de la Fama" activo en `/salon`.
- [ ] Bajo 840px de ancho los links se ocultan y la hamburguesa abre/cierra el panel lateral; click en backdrop lo cierra.
- [ ] Detalle muestra 10 filas de leaderboard con top 3 en oro/plata/bronce, y el mismo `id` siempre produce las mismas filas.
- [ ] En el Reproductor la puntuación aumenta sola; PAUSA la congela y muestra "EN PAUSA"; REANUDAR la reanuda.
- [ ] FIN abre el modal; el input fuerza mayúsculas y máx 10 caracteres; GUARDAR PUNTUACIÓN añade una entrada a `av_scores` y muestra "▸ PUNTUACIÓN GUARDADA_".
- [ ] JUGAR DE NUEVO reinicia puntuación a 0, vidas a 3 y nivel a 01.
- [ ] En Auth el tab CREAR CUENTA muestra el campo correo y el tab INICIAR SESIÓN lo oculta.
- [ ] Enviar el formulario con usuario "neonfox" redirige a `/` y el nav muestra "NEONFOX ▾"; recargar la página lo conserva.
- [ ] Click en "NEONFOX ▾" cierra sesión y vuelve a mostrar "Iniciar Sesión".
- [ ] Con sesión, el HUD del Reproductor muestra el nombre del usuario; sin sesión muestra "INVITADO".
- [ ] Salón muestra podio de 3 y tabla de 12 filas; cambiar de tab cambia los datos; con sesión aparece la fila "TU MEJOR MARCA EN …".
- [ ] No existe ningún juego jugable (solo la arena animada decorativa).

## Decisiones

- **Sí:** nombre "Arcade Vault". Coincide con templates, metadata y repo; "The Arcade Bot" fue errata.
- **Sí:** rutas App Router reales. URLs compartibles, 404 nativo, base para features futuras.
- **No:** SPA con ruteo por hash como el template. Pierde rutas reales y SSR.
- **Sí:** interactividad mock idéntica al template, incluido `localStorage`. El MVP debe sentirse igual que el prototipo.
- **Sí:** reutilizar clases de `app/globals.css`. Ya están portadas; reescribir en Tailwind duplica trabajo y arriesga diferencias visuales.
- **No:** migrar todo a utilidades Tailwind.
- **Sí:** `UserProvider` (Context client) en el layout. Nav, Reproductor, Salón y Auth comparten el usuario y Nav se actualiza al hacer login sin recargar.
- **No:** leer `localStorage` en cada componente por separado.
- **Sí:** `lib/` para datos y `components/` para componentes en la raíz (alias `@/*`).
- **No:** carpetas privadas `app/_lib`, `app/_components`.
- **Sí:** tab del Salón como estado local. Evita `searchParams` y el `<Suspense>` extra que exige `cacheComponents`.
- **Sí:** `av_scores` solo escritura. Mostrar puntajes reales llega con el backend.
- **Sí:** páginas de Detalle y Reproductor como server components con `generateStaticParams`; solo las partes interactivas son client components.
- **Sí:** `next/link` en lugar de `<a onClick>` para navegación (accesible, con prefetch).

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Mismatch de hidratación al leer `localStorage` en render | `user` arranca `null`; se lee en `useEffect` dentro del provider. |
| APIs de Next 16.5 distintas a lo conocido (`params` como Promise, `cacheComponents`) | Consultar `node_modules/next/dist/docs/` antes de cada paso de rutas, según AGENTS.md. |
| `Math.random` en el ticker del Reproductor en render del servidor | Ticker solo dentro de `useEffect` en client component; estado inicial determinista (0). |
| Tilt 3D choca con el `:hover` transform de `.card` | Mismo comportamiento que el template: estilo inline sobrescribe; se limpia en `mouseleave`. |

## Qué **no** entra en esta spec

- Juegos reales.
- Auth real y OAuth.
- Backend y leaderboards con puntajes reales.
- Créditos funcionales y menú de cuenta.
- 404 personalizada y tab del Salón en URL.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
