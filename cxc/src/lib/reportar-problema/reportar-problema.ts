// ─────────────────────────────────────────────────────────────────────────────
// «REPORTAR UN PROBLEMA» — las reglas, en un módulo PURO (3-dic-2026).
//
// Lo leen la ruta (`/api/reportar-problema`) y la ventana. Sin red ni base:
// se prueba entero en `reportar-problema.test.ts`.
//
// 🔴 Quién reporta sale de la SESIÓN en el servidor; el navegador solo manda
// el texto, la ruta de la pantalla, su tamaño y la captura.
// ─────────────────────────────────────────────────────────────────────────────

import { ALL_MODULES } from "@/lib/modules";

/** Largo máximo de la «Descripción del problema». El CHECK de la tabla dice lo mismo. */
export const MAX_TEXTO = 1000;
/** La captura ya viene achicada (≤ 1600 px, JPEG): 2 MB sobra. Igual al bucket. */
export const MAX_FOTO_BYTES = 2 * 1024 * 1024;
/** Lado mayor de la captura, en el navegador y en el servidor. */
export const LADO_MAYOR_CAPTURA = 1600;
/** Tope por persona: 5 reportes cada 10 minutos. */
export const TOPE_REPORTES = 5;
export const VENTANA_TOPE_MIN = 10;

export const BUCKET_REPORTES = "reportes-problema";
export const DOMINIO = "https://www.fashiongr.com";

export const AVISO_TEXTO_VACIO = "Escribe la descripción del problema antes de enviar.";
export const AVISO_TOPE = `Ya enviaste ${TOPE_REPORTES} reportes en ${VENTANA_TOPE_MIN} minutos. Espera un momento e intenta de nuevo.`;

/** Solo rutas de la casa: empiezan con «/» y no con «//» (eso sería otro dominio). */
export function rutaSegura(ruta: unknown): string {
  if (typeof ruta !== "string") return "/";
  const r = ruta.trim().slice(0, 500);
  return r.startsWith("/") && !r.startsWith("//") ? r : "/";
}

/** El nombre del módulo de una ruta, por su primer tramo («/despachos/12» → «Despachos»). */
export function moduloDeRuta(ruta: string): string {
  const tramo = (r: string) => r.split(/[?#]/)[0].split("/")[1] ?? "";
  const t = tramo(ruta);
  if (!t || t === "home") return "Inicio";
  const m = ALL_MODULES.find((mod) => tramo(mod.href) === t);
  return m ? m.label : `/${t}`;
}

/** Valida la descripción: recortado, no vacío, con tope. */
export function validarTexto(texto: unknown): { ok: true; texto: string } | { ok: false; error: string } {
  const t = typeof texto === "string" ? texto.trim() : "";
  if (!t) return { ok: false, error: AVISO_TEXTO_VACIO };
  if (t.length > MAX_TEXTO) return { ok: false, error: `El texto pasa de ${MAX_TEXTO} caracteres. Resúmelo un poco.` };
  return { ok: true, texto: t };
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** «3 dic 2026, 10:42 a. m.» en hora de Panamá (UTC−5 fijo). */
export function fechaHoraPanama(d: Date): string {
  const p = new Date(d.getTime() - 5 * 3600 * 1000);
  const h24 = p.getUTCHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const min = String(p.getUTCMinutes()).padStart(2, "0");
  return `${p.getUTCDate()} ${MESES[p.getUTCMonth()]} ${p.getUTCFullYear()}, ${h12}:${min} ${h24 < 12 ? "a. m." : "p. m."}`;
}

/** El mensaje de Telegram (texto plano). Cabe en el pie de foto (1.024). */
export function armarMensaje(r: { usuario: string; modulo: string; ruta: string; texto: string; fecha: Date }): string {
  const cabeza = `Reporte de ${r.usuario}\n${r.modulo} · ${fechaHoraPanama(r.fecha)}`;
  const enlace = `Abrir pantalla: ${DOMINIO}${r.ruta}`;
  const espacio = 1024 - cabeza.length - enlace.length - 8;
  const texto = r.texto.length > espacio ? `${r.texto.slice(0, Math.max(0, espacio - 1))}…` : r.texto;
  return `${cabeza}\n«${texto}»\n${enlace}`;
}
