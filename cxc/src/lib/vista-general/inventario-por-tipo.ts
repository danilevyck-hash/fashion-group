// ─────────────────────────────────────────────────────────────────────────────
// VISTA GENERAL › «Dónde está tu plata» › INVENTARIO POR TIPO (28-nov-2026,
// `VG_PLATA_2026_11`). Módulo PURO: lo leen la ruta, la pantalla y las pruebas.
//
// Daniel: «el inv para saber cuántas unidades y cash vendo de cada rubro».
// Los tipos son los MISMOS de «Vendido por tipo»: el mismo `tipoDe` y el mismo
// diccionario por empresa, y «Camisetas» se suma a «Ropa» igual (`SE_SUMA_A`).
// Los valores de Switch salen de `inventario_por_tipo_v1` (ficha si la hay; si
// no, el último renglón de factura del código). Lo que nunca se vendió no tiene
// tipo y cae en «Otros», y se ve.
// ─────────────────────────────────────────────────────────────────────────────

import { MAX_TIPOS, OTROS, SE_SUMA_A, tipoDe } from "./vendido-por-tipo";

/** Una fila de la RPC: empresa, rubro, subrubro, descripción (solo Joystep) y sus sumas. */
export interface FilaInventarioTipo {
  e: string;
  r: string | null;
  s: string | null;
  d: string | null;
  u: number | string;
  c: number | string;
  p: number | string;
}

export interface TipoInventario {
  tipo: string;
  unidades: number;
  /** A precio de etiqueta. */
  venta: number;
  costo: number;
}

const n = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? ""));
  return Number.isFinite(x) ? x : 0;
};

/**
 * Suma por tipo, de mayor a menor valor a la venta; quedan los `MAX_TIPOS` con
 * más valor y el resto se pliega en «Otros» (al final). Las filas suman EXACTO
 * lo que entra (las unidades, la venta y el costo de la tarjeta).
 */
export function agruparInventarioPorTipo(filas: readonly FilaInventarioTipo[], empresas: readonly string[]): TipoInventario[] {
  const set = new Set(empresas);
  const crudas = filas
    .filter((f) => set.has(f.e))
    .map((f) => ({ tipo: tipoDe(f.e, [f.s, f.r], f.d), u: n(f.u), p: n(f.p), c: n(f.c) }));
  const presentes = new Set(crudas.map((f) => f.tipo));
  const fusion = (t: string) => (SE_SUMA_A[t] && presentes.has(SE_SUMA_A[t]) ? SE_SUMA_A[t] : t);
  const m = new Map<string, TipoInventario>();
  for (const f of crudas) {
    const t = fusion(f.tipo);
    const a = m.get(t) ?? { tipo: t, unidades: 0, venta: 0, costo: 0 };
    m.set(t, { tipo: t, unidades: a.unidades + f.u, venta: a.venta + f.p, costo: a.costo + f.c });
  }
  const conNombre = [...m.values()]
    .filter((t) => t.tipo !== OTROS)
    .sort((a, b) => b.venta - a.venta || a.tipo.localeCompare(b.tipo, "es"));
  const quedan = conNombre.slice(0, MAX_TIPOS);
  const resto = [...conNombre.slice(MAX_TIPOS), ...(m.has(OTROS) ? [m.get(OTROS)!] : [])];
  const otros = resto.reduce(
    (a, t) => ({ tipo: OTROS, unidades: a.unidades + t.unidades, venta: a.venta + t.venta, costo: a.costo + t.costo }),
    { tipo: OTROS, unidades: 0, venta: 0, costo: 0 },
  );
  return otros.unidades > 0 ? [...quedan, otros] : quedan;
}
