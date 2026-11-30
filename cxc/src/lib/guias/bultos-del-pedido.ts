/**
 * Los bultos del pedido de cada factura (13-nov-2026), en UN lugar: los leen
 * la lista de facturas (`/api/guias/facturas-cliente`) y el respaldo que lee el
 * N.° de pedido del panel (`/api/guias/etiquetas/pedido`, 30-nov-2026).
 */
import { supabaseServer } from "@/lib/supabase-server";
import { pedidoDeReferencia } from "@/lib/guias/pedidos-flujo-simple";
import { TIPO_FACTURA } from "@/lib/guias/atajos-facturas";
import { BULTOS_EN_EL_PEDIDO } from "@/lib/ui/revision-110-61";

/**
 * 🔴 13-nov-2026 (propuesta): los bultos que bodega anotó al marcar Preparado,
 * amarrados por el N.° de pedido de la factura (`pedido_referencia`
 * «16-000002463» = pedido 2463 de esa MISMA empresa). Solo Preparado o
 * Recibido con bultos. Falla ABIERTA: sin lectura, la factura viaja sin ellos.
 */
export async function bultosDelPedido(
  filas: ReadonlyArray<{ empresa_key: string; pedido_referencia?: string | null }>,
): Promise<(f: { empresa_key: string; pedido_referencia?: string | null }) => { pedidoBultos?: number; pedidoPreparadoPor?: string | null; pedidoFacturas?: number }> {
  const idDe = pedidoDeReferencia;
  const ids = [...new Set(filas.map((f) => idDe(f.pedido_referencia)).filter((n): n is number => n != null))];
  const porClave = new Map<string, { bultos: number; preparado_por: string | null }>();
  if (ids.length > 0) {
    const { data, error } = await supabaseServer
      .from("pedidos_bodega_estado")
      .select("empresa_key, pedido_switch_id, bultos, preparado_por")
      .in("empresa_key", [...new Set(filas.map((f) => f.empresa_key))])
      .in("pedido_switch_id", ids)
      .in("estado", ["preparado", "recibido"]);
    if (error) console.error("[guias/bultos-del-pedido] bultos del pedido:", error.message);
    for (const r of (data ?? []) as Array<{ empresa_key: string; pedido_switch_id: number; bultos: number; preparado_por: string | null }>) {
      if (r.bultos != null) porClave.set(`${r.empresa_key}|${r.pedido_switch_id}`, r);
    }
  }
  // Revisión 110 · 61: ¿en cuántas facturas se partió el pedido? (0 casos el
  // 14-nov-2026). Con más de una, Etiquetas deja el campo vacío y da el total.
  // Falla ABIERTA a 1: sin lectura, se comporta como hasta hoy.
  const facturasPorPedido = new Map<string, number>();
  if (BULTOS_EN_EL_PEDIDO && porClave.size > 0) {
    const { data, error } = await supabaseServer
      .from("switch_facturas")
      .select("empresa_key, pedido_referencia")
      .eq("tipo_comprobante", TIPO_FACTURA)
      .in("empresa_key", [...new Set([...porClave.keys()].map((k) => k.split("|")[0]))])
      .in("pedido_referencia", [...new Set(filas.filter((f) => porClave.has(`${f.empresa_key}|${idDe(f.pedido_referencia)}`)).map((f) => String(f.pedido_referencia)))]);
    if (error) console.error("[guias/bultos-del-pedido] facturas del pedido:", error.message);
    for (const r of (data ?? []) as Array<{ empresa_key: string; pedido_referencia: string }>) {
      const k = `${r.empresa_key}|${idDe(r.pedido_referencia)}`;
      facturasPorPedido.set(k, (facturasPorPedido.get(k) ?? 0) + 1);
    }
  }
  return (f) => {
    const k = `${f.empresa_key}|${idDe(f.pedido_referencia)}`;
    const r = porClave.get(k);
    if (!r) return {};
    return BULTOS_EN_EL_PEDIDO
      ? { pedidoBultos: r.bultos, pedidoPreparadoPor: r.preparado_por, pedidoFacturas: Math.max(1, facturasPorPedido.get(k) ?? 1) }
      : { pedidoBultos: r.bultos, pedidoPreparadoPor: r.preparado_por };
  };
}
