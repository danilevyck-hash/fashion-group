// ─────────────────────────────────────────────────────────────────────────────
// Despachos › Pedidos › «Facturados» — «Ver anteriores (N)» (29-nov-2026,
// Daniel: «Sí»). Junto a «Ver quitadas», mismo patrón (plegado, solo el botón
// lo abre): las facturas que ya pasaron el corte de FACTURADOS_DIAS_HABILES
// días hábiles y siguen dentro de los DIAS_FACTURADOS días, con las MISMAS
// reglas de la lista (sin guía viva, sin TCKCTA ni D-108, sin las quitadas).
// Cada una dice su antigüedad en días hábiles, en ámbar. Se quitan igual que
// las demás (admin y secretaria, lo decide el servidor). Solo LEE.
//
// 🔴 La lista principal y el número del paso NO cambian.
// `false` = lo de antes (sin «Ver anteriores»).
// ─────────────────────────────────────────────────────────────────────────────

import { fechaPanamaDe } from "@/lib/fecha-panama";
import { primerDiaDeFacturados } from "@/lib/guias/facturados-sin-guia";

export const FACTURADOS_ANTERIORES_2026_11 = true;

/** ¿La factura ya pasó el corte? (su día de Panamá es anterior al primero que se muestra). */
export function esAnterior(fechaIso: string, hoy: string): boolean {
  return fechaPanamaDe(fechaIso) < primerDiaDeFacturados(hoy);
}

/** Días hábiles (lunes a viernes) entre el día de la factura (sin contar) y hoy — la misma cuenta del corte. */
export function diasHabilesDesde(fechaIso: string, hoy: string): number {
  const d = new Date(`${fechaPanamaDe(fechaIso)}T12:00:00Z`);
  const fin = new Date(`${hoy}T12:00:00Z`);
  let n = 0;
  for (d.setUTCDate(d.getUTCDate() + 1); d <= fin; d.setUTCDate(d.getUTCDate() + 1)) {
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) n++;
  }
  return n;
}

/** «6 días hábiles». */
export function rotuloDiasHabiles(fechaIso: string, hoy: string): string {
  const n = diasHabilesDesde(fechaIso, hoy);
  return `${n} ${n === 1 ? "día hábil" : "días hábiles"}`;
}
