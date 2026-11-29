// ─────────────────────────────────────────────────────────────────────────────
// VISTA GENERAL › «DÓNDE ESTÁ TU PLATA» (`VG_PLATA_2026_11`). Módulo PURO.
//
//   · Capital de trabajo = inventario al costo + por cobrar − por pagar. Solo si
//     la selección maneja y midió los TRES (nunca medio número).
//   · Meses de inventario = inventario al costo ÷ (costo de lo vendido en los
//     12 meses cerrados ÷ 12).
//   · Días de cobro = por cobrar ÷ (venta con ITBMS de los 12 meses cerrados ÷ 365).
//     La cartera incluye el ITBMS y la venta de Ventas no: la venta se lleva a
//     ITBMS con la proporción total ÷ subtotal de las facturas de esos meses.
// ─────────────────────────────────────────────────────────────────────────────

import type { Celda, Resumen, VistaGeneralHoyData } from "./hoy";

/** Venta (sin ITBMS), venta con ITBMS y costo de lo vendido de los 12 meses cerrados. */
export interface Ritmo12m {
  venta: number;
  ventaConItbms: number;
  costo: number;
}

export interface Plata {
  /** Inventario a precio de etiqueta. */
  venta: Celda<number>;
  /** Inventario a la venta sobre la disponibilidad; `null` si no se midió. */
  ventaDisponible: number | null;
  costo: Celda<number>;
  cxc: Celda<number>;
  cxp: Celda<number>;
  capital: number | null;
  meses: number | null;
  dias: number | null;
}

/** Los 12 meses cerrados antes de `hoy` (Panamá): desde el día 1 de hace 12 meses hasta el último día del mes pasado. */
export function ventana12m(hoy: string): { desde: string; hasta: string } {
  const y = Number(hoy.slice(0, 4));
  const m = Number(hoy.slice(5, 7));
  const ini = y * 12 + (m - 1) - 12;
  const desde = `${Math.floor(ini / 12)}-${String((ini % 12) + 1).padStart(2, "0")}-01`;
  const fin = new Date(Date.UTC(y, m - 1, 0));
  return { desde, hasta: fin.toISOString().slice(0, 10) };
}

const total = <T>(c: Celda<T>, f: (v: T) => number): Celda<number> => (c.estado === "ok" ? { estado: "ok", valor: f(c.valor) } : c);

export function resumirPlata(keys: readonly string[], r: Resumen, data: Pick<VistaGeneralHoyData, "empresas">): Plata {
  const costo = total(r.inventario, (i) => i.costo);
  const venta: Celda<number> =
    r.inventario.estado === "ok" ? (r.inventario.valor.precio == null ? { estado: "sin-medir" } : { estado: "ok", valor: r.inventario.valor.precio }) : r.inventario;
  const cxc = total(r.cxc, (c) => c.total);
  const cxp = total(r.cxp, (c) => c.total);
  const ok = (c: Celda<number>) => (c.estado === "ok" ? c.valor : null);
  const [ic, cc, pc] = [ok(costo), ok(cxc), ok(cxp)];
  const ritmos = keys.map((k) => data.empresas[k]?.ritmo12m ?? null);
  const ritmo = ritmos.every((x) => x != null)
    ? (ritmos as Ritmo12m[]).reduce((a, b) => ({ venta: a.venta + b.venta, ventaConItbms: a.ventaConItbms + b.ventaConItbms, costo: a.costo + b.costo }))
    : null;
  const pd = r.inventario.estado === "ok" ? r.inventario.valor.precioDisponible : undefined;
  return {
    venta,
    ventaDisponible: pd ?? null,
    costo,
    cxc,
    cxp,
    capital: ic != null && cc != null && pc != null ? ic + cc - pc : null,
    meses: ic != null && ritmo && ritmo.costo > 0 ? ic / (ritmo.costo / 12) : null,
    dias: cc != null && ritmo && ritmo.ventaConItbms > 0 ? cc / (ritmo.ventaConItbms / 365) : null,
  };
}

/** «2,8 meses de inventario» (coma decimal, como el mockup aprobado). */
export const mesesTexto = (m: number): string => `${m.toFixed(1).replace(".", ",")} meses de inventario`;
/** «Apartado en pedidos $X (disponible $Y)», o null si no hay nada apartado. */
export function apartadoTexto(venta: number, disponible: number, fmt: (n: number) => string): string | null {
  const apartado = venta - disponible;
  return apartado >= 1 ? `Apartado en pedidos ${fmt(apartado)} (disponible ${fmt(disponible)})` : null;
}
export const diasTexto = (d: number): string => `${Math.round(d)} días de cobro`;
