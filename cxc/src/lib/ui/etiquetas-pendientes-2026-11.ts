import { fmtDate } from "@/lib/format";

/**
 * Despachos › Nueva guía › «Facturas etiquetadas pendientes» (30-nov-2026, «sí»
 * de Daniel). `false` = lo de antes (toda etiqueta sin renglón se ofrece).
 *
 *  · Una etiqueta cuya factura YA está en un renglón de cualquier guía viva
 *    (Pendiente Bodega o Completada) no se ofrece. El cruce lo hace el
 *    SERVIDOR por (empresa, `claveDeFactura`), con el MISMO índice de
 *    «Facturados» (`indiceEnGuia`), además del `guia_item_id` de siempre.
 *  · Como «Facturados»: pasados `FACTURADOS_DIAS_HABILES` días hábiles desde la
 *    fecha de la factura, sale de la lista (`primerDiaDeFacturados`, UN lugar).
 *    La pestaña Etiquetas y su buscador la siguen trayendo.
 *  · Cada opción dice la fecha de la factura («27 nov»).
 *  Solo LEE: nada se escribe ni se borra.
 *  Medido el 30-nov-2026: 9 ofrecidas; #291 y #294 ya en GT-332 (Pendiente),
 *  #178 salió en GT-134 en junio, #94 y #104 viejas.
 */
export const ETIQUETAS_PENDIENTES_LIMPIAS_2026_11 = true;

/** «27 nov»: el `fmtDate` del sistema sin el año. */
export function fechaDeFacturaCorta(dia: string): string {
  return fmtDate(dia).replace(/\s\d{4}$/, "");
}
