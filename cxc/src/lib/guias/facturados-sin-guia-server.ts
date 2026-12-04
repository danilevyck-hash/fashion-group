// «Facturados» (26-nov-2026): lee de la BASE —nunca de Switch— las facturas del
// grupo de la ventana (5 días hábiles; `primerDiaDeFacturados`) que todavía no entraron a ninguna guía viva.
// Solo LEE. La regla pura vive en `facturados-sin-guia.ts`.

import { supabaseServer } from "@/lib/supabase-server";
import { leerPaginadoEnTandas, leerTodoPaginado } from "@/lib/supabase-paginado";
import { ACCIONES_QUE_EDITAN_GUIA, DESPACHOS_RAPIDO_2026_12, DIAS_GUIAS_RECIENTES } from "@/lib/ui/despachos-rapido-2026-12";
import { hoyPanama } from "@/lib/fecha-panama";
import { TIPO_FACTURA } from "@/lib/guias/atajos-facturas";
import { entraEnFacturados, primerDiaDeFacturados, esCobroSuelto, estaEnGuia, indiceEnGuia } from "@/lib/guias/facturados-sin-guia";
import { FACTURADOS_QUITAR_2026_11, claveQuitada, separarQuitadas } from "@/lib/ui/facturados-quitar-2026-11";
import { FACTURADOS_ANTERIORES_2026_11, esAnterior } from "@/lib/ui/facturados-anteriores-2026-11";
import { FACTURADOS_POR_CLIENTE_2026_11 } from "@/lib/ui/facturados-por-cliente-2026-11";
import { pedidoDeReferencia } from "@/lib/guias/pedidos-flujo-simple";
import { FACTURADOS_SIN_ANULADAS_2026_11, claveAnulada, facturasAnuladas } from "@/lib/ui/facturados-anuladas-nc-2026-11";
import { TIPO_VENTA_RESTA } from "@/lib/ventas/tipos-comprobante";

export interface FacturadoLeido {
  empresa_key: string;
  secuencial: string;
  fecha: string;
  subtotal: number | null;
  cliente_codigo: string | null;
  cliente_nombre: string | null;
  /** Bultos de sus etiquetas vivas; null = sin etiquetar. */
  bultos: number | null;
  /** Bultos que bodega anotó en su pedido (por `pedido_referencia` exacto, misma empresa); null = sin dato. */
  bultos_pedido?: number | null;
}

/** Una factura quitada a mano de Facturados (`guias_facturas_quitadas`). */
export interface QuitadaLeida extends FacturadoLeido {
  quitada_id: number;
  quitada_por: string;
  quitada_en: string;
}

interface FilaQuitada {
  id: number;
  empresa_key: string;
  secuencial: string;
  fecha_factura: string;
  quitada_por: string;
  quitada_en: string;
}

interface FilaFactura {
  id: number;
  empresa_key: string;
  secuencial: string;
  fecha: string;
  subtotal: number | string | null;
  total: number | string | null;
  cliente_switch_id: number | null;
  cliente_nombre: string | null;
  pedido_referencia: string | null;
  pedido_leido_en: string | null;
}

// La ventana sale de UN solo lugar (`primerDiaDeFacturados`): 5 días hábiles con el corte.
const desdeIso = (dia: string) => new Date(`${dia}T00:00:00-05:00`).toISOString();

type GuiaConRenglones = { id?: string; guia_items: Array<{ empresa: string | null; facturas: string | null; deleted: boolean | null }> | null };
// guia_items tiene su PROPIO `deleted`: filtrar solo la cabecera deja pasar renglones borrados.
const renglonesVivosDe = (guias: readonly GuiaConRenglones[]) => guias.flatMap((g) => (g.guia_items ?? []).filter((it) => !it.deleted));

/**
 * Los renglones de las guías vivas que pueden llevar una factura de las
 * ventanas de Facturados y de Nueva guía. 🔴 `DESPACHOS_RAPIDO_2026_12`: las
 * guías CREADAS en los últimos `DIAS_GUIAS_RECIENTES` días más las que se
 * EDITARON en esos días (bitácora `activity_logs`, `ACCIONES_QUE_EDITAN_GUIA`)
 * —era toda la historia y crecía sin fin—. Si la bitácora no se puede leer,
 * cae a toda la historia: ante la duda, la factura se da por guiada.
 */
export async function leerRenglonesVivos(ahora: number = Date.now()): Promise<Array<{ empresa: string | null; facturas: string | null }>> {
  if (!DESPACHOS_RAPIDO_2026_12) return leerRenglonesDeTodaLaHistoria();
  const desde = new Date(ahora - DIAS_GUIAS_RECIENTES * 86_400_000).toISOString();
  const [recientes, editadas] = await Promise.all([
    leerTodoPaginado<GuiaConRenglones>("guia_transporte (recientes)", (pedirCount, d, h) =>
      supabaseServer
        .from("guia_transporte")
        .select("id, guia_items(empresa, facturas, deleted)", pedirCount ? { count: "exact" } : {})
        .eq("deleted", false)
        .gte("created_at", desde)
        .order("id", { ascending: true })
        .range(d, h),
    ),
    guiasEditadasDesde(desde),
  ]);
  if (editadas === null) return leerRenglonesDeTodaLaHistoria();
  const ya = new Set(recientes.map((g) => g.id));
  const faltan = editadas.filter((id) => !ya.has(id));
  const viejas = await leerPaginadoEnTandas<GuiaConRenglones, string>("guia_transporte (editadas)", faltan, (tanda, pedirCount, d, h) =>
    supabaseServer
      .from("guia_transporte")
      .select("id, guia_items(empresa, facturas, deleted)", pedirCount ? { count: "exact" } : {})
      .eq("deleted", false)
      .in("id", tanda)
      .order("id", { ascending: true })
      .range(d, h),
  );
  return renglonesVivosDe([...recientes, ...viejas]);
}

/** Ids de las guías cuyos renglones se tocaron desde `desde`; `null` = no se pudo leer la bitácora. */
async function guiasEditadasDesde(desde: string): Promise<string[] | null> {
  try {
    const filas = await leerTodoPaginado<{ details: string | null }>("activity_logs (guías editadas)", (pedirCount, d, h) =>
      supabaseServer
        .from("activity_logs")
        .select("id, details", pedirCount ? { count: "exact" } : {})
        .eq("entity_type", "guias")
        .in("action", [...ACCIONES_QUE_EDITAN_GUIA])
        .gte("created_at", desde)
        .order("id", { ascending: true })
        .range(d, h),
    );
    const ids = new Set<string>();
    for (const f of filas) {
      try {
        const id = (JSON.parse(f.details ?? "null") as { guiaId?: unknown } | null)?.guiaId;
        if (typeof id === "string" && id) ids.add(id);
      } catch {
        /* un detalle ilegible no es una guía */
      }
    }
    return [...ids];
  } catch (e) {
    console.error("[guias/facturados] bitácora de guías:", e instanceof Error ? e.message : String(e));
    return null;
  }
}

/** ANTES_DE_DESPACHOS_RAPIDO: toda la historia de guías; queda como red si la bitácora falla. */
async function leerRenglonesDeTodaLaHistoria(): Promise<Array<{ empresa: string | null; facturas: string | null }>> {
  const guias = await leerTodoPaginado<GuiaConRenglones>(
    "guia_transporte (facturados)",
    (pedirCount, desde, hasta) =>
      supabaseServer
        .from("guia_transporte")
        .select("id, guia_items(empresa, facturas, deleted)", pedirCount ? { count: "exact" } : {})
        .eq("deleted", false)
        .order("id", { ascending: true })
        .range(desde, hasta),
  );
  return renglonesVivosDe(guias);
}

/** Las quitadas activas de la ventana (solo con `FACTURADOS_QUITAR_2026_11`). */
async function leerQuitadas(empresas: readonly string[], desdeDia: string): Promise<FilaQuitada[]> {
  if (!FACTURADOS_QUITAR_2026_11) return [];
  return leerTodoPaginado<FilaQuitada>("guias_facturas_quitadas", (pedirCount, desde, hasta) =>
    supabaseServer
      .from("guias_facturas_quitadas")
      .select("id, empresa_key, secuencial, fecha_factura, quitada_por, quitada_en", pedirCount ? { count: "exact" } : {})
      .in("empresa_key", [...empresas])
      .eq("deleted", false)
      .gte("fecha_factura", desdeDia)
      .order("id", { ascending: true })
      .range(desde, hasta),
  );
}

/**
 * Facturados y, aparte, las que se quitaron a mano (para «Ver quitadas») y las
 * que ya pasaron el corte (para «Ver anteriores», `FACTURADOS_ANTERIORES_2026_11`):
 * UNA lectura de la ventana larga, partida por `esAnterior`, con las mismas reglas.
 */
export async function leerFacturadosYQuitadas(
  empresas: readonly string[],
): Promise<{ facturados: FacturadoLeido[]; anteriores: FacturadoLeido[]; quitadas: QuitadaLeida[] }> {
  const hoy = hoyPanama();
  const desdeDia = FACTURADOS_ANTERIORES_2026_11 ? primerDiaDeFacturados(hoy, false) : primerDiaDeFacturados(hoy);
  const [filas, quitadas] = await Promise.all([leerFacturadosSinGuia(empresas, desdeDia), empresas.length ? leerQuitadas(empresas, desdeDia) : []]);
  const porClave = new Map(quitadas.map((q) => [claveQuitada({ ...q, fecha: q.fecha_factura }), q]));
  const partes = separarQuitadas(filas, new Set(porClave.keys()));
  return {
    facturados: partes.visibles.filter((f) => !esAnterior(f.fecha, hoy)),
    anteriores: partes.visibles.filter((f) => esAnterior(f.fecha, hoy)),
    quitadas: partes.quitadas.map((f) => {
      const q = porClave.get(claveQuitada(f))!;
      return { ...f, quitada_id: q.id, quitada_por: q.quitada_por, quitada_en: q.quitada_en };
    }),
  };
}

export async function leerFacturadosSinGuia(
  empresas: readonly string[],
  desdeDia: string = primerDiaDeFacturados(hoyPanama()),
): Promise<FacturadoLeido[]> {
  if (empresas.length === 0) return [];
  const [facturas, renglones, notas] = await Promise.all([
    leerTodoPaginado<FilaFactura>("switch_facturas (facturados)", (pedirCount, desde, hasta) =>
      supabaseServer
        .from("switch_facturas")
        .select("id, empresa_key, secuencial, fecha, subtotal, total, cliente_switch_id, cliente_nombre, pedido_referencia, pedido_leido_en", pedirCount ? { count: "exact" } : {})
        .in("empresa_key", [...empresas])
        .eq("tipo_comprobante", TIPO_FACTURA)
        .gte("fecha", desdeIso(desdeDia))
        .order("id", { ascending: true })
        .range(desde, hasta),
    ),
    leerRenglonesVivos(),
    leerNotasDeCredito(empresas, desdeDia),
  ]);
  const indice = indiceEnGuia(renglones);
  // La anulada con nota de crédito sale sola (`FACTURADOS_SIN_ANULADAS_2026_11`); se empareja ANTES del filtro de guía.
  const anuladas = facturasAnuladas(facturas, notas);
  const sinGuia = facturas.filter((f) => !anuladas.has(claveAnulada(f)) && !esCobroSuelto(f) && !estaEnGuia(indice, f.empresa_key, f.secuencial));
  if (sinGuia.length === 0) return [];

  // El CÓDIGO del cliente sale del puente por ID, nunca del nombre.
  const ids = [...new Set(sinGuia.map((f) => f.cliente_switch_id).filter((x): x is number => x != null))];
  const secuenciales = [...new Set(sinGuia.map((f) => f.secuencial))];
  // 🔴 `DESPACHOS_RAPIDO_2026_12`: los bultos del pedido van a la vez que clientes y etiquetas.
  const delPedidoP = FACTURADOS_POR_CLIENTE_2026_11 && DESPACHOS_RAPIDO_2026_12 ? bultosDePedidos(empresas, sinGuia) : null;
  const [clientes, etiquetas] = await Promise.all([
    ids.length
      ? leerTodoPaginado<{ empresa_key: string; cliente_switch_id: number; codigo: string | null; nombre: string | null }>(
          "switch_clientes (facturados)",
          (pedirCount, desde, hasta) =>
            supabaseServer
              .from("switch_clientes")
              .select("id, empresa_key, cliente_switch_id, codigo, nombre", pedirCount ? { count: "exact" } : {})
              .in("empresa_key", [...empresas])
              .in("cliente_switch_id", ids)
              .order("id", { ascending: true })
              .range(desde, hasta),
        )
      : Promise.resolve([]),
    leerTodoPaginado<{ empresa_key: string; secuencial: string; cajas: number | null }>(
      "guias_etiquetas (facturados)",
      (pedirCount, desde, hasta) =>
        supabaseServer
          .from("guias_etiquetas")
          .select("id, empresa_key, secuencial, cajas", pedirCount ? { count: "exact" } : {})
          .in("empresa_key", [...empresas])
          .in("secuencial", secuenciales)
          .or("deleted.is.null,deleted.eq.false")
          .order("id", { ascending: true })
          .range(desde, hasta),
    ),
  ]);
  const delPedido = delPedidoP ? await delPedidoP : FACTURADOS_POR_CLIENTE_2026_11 ? await bultosDePedidos(empresas, sinGuia) : null;
  const cliente = new Map(clientes.map((c) => [`${c.empresa_key}:${c.cliente_switch_id}`, c]));
  const bultos = new Map<string, number>();
  for (const e of etiquetas) {
    const k = `${e.empresa_key}:${e.secuencial}`;
    bultos.set(k, (bultos.get(k) ?? 0) + (e.cajas ?? 0));
  }

  return sinGuia
    .map((f) => {
      const c = f.cliente_switch_id != null ? cliente.get(`${f.empresa_key}:${f.cliente_switch_id}`) : undefined;
      const b = bultos.get(`${f.empresa_key}:${f.secuencial}`);
      const n = f.subtotal == null ? null : Number(f.subtotal);
      return {
        empresa_key: f.empresa_key,
        secuencial: f.secuencial,
        fecha: f.fecha,
        subtotal: Number.isFinite(n) ? n : null,
        cliente_codigo: c?.codigo ?? null,
        cliente_nombre: c?.nombre ?? f.cliente_nombre,
        bultos: b ? b : null,
        ...(delPedido ? { bultos_pedido: delPedido.get(`${f.empresa_key}|${pedidoDeReferencia(f.pedido_referencia)}`) ?? null } : {}),
      };
    })
    // Sin código no se puede saber si es el mostrador o D-108: se muestra (falla abierta).
    .filter((f) => f.cliente_codigo == null || entraEnFacturados(f.cliente_codigo));
}

/** Las notas de crédito de la ventana (solo con `FACTURADOS_SIN_ANULADAS_2026_11`). */
// ponytail: una NC del primer día que anuló una factura de ANTES de la ventana podría emparejar otra igual de adentro; leer facturas 7 días antes si llega a pasar.
async function leerNotasDeCredito(empresas: readonly string[], desdeDia: string): Promise<FilaFactura[]> {
  if (!FACTURADOS_SIN_ANULADAS_2026_11) return [];
  return leerTodoPaginado<FilaFactura>("switch_facturas (facturados, NC)", (pedirCount, desde, hasta) =>
    supabaseServer
      .from("switch_facturas")
      .select("id, empresa_key, secuencial, fecha, subtotal, total, cliente_switch_id, cliente_nombre, pedido_referencia, pedido_leido_en", pedirCount ? { count: "exact" } : {})
      .in("empresa_key", [...empresas])
      .eq("tipo_comprobante", TIPO_VENTA_RESTA)
      .gte("fecha", desdeIso(desdeDia))
      .order("id", { ascending: true })
      .range(desde, hasta),
  );
}

/**
 * Los bultos que bodega anotó al marcar Preparado, amarrados por el N.° de
 * pedido EXACTO de la factura (`16-000002463` = pedido 2463 de la MISMA
 * empresa), como en Etiquetas: Preparado o Recibido (al facturarse se cierra
 * solo). Falla ABIERTA: sin lectura, sin bultos del pedido («—»).
 */
async function bultosDePedidos(empresas: readonly string[], facturas: readonly FilaFactura[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const ids = [...new Set(facturas.map((f) => pedidoDeReferencia(f.pedido_referencia)).filter((n): n is number => n != null))];
  if (ids.length === 0) return out;
  try {
    const filas = await leerTodoPaginado<{ empresa_key: string; pedido_switch_id: number; bultos: number | null }>(
      "pedidos_bodega_estado (facturados)",
      (pedirCount, desde, hasta) =>
        supabaseServer
          .from("pedidos_bodega_estado")
          .select("empresa_key, pedido_switch_id, bultos", pedirCount ? { count: "exact" } : {})
          .in("empresa_key", [...empresas])
          .in("pedido_switch_id", ids)
          .in("estado", ["preparado", "recibido"])
          .order("empresa_key", { ascending: true })
          .order("pedido_switch_id", { ascending: true })
          .range(desde, hasta),
    );
    for (const r of filas) if (r.bultos) out.set(`${r.empresa_key}|${r.pedido_switch_id}`, r.bultos);
  } catch (e) {
    console.error("[guias/facturados] bultos del pedido:", e instanceof Error ? e.message : String(e));
  }
  return out;
}
