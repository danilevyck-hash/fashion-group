import { NextRequest, NextResponse } from "next/server";
import { conectorPrendido, noEncontrado, origenDe, recursoDe } from "@/lib/conector-claude/config";
import { leerPedido, sello, selloValido, urlDeVuelta, usuarioDeLaCookie } from "@/lib/conector-claude/autorizacion";
import { emitirCodigo } from "@/lib/conector-claude/tokens";
import { logActivity } from "@/lib/log-activity";

export const dynamic = "force-dynamic";

function texto(msg: string, status: number) {
  return new NextResponse(msg, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

/** El botón «Permitir» / «Cancelar» de la pantalla Conectar Claude. */
export async function POST(req: NextRequest) {
  if (!conectorPrendido()) return noEncontrado();
  const form = await req.formData().catch(() => null);
  if (!form) return texto("Solicitud inválida.", 400);
  const q: Record<string, string> = {};
  form.forEach((v, k) => { if (typeof v === "string") q[k] = v; });

  const quien = await usuarioDeLaCookie(req.cookies.get("cxc_session")?.value);
  if (!quien) return texto("Tu sesión no está activa o no tiene permiso.", 401);
  const lectura = await leerPedido(q, recursoDe(req));
  if (!lectura.ok) return texto(lectura.motivo, 400);
  const p = lectura.pedido;
  if (!selloValido(sello(quien.sessionToken, p), q.sello ?? "")) {
    return texto("La solicitud venció. Vuelve a conectar desde Claude.", 400);
  }

  const issuer = origenDe(req);
  if (q.decision !== "permitir") {
    return NextResponse.redirect(urlDeVuelta(p, { error: "access_denied" }, issuer), 303);
  }
  const code = await emitirCodigo({
    clienteId: p.client_id, userId: quien.usuario.id, recurso: p.resource,
    codeChallenge: p.code_challenge, redirectUri: p.redirect_uri, alcance: p.scope,
  });
  await logActivity("admin", "conector_claude_autorizado", "conector_claude",
    { cliente: lectura.clienteNombre, alcance: p.scope, regreso: new URL(p.redirect_uri).host, origen: "claude" }, quien.usuario.name);
  return NextResponse.redirect(urlDeVuelta(p, { code }, issuer), 303);
}
