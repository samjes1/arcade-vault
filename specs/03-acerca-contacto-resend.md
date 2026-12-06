# SPEC 03 — Acerca de: página About + formulario de contacto con Resend

> **Estado:** implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-05
> **Objetivo:** Crear la página `/acerca` portando `references/templates/home-about/about.jsx` con paridad visual exacta y hacer que su formulario de contacto envíe un correo real vía Resend desde una Server Action.

## Por qué existe esta spec

SPEC 02 dejó fuera la página About/Contacto y el link "Acerca de" del Nav porque el formulario tiene lógica propia. En el template el envío es simulado; aquí debe llegar un correo real al equipo, lo que introduce la primera lógica de servidor, una dependencia externa (`resend`) y secretos en variables de entorno.

## Alcance

**Dentro:**

- Nueva ruta `/acerca` → página About, idéntica visualmente a `about.jsx`, con este orden:
  1. Hero: kicker "▸ ACERCA DE", título "ACERCA DE ARCADE VAULT", párrafo de misión, fila de 3 highlights con icono pixel (HEART magenta, BROWSER cyan, PLANT green) y `transitionDelay` `i * 80ms`.
  2. Divider decorativo `.about-divider.reveal` (`aria-hidden`): 2 barras + 24 píxeles con `animationDelay` `i * 80ms`.
  3. Contacto `.about-contact.reveal`: intro (kicker "▸ CONTACTO", "CONTÁCTANOS", subtítulo, 3 tips con LED) + formulario.
- Textos idénticos al template (incluido "HECHO CON ❤️ PARA JUGADORES").
- Formulario (campos NOMBRE, CORREO ELECTRÓNICO, MENSAJE; placeholders del template; botón "▶  ENVIAR MENSAJE" `btn xl press` a ancho completo).
- Estados del formulario:
  - **Vacío al enviar** (cliente): algún campo vacío tras `trim` → animación `shake` 400ms, no se llama al servidor (como el template).
  - **Enviando**: botón deshabilitado con texto "▶  TRANSMITIENDO…".
  - **Éxito**: se reemplaza el formulario por la terminal `terminal-success` del template, con "GRACIAS, {NOMBRE EN MAYÚSCULAS}." y botón "ENVIAR OTRO MENSAJE" que limpia y vuelve al formulario.
  - **Error** (validación de servidor o fallo de Resend): línea roja estilo terminal bajo el botón (`[ERROR] …`), se conservan los datos escritos y se dispara `shake`.
- Server Action `sendContactMessage` (`"use server"`) usada con `useActionState`:
  - Validación manual en servidor: `trim` de los 3 campos; todos obligatorios; email con regex simple; nombre ≤ 60 caracteres, email ≤ 254, mensaje ≤ 2000.
  - Honeypot: campo oculto `website` (fuera de pantalla, `tabIndex={-1}`, `autoComplete="off"`, `aria-hidden`). Si llega con valor → devuelve éxito sin enviar correo.
  - Envío con SDK `resend`:
    - `from`: `process.env.CONTACT_FROM_EMAIL || "Arcade Vault <onboarding@resend.dev>"` (`||`: valor vacío en `.env.local` usa el default).
    - `to`: `process.env.CONTACT_TO_EMAIL`.
    - `replyTo`: correo del usuario.
    - `subject`: `[Arcade Vault] Mensaje de {nombre}`.
    - `text`: texto plano con nombre, correo y mensaje. Sin HTML.
  - Sin `RESEND_API_KEY` o sin `CONTACT_TO_EMAIL` → `console.error` en servidor y error al usuario "SERVICIO DE CORREO NO CONFIGURADO". El build no falla.
  - Error devuelto por Resend o excepción → `console.error` y error al usuario "NO SE PUDO ENVIAR. INTÉNTALO DE NUEVO.".
- Variables de entorno nuevas (solo servidor, nunca `NEXT_PUBLIC_`): `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` (opcional). Documentadas en `README.md` (sección "Variables de entorno") y en `.env.template` (claves vacías, commiteado); valores reales en `.env.local` (ignorado por `.gitignore`).
- Dependencia nueva: `resend`.
- Scroll-reveal reutilizando `components/reveal-observer.tsx` de SPEC 02.
- Nav (desktop y panel móvil): link "Acerca de" → `/acerca`, después de "Salón de la Fama"; activo solo en `/acerca`.
- CSS portado al final de `app/globals.css`: bloque `/* ===== ABOUT PAGE ===== */` de `references/templates/home-about/styles.css` (hasta `.term-body .caret` inclusive), más la clase de error del formulario y reglas reduced-motion para `.div-pixels span`, `shake` y `.caret`.

**Fuera de alcance (specs futuras):**

- Correo de acuse al usuario.
- Plantilla HTML / React Email.
- Rate limiting, CAPTCHA o Turnstile.
- Guardar mensajes en base de datos.
- Dominio propio verificado en Resend (se soporta vía `CONTACT_FROM_EMAIL`, pero su configuración no es parte de la spec).
- Precargar nombre/correo desde la sesión `av_user`.
- Metadata/SEO específica de `/acerca`.
- Librerías de validación (zod, etc.).
- Tests automatizados.

## Modelo de datos

No hay claves nuevas de `localStorage` ni persistencia. Tipos en `app/acerca/actions.ts`:

```ts
export type ContactState =
  | { status: "idle" }
  | { status: "success"; name: string }   // nombre ya con trim
  | { status: "error"; message: string }; // texto en MAYÚSCULAS mostrado tras "[ERROR] "

export async function sendContactMessage(
  prev: ContactState,
  formData: FormData, // name, email, msg, website (honeypot)
): Promise<ContactState>;
```

Constantes (en el mismo archivo):

```ts
const LIMITS = { name: 60, email: 254, msg: 2000 } as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
```

Highlights como constante local de la página:

```ts
type HighlightKind = "HEART" | "BROWSER" | "PLANT";
interface Highlight { i: HighlightKind; t: string; c: AccentColor } // AccentColor de lib/games.ts
```

## Plan de implementación

1. Ruta y Nav: crear `app/acerca/page.tsx` con placeholder; añadir "Acerca de" en Nav (desktop y móvil) con lógica de activo. Verificar: link navega a `/acerca` y se marca activo solo ahí.
2. Portar el bloque CSS ABOUT PAGE al final de `app/globals.css` (comparar selectores repetidos como `.field`, `.btn.press`, `@keyframes shake`/`blink` antes de pegar), más clase de error y reglas reduced-motion. Verificar: `npm run build` pasa; resto de pantallas sin cambios visuales.
3. Crear `components/highlight-icon.tsx` (3 SVG, server component) y maquetar en `app/acerca/page.tsx` hero, highlights, divider e intro de contacto; montar `<RevealObserver />`. Verificar: paridad visual con el template salvo el formulario.
4. Crear `components/contact-form.tsx` (`"use client"`) con campos controlados, shake cliente, honeypot y terminal de éxito, aún con envío simulado local. Verificar: shake con campos vacíos; terminal muestra el nombre; "ENVIAR OTRO MENSAJE" resetea.
5. `npm install resend`; crear `app/acerca/actions.ts` con `sendContactMessage` (validación, honeypot, env vars, Resend). Conectar el form con `useActionState` y estados pending/error. Documentar variables en `README.md`. Verificar: con env vars válidas llega el correo con asunto, texto y reply-to correctos; sin key aparece "[ERROR] SERVICIO DE CORREO NO CONFIGURADO".
6. Revisar con `/frontend-design` la paridad visual contra el template (desktop y < 900px), probar reduced-motion y pasar `npm run lint` y `npm run build`.

## Criterios de aceptación

- [ ] `npm run build` termina sin errores de tipos ni de prerender, con y sin variables de entorno definidas.
- [ ] `npm run lint` termina sin errores.
- [ ] `/acerca` muestra hero, 3 highlights, divider y sección de contacto con los textos exactos del template.
- [ ] Comparación lado a lado con `arcade-vault-standalone.html` (vista About) no muestra diferencias visuales en desktop ni bajo 900px.
- [ ] Nav muestra "Acerca de" tras "Salón de la Fama" en desktop y panel móvil; activo solo en `/acerca`.
- [ ] Enviar con algún campo vacío o solo espacios dispara shake y no genera request al servidor.
- [ ] Durante el envío el botón está deshabilitado y dice "▶  TRANSMITIENDO…".
- [ ] Con `RESEND_API_KEY` y `CONTACT_TO_EMAIL` válidos, un envío correcto muestra la terminal con "GRACIAS, {NOMBRE}." y llega un correo a `CONTACT_TO_EMAIL` con asunto `[Arcade Vault] Mensaje de {nombre}`, cuerpo en texto plano y reply-to igual al correo del formulario.
- [ ] "ENVIAR OTRO MENSAJE" vuelve al formulario vacío.
- [ ] Email inválido (ej. `a@b`) o campos sobre el límite → línea "[ERROR] …" en rojo, shake, datos conservados, sin correo enviado.
- [ ] Sin `RESEND_API_KEY` → "[ERROR] SERVICIO DE CORREO NO CONFIGURADO" y `console.error` en servidor.
- [ ] Honeypot `website` con valor (forzado vía devtools) → terminal de éxito y ningún correo enviado.
- [ ] `RESEND_API_KEY` no aparece en ningún bundle cliente (búsqueda en `.next/static`).
- [ ] Las secciones `.reveal` aparecen al entrar en viewport; con `prefers-reduced-motion: reduce` son visibles sin scroll y divider/caret no animan.
- [ ] `/acerca` sin errores en consola (incluida hidratación).
- [ ] Bajo 900px el grid de contacto pasa a una columna y no hay scroll horizontal.

## Decisiones

- **Sí:** ruta `/acerca`. Español, consistente con `/biblioteca` y `/salon`.
- **Sí:** Server Action + `useActionState`. API key solo en servidor, sin endpoint público, estado pending nativo.
- **No:** Route Handler `/api/contact`. Más código y superficie expuesta sin beneficio.
- **Sí:** destinatario y remitente por env vars, `from` por defecto `onboarding@resend.dev`. Funciona sin dominio verificado; se cambia sin tocar código.
- **Sí:** validación cliente (vacíos, como el template) + servidor manual. El servidor nunca confía en el cliente; sin dependencias nuevas.
- **No:** zod. Una dependencia para 3 campos no compensa.
- **Sí:** estados pending y error, inexistentes en el template, con estética terminal/roja. Un envío real puede tardar o fallar.
- **Sí:** honeypot que finge éxito. Anti-spam sin dependencias ni fricción para el usuario.
- **No:** rate limit en memoria. No es fiable en serverless; si hace falta, va con backend real.
- **Sí:** correo en texto plano con `replyTo`. El equipo responde directo desde su cliente de correo.
- **No:** acuse al usuario ni React Email. Fuera del objetivo; abre riesgo de abuso como relay.
- **Sí:** sin key → error visible y build OK. Fallo explícito en lugar de éxito falso que oculte mala configuración.
- **No:** simular éxito sin key en dev. Esconde errores de configuración.
- **Sí:** reutilizar `RevealObserver` y portar CSS a `app/globals.css`. Convenciones de SPEC 02.
- **Sí:** variables documentadas en `README.md` y en `.env.template` (claves vacías). `.gitignore` ignora `.env*` salvo `!.env.template`. Cambio durante la implementación: el repo ya tenía `.env.template` permitido en `.gitignore`.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `onboarding@resend.dev` solo entrega al correo dueño de la cuenta Resend | `CONTACT_TO_EMAIL` debe ser ese correo mientras no haya dominio verificado; documentarlo en README. |
| Fuga de `RESEND_API_KEY` al cliente | Solo se lee en `actions.ts` (`"use server"`); criterio de aceptación busca la key en `.next/static`. |
| Selectores del bloque ABOUT chocan con CSS ya portado (`.field`, `.btn.press`, `@keyframes shake`/`blink`) | Paso 2 compara antes de pegar; no duplicar keyframes existentes. |
| Inyección de cabeceras vía nombre en el asunto | `trim`, límite 60 y eliminar saltos de línea del nombre antes de usarlo en `subject`. |
| Spam masivo pese al honeypot | Aceptado en esta spec; rate limit/CAPTCHA en spec futura. |
| `useActionState` + inputs controlados: reset tras éxito o pérdida de datos tras error | Inputs controlados en estado local; solo "ENVIAR OTRO MENSAJE" los limpia. Verificar en paso 5. |

## Qué **no** entra en esta spec

- Acuse al usuario y plantillas HTML.
- Rate limiting, CAPTCHA, persistencia de mensajes.
- Configuración de dominio propio en Resend.
- Precarga desde sesión, metadata por página.
- Tests automatizados.

Cada uno, si llega, va en su propia spec.
