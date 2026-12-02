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

/**
 * 🔴 LAS FOTOS DEL GASTO (1-dic-2026, Daniel: «Cada factura o gasto debe de
 * tener foto; impulsadora no»). «＋ Gasto» y «Editar factura» llevan, además
 * del comprobante, el campo «Fotos» (varias; en el iPhone, cámara o fototeca).
 * Se guardan como fotos de la TIENDA del gasto (o «General»), por la MISMA
 * puerta de Mobiliario, selladas al período de su factura: así salen en el ZIP
 * dentro de la carpeta de la tienda, junto al comprobante. Impulsadoras, no.
 * `false` = lo de antes (sin el campo).
 */
export const MKT_FOTOS_DEL_GASTO_2026_12 = true;

/**
 * 🔴 LA FOTO ES OBLIGATORIA en la factura de proveedor NUEVA (Daniel,
 * 1-dic-2026: «La factura de proveedor que no se pueda sin foto desde ahora en
 * adelante»). «Guardar factura» dice «Falta: la foto» y el SERVIDOR rechaza
 * el POST sin al menos una foto subida (`lib/marketing/fotos-del-gasto.ts`).
 * Editar una factura vieja no la exige; impulsadora y mueble, tampoco.
 * `false` = la foto es opcional.
 */
export const MKT_FOTOS_OBLIGATORIAS_2026_12 = true;

export const MKT_IMPULSADORA_POR_MARCA_2026_12 = true;

/**
 * 🔴 MARKETING POR EMPRESA (1-dic-2026, Daniel). La unidad del cobro pasa a
 * llamarse como la EMPRESA: Tommy → Fashion Wear · Calvin → Vistana · Reebok →
 * Active Shoes · Joybees → Joystep, y nace Fashion Shoes (`FS`, en cero, misma
 * regla que Fashion Wear). El nombre vive en `mk_marcas.nombre` (migración
 * `20270212120000`); los CÓDIGOS (TH, CK, RBK, J) no cambian, así que reglas,
 * sellos, rutas y ZIP siguen igual. Esto prende lo que vive en el código: FS en
 * las listas, los nombres de respaldo y las frases. `false` = lo de antes.
 */
export const MKT_POR_EMPRESA_2026_12 = true;

export const PCT_IMPULSADORA_POR_MARCA: Readonly<Record<string, number>> = {
  RBK: 50,
};

/** El % que se le cobra a la marca por su impulsadora. `null` = 100 % (no se escribe). */
export function pctImpulsadoraDeMarca(codigoMarca: string | null | undefined): number | null {
  if (!MKT_IMPULSADORA_POR_MARCA_2026_12) return null;
  const pct = PCT_IMPULSADORA_POR_MARCA[String(codigoMarca ?? "").trim().toUpperCase()];
  return pct === undefined ? null : pct;
}

/** La frase de la ficha de la impulsadora. */
export function fraseCortaDelCobroImpulsadora(): string {
  return MKT_IMPULSADORA_POR_MARCA_2026_12
    ? `Se cobra al 100 % a su marca; ${MKT_POR_EMPRESA_2026_12 ? "Active Shoes" : "Reebok"}, al 50 %.`
    : "Se cobra al 100 % a su marca.";
}

/** La frase de la pestaña Impulsadoras. */
export function fraseDelCobroImpulsadoras(): string {
  return MKT_IMPULSADORA_POR_MARCA_2026_12
    ? `Cada impulsadora se cobra al 100 % a su marca; ${MKT_POR_EMPRESA_2026_12 ? "Active Shoes" : "Reebok"}, al 50 %.`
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

/**
 * 🔴 LOS ENLACES DEL EXCEL ABREN LO MISMO QUE TRAE EL ZIP (2-dic-2026). «Ver
 * todas las fotos (1)» de Nova Lux (D-170) abría «0 fotos»: la galería y el PDF
 * de «Ver todas las facturas» solo buscaban lo que cuelga de un PROYECTO, y el
 * gasto nuevo nace sin proyecto (foto de instalación pegada a la factura, foto
 * de la tienda). Ahora el enlace lleva la marca y el período (`&m=…&p=…`) y la
 * página lee con la MISMA preparación del ZIP (`papelesDelClienteEnElCobro`);
 * un enlace viejo, sin marca, lee todo lo del cliente con las reglas del ZIP.
 * `false` = lo de antes.
 */
export const MKT_ENLACES_COMO_EL_ZIP_2026_12 = true;

/**
 * 🔴 LA COLUMNA DE LA EMPRESA DICE SU NOMBRE (2-dic-2026, Daniel). Cuando la
 * unidad se llama igual que la empresa, el Excel decía «No recuperable» · «A
 * cobrar»; ahora dice «Active Shoes» · «A cobrar». Solo el rótulo; ningún
 * número cambia. `false` = «No recuperable».
 */
export const MKT_COLUMNA_CON_NOMBRE_DE_EMPRESA_2026_12 = true;

/**
 * 🔴 «A COBRAR» DICE A QUIÉN SE LE COBRA (2-dic-2026, Daniel): en el Excel del
 * ZIP, la columna de al lado del nombre de la empresa lleva el PROVEEDOR de
 * Switch al que se cobra, p. ej. «Active Shoes» · «Latin Fitness Group». Lista
 * escrita a mano por `mk_marcas.empresa_codigo`; la empresa que no está se
 * queda en «A cobrar». Solo el rótulo; ningún número cambia. `false` = «A cobrar».
 */
export const MKT_A_COBRAR_CON_PROVEEDOR_2026_12 = true;

export const PROVEEDOR_A_COBRAR_POR_EMPRESA: Readonly<Record<string, string>> = {
  fashion_wear: "American Fashion Wear, SA",
  fashion_shoes: "American Fashion Wear, SA",
  vistana: "American Designer Fashion",
  active_shoes: "Latin Fitness Group",
  active_wear: "American Unique Brands SA",
  joystep: "JCBBRANDS",
};

/** El rótulo de la columna de lo que se le cobra a la marca. */
export function aCobrarConProveedor(empresaCodigo: string | null | undefined): string {
  if (!MKT_A_COBRAR_CON_PROVEEDOR_2026_12) return "A cobrar";
  return PROVEEDOR_A_COBRAR_POR_EMPRESA[String(empresaCodigo ?? "").trim().toLowerCase()] ?? "A cobrar";
}
