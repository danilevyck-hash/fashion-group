/**
 * Los bultos escritos al etiquetar pasan al pedido que no tenía (4-dic-2026,
 * `BULTOS_AL_ETIQUETAR_2026_12`; el porqué, en ese archivo).
 * Falla ABIERTA: la etiqueta ya está guardada; si algo falla, se calla.
 */
import { supabaseServer } from "@/lib/supabase-server";
import { logActivity } from "@/lib/log-activity";
import { pedidoDeReferencia, validarCantidadBultos } from "./pedidos-flujo-simple";
import { ROLES_CAMBIAR_BULTOS, columnasSoloBultos } from "@/lib/ui/revision-110-61";
import { BULTOS_AL_ETIQUETAR_2026_12 } from "@/lib/ui/bultos-al-etiquetar-2026-12";

export interface FacturaEtiquetada {
  switch_factura_id: number | null;
  cajas: number;
}

/**
 * Pura: qué pedido recibe qué número. Solo el pedido que está en UNA factura,
 * con número válido (1–9999) y sin bultos anotados.
 */
export function bultosParaPedidos(
  etiquetadas: ReadonlyArray<FacturaEtiquetada>,
  pedidoDeFactura: ReadonlyMap<number, string | null>,
  facturasPorPedido: ReadonlyMap<number, number>,
  bultosDelPedido: ReadonlyMap<number, number | null>,
): Map<number, number> {
  const out = new Map<number, number>();
  for (const e of etiquetadas) {
    if (e.switch_factura_id == null) continue;
    const pedido = pedidoDeReferencia(pedidoDeFactura.get(e.switch_factura_id));
    if (pedido == null || !bultosDelPedido.has(pedido)) continue; // sin fila de bodega: no se crea
    if (bultosDelPedido.get(pedido) != null) continue; // lo anotado por bodega manda
    if ((facturasPorPedido.get(pedido) ?? 0) !== 1) continue; // partido: la etiqueta no es el total
    const v = validarCantidadBultos(e.cajas);
    if (v.ok) out.set(pedido, v.valor!);
  }
  return out;
}

export async function anotarBultosDeEtiquetas(
  empresa: string,
  etiquetadas: ReadonlyArray<FacturaEtiquetada>,
  rol: string,
  quien: string,
  userName?: string,
): Promise<string[]> {
  if (!BULTOS_AL_ETIQUETAR_2026_12 || !(ROLES_CAMBIAR_BULTOS as readonly string[]).includes(rol)) return [];
  const ids = [...new Set(etiquetadas.map((e) => e.switch_factura_id).filter((n): n is number => typeof n === "number"))];
  if (ids.length === 0) return [];
  try {
    const { data: facs, error: fErr } = await supabaseServer
      .from("switch_facturas")
      .select("switch_factura_id, pedido_referencia")
      .eq("empresa_key", empresa)
      .in("switch_factura_id", ids);
    if (fErr) throw new Error(fErr.message);
    const pedidoDeFactura = new Map(((facs ?? []) as Array<{ switch_factura_id: number; pedido_referencia: string | null }>)
      .map((f) => [Number(f.switch_factura_id), f.pedido_referencia]));
    const refs = [...new Set([...pedidoDeFactura.values()].filter((r): r is string => pedidoDeReferencia(r) != null))];
    if (refs.length === 0) return [];
    const pedidos = refs.map((r) => pedidoDeReferencia(r)!);
    const [cuenta, bodega] = await Promise.all([
      supabaseServer.from("switch_facturas").select("pedido_referencia")
        .eq("empresa_key", empresa).eq("tipo_comprobante", "Factura").in("pedido_referencia", refs),
      supabaseServer.from("pedidos_bodega_estado").select("pedido_switch_id, estado, bultos")
        .eq("empresa_key", empresa).in("pedido_switch_id", pedidos),
    ]);
    if (cuenta.error) throw new Error(cuenta.error.message);
    if (bodega.error) throw new Error(bodega.error.message);
    const facturasPorPedido = new Map<number, number>();
    for (const f of (cuenta.data ?? []) as Array<{ pedido_referencia: string }>) {
      const p = pedidoDeReferencia(f.pedido_referencia)!;
      facturasPorPedido.set(p, (facturasPorPedido.get(p) ?? 0) + 1);
    }
    const filas = (bodega.data ?? []) as Array<{ pedido_switch_id: number; estado: string; bultos: number | null }>;
    const plan = bultosParaPedidos(
      etiquetadas, pedidoDeFactura, facturasPorPedido,
      new Map(filas.map((f) => [Number(f.pedido_switch_id), f.bultos])),
    );
    const anotados: string[] = [];
    for (const [pedido, bultos] of plan) {
      // `.is("bultos", null)`: si bodega lo anotó entretanto, no se pisa.
      const { data: escritas, error } = await supabaseServer
        .from("pedidos_bodega_estado")
        .update(columnasSoloBultos(bultos))
        .eq("empresa_key", empresa)
        .eq("pedido_switch_id", pedido)
        .is("bultos", null)
        .select("estado");
      if (error || !escritas?.length) continue;
      const estado = (escritas[0] as { estado: string }).estado;
      await logActivity(
        rol,
        "cambiar_bultos",
        "pedidos_bodega_estado",
        { pedido: `${empresa}:${pedido}`, estado, antes: null, despues: bultos, por: quien, en: new Date().toISOString(), origen: "etiqueta" },
        userName,
      );
      anotados.push(`16-${String(pedido).padStart(9, "0")}`);
    }
    return anotados;
  } catch (e) {
    console.error("[etiquetas] bultos al pedido:", e instanceof Error ? e.message : String(e));
    return [];
  }
}
