import crypto from "crypto";
import { supabaseServer } from "@/lib/supabase-server";
import { verifySession } from "@/lib/session-cookie";
import { ALCANCE_ESCRIBIR, ALCANCE_LEER, ALCANCES, escribirPrendido, redirectPermitido } from "./config";
import { usuarioHabilitado, type Usuario } from "./tokens";

// La pantalla «Conectar Claude» y su botón. Quien autoriza es la sesión de
// fashiongr.com abierta en ese navegador (la misma validación que
// `/api/auth/sesion`: firma + token vivo en user_sessions + usuario activo),
// y además tiene que estar en la lista del conector.

export async function usuarioDeLaCookie(raw: string | undefined): Promise<{ usuario: Usuario; sessionToken: string } | null> {
  const p = verifySession(raw);
  if (!p?.sessionToken || !p.userId || !p.userName) return null;
  const { data, error } = await supabaseServer.from("user_sessions")
    .select("user_name").eq("session_token", p.sessionToken).eq("revoked", false).maybeSingle();
  if (error || !data || data.user_name !== p.userName) return null;
  const usuario = await usuarioHabilitado(p.userId);
  return usuario ? { usuario, sessionToken: p.sessionToken } : null;
}

export interface Pedido {
  client_id: string;
  redirect_uri: string;
  code_challenge: string;
  state: string;
  resource: string;
  /** El permiso que se va a dar: «leer» o «leer escribir». */
  scope: string;
}

export type Lectura = { ok: true; pedido: Pedido; clienteNombre: string } | { ok: false; motivo: string };

function mismoRedirect(registrado: string, pedido: string): boolean {
  if (registrado === pedido) return true;
  // Claude Code cambia de puerto en cada sesión: el puerto no cuenta en la vuelta local.
  try {
    const a = new URL(registrado); const b = new URL(pedido);
    const local = (h: string) => h === "localhost" || h === "127.0.0.1";
    return a.protocol === "http:" && b.protocol === "http:" && local(a.hostname) && a.hostname === b.hostname && a.pathname === b.pathname && !b.search;
  } catch { return false; }
}

/** Valida el pedido de autorización. Si falla, NO se redirige a ninguna parte. */
export async function leerPedido(q: Record<string, string | undefined>, recursoEsperado: string): Promise<Lectura> {
  const s = (k: string) => (typeof q[k] === "string" ? (q[k] as string) : "");
  if (s("response_type") !== "code") return { ok: false, motivo: "Solicitud incompleta." };
  if (s("code_challenge_method") !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(s("code_challenge"))) {
    return { ok: false, motivo: "Solicitud sin protección PKCE." };
  }
  const scope = s("scope");
  const pedidos = scope ? scope.split(" ") : [];
  if (!pedidos.every((x) => ALCANCES.includes(x))) return { ok: false, motivo: "Permiso no disponible." };
  // Con las gestiones prendidas se da «leer escribir», salvo que la app pida SOLO «leer».
  const soloLeer = pedidos.length > 0 && !pedidos.includes(ALCANCE_ESCRIBIR);
  const alcance = escribirPrendido() && !soloLeer ? `${ALCANCE_LEER} ${ALCANCE_ESCRIBIR}` : ALCANCE_LEER;
  const resource = s("resource") || recursoEsperado;
  if (resource.replace(/\/$/, "") !== recursoEsperado) return { ok: false, motivo: "Dirección del conector incorrecta." };
  if (s("state").length > 500) return { ok: false, motivo: "Solicitud inválida." };
  const clientId = s("client_id");
  if (!clientId || clientId.length > 100) return { ok: false, motivo: "App desconocida." };
  const { data } = await supabaseServer.from("conector_claude_clientes")
    .select("id, nombre, redirect_uris").eq("id", clientId).maybeSingle();
  if (!data) return { ok: false, motivo: "App desconocida." };
  const redirect = s("redirect_uri");
  const uris: string[] = Array.isArray(data.redirect_uris) ? data.redirect_uris : [];
  if (!redirectPermitido(redirect) || !uris.some((u) => mismoRedirect(u, redirect))) {
    return { ok: false, motivo: "Dirección de regreso no permitida." };
  }
  return {
    ok: true,
    clienteNombre: String(data.nombre || "Claude"),
    pedido: { client_id: clientId, redirect_uri: redirect, code_challenge: s("code_challenge"), state: s("state"), resource: recursoEsperado, scope: alcance },
  };
}

/** Sello del formulario: ata el botón a ESTA sesión y a ESTE pedido. */
export function sello(sessionToken: string, p: Pedido): string {
  const secreto = process.env.SESSION_SECRET;
  if (!secreto) throw new Error("SESSION_SECRET no configurado");
  return crypto.createHmac("sha256", secreto)
    .update(["conector-claude", sessionToken, p.client_id, p.redirect_uri, p.code_challenge, p.state, p.resource, p.scope].join("\n"))
    .digest("base64url");
}

export function selloValido(esperado: string, recibido: string): boolean {
  const a = Buffer.from(esperado); const b = Buffer.from(recibido);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function urlDeVuelta(p: Pedido, extra: Record<string, string>, issuer: string): string {
  const u = new URL(p.redirect_uri);
  for (const [k, v] of Object.entries(extra)) u.searchParams.set(k, v);
  if (p.state) u.searchParams.set("state", p.state);
  u.searchParams.set("iss", issuer);
  return u.toString();
}
