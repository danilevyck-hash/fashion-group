// ─────────────────────────────────────────────────────────────────────────────
// VISTA GENERAL › «VENDIDO POR TIPO» (28-nov-2026, `VG_UTILIDAD_Y_VENDIDO_POR_TIPO_2026_11`).
// Módulo PURO: lo leen la ruta, la pantalla, las pruebas y el cuadre
// (`scripts/_verif-vendido-por-tipo.ts`).
//
// 🔴 29-nov-2026 (Daniel: «cambia lo que te dije»): ya no hay clasificación
// propia. Cada fila es el valor de Switch TAL CUAL, de la ficha del artículo
// (`switch_articulo_info`, empresa + código), con la MISMA regla de la tarjeta
// de Inventario (`campoDe`): Active Shoes por rubro, Multifashion por marca, el
// resto por subrubro. Lo que no tiene ficha va a «Sin subrubro» / «Sin rubro» /
// «Sin marca», al final. Cada fila: venta, piezas y utilidad ($ y %); las notas
// de crédito RESTAN. Boston: Switch no trae sus renglones → la tarjeta lo dice.
// ─────────────────────────────────────────────────────────────────────────────

import { VG_VENTAS_CON_UTILIDAD_Y_ANIOS_2026_11 } from "@/lib/ui/vista-general-ventas-anios-2026-11";
import { MAX_VALORES, campoDe } from "./inventario-por-tipo";

const BOSTON = "confecciones_boston";
const MULTIFASHION = "american_classic";

/** ¿La empresa tiene renglones por artículo? Boston no. */
export const tieneTipo = (empresa: string): boolean => empresa !== BOSTON;

export const esMultifashion = (empresa: string): boolean => empresa === MULTIFASHION;
export const esBoston = (empresa: string): boolean => empresa === BOSTON;

// ── El período (su propio desplegable; el resto de la Vista general es «hoy») ──

export type PeriodoTipo = "anio" | "mes" | "12m" | `a${number}`;

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/**
 * Años anteriores en el desplegable (28-nov-2026, Daniel: «Si y así con todas
 * las empresas»): los DOS años cerrados anteriores. 2023 queda fuera: su rubro
 * traía la línea («REEBOK CLASSICS CORE FTW MEN») y no el tipo, y caía en «Otros».
 */
export const ANIOS_ATRAS = 2;

/**
 * Desde qué año hay ventas con renglón por empresa (medido 28-nov-2026). Solo
 * se anotan las que empiezan DENTRO de la ventana: Joystep no tiene 2024.
 */
export const PRIMER_ANIO_CON_VENTAS: Readonly<Record<string, number>> = { joystep: 2025 };

/** Los años anteriores que se ofrecen para estas empresas (alguna con tipo y con ventas ese año). */
export function aniosAnteriores(hoy: string, empresas: readonly string[]): number[] {
  if (!VG_VENTAS_CON_UTILIDAD_Y_ANIOS_2026_11) return [];
  const y = Number(hoy.slice(0, 4));
  const out: number[] = [];
  for (let a = y - 1; a >= y - ANIOS_ATRAS; a--) {
    if (empresas.some((e) => tieneTipo(e) && (PRIMER_ANIO_CON_VENTAS[e] ?? 0) <= a)) out.push(a);
  }
  return out;
}

/** El primero es el que abre (el año en curso); después los años anteriores, el mes y 12 meses. */
export function opcionesPeriodoTipo(hoy: string, empresas: readonly string[] = []): { valor: PeriodoTipo; etiqueta: string }[] {
  const anio = hoy.slice(0, 4);
  return [
    { valor: "anio", etiqueta: `Año ${anio}` },
    ...aniosAnteriores(hoy, empresas).map((a) => ({ valor: `a${a}` as PeriodoTipo, etiqueta: `Año ${a}` })),
    { valor: "mes", etiqueta: `${MESES[Number(hoy.slice(5, 7)) - 1]} ${anio}` },
    { valor: "12m", etiqueta: "Últimos 12 meses" },
  ];
}

/** Lo que no se entiende, o un año fuera de la ventana, abre en el año en curso. */
export function periodoTipoValido(v: string | null | undefined, hoy: string): PeriodoTipo {
  if (v === "mes" || v === "12m") return v;
  const m = /^a(\d{4})$/.exec(v ?? "");
  const y = Number(hoy.slice(0, 4));
  if (VG_VENTAS_CON_UTILIDAD_Y_ANIOS_2026_11 && m && Number(m[1]) < y && Number(m[1]) >= y - ANIOS_ATRAS) return v as PeriodoTipo;
  return "anio";
}

/**
 * Días de Panamá, ambos inclusive, hasta HOY. «Últimos 12 meses» = 12 meses de
 * calendario que terminan en el mes en curso (la ventana de Ventas, `periodo.ts`).
 * Un año anterior va entero: 1-ene al 31-dic.
 */
export function rangoPeriodoTipo(p: PeriodoTipo, hoy: string): { desde: string; hasta: string } {
  const y = Number(hoy.slice(0, 4));
  const m = Number(hoy.slice(5, 7));
  if (p.startsWith("a") && p !== "anio") return { desde: `${p.slice(1)}-01-01`, hasta: `${p.slice(1)}-12-31` };
  if (p === "mes") return { desde: `${hoy.slice(0, 7)}-01`, hasta: hoy };
  if (p === "anio") return { desde: `${y}-01-01`, hasta: hoy };
  const total = y * 12 + (m - 1) - 11;
  const mm = String((total % 12) + 1).padStart(2, "0");
  return { desde: `${Math.floor(total / 12)}-${mm}-01`, hasta: hoy };
}

// ── Las sumas ───────────────────────────────────────────────────────────────

/** Un artículo con lo neto del período (facturas − notas de crédito). */
export interface ArticuloVendido {
  empresa: string;
  codigo: string;
  descripcion: string;
  /** Rubro / subrubro / marca de la ficha de Switch; null = sin ficha. */
  tipo: string | null;
  piezas: number;
  venta: number;
  /** null = sin costo en Switch (no entra a la utilidad). */
  costo: number | null;
}

export interface FilaTipo {
  tipo: string;
  piezas: number;
  venta: number;
  /** Venta − costo de lo que tiene costo; null si nada lo tiene. */
  utilidad: number | null;
  /** 0–1 sobre la venta CON costo; null sin base. */
  margen: number | null;
}

export interface VendidoPorTipo {
  /** Todo el período (cuadra con la fuente). */
  total: FilaTipo;
  /** Los valores con nombre (mayor venta primero), «+N más» y los «Sin …» al final. */
  filas: FilaTipo[];
  /** El artículo → la fila en que se dibuja. */
  visible: (a: ArticuloVendido) => string;
}

/** «Sin subrubro» / «Sin rubro» / «Sin marca» según la empresa. */
export const sinValor = (empresa: string): string => `Sin ${campoDe(empresa).toLowerCase()}`;
const claveDe = (a: ArticuloVendido): string => a.tipo?.trim() || sinValor(a.empresa);
const esSin = (a: ArticuloVendido): boolean => !a.tipo?.trim();

function sumar(tipo: string, arts: readonly ArticuloVendido[]): FilaTipo {
  let piezas = 0, venta = 0, ventaConCosto = 0, utilidad = 0, conCosto = false;
  for (const a of arts) {
    piezas += a.piezas;
    venta += a.venta;
    if (a.costo != null) {
      conCosto = true;
      ventaConCosto += a.venta;
      utilidad += a.venta - a.costo;
    }
  }
  return { tipo, piezas, venta, utilidad: conCosto ? utilidad : null, margen: conCosto && ventaConCosto > 0 ? utilidad / ventaConCosto : null };
}

/**
 * Suma por valor de Switch. Con varias empresas («Fashion Group») el MISMO
 * valor se suma entre empresas. Quedan los `MAX_VALORES` de más venta; el resto
 * se pliega en «+N más» y lo que no tiene ficha va al final. Las filas suman
 * EXACTO el total.
 */
export function agruparPorTipo(articulos: readonly ArticuloVendido[]): VendidoPorTipo {
  const conNombre = new Map<string, ArticuloVendido[]>();
  const sin = new Map<string, ArticuloVendido[]>();
  for (const a of articulos) {
    const m = esSin(a) ? sin : conNombre;
    const k = claveDe(a);
    m.set(k, [...(m.get(k) ?? []), a]);
  }
  const orden = [...conNombre.entries()]
    .map(([t, arts]) => sumar(t, arts))
    .sort((a, b) => b.venta - a.venta || a.tipo.localeCompare(b.tipo, "es"));
  const quedan = new Set(orden.slice(0, MAX_VALORES).map((f) => f.tipo));
  const resto = orden.slice(MAX_VALORES);
  const mas = `+${resto.length} más`;
  const filas = [
    ...orden.slice(0, MAX_VALORES),
    ...(resto.length ? [sumar(mas, resto.flatMap((f) => conNombre.get(f.tipo) ?? []))] : []),
    ...[...sin.entries()].map(([t, arts]) => sumar(t, arts)),
  ];
  const visible = (a: ArticuloVendido) => (esSin(a) || quedan.has(claveDe(a)) ? claveDe(a) : mas);
  return { total: sumar("Total", articulos), filas, visible };
}

/** Los artículos que forman una fila (lo que se ve al tocarla), de más a menos venta. */
export function articulosDeFila(articulos: readonly ArticuloVendido[], r: VendidoPorTipo, tipo: string): ArticuloVendido[] {
  return articulos
    .filter((a) => r.visible(a) === tipo)
    .sort((a, b) => b.venta - a.venta || b.piezas - a.piezas || a.codigo.localeCompare(b.codigo));
}

/** «1,234» · «−175». */
export const piezasTexto = (n: number): string => `${n < 0 ? "−" : ""}${Math.abs(Math.round(n)).toLocaleString("en-US")}`;

/** «23%» · «−4%» · «—» sin base (porcentajes sin decimal). */
export function margenTexto(p: number | null): string {
  if (p == null) return "—";
  const r = Math.round(p * 100);
  return `${r < 0 ? "−" : ""}${Math.abs(r)}%`;
}

/**
 * 🔴 EL TOTAL DICE LO MISMO QUE VENTAS (29-nov-2026, Daniel). Con «Año» y con el
 * mes en curso, el Total es la venta de las FACTURAS (la de Ventas y la que mide
 * el ▲% contra el año pasado); las filas siguen por artículo y lo que falta
 * (lo vendido hoy, lo que no trae renglón) sale en «Sin detalle por artículo»,
 * así filas + esa fila = Total. Sin venta de facturas, todo queda como venía.
 */
export const ROTULO_SIN_DETALLE = "Sin detalle por artículo";

export function totalConFacturas(total: FilaTipo, ventaFacturas: number | null | undefined): { total: FilaTipo; sinDetalle: number | null } {
  if (ventaFacturas == null || !Number.isFinite(ventaFacturas)) return { total, sinDetalle: null };
  const dif = ventaFacturas - total.venta;
  return { total: { ...total, venta: ventaFacturas }, sinDetalle: Math.abs(dif) < 0.005 ? null : dif };
}

// ── Parejas ND + NC que se anulan (30-nov-2026, `VG_SIN_PAREJAS_ANULADAS_2026_11`) ──

export const NOTA_DE_DEBITO = "Nota de Débito";
export const NOTA_DE_CREDITO = "Nota de Crédito";

export interface NotaComprobante {
  empresa_key: string;
  switch_factura_id: number;
  tipo_comprobante: string;
  cliente_switch_id: number | null;
  fecha: string;
  subtotal: number | string;
}

/** La llave de un comprobante para cruzarlo con sus renglones. */
export const claveComprobante = (empresa: string, tipo: string, id: number): string => `${empresa}|${tipo}|${id}`;

/** El día de Panamá (UTC−5 fijo) de un instante. */
const diaPanama = (iso: string): string => new Date(new Date(iso).getTime() - 5 * 3600_000).toISOString().slice(0, 10);

/**
 * Las ND y NC que se anulan entre sí: misma empresa, mismo cliente, mismo día de
 * Panamá y mismo subtotal al centavo, emparejadas 1 a 1 (por número de Switch).
 * Devuelve las llaves (`claveComprobante`) de los dos comprobantes de cada pareja.
 * La pareja suma 0 en Ventas; aquí solo deja de mover los renglones por artículo.
 */
export function parejasQueSeAnulan(notas: readonly NotaComprobante[]): Set<string> {
  const grupos = new Map<string, { empresa: string; nd: number[]; nc: number[] }>();
  for (const n of notas) {
    if (n.cliente_switch_id == null) continue;
    const esNd = n.tipo_comprobante === NOTA_DE_DEBITO;
    if (!esNd && n.tipo_comprobante !== NOTA_DE_CREDITO) continue;
    const k = `${n.empresa_key}|${n.cliente_switch_id}|${diaPanama(n.fecha)}|${Math.round(Number(n.subtotal) * 100)}`;
    const g = grupos.get(k) ?? { empresa: n.empresa_key, nd: [], nc: [] };
    (esNd ? g.nd : g.nc).push(n.switch_factura_id);
    grupos.set(k, g);
  }
  const out = new Set<string>();
  for (const g of grupos.values()) {
    const nd = [...g.nd].sort((a, b) => a - b);
    const nc = [...g.nc].sort((a, b) => a - b);
    for (let i = 0; i < Math.min(nd.length, nc.length); i++) {
      out.add(claveComprobante(g.empresa, NOTA_DE_DEBITO, nd[i]));
      out.add(claveComprobante(g.empresa, NOTA_DE_CREDITO, nc[i]));
    }
  }
  return out;
}
