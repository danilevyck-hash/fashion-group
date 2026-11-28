import { NextRequest, NextResponse } from "next/server";
import { conectorPrendido, noEncontrado } from "@/lib/conector-claude/config";
import { buscar, revocarFamilia } from "@/lib/conector-claude/tokens";

export const dynamic = "force-dynamic";

/** RFC 7009 — desconectar: el pase (o su renovación) revoca toda su
 *  autorización. Siempre contesta 200, exista o no el token. */
export async function POST(req: NextRequest) {
  if (!conectorPrendido()) return noEncontrado();
  const f = new URLSearchParams(await req.text().catch(() => ""));
  const token = f.get("token") ?? "";
  const clienteId = f.get("client_id") ?? "";
  const fila = (await buscar(token, "acceso")) ?? (await buscar(token, "renovacion"));
  if (fila && fila.cliente_id === clienteId) await revocarFamilia(fila.familia);
  return new NextResponse(null, { status: 200, headers: { "Cache-Control": "no-store" } });
}
