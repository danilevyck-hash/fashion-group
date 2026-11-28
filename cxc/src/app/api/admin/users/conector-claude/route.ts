import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/requireRole";
import { logActivity } from "@/lib/log-activity";
import { revocarDelUsuario } from "@/lib/conector-claude/tokens";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST { userId } — «Desconectar Claude»: revoca todos los permisos activos del
// conector de ese usuario. Solo admin. No borra filas: las marca revocadas.
export async function POST(req: NextRequest) {
  const sesion = requireRole(req, ["admin"]);
  if (sesion instanceof NextResponse) return sesion;

  const body = await req.json().catch(() => null);
  const userId = typeof body?.userId === "string" ? body.userId : "";
  if (!UUID.test(userId)) return NextResponse.json({ error: "Usuario no válido" }, { status: 400 });

  const revocados = await revocarDelUsuario(userId);
  if (revocados === null) return NextResponse.json({ error: "No se pudo desconectar. Intenta de nuevo." }, { status: 500 });

  await logActivity("admin", "conector_claude_desconectado", "conector_claude",
    { usuario_id: userId, revocados, origen: "usuarios" }, sesion.userName);
  return NextResponse.json({ ok: true, revocados });
}
