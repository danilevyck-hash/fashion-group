// «Vendido por tipo» — las lecturas (28-nov-2026; 29-nov-2026 por el valor de
// Switch). SOLO LEE.
//   · Las seis del grupo: `switch_factura_lineas` del período (días de Panamá),
//     facturas suman y notas de crédito restan (piezas y venta: la MISMA fuente
//     de siempre). El costo: el costo unitario del artículo en el período, de
//     `switch_articulo_diario` (costo ÷ piezas de lo facturado), × las piezas
//     netas. El valor (rubro / subrubro): la ficha `switch_articulo_info`
//     por empresa + código; sin ficha, el del renglón de factura más reciente.
//   · Multifashion: `switch_articulo_diario` (FA suma, NC resta: piezas, venta y
//     costo) + la marca de `switch_articulo_marca` por artículo.
// Devuelve un renglón por (empresa, código); las sumas las hace `agruparPorTipo`.

import { supabaseServer } from "@/lib/supabase-server";
import { leerTodoPaginado } from "@/lib/supabase-paginado";
import { campoDe } from "./inventario-por-tipo";
import { VG_SIN_PAREJAS_ANULADAS_2026_11 } from "@/lib/ui/vista-general-todo-a-la-vista-2026-11";
import {
  NOTA_DE_CREDITO,
  NOTA_DE_DEBITO,
  claveComprobante,
  esMultifashion,
  parejasQueSeAnulan,
  tieneTipo,
  type ArticuloVendido,
  type NotaComprobante,
} from "./vendido-por-tipo";

/** Páginas que se piden a la vez (un año del grupo son ~45 páginas). */
const SIMULTANEAS = 6;

const num = (v: unknown): number => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? ""));
  return Number.isFinite(x) ? x : 0;
};

/** `2026-11-01` → el instante en que empieza ese día en Panamá (UTC−5 fijo). */
const inicioDia = (d: string) => `${d}T00:00:00-05:00`;
function diaSiguiente(d: string): string {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
}

interface FilaDiario {
  empresa_key: string;
  articulo_id: number;
  codigo: string | null;
  descripcion: string | null;
  tipo: string;
  cantidad_total: number | string;
  venta_total: number | string;
  costo_total: number | string;
}

function leerDiario(empresas: readonly string[], desde: string, hasta: string) {
  return leerTodoPaginado<FilaDiario>(
    "switch_articulo_diario (vendido por tipo)",
    (c, d, h) =>
      supabaseServer
        .from("switch_articulo_diario")
        .select("empresa_key, articulo_id, codigo, descripcion, tipo, cantidad_total, venta_total, costo_total", c ? { count: "exact" } : {})
        .in("empresa_key", [...empresas])
        .gte("fecha", desde)
        .lte("fecha", hasta)
        .order("id", { ascending: true })
        .range(d, h),
    undefined,
    SIMULTANEAS,
  );
}

interface FilaLinea {
  empresa_key: string;
  tipo_comprobante: string;
  switch_factura_id: number;
  codigo: string | null;
  descripcion: string | null;
  cantidad: number | string;
  subtotal_con_descuento: number | string;
  fecha: string;
  rubro: string | null;
  subrubro: string | null;
}

async function leerGrupo(empresas: readonly string[], desde: string, hasta: string): Promise<ArticuloVendido[]> {
  if (empresas.length === 0) return [];
  const [lineas, diario, fichas, notas] = await Promise.all([
    leerTodoPaginado<FilaLinea>(
      "switch_factura_lineas (vendido por tipo)",
      (c, d, h) =>
        supabaseServer
          .from("switch_factura_lineas")
          .select("empresa_key, tipo_comprobante, switch_factura_id, codigo, descripcion, cantidad, subtotal_con_descuento, fecha, rubro, subrubro", c ? { count: "exact" } : {})
          .in("empresa_key", [...empresas])
          .gte("fecha", inicioDia(desde))
          .lt("fecha", inicioDia(diaSiguiente(hasta)))
          .order("id", { ascending: true })
          .range(d, h),
      undefined,
      SIMULTANEAS,
    ),
    leerDiario(empresas, desde, hasta),
    leerTodoPaginado<{ empresa_key: string; codigo: string; rubro: string | null; subrubro: string | null }>(
      "switch_articulo_info (vendido por tipo)",
      (c, d, h) =>
        supabaseServer
          .from("switch_articulo_info")
          .select("empresa_key, codigo, rubro, subrubro", c ? { count: "exact" } : {})
          .in("empresa_key", [...empresas])
          .order("empresa_key", { ascending: true })
          .order("articulo_id", { ascending: true })
          .range(d, h),
      undefined,
      SIMULTANEAS,
    ),
    // ND y NC del período: las parejas que se anulan no mueven los renglones.
    VG_SIN_PAREJAS_ANULADAS_2026_11
      ? leerTodoPaginado<NotaComprobante>(
          "switch_facturas ND/NC (vendido por tipo)",
          (c, d, h) =>
            supabaseServer
              .from("switch_facturas")
              .select("empresa_key, switch_factura_id, tipo_comprobante, cliente_switch_id, fecha, subtotal", c ? { count: "exact" } : {})
              .in("empresa_key", [...empresas])
              .in("tipo_comprobante", [NOTA_DE_DEBITO, NOTA_DE_CREDITO])
              .gte("fecha", inicioDia(desde))
              .lt("fecha", inicioDia(diaSiguiente(hasta)))
              .order("id", { ascending: true })
              .range(d, h),
          undefined,
          SIMULTANEAS,
        )
      : Promise.resolve([] as NotaComprobante[]),
  ]);
  const anuladas = parejasQueSeAnulan(notas);
  // La regla de Inventario: Active Shoes por rubro, el resto por subrubro.
  const valor = new Map(fichas.map((f) => [`${f.empresa_key}|${f.codigo}`, campoDe(f.empresa_key) === "Rubro" ? f.rubro : f.subrubro]));
  // Costo unitario de lo FACTURADO en el período (las NC no mueven el promedio).
  const cu = new Map<string, { q: number; c: number }>();
  for (const f of diario) {
    if (f.tipo === "NC") continue;
    const k = `${f.empresa_key}|${f.codigo}`;
    const a = cu.get(k) ?? { q: 0, c: 0 };
    a.q += num(f.cantidad_total);
    a.c += num(f.costo_total);
    cu.set(k, a);
  }
  const m = new Map<string, ArticuloVendido>();
  // Sin ficha (código que ya no existe en Switch): el valor de su renglón de
  // factura MÁS RECIENTE del período, mismo campo. Solo para agrupar; no se escribe nada.
  const deLaFactura = new Map<string, { fecha: string; v: string }>();
  for (const f of lineas) {
    if (anuladas.has(claveComprobante(f.empresa_key, f.tipo_comprobante, f.switch_factura_id))) continue;
    const signo = f.tipo_comprobante === NOTA_DE_CREDITO ? -1 : 1;
    const codigo = f.codigo ?? "(sin código)";
    const k = `${f.empresa_key}|${codigo}`;
    const a = m.get(k) ?? { empresa: f.empresa_key, codigo, descripcion: f.descripcion ?? "", tipo: valor.get(k)?.trim() || null, piezas: 0, venta: 0, costo: null };
    a.piezas += signo * num(f.cantidad);
    a.venta += signo * num(f.subtotal_con_descuento);
    m.set(k, a);
    const v = (campoDe(f.empresa_key) === "Rubro" ? f.rubro : f.subrubro)?.trim();
    const prev = deLaFactura.get(k);
    if (v && (!prev || f.fecha > prev.fecha)) deLaFactura.set(k, { fecha: f.fecha, v });
  }
  for (const [k, a] of m) {
    const c = cu.get(k);
    a.costo = c && c.q > 0 && c.c > 0 ? a.piezas * (c.c / c.q) : null;
    a.tipo ??= deLaFactura.get(k)?.v ?? null;
  }
  return [...m.values()].filter((a) => a.piezas !== 0 || a.venta !== 0);
}

async function leerMultifashion(empresa: string, desde: string, hasta: string): Promise<ArticuloVendido[]> {
  const [dias, marcas] = await Promise.all([
    leerDiario([empresa], desde, hasta),
    leerTodoPaginado<{ articulo_id: number; marca_nombre: string | null }>(
      "switch_articulo_marca (vendido por tipo)",
      (c, d, h) =>
        supabaseServer
          .from("switch_articulo_marca")
          .select("articulo_id, marca_nombre", c ? { count: "exact" } : {})
          .eq("empresa_key", empresa)
          .order("articulo_id", { ascending: true })
          .range(d, h),
      undefined,
      SIMULTANEAS,
    ),
  ]);
  const marca = new Map(marcas.map((x) => [x.articulo_id, x.marca_nombre]));
  const m = new Map<number, ArticuloVendido & { conCosto: boolean }>();
  for (const f of dias) {
    const signo = f.tipo === "NC" ? -1 : 1;
    const a = m.get(f.articulo_id) ?? {
      empresa,
      codigo: f.codigo ?? String(f.articulo_id),
      descripcion: f.descripcion ?? "",
      tipo: marca.get(f.articulo_id)?.trim() || null,
      piezas: 0,
      venta: 0,
      costo: 0,
      conCosto: false,
    };
    a.piezas += signo * num(f.cantidad_total);
    a.venta += signo * num(f.venta_total);
    a.costo = (a.costo ?? 0) + signo * num(f.costo_total);
    if (signo > 0 && num(f.costo_total) > 0) a.conCosto = true;
    m.set(f.articulo_id, a);
  }
  return [...m.values()]
    .filter((a) => a.piezas !== 0 || a.venta !== 0)
    .map(({ conCosto, ...a }) => ({ ...a, costo: conCosto ? a.costo : null }));
}

/** Los artículos vendidos de esas empresas en el rango (días de Panamá, inclusive). */
export async function leerVendidoPorTipo(empresas: readonly string[], desde: string, hasta: string): Promise<ArticuloVendido[]> {
  const conTipo = empresas.filter(tieneTipo);
  const partes = await Promise.all([
    leerGrupo(conTipo.filter((e) => !esMultifashion(e)), desde, hasta),
    ...conTipo.filter(esMultifashion).map((e) => leerMultifashion(e, desde, hasta)),
  ]);
  return partes.flat();
}
