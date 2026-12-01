// ============================================================================
// Marketing › EL COBRO A PVH VA SIN ITBMS (1-dic-2026, Daniel: «sí»).
//
// PVH (Tommy Hilfiger y Calvin Klein) paga el % de la factura SIN impuestos.
// Medido en el único cierre, «mid 2026»: pagó EXACTO el 50 % del subtotal de
// cada factura de proveedor (sin ITBMS, y sin el recargo del 15 % de A.g.
// Display, que viene con ITBMS 0 y total = subtotal × 1,15) y el 50 % de cada
// entrega de mobiliario: Tommy $45.475,81 y Calvin $22.629,48, redondeando UNA
// vez sobre el total de la marca. Faltaron $1.576,41 y $601,59 por cobrar con
// ITBMS.
//
// Regla, escrita a mano por código de marca (`mk_marcas.codigo`):
//   · Factura de proveedor: % × subtotal. Sin % escrito = el de la marca (50);
//     el 0 escrito («No recuperable») sigue fuera; un % escrito manda.
//   · Entrega de mobiliario: el % de la marca × su total (no lleva ITBMS).
//   · Pago de impulsadora: no cambia (no lleva ITBMS; va al 100 %).
//   · Redondeo como PVH: el total de la marca se redondea UNA vez y los
//     centavos se reparten entre las líneas para que la suma cuadre.
//   · 🔴 Un cobro CERRADO antes del 1-dic-2026 no cambia: el cierre no guarda
//     el número (se recalcula al verlo), así que la fecha del cierre decide.
// Reebok, Joybees y Karl no cambian. `false` = lo de antes.
// ============================================================================

import { MKT_POR_EMPRESA_2026_12 } from "@/lib/ui/marketing-2026-12";

export const MKT_COBRO_SIN_ITBMS_2026_12 = true;

/** Marca → % que se le cobra de TODO (sin ITBMS). */
export const COBRA_SIN_ITBMS: Readonly<Record<string, number>> = MKT_POR_EMPRESA_2026_12
  ? { TH: 50, FS: 50, CK: 50 } // Fashion Shoes = la MISMA regla que Fashion Wear (Daniel, 1-dic-2026)
  : { TH: 50, CK: 50 };

/** 1-dic-2026 a las 00:00 de Panamá (UTC−5). */
export const COBRO_SIN_ITBMS_DESDE = "2026-12-01T05:00:00.000Z";

/** El % de la marca si la regla vale para este cobro; `null` = la regla de antes. */
export function pctSinItbms(
  marcaCodigo: string,
  periodo: { estado?: string | null; cerrado_en?: string | null } | null,
): number | null {
  if (!MKT_COBRO_SIN_ITBMS_2026_12) return null;
  const pct = COBRA_SIN_ITBMS[String(marcaCodigo ?? "").trim().toUpperCase()];
  if (pct === undefined) return null;
  if (String(periodo?.estado ?? "") === "cerrado") {
    const t = Date.parse(String(periodo?.cerrado_en ?? ""));
    if (!Number.isFinite(t) || t < Date.parse(COBRO_SIN_ITBMS_DESDE)) return null;
  }
  return pct;
}

/** La base sin ITBMS de una factura: el subtotal (sin él, el total). */
export function baseSinItbms(f: { subtotal?: number | null; total?: number | null }): number {
  const s = Number(f.subtotal);
  if (f.subtotal !== null && f.subtotal !== undefined && Number.isFinite(s)) return s;
  return Number(f.total) || 0;
}

/**
 * Lo que se le cobra a la marca de una factura de proveedor, SIN redondear
 * (los centavos se reparten después con `repartirCentavos`).
 */
export function cobroFacturaSinItbms(
  f: { subtotal?: number | null; total?: number | null; pct_a_la_marca?: number | null },
  pctDeLaMarca: number,
  porcion = 1,
): number {
  const escrito = f.pct_a_la_marca;
  const pct = escrito === null || escrito === undefined ? pctDeLaMarca : Number(escrito);
  if (!Number.isFinite(pct) || pct <= 0) return 0;
  return (baseSinItbms(f) * Math.min(pct, 100) * porcion) / 100;
}

/**
 * Redondeo como PVH: el total se redondea UNA vez y cada línea queda en
 * centavos, con la diferencia repartida por el resto mayor. Σ líneas = total.
 */
export function repartirCentavos(montos: ReadonlyArray<number>): number[] {
  const centavos = montos.map((m) => m * 100);
  const piso = centavos.map((c) => Math.floor(c + 1e-9));
  const objetivo = Math.round(centavos.reduce((s, c) => s + c, 0) + 1e-9);
  let falta = objetivo - piso.reduce((s, c) => s + c, 0);
  const orden = centavos
    .map((c, i) => ({ i, resto: c - piso[i] }))
    .sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (const { i } of orden) {
    if (falta <= 0) break;
    piso[i] += 1;
    falta -= 1;
  }
  return piso.map((c) => c / 100);
}
