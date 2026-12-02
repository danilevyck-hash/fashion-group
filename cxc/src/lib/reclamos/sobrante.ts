// ─────────────────────────────────────────────────────────────────────────────
// 🔴 LO QUE SE LE COBRA AL PROVEEDOR ES SOLO LO QUE NOS DEBE (2-dic-2026, Daniel:
// «Lo que se manda por mail es solo lo que nos deben»).
//
// Un renglón con motivo «Sobrante» («sobrante», «Sobrante de mercancía», con o
// sin acento) es mercancía que el proveedor mandó DE MÁS: la debemos nosotros.
// No sale en el correo, el Excel ni el PDF del envío, y no suma al monto del
// reclamo, la portada, el aviso de viejos ni el cobro. En el detalle se sigue
// viendo, con su subtotal aparte. Nada se borra ni cambia en la base.
// Interruptor `RECLAMOS_SIN_SOBRANTES_2026_12` (`false` = suma como antes).
// ─────────────────────────────────────────────────────────────────────────────

import { RECLAMOS_SIN_SOBRANTES_2026_12 } from "@/lib/ui/reclamos-2026-12";

interface ItemConMonto {
  cantidad?: number | string | null;
  precio_unitario?: number | string | null;
  motivo?: string | null;
}

/** ¿El renglón es sobrante? Sin mayúsculas ni acentos: «SOBRANTE», «Sobrante de mercancía». */
export function esSobrante(item: { motivo?: string | null } | null | undefined): boolean {
  if (!RECLAMOS_SIN_SOBRANTES_2026_12) return false;
  const m = (item?.motivo ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
  return m.startsWith("sobrante");
}

/** Subtotal (sin impuestos) separado: lo que nos deben y lo sobrante. */
export function separarMontos(items: readonly ItemConMonto[] | null | undefined): { nosDeben: number; sobrante: number } {
  let nosDeben = 0;
  let sobrante = 0;
  for (const i of items ?? []) {
    const s = (Number(i.cantidad) || 0) * (Number(i.precio_unitario) || 0);
    if (esSobrante(i)) sobrante += s;
    else nosDeben += s;
  }
  return { nosDeben, sobrante };
}

/** Los renglones que sí se le cobran al proveedor. */
export function itemsQueNosDeben<T extends { motivo?: string | null }>(items: readonly T[] | null | undefined): T[] {
  return (items ?? []).filter((i) => !esSobrante(i));
}

/**
 * Lo que viaja al proveedor: cada reclamo sin sus sobrantes, y fuera el que es
 * 100 % sobrante (`soloSobrante` = sus números de reclamo).
 */
export function soloLoQueNosDeben<
  R extends { nro_reclamo?: string | null; reclamo_items?: { motivo?: string | null; deleted?: boolean | null }[] | null },
>(reclamos: readonly R[]): { reclamos: R[]; soloSobrante: string[] } {
  const quedan: R[] = [];
  const soloSobrante: string[] = [];
  for (const r of reclamos) {
    const todos = r.reclamo_items ?? [];
    const vivos = todos.filter((i) => !i?.deleted);
    if (vivos.length > 0 && vivos.every((i) => esSobrante(i))) {
      soloSobrante.push(String(r.nro_reclamo ?? ""));
      continue;
    }
    const cobrables = itemsQueNosDeben(todos);
    quedan.push(cobrables.length === todos.length ? r : { ...r, reclamo_items: cobrables });
  }
  return { reclamos: quedan, soloSobrante };
}

/** El aviso cuando, quitando lo sobrante, no queda nada que cobrar. */
export function avisoTodoSobrante(soloSobrante: readonly string[]): string {
  return `${soloSobrante.join(", ")}: es sobrante (lo debemos nosotros). No hay nada que cobrarle al proveedor.`;
}
