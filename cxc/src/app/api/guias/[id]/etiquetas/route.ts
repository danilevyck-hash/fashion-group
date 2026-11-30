/**
 * DESPACHOS › sumar envíos etiquetados a una guía ABIERTA (30-nov-2026,
 * `AGREGAR_ETIQUETAS_A_GUIA_2026_11`).
 *
 *   POST { ids: number[] } → { ok, renglones, atadas }
 *
 * Admin · secretaria · bodega (el SERVIDOR lo decide; vendedor 403). Completada
 * → 400; si la guía cambió en el medio → 409. La regla vive en
 * `agregarEtiquetasAGuia` (agregar-a-guia-server.ts).
 */
import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/requireRole";
import { GUIAS_WRITE_ROLES } from "@/lib/guias/roles-escritura";
import { agregarEtiquetasAGuia } from "@/lib/guias/agregar-a-guia-server";
import { logActivity } from "@/lib/log-activity";
import { AGREGAR_ETIQUETAS_A_GUIA_2026_11 } from "@/lib/ui/agregar-a-guia-2026-11";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  if (!AGREGAR_ETIQUETAS_A_GUIA_2026_11) return NextResponse.json({ error: "No disponible" }, { status: 404 });
  const auth = requireRole(req, [...GUIAS_WRITE_ROLES]);
  if (auth instanceof NextResponse) return auth;
  if (!UUID_RE.test(params.id)) return NextResponse.json({ error: "Guía inválida" }, { status: 400 });

  const body = (await req.json().catch(() => null)) as { ids?: unknown } | null;
  const ids = Array.isArray(body?.ids) ? body!.ids.map(Number).filter((n) => Number.isInteger(n) && n > 0) : [];
  if (ids.length === 0) return NextResponse.json({ error: "Marca al menos un envío" }, { status: 400 });

  const r = await agregarEtiquetasAGuia(params.id, ids);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  if (r.renglones > 0) {
    await logActivity(auth.role, "guia_etiquetas_agregar", "guias", { guiaId: params.id, renglones: r.renglones, atadas: r.atadas }, auth.userName ?? undefined);
  }
  return NextResponse.json({ ok: true, renglones: r.renglones, atadas: r.atadas });
}
