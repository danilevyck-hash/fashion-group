import crypto from "crypto";
import { NextRequest } from "next/server";
import { signSession } from "@/lib/session-cookie";
import { enSoloLectura } from "./solo-lectura";
import type { Usuario } from "./tokens";

// ═══════════════════════════════════════════════════════════════════════════
//   🔑 EL NÚMERO DEL CONECTOR ES EL DE LA PANTALLA, POR CONSTRUCCIÓN.
//
//   Cada herramienta llama EN EL MISMO PROCESO a la misma ruta GET que usa la
//   pantalla, con los mismos parámetros, como Daniel (rol admin). No hay una
//   segunda cuenta: si la pantalla cambia, el conector cambia con ella.
//
//   La sesión que se arma vive solo en memoria, dentro de esta llamada: nunca
//   sale del servidor ni se guarda. Las rutas solo miran su firma y el rol
//   (`requireRole`); la validación contra `user_sessions` es del middleware,
//   que aquí no corre — su lugar lo ocupa el token OAuth ya validado.
//
//   Escribir (fase 2) usará esta MISMA puerta con las rutas POST/PATCH de la
//   pantalla, en dos pasos (preparar → confirmar) y fuera de `enSoloLectura`.
// ═══════════════════════════════════════════════════════════════════════════

/** Las rutas reciben `params` de dos formas (objeto o promesa): se acepta cualquiera. */
export type Handler = (req: NextRequest, ctx: never) => Response | Promise<Response>;

export class ErrorDeRuta extends Error {
  constructor(public status: number, mensaje: string) { super(mensaje); }
}

export const TOPE_CARACTERES = 120_000;

/** Quita lo que pesa y no se lee: imágenes en base64 (firmas, fotos). */
export function aligerar(valor: unknown): unknown {
  if (typeof valor === "string") {
    return valor.length > 1000 && valor.startsWith("data:") ? "[imagen omitida]" : valor;
  }
  if (Array.isArray(valor)) return valor.map(aligerar);
  if (valor && typeof valor === "object") {
    return Object.fromEntries(Object.entries(valor as Record<string, unknown>).map(([k, v]) => [k, aligerar(v)]));
  }
  return valor;
}

export interface Llamada {
  handler: Handler;
  ruta: string;
  query?: Record<string, string | number | undefined>;
  params?: Record<string, string>;
}

export async function llamarRuta(l: Llamada, usuario: Usuario, origen: string): Promise<unknown> {
  const url = new URL(l.ruta, origen);
  for (const [k, v] of Object.entries(l.query ?? {})) {
    if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  }
  const cookie = signSession({
    role: "admin", userId: usuario.id, userName: usuario.name,
    sessionToken: `conector-claude:${crypto.randomUUID()}`, isOwner: usuario.is_owner,
  });
  const req = new NextRequest(url, { headers: { cookie: `cxc_session=${cookie}` } });
  const p = l.params ?? {};
  // Sirve igual a `params.codigo` y a `await params`.
  const ctx = { params: Object.assign(Promise.resolve(p), p) } as never;
  const res = await enSoloLectura(async () => l.handler(req, ctx));
  const texto = await res.text();
  let cuerpo: unknown = null;
  try { cuerpo = JSON.parse(texto); } catch { /* no es JSON */ }
  if (!res.ok) {
    const detalle = cuerpo && typeof cuerpo === "object" ? (cuerpo as { error?: unknown }).error : undefined;
    console.error("[conector-claude] ruta", l.ruta, res.status, typeof detalle === "string" ? detalle.slice(0, 300) : "");
    // Solo el 400 dice el porqué (es un parámetro mal puesto); lo demás, genérico.
    const msg = res.status === 400 && typeof detalle === "string" ? detalle.slice(0, 120) : "La consulta no se pudo completar.";
    throw new ErrorDeRuta(res.status, msg);
  }
  if (cuerpo === null) throw new ErrorDeRuta(502, "La respuesta no se pudo leer.");
  return aligerar(cuerpo);
}
