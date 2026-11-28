import { NextRequest, NextResponse } from "next/server";
import { conectorPrendido, noEncontrado, recursoDe } from "@/lib/conector-claude/config";
import { canjearCodigo, renovar, type Resultado } from "@/lib/conector-claude/tokens";

export const dynamic = "force-dynamic";

const SIN_CACHE = { "Cache-Control": "no-store", Pragma: "no-cache" };

function error(codigo: string, status = 400) {
  return NextResponse.json({ error: codigo }, { status, headers: SIN_CACHE });
}

/** OAuth 2.1 token endpoint (form-urlencoded). Clientes públicos + PKCE. */
export async function POST(req: NextRequest) {
  if (!conectorPrendido()) return noEncontrado();
  const f = new URLSearchParams(await req.text().catch(() => ""));
  const v = (k: string) => f.get(k) ?? "";
  const clienteId = v("client_id");
  if (!clienteId) return error("invalid_client", 401);
  const recurso = recursoDe(req);
  if (v("resource") && v("resource").replace(/\/$/, "") !== recurso) return error("invalid_target");

  let r: Resultado;
  if (v("grant_type") === "authorization_code") {
    r = await canjearCodigo({ code: v("code"), clienteId, redirectUri: v("redirect_uri"), verifier: v("code_verifier"), recurso });
  } else if (v("grant_type") === "refresh_token") {
    r = await renovar({ refreshToken: v("refresh_token"), clienteId, recurso });
  } else {
    return error("unsupported_grant_type");
  }
  if (!r.ok) return error(r.error, r.error === "server_error" ? 500 : 400);
  return NextResponse.json(r.par, { headers: SIN_CACHE });
}
