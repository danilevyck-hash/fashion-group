// ─────────────────────────────────────────────────────────────────────────────
// Despachos › Pedidos › «Facturados» — la factura ANULADA con nota de crédito
// sale sola (29-nov-2026, Daniel: «Sí»): de la lista, de «Ver anteriores» y del
// número del paso. Solo LEE.
//
// Caso real: Almacen New Fashion (D-169, Vistana), 11-000003226 y 11-000003227
// ($1.138,48 cada una, 20-nov) con las NC 13-000000861 y 13-000000862 del mismo
// día y monto; se facturó de nuevo con la 3230 (esa sí se queda).
//
// Una NC de `switch_facturas` anula una factura si es de la MISMA empresa y
// cliente (`cliente_switch_id`), del MISMO total al centavo, y es POSTERIOR a la
// factura (al segundo) hasta DIAS_NC_ANULA días corridos después (día de Panamá).
// Al segundo y no al día: la NC 13-000000184 de Active Shoes (16:29) anula una
// factura vieja y la 11-000000535 (16:31) es la que se refacturó; por día la
// borraba (igual Vistana 13-000000860 → 11-000003224). Cada NC
// anula como mucho UNA factura: uno a uno, en orden de fecha y secuencial.
// ⚠️ Switch NO trae la factura afectada en la NC (medido 29-nov-2026: las 529
// NC de 120 días solo traen id, cliente, montos, fecha, vendedor y sucursal),
// así que la coincidencia por monto es la única regla.
//
// `false` = lo de antes (la anulada se queda en la lista).
// ─────────────────────────────────────────────────────────────────────────────

import { fechaPanamaDe } from "@/lib/fecha-panama";

export const FACTURADOS_SIN_ANULADAS_2026_11 = true;
export const DIAS_NC_ANULA = 7;

export interface ComprobanteParaAnular {
  empresa_key: string;
  secuencial: string;
  fecha: string;
  total: number | string | null;
  cliente_switch_id: number | null;
}

const centavos = (t: number | string | null) => (t == null ? null : Math.round(Math.abs(Number(t)) * 100));
const masDias = (dia: string, n: number) => {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const enOrden = (a: ComprobanteParaAnular, b: ComprobanteParaAnular) =>
  Date.parse(a.fecha) - Date.parse(b.fecha) || a.secuencial.localeCompare(b.secuencial);

/** Clave de la factura anulada: `empresa|secuencial|fecha` (el secuencial se repite entre eras). */
export const claveAnulada = (f: { empresa_key: string; secuencial: string; fecha: string }) => `${f.empresa_key}|${f.secuencial}|${f.fecha}`;

/** Las facturas que una nota de crédito anula, emparejadas uno a uno. */
export function facturasAnuladas(facturas: readonly ComprobanteParaAnular[], notas: readonly ComprobanteParaAnular[]): Set<string> {
  const libres = [...notas].sort(enOrden).map((n) => ({ n, t: Date.parse(n.fecha), dia: fechaPanamaDe(n.fecha), c: centavos(n.total) }));
  const usadas = new Set<number>();
  const fuera = new Set<string>();
  for (const f of [...facturas].sort(enOrden)) {
    const c = centavos(f.total);
    if (c == null || f.cliente_switch_id == null) continue;
    const t = Date.parse(f.fecha);
    const tope = masDias(fechaPanamaDe(f.fecha), DIAS_NC_ANULA);
    const i = libres.findIndex(
      (x, k) =>
        !usadas.has(k) &&
        x.n.empresa_key === f.empresa_key &&
        x.n.cliente_switch_id === f.cliente_switch_id &&
        x.c === c &&
        x.t >= t &&
        x.dia <= tope,
    );
    if (i < 0) continue;
    usadas.add(i);
    fuera.add(claveAnulada(f));
  }
  return fuera;
}
