"use server";

import { Resend } from "resend";

export type ContactState =
  | { status: "idle" }
  | { status: "success"; name: string } // nombre ya con trim
  | { status: "error"; message: string }; // texto en MAYÚSCULAS mostrado tras "[ERROR] "

const LIMITS = { name: 60, email: 254, msg: 2000 } as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_FROM = "Arcade Vault <onboarding@resend.dev>";

const field = (formData: FormData, key: string) => {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
};

export async function sendContactMessage(
  _prev: ContactState,
  formData: FormData,
): Promise<ContactState> {
  // Saltos de línea fuera del nombre: se usa en el asunto (evita inyección de cabeceras).
  const name = field(formData, "name").replace(/[\r\n]+/g, " ");
  const email = field(formData, "email");
  const msg = field(formData, "msg");

  // Honeypot: un bot lo rellena; fingimos éxito sin enviar.
  if (field(formData, "website")) return { status: "success", name };

  if (!name || !email || !msg) {
    return { status: "error", message: "TODOS LOS CAMPOS SON OBLIGATORIOS." };
  }
  if (email.length > LIMITS.email || !EMAIL_RE.test(email)) {
    return { status: "error", message: "CORREO ELECTRÓNICO NO VÁLIDO." };
  }
  if (name.length > LIMITS.name) {
    return { status: "error", message: `EL NOMBRE NO PUEDE SUPERAR ${LIMITS.name} CARACTERES.` };
  }
  if (msg.length > LIMITS.msg) {
    return { status: "error", message: `EL MENSAJE NO PUEDE SUPERAR ${LIMITS.msg} CARACTERES.` };
  }

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  if (!apiKey || !to) {
    console.error("[contacto] Falta RESEND_API_KEY o CONTACT_TO_EMAIL en el entorno.");
    return { status: "error", message: "SERVICIO DE CORREO NO CONFIGURADO" };
  }

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from: process.env.CONTACT_FROM_EMAIL || DEFAULT_FROM,
      to,
      replyTo: email,
      subject: `[Arcade Vault] Mensaje de ${name}`,
      text: `Nombre: ${name}\nCorreo: ${email}\n\nMensaje:\n${msg}\n`,
    });
    if (error) {
      console.error("[contacto] Resend devolvió error:", error);
      return { status: "error", message: "NO SE PUDO ENVIAR. INTÉNTALO DE NUEVO." };
    }
  } catch (err) {
    console.error("[contacto] Excepción al enviar con Resend:", err);
    return { status: "error", message: "NO SE PUDO ENVIAR. INTÉNTALO DE NUEVO." };
  }

  return { status: "success", name };
}
