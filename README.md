## Arcade Vault

Es una plataforma para jugar online y competir por la mayor cantidad de puntos.

## Usa Spec Driven Design

Basado en /spec y /spec-impl

Siguiendo las buenas practicas recomendadas aquí:
https://github.com/Klerith/fernando-skills

## Skills usadas

```bash
npx skills@latest add Klerith/fernando-skills
```

## Variables de entorno

El formulario de contacto de `/acerca` envía correos con [Resend](https://resend.com) desde una Server Action. Copia `.env.template` a `.env.local` y rellena:

| Variable             | Obligatoria | Descripción                                                         |
| -------------------- | ----------- | ------------------------------------------------------------------- |
| `RESEND_API_KEY`     | Sí          | API key de Resend. Solo servidor; nunca con prefijo `NEXT_PUBLIC_`. |
| `CONTACT_TO_EMAIL`   | Sí          | Correo que recibe los mensajes.                                     |
| `CONTACT_FROM_EMAIL` | No          | Remitente. Por defecto `Arcade Vault <onboarding@resend.dev>`.      |

> Mientras no haya dominio verificado en Resend, el remitente `onboarding@resend.dev` solo entrega al correo dueño de la cuenta: usa ese correo en `CONTACT_TO_EMAIL`.

Sin `RESEND_API_KEY` o `CONTACT_TO_EMAIL` el build funciona, pero el formulario muestra `[ERROR] SERVICIO DE CORREO NO CONFIGURADO`.

### Supabase

| Variable                               | Obligatoria | Descripción                                                                                  |
| -------------------------------------- | ----------- | -------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Sí          | URL del proyecto (`https://<ref>.supabase.co`). Pública.                                     |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sí          | Publishable key (`sb_publishable_...`). Pública; nunca uses aquí la secret/service_role key. |
| `SUPABASE_DB_PASSWORD`                 | Solo CLI    | Contraseña de la BD para `supabase link` / `db push`. La app nunca la lee.                   |

Sin las variables `NEXT_PUBLIC_SUPABASE_*` el build y la app funcionan, pero `GET /api/health` responde `503 { ok: false, error: "not_configured" }`.
