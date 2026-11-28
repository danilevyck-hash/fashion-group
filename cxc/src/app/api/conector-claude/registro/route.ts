import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { conectorPrendido, REGISTROS_POR_HORA, REGISTROS_POR_HORA_POR_IP, noEncontrado, redirectPermitido } from "@/lib/conector-claude/config";

export const dynamic = "force-dynamic";

function error(codigo: string, status = 400) {
  return NextResponse.json({ error: codigo }, { status, headers: { "Cache-Control": "no-store" } });
}

/** RFC 7591 — registro dinámico. Es público (así lo usa claude.ai), pero solo
 *  acepta las direcciones de regreso de Anthropic o del propio aparato, y un
 *  tope de registros por hora. Registrarse NO da acceso: falta que Daniel
 *  apruebe en la pantalla con su sesión. */
export async function POST(req: NextRequest) {
  if (!conectorPrendido()) return noEncontrado();
  let body: unknown;
  try { body = await req.json(); } catch { return error("invalid_client_metadata"); }
  const b = (body ?? {}) as Record<string, unknown>;
  const uris = b.redirect_uris;
  if (!Array.isArray(uris) || uris.length === 0 || uris.length > 5 || !uris.every((u) => typeof u === "string" && redirectPermitido(u))) {
    return error("invalid_redirect_uri");
  }
  const metodo = b.token_endpoint_auth_method ?? "none";
  if (metodo !== "none") return error("invalid_client_metadata");
  const nombre = typeof b.client_name === "string" ? b.client_name.slice(0, 100) : "";

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim().slice(0, 64) || "desconocida";
  const haceUnaHora = new Date(Date.now() - 3600_000).toISOString();
  const [total, deEstaIp] = await Promise.all([
    supabaseServer.from("conector_claude_clientes").select("id", { count: "exact", head: true }).gte("creado_en", haceUnaHora),
    supabaseServer.from("conector_claude_clientes").select("id", { count: "exact", head: true }).gte("creado_en", haceUnaHora).eq("ip", ip),
  ]);
  if (total.error || deEstaIp.error) return error("server_error", 500);
  if ((total.count ?? 0) >= REGISTROS_POR_HORA || (deEstaIp.count ?? 0) >= REGISTROS_POR_HORA_POR_IP) {
    return error("temporarily_unavailable", 429);
  }

  const id = "fgc_cliente_" + crypto.randomBytes(16).toString("base64url");
  const { error: errIns } = await supabaseServer.from("conector_claude_clientes")
    .insert({ id, nombre, redirect_uris: uris, ip });
  if (errIns) return error("server_error", 500);

  return NextResponse.json({
    client_id: id,
    client_id_issued_at: Math.floor(Date.now() / 1000),
    client_name: nombre,
    redirect_uris: uris,
    token_endpoint_auth_method: "none",
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
  }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
