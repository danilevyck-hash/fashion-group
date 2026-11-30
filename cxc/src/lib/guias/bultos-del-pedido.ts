/**
 * Los bultos de cada factura (13-nov-2026), en UN lugar. La leen los TRES
 * caminos: la lista de facturas (`/api/guias/facturas-cliente`: Etiquetas y la
 * sugerencia al crear o editar una guía, `AmarreDeFacturas`) y el respaldo que
 * lee el N.° de pedido del panel (`/api/guias/etiquetas/pedido`, 30-nov-2026).
 *
 * 🔴 ORDEN (30-nov-2026, Daniel): primero el PEDIDO (lo que bodega anotó al
 * marcar Preparado); si el pedido no trae bultos —sin fila, sin Preparado o
 * Recibido, o vacío—, la suma de `cajas` de las ETIQUETAS VIVAS de esa misma
 * factura (misma empresa). 🩸 GT-332: la 11-000003429 de Fashion Wear tenía
 * su pedido 16-000002958 sin fila en bodega, pero la etiqueta 291 (6 cajas)
 * sí existía, y la sugerencia salía sin bultos.
 * La regla del pedido partido en varias facturas sigue igual (solo aplica al
 * pedido). Falla ABIERTA: sin lectura, la factura viaja sin bultos.
 */
import { supabaseServer } from "@/lib/supabase-server";
import { leerTodoPaginado } from "@/lib/supabase-paginado";
import { pedidoDeReferencia } from "@/lib/guias/pedidos-flujo-simple";
import { TIPO_FACTURA } from "@/lib/guias/atajos-facturas";
import { BULTOS_EN_EL_PEDIDO } from "@/lib/ui/revision-110-61";
import { BULTOS_DE_LA_ETIQUETA_2026_11 } from "@/lib/ui/bultos-de-la-etiqueta-2026-11";
import type { BultosDelPedido } from "@/lib/guias/bultos-del-respaldo";

export interface FacturaParaBultos {
  empresa_key: string;
  pedido_referencia?: string | null;
  secuencial?: string | null;
  switch_factura_id?: number | string | null;
}

/** La suma de cajas de las etiquetas VIVAS, por `empresa|secuencial` y `empresa|#id`. */
async function cajasDeEtiquetas(filas: ReadonlyArray<FacturaParaBultos>): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const empresas = [...new Set(filas.map((f) => f.empresa_key))];
  const secuenciales = [...new Set(filas.map((f) => String(f.secuencial ?? "")).filter(Boolean))];
  const ids = [...new Set(filas.map((f) => Number(f.switch_factura_id)).filter((n) => Number.isFinite(n) && n > 0))];
  if (empresas.length === 0 || (secuenciales.length === 0 && ids.length === 0)) return out;
  type Fila = { id: number; empresa_key: string; secuencial: string | null; switch_factura_id: number | null; cajas: number | null };
  const leer = (col: "secuencial" | "switch_factura_id", valores: ReadonlyArray<string | number>) =>
    valores.length === 0
      ? Promise.resolve([] as Fila[])
      : leerTodoPaginado<Fila>(`guias_etiquetas (bultos, ${col})`, (pedirCount, desde, hasta) =>
          supabaseServer
            .from("guias_etiquetas")
            .select("id, empresa_key, secuencial, switch_factura_id, cajas", pedirCount ? { count: "exact" } : {})
            .in("empresa_key", empresas)
            .in(col, [...valores])
            .or("deleted.is.null,deleted.eq.false")
            .order("id", { ascending: true })
            .range(desde, hasta),
        );
  const [porSec, porId] = await Promise.all([leer("secuencial", secuenciales), leer("switch_factura_id", ids)]);
  const vistas = new Set<number>();
  for (const e of [...porSec, ...porId]) {
    if (vistas.has(e.id)) continue;
    vistas.add(e.id);
    const cajas = Number(e.cajas ?? 0);
    if (!(cajas > 0)) continue;
    if (e.secuencial) out.set(`${e.empresa_key}|${e.secuencial}`, (out.get(`${e.empresa_key}|${e.secuencial}`) ?? 0) + cajas);
    if (e.switch_factura_id != null) out.set(`${e.empresa_key}|#${e.switch_factura_id}`, (out.get(`${e.empresa_key}|#${e.switch_factura_id}`) ?? 0) + cajas);
  }
  return out;
}

export async function bultosDelPedido(
  filas: ReadonlyArray<FacturaParaBultos>,
): Promise<(f: FacturaParaBultos) => BultosDelPedido> {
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
    for (const r of (data ?? []) as Array<{ empresa_key: string; pedido_switch_id: number; bultos: number | null; preparado_por: string | null }>) {
      if (r.bultos != null && r.bultos > 0) porClave.set(`${r.empresa_key}|${r.pedido_switch_id}`, { bultos: r.bultos, preparado_por: r.preparado_por });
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
  // Las etiquetas, solo para las facturas cuyo pedido no trajo bultos.
  let deEtiquetas = new Map<string, number>();
  if (BULTOS_DE_LA_ETIQUETA_2026_11) {
    const sinPedido = filas.filter((f) => !porClave.has(`${f.empresa_key}|${idDe(f.pedido_referencia)}`));
    try {
      deEtiquetas = await cajasDeEtiquetas(sinPedido);
    } catch (e) {
      console.error("[guias/bultos-del-pedido] etiquetas:", e instanceof Error ? e.message : String(e));
    }
  }
  return (f) => {
    const k = `${f.empresa_key}|${idDe(f.pedido_referencia)}`;
    const r = porClave.get(k);
    if (r) {
      return BULTOS_EN_EL_PEDIDO
        ? { pedidoBultos: r.bultos, pedidoPreparadoPor: r.preparado_por, pedidoFacturas: Math.max(1, facturasPorPedido.get(k) ?? 1) }
        : { pedidoBultos: r.bultos, pedidoPreparadoPor: r.preparado_por };
    }
    const cajas =
      (f.secuencial ? deEtiquetas.get(`${f.empresa_key}|${f.secuencial}`) : undefined) ??
      (f.switch_factura_id != null ? deEtiquetas.get(`${f.empresa_key}|#${f.switch_factura_id}`) : undefined);
    return cajas ? { pedidoBultos: cajas, bultosDeEtiqueta: true } : {};
  };
}
