// ─────────────────────────────────────────────────────────────────────────────
// Despachos › Pedidos › «Facturados» POR CLIENTE (29-nov-2026, Daniel: «Sí,
// pero el número de bultos al lado del dinero, al mismo nivel»).
//
// - Una fila por cliente y empresa: cliente · «$X · N bultos» (el monto solo
//   viaja para quien lo ve, `montoDelPedido` en el servidor; los demás ven solo
//   los bultos) · N facturas · días HÁBILES de la más vieja. Tocarla abre sus facturas.
// - Cada factura, un solo botón: «Etiquetar» («Crear guía» sale de la lista).
// - Los días, siempre hábiles (la misma cuenta del corte): con 0, «hoy» si es
//   de hoy y si no el día de la semana («viernes»).
// - Bultos: los de la etiqueta y, si no hay, los del pedido amarrado por
//   `pedido_referencia` exacto (misma empresa); sin dato, «—», nunca 0.
//
// Solo LEE. 🔴 La lista y el número del paso no cambian.
// `false` = lo de antes (una fila por factura, «Crear guía», días corridos).
// ─────────────────────────────────────────────────────────────────────────────

import { fechaPanamaDe } from "@/lib/fecha-panama";
import { diasHabilesDesde } from "@/lib/ui/facturados-anteriores-2026-11";

export const FACTURADOS_POR_CLIENTE_2026_11 = true;

/** Desde cuántos días hábiles la antigüedad se pinta en ámbar (el corte es 5). */
export const HABILES_AVISO = 3;

const DIAS_SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

/** «hoy» · «viernes» (0 hábiles de otro día) · «1 día hábil» · «6 días hábiles». */
export function rotuloHabiles(fechaIso: string, hoy: string): string {
  const n = diasHabilesDesde(fechaIso, hoy);
  if (n > 0) return `${n} ${n === 1 ? "día hábil" : "días hábiles"}`;
  const dia = fechaPanamaDe(fechaIso);
  return dia === hoy ? "hoy" : DIAS_SEMANA[new Date(`${dia}T12:00:00Z`).getUTCDay()];
}

interface ConBultos {
  bultos: number | null;
  bultos_pedido?: number | null;
}

/** Bultos de la etiqueta y, si no hay, los del pedido; sin dato, `null` (nunca 0). */
export function bultosDe(f: ConBultos): number | null {
  return f.bultos || f.bultos_pedido || null;
}

/** «12 bultos» · «1 bulto» · «—». */
export function rotuloBultos(n: number | null): string {
  return n ? `${n} ${n === 1 ? "bulto" : "bultos"}` : "—";
}

/** Suma de lo que se sabe; si ninguna factura tiene dato, `null`. */
export function bultosDelCliente(fs: readonly ConBultos[]): number | null {
  const conDato = fs.map(bultosDe).filter((n): n is number => n != null);
  return conDato.length ? conDato.reduce((a, b) => a + b, 0) : null;
}

/** «$14,903 · 11 bultos» para quien ve montos; «11 bultos» para los demás. */
export function lineaMontoYBultos(monto: number | null | undefined, bultos: number | null): string {
  const b = rotuloBultos(bultos);
  return typeof monto === "number" ? `$${Math.round(monto).toLocaleString("en-US")} · ${b}` : b;
}

export interface GrupoCliente<T> {
  clave: string;
  facturas: T[];
  /** La fecha de la más vieja. */
  vieja: string;
  /** Suma de montos, solo si TODAS traen monto. */
  monto: number | null;
}

/** Una fila por cliente (por CÓDIGO; sin código, por nombre), de la más vieja a la más nueva. */
export function agruparPorCliente<T extends ConBultos & { empresa_key: string; secuencial: string; fecha: string; cliente_codigo: string | null; cliente_nombre: string | null; monto?: number | null }>(
  filas: readonly T[],
): GrupoCliente<T>[] {
  const por = new Map<string, T[]>();
  for (const f of [...filas].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.secuencial.localeCompare(b.secuencial))) {
    const k = `${f.empresa_key}|${f.cliente_codigo ?? `n:${f.cliente_nombre ?? ""}`}`;
    por.set(k, [...(por.get(k) ?? []), f]);
  }
  return [...por.entries()].map(([clave, facturas]) => ({
    clave,
    facturas,
    vieja: facturas[0].fecha,
    monto: facturas.every((f) => typeof f.monto === "number") ? facturas.reduce((t, f) => t + (f.monto ?? 0), 0) : null,
  }));
}
