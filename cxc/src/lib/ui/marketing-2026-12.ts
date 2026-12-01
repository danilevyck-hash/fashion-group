/**
 * Marketing (1-dic-2026, Daniel). `false` = lo de antes.
 *
 *  · `MKT_ZIP_PLANO_2026_12` — «¿Por qué en el ZIP me haces entrar a dos
 *    carpetas para llegar a lo que quiero?» y «no dividas fotos y facturas,
 *    que vaya dentro de la misma». Comprobantes Y fotos van SUELTOS en la
 *    carpeta de su tienda (`<Tienda>/<archivo>`), sin subcarpetas; un nombre
 *    repetido en la misma carpeta lleva « (2)». El Excel sigue
 *    en la raíz y sus links no cambian (son URL firmadas, no rutas del ZIP).
 *
 *  · `MKT_IMPULSADORA_POR_MARCA_2026_12` — «A Reebok ponle todo 50 % a las
 *    impulsadoras, de 100 a 50». Lista ESCRITA A MANO por código de marca
 *    (`mk_marcas.codigo`); la marca que no está se cobra al 100 % como
 *    siempre. Se escribe en `mk_facturas.pct_a_la_marca` al registrar el pago
 *    —la misma columna que ya leen portada, cobro, ZIP y Excel—. Los pagos ya
 *    registrados se pasan con la migración `20270211120000` (NO aplicada).
 */
export const MKT_ZIP_PLANO_2026_12 = true;

export const MKT_IMPULSADORA_POR_MARCA_2026_12 = true;

export const PCT_IMPULSADORA_POR_MARCA: Readonly<Record<string, number>> = {
  RBK: 50,
};

/** El % que se le cobra a la marca por su impulsadora. `null` = 100 % (no se escribe). */
export function pctImpulsadoraDeMarca(codigoMarca: string | null | undefined): number | null {
  if (!MKT_IMPULSADORA_POR_MARCA_2026_12) return null;
  const pct = PCT_IMPULSADORA_POR_MARCA[String(codigoMarca ?? "").trim().toUpperCase()];
  return pct === undefined ? null : pct;
}

/** La frase de la pestaña Impulsadoras. */
export function fraseDelCobroImpulsadoras(): string {
  return MKT_IMPULSADORA_POR_MARCA_2026_12
    ? "Cada impulsadora se cobra al 100 % a su marca; Reebok, al 50 %."
    : "Cada impulsadora se cobra al 100 % a su marca.";
}

/** Ruta del comprobante dentro del ZIP de la marca. Con `""` da la carpeta (llave de nombres usados). */
export function rutaComprobanteZip(carpeta: string, archivo: string): string {
  return MKT_ZIP_PLANO_2026_12 ? `${carpeta}/${archivo}` : `${carpeta}/facturas/${archivo}`;
}

/** Ruta de una foto dentro del ZIP de la marca. */
export function rutaFotoZip(carpeta: string, archivo: string): string {
  return MKT_ZIP_PLANO_2026_12 ? `${carpeta}/${archivo}` : `${carpeta}/fotos/${archivo}`;
}
