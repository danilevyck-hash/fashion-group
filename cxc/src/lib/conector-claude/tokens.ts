import crypto from "crypto";
import { supabaseServer } from "@/lib/supabase-server";
import {
  ALCANCE_ESCRIBIR, ALCANCE_LEER, USUARIOS_DEL_CONECTOR,
  VIDA_ACCESO_S, VIDA_CODIGO_S, VIDA_CONFIRMACION_S, VIDA_RENOVACION_S,
} from "./config";

// Los tokens son 256 bits al azar; en la base vive solo su HUELLA:
// HMAC-SHA256 con SESSION_SECRET. Sin el secreto, la base no sirve para entrar.

type Tipo = "codigo" | "acceso" | "renovacion" | "confirmacion";

const PREFIJO: Record<Tipo, string> = { codigo: "fgc_c_", acceso: "fgc_a_", renovacion: "fgc_r_", confirmacion: "fgc_k_" };

export function huella(token: string): string {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET no configurado");
  return crypto.createHmac("sha256", s).update(token).digest("hex");
}

function nuevoToken(tipo: Tipo): string {
  return PREFIJO[tipo] + crypto.randomBytes(32).toString("base64url");
}

function segundosDesdeAhora(s: number): string {
  return new Date(Date.now() + s * 1000).toISOString();
}

export interface Fila {
  id: string;
  tipo: Tipo;
  familia: string;
  cliente_id: string;
  user_id: string;
  alcance: string;
  recurso: string;
  code_challenge: string | null;
  redirect_uri: string | null;
  expira_en: string;
  usado_en: string | null;
  revocado_en: string | null;
}

async function guardar(tipo: Tipo, base: Omit<Fila, "id" | "tipo" | "expira_en" | "usado_en" | "revocado_en"> & Record<string, unknown>, vida: number): Promise<string> {
  const token = nuevoToken(tipo);
  const { error } = await supabaseServer.from("conector_claude_tokens").insert({
    ...base, tipo, huella: huella(token), expira_en: segundosDesdeAhora(vida),
  });
  if (error) throw new Error("no se pudo guardar el token");
  return token;
}

/** Busca un token vivo (no vencido, no revocado, del tipo pedido). */
export async function buscar(token: string, tipo: Tipo): Promise<Fila | null> {
  if (typeof token !== "string" || !token.startsWith(PREFIJO[tipo]) || token.length > 200) return null;
  const { data, error } = await supabaseServer
    .from("conector_claude_tokens")
    .select("id, tipo, familia, cliente_id, user_id, alcance, recurso, code_challenge, redirect_uri, expira_en, usado_en, revocado_en")
    .eq("huella", huella(token))
    .eq("tipo", tipo)
    .maybeSingle();
  if (error || !data) return null;
  const f = data as Fila;
  if (f.revocado_en) return null;
  if (new Date(f.expira_en).getTime() <= Date.now()) return null;
  return f;
}

export async function revocarFamilia(familia: string): Promise<void> {
  await supabaseServer.from("conector_claude_tokens")
    .update({ revocado_en: new Date().toISOString() })
    .eq("familia", familia).is("revocado_en", null);
}

/** «Desconectar Claude» en Usuarios: revoca TODOS los permisos vivos de un
 *  usuario. No borra filas: las marca. Devuelve cuántas marcó, o null si falló. */
export async function revocarDelUsuario(userId: string): Promise<number | null> {
  const { data, error } = await supabaseServer.from("conector_claude_tokens")
    .update({ revocado_en: new Date().toISOString() })
    .eq("user_id", userId).is("revocado_en", null)
    .select("id");
  return error ? null : (data ?? []).length;
}

/** Marca un token de un solo uso. Devuelve false si alguien ya lo usó
 *  (la condición `usado_en is null` va en el mismo UPDATE: sin carreras). */
export async function gastar(id: string): Promise<"ok" | "ya_usado" | "error"> {
  const { data, error } = await supabaseServer.from("conector_claude_tokens")
    .update({ usado_en: new Date().toISOString() })
    .eq("id", id).is("usado_en", null).select("id");
  if (error || !Array.isArray(data)) return "error";
  return data.length === 1 ? "ok" : "ya_usado";
}

export async function emitirCodigo(p: {
  clienteId: string; userId: string; recurso: string; codeChallenge: string; redirectUri: string; alcance?: string;
}): Promise<string> {
  const alcance = p.alcance === `${ALCANCE_LEER} ${ALCANCE_ESCRIBIR}` ? p.alcance : ALCANCE_LEER;
  return guardar("codigo", {
    familia: crypto.randomUUID(), cliente_id: p.clienteId, user_id: p.userId, alcance,
    recurso: p.recurso, code_challenge: p.codeChallenge, redirect_uri: p.redirectUri,
  }, VIDA_CODIGO_S);
}

export interface Par { access_token: string; refresh_token: string; expires_in: number; token_type: "Bearer"; scope: string }

async function emitirPar(f: Pick<Fila, "familia" | "cliente_id" | "user_id" | "alcance" | "recurso">): Promise<Par> {
  const base = { familia: f.familia, cliente_id: f.cliente_id, user_id: f.user_id, alcance: f.alcance, recurso: f.recurso, code_challenge: null, redirect_uri: null };
  const [access_token, refresh_token] = await Promise.all([
    guardar("acceso", base, VIDA_ACCESO_S),
    guardar("renovacion", base, VIDA_RENOVACION_S),
  ]);
  return { access_token, refresh_token, expires_in: VIDA_ACCESO_S, token_type: "Bearer", scope: f.alcance };
}

export function pkceS256(verifier: string): string {
  return crypto.createHash("sha256").update(verifier).digest("base64url");
}

function iguales(a: string, b: string): boolean {
  const x = Buffer.from(a); const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export type Resultado = { ok: true; par: Par } | { ok: false; error: "invalid_grant" | "invalid_request" | "server_error" };

/** grant_type=authorization_code. Un código usado dos veces revoca la familia entera. */
export async function canjearCodigo(p: {
  code: string; clienteId: string; redirectUri: string; verifier: string; recurso: string;
}): Promise<Resultado> {
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(p.verifier)) return { ok: false, error: "invalid_request" };
  const f = await buscar(p.code, "codigo");
  if (!f) return { ok: false, error: "invalid_grant" };
  if (f.cliente_id !== p.clienteId || f.redirect_uri !== p.redirectUri || f.recurso !== p.recurso) {
    return { ok: false, error: "invalid_grant" };
  }
  if (!f.code_challenge || !iguales(pkceS256(p.verifier), f.code_challenge)) return { ok: false, error: "invalid_grant" };
  const g = await gastar(f.id);
  if (g === "error") return { ok: false, error: "server_error" };
  if (g === "ya_usado") { await revocarFamilia(f.familia); return { ok: false, error: "invalid_grant" }; }
  if (!(await usuarioHabilitado(f.user_id))) return { ok: false, error: "invalid_grant" };
  try { return { ok: true, par: await emitirPar(f) }; } catch { return { ok: false, error: "server_error" }; }
}

/** grant_type=refresh_token, con rotación. Reusar uno viejo revoca la familia (robo). */
export async function renovar(p: { refreshToken: string; clienteId: string; recurso: string }): Promise<Resultado> {
  const f = await buscar(p.refreshToken, "renovacion");
  if (!f || f.cliente_id !== p.clienteId || f.recurso !== p.recurso) return { ok: false, error: "invalid_grant" };
  const g = f.usado_en ? "ya_usado" : await gastar(f.id);
  if (g === "error") return { ok: false, error: "server_error" };
  if (g === "ya_usado") { await revocarFamilia(f.familia); return { ok: false, error: "invalid_grant" }; }
  if (!(await usuarioHabilitado(f.user_id))) { await revocarFamilia(f.familia); return { ok: false, error: "invalid_grant" }; }
  try { return { ok: true, par: await emitirPar(f) }; } catch { return { ok: false, error: "server_error" }; }
}

export interface Usuario { id: string; name: string; is_owner: boolean }

/** En la lista, admin y activo — leído FRESCO de `fg_users`. */
export async function usuarioHabilitado(userId: string): Promise<Usuario | null> {
  if (!USUARIOS_DEL_CONECTOR.includes(userId)) return null;
  const { data, error } = await supabaseServer.from("fg_users")
    .select("id, name, role, active, is_owner").eq("id", userId).maybeSingle();
  if (error || !data || data.active !== true || data.role !== "admin") return null;
  return { id: data.id, name: data.name, is_owner: !!data.is_owner };
}

// ─── Gestiones: el pase de UN solo uso entre «preparar» y «confirmar» ──────────

export interface Confirmacion extends Fila { gestion: string; parametros: Record<string, unknown>; parametros_huella: string }

/** Lo deja «preparar»: atado a la MISMA conexión (familia) y usuario del pase de
 *  acceso, a la gestión y a la huella de sus datos. Vence a los 10 minutos. */
export async function emitirConfirmacion(acceso: Fila, gestion: string, parametros: Record<string, unknown>, parametrosHuella: string): Promise<string> {
  return guardar("confirmacion", {
    familia: acceso.familia, cliente_id: acceso.cliente_id, user_id: acceso.user_id, alcance: ALCANCE_ESCRIBIR,
    recurso: acceso.recurso, code_challenge: null, redirect_uri: null,
    gestion, parametros, parametros_huella: parametrosHuella,
  }, VIDA_CONFIRMACION_S);
}

/** Aparte de `buscar` a propósito: las columnas nuevas solo se piden aquí, así
 *  que el resto del conector no depende de la migración. Vivo y sin usar. */
export async function buscarConfirmacion(token: string): Promise<Confirmacion | null> {
  if (typeof token !== "string" || !token.startsWith(PREFIJO.confirmacion) || token.length > 200) return null;
  const { data, error } = await supabaseServer
    .from("conector_claude_tokens")
    .select("id, tipo, familia, cliente_id, user_id, alcance, recurso, code_challenge, redirect_uri, expira_en, usado_en, revocado_en, gestion, parametros, parametros_huella")
    .eq("huella", huella(token))
    .eq("tipo", "confirmacion")
    .maybeSingle();
  if (error || !data) return null;
  const f = data as Confirmacion;
  if (f.revocado_en || f.usado_en) return null;
  if (new Date(f.expira_en).getTime() <= Date.now()) return null;
  return f;
}
