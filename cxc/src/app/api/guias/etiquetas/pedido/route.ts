/**
 * GUÍAS › ETIQUETAS — el N.° de pedido de las facturas marcadas (12-nov-2026).
 *
 *   GET ?empresa=<empresa_key>&ids=<switch_factura_id>,<…>
 *     → 200 { pedidos: { "<id>": "16-000002889" | null }, bultos: { "<id>": { pedidoBultos, … } }, motivo? }
 *
 * Los mismos roles que crean etiquetas. Entra al PANEL de Switch de esa
 * empresa (UN login, las facturas una tras otra) y lee «Referencia Pedido» de
 * la vista de cada factura (`lib/guias/pedido-de-factura.ts`). Solo lee.
 * 🔴 30-nov-2026: con el pedido viajan sus bultos (la MISMA `bultosDelPedido`
 * de la lista de facturas): sin ellos, la factura recién hecha llegaba a
 * Etiquetas con «Bultos» vacío (`lib/guias/bultos-del-respaldo.ts`).
 * 🔴 NUNCA falla hacia la pantalla: lo que no se encuentre viaja `null` y el
 * campo queda para escribirlo a mano.
 */
import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/requireRole";
import { ETIQUETAS_ROLES } from "@/lib/guias/etiquetas";
import { B2B_EMPRESA_KEYS } from "@/lib/empresa-mapping";
import { MAX_FACTURAS_PEDIDO, buscarPedidosDeFacturas } from "@/lib/guias/pedido-de-factura";
import { bultosDelPedido } from "@/lib/guias/bultos-del-pedido";
import type { BultosDelPedido } from "@/lib/guias/bultos-del-respaldo";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Los bultos de cada factura pedida: los de su pedido y, si el pedido no los
 * trae, las cajas de sus etiquetas vivas. Falla ABIERTA: sin lectura, `{}`.
 */
async function bultosDe(empresa: string, pedidos: Record<string, string | null>): Promise<Record<string, BultosDelPedido>> {
  const filas = Object.entries(pedidos).map(([id, p]) => ({ empresa_key: empresa, pedido_referencia: p, switch_factura_id: Number(id) }));
  if (filas.length === 0) return {};
  try {
    const de = await bultosDelPedido(filas);
    const out: Record<string, BultosDelPedido> = {};
    for (const f of filas) {
      const b = de(f);
      if (b.pedidoBultos != null) out[String(f.switch_factura_id)] = b;
    }
    return out;
  } catch (e) {
    console.error("[guias/etiquetas/pedido] bultos:", e instanceof Error ? e.message : String(e));
    return {};
  }
}

export async function GET(req: NextRequest) {
  const auth = requireRole(req, [...ETIQUETAS_ROLES]);
  if (auth instanceof NextResponse) return auth;

  const empresa = req.nextUrl.searchParams.get("empresa") ?? "";
  const ids = [...new Set((req.nextUrl.searchParams.get("ids") ?? "").split(",").map((s) => s.trim()))]
    .filter((s) => /^\d{1,12}$/.test(s))
    .map(Number)
    .filter((n) => n > 0)
    .slice(0, MAX_FACTURAS_PEDIDO);
  if (!(B2B_EMPRESA_KEYS as readonly string[]).includes(empresa) || ids.length === 0) {
    return NextResponse.json({ pedidos: {} });
  }

  try {
    const r = await buscarPedidosDeFacturas(empresa, ids);
    return NextResponse.json({ ...r, bultos: await bultosDe(empresa, r.pedidos) });
  } catch {
    return NextResponse.json({ pedidos: Object.fromEntries(ids.map((id) => [String(id), null])), motivo: "error" });
  }
}
