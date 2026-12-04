/**
 * 🔴 LOS BULTOS DEL PEDIDO TAMBIÉN LLEGAN POR EL RESPALDO (30-nov-2026).
 *
 * 🩸 La factura Fashion Shoes 11-000002677 se facturó a las 16:53 UTC y el sync
 * leyó su pedido (16-000002251, Recibido con 109 bultos) a las 17:02. Abierta
 * Etiquetas antes, la lista llegó sin pedido; el respaldo
 * (`/api/guias/etiquetas/pedido`) devolvía solo el N.° y «Bultos» quedaba vacío.
 * Hoy el respaldo trae también los bultos (la MISMA `bultosDelPedido` de la
 * lista) y estas funciones puras los ponen en la factura y en el campo.
 * 🔴 Lo escrito a mano no se pisa: solo se llena un campo vacío, y una sola vez.
 */
import { BULTOS_EN_EL_PEDIDO } from "@/lib/ui/revision-110-61";

export interface BultosDelPedido {
  pedidoBultos?: number;
  pedidoPreparadoPor?: string | null;
  pedidoFacturas?: number;
  /** 30-nov-2026: el pedido no traía bultos y salieron de las etiquetas vivas de la factura. */
  bultosDeEtiqueta?: boolean;
}

/**
 * Revisión 110 · 61: el número del pedido va puesto en «Bultos»… salvo que el
 * pedido esté en más de una factura: ahí queda vacío (la nota da el total).
 */
export function bultosParaElCampo(h: { pedidoBultos?: number; pedidoFacturas?: number } | undefined): string {
  if (!h?.pedidoBultos) return "";
  if (BULTOS_EN_EL_PEDIDO && (h.pedidoFacturas ?? 1) > 1) return "";
  return String(h.pedidoBultos);
}

interface FacturaConBultos extends BultosDelPedido {
  empresa_key: string;
  secuencial: string;
  switch_factura_id?: number | null;
}

/**
 * Pone en cada factura que vino SIN bultos los que trajo el respaldo
 * (`porId`: `empresa|switch_factura_id` → bultos). Devuelve la lista nueva y,
 * por clave de factura (`empresa-secuencial`), lo que va al campo «Bultos».
 */
export function conBultosDelRespaldo<F extends FacturaConBultos>(
  facturas: readonly F[],
  porId: ReadonlyMap<string, BultosDelPedido>,
): { facturas: F[]; nuevas: Map<string, string> } {
  const nuevas = new Map<string, string>();
  const lista = facturas.map((f) => {
    if (f.pedidoBultos != null || f.switch_factura_id == null) return f;
    const b = porId.get(`${f.empresa_key}|${f.switch_factura_id}`);
    if (b?.pedidoBultos == null) return f;
    const con = { ...f, ...b };
    nuevas.set(`${f.empresa_key}-${f.secuencial}`, bultosParaElCampo(con));
    return con;
  });
  return { facturas: lista, nuevas };
}

/**
 * 🔴 4-dic-2026 (Daniel: «el de bodega se pone a etiquetar y no le aparece la
 * cantidad de bultos»). Lo que va al campo «Bultos» de cada factura que YA
 * trae los bultos de su pedido en la lista (`facturas-cliente`). 🩸 Marcada
 * desde «o N.° de factura» (que no trae bultos) o desde el buscador ANTES de
 * que llegara la lista, el campo quedaba vacío para siempre: la lista sí los
 * traía, pero solo el respaldo llenaba el campo, y esa factura ya no pasaba
 * por el respaldo (su pedido ya estaba leído).
 */
export function bultosDeLaLista(facturas: ReadonlyArray<BultosDelPedido & { empresa_key: string; secuencial: string }>): Map<string, string> {
  const out = new Map<string, string>();
  for (const f of facturas) {
    const b = bultosParaElCampo(f);
    if (b) out.set(`${f.empresa_key}-${f.secuencial}`, b);
  }
  return out;
}

/** Como `llenarBultosVacios`, pero cada factura se llena UNA sola vez: si bodega borra el número, no vuelve. */
export function llenarUnaVez<M extends { clave: string; bultos: string }>(
  marcadas: readonly M[],
  nuevas: ReadonlyMap<string, string>,
  yaLlenadas: Set<string>,
): M[] {
  const pendientes = new Map([...nuevas].filter(([c]) => !yaLlenadas.has(c)));
  const out = llenarBultosVacios(marcadas, pendientes);
  out.forEach((m, i) => { if (m !== marcadas[i]) yaLlenadas.add(m.clave); });
  return out;
}

/** Llena «Bultos» de lo marcado SOLO si está vacío: lo escrito a mano manda. */
export function llenarBultosVacios<M extends { clave: string; bultos: string }>(
  marcadas: readonly M[],
  nuevas: ReadonlyMap<string, string>,
): M[] {
  return marcadas.map((m) => {
    const b = nuevas.get(m.clave);
    return m.bultos === "" && b ? { ...m, bultos: b } : m;
  });
}
