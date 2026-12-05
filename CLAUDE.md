# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Proyecto

Arcade Vault: plataforma para jugar online y competir por mayor puntaje. Estado actual: scaffold recién creado de `create-next-app` (solo `app/layout.tsx`, `app/page.tsx` plantilla).

Flujo de trabajo: Spec Driven Design con skills `/spec` y `/spec-impl` de [Klerith/fernando-skills](https://github.com/Klerith/fernando-skills) (`npx skills@latest add Klerith/fernando-skills`). Escribir/actualizar spec antes de implementar features.

## Comandos

- `npm run dev` — servidor dev (Turbopack)
- `npm run build` — build producción (también valida tipos)
- `npm run lint` — ESLint (flat config, `eslint-config-next` core-web-vitals + typescript)
- No hay framework de tests configurado.

## Skills
- Usa siempre /frontend-design para diseñar la interfaz de usuario.

## Stack y particularidades

- Next.js 16.5 (App Router), React 19.3, TypeScript, Tailwind CSS v4. Versiones nuevas: consultar `node_modules/next/dist/docs/` antes de escribir código (ver AGENTS.md).
- `next.config.ts`:
  - `cacheComponents: true` — modelo de caché Cache Components (`"use cache"`, datos dinámicos requieren `<Suspense>`); no usar APIs de caché antiguas sin verificar docs.
  - `partialPrefetching: true`.
  - Tailwind se procesa vía loader Turbopack `@tailwindcss/turbopack` para `*.css` (no hay `postcss.config`).
  - `experimental.agentFeedback: true` — ver sección de feedback en AGENTS.md.
- Tailwind v4: config CSS-first en `app/globals.css` (`@import "tailwindcss"`, tokens en `@theme inline`); no existe `tailwind.config.*`.
- Tipos de rutas globales generados (`LayoutProps<"/">`, `PageProps`) — usar en lugar de tipar props manualmente.
- Alias import `@/*` → raíz del repo.
