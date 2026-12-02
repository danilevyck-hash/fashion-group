/**
 * Reclamos (1-dic-2026, Daniel). `false` = lo de antes.
 *
 *  · `RECLAMOS_ZIP_2026_12` — «Descargar ZIP», como en Marketing: primero el
 *    Excel del reclamo («00 · Reclamo N.º … · <Proveedor>.xlsx») y sueltos al
 *    lado la factura y las fotos, sin subcarpetas. Varios reclamos = una
 *    carpeta por reclamo. Ruta `proveedor/[empresa]/descargar-zip`.
 *
 *  · `RECLAMOS_CC_FIJO_2026_12` — todo correo al proveedor sale con copia a
 *    daniel@ e info@fashiongr.com, sin repetir si ya van en «Para» o «CC»
 *    (`ccConCopiaFija` en `lib/reclamos/correo-proveedor.ts`).
 *
 *  · `RECLAMOS_SALUDO_Y_FOTOS_2026_12` (2-dic-2026) — al enviar, el servidor
 *    rehace el saludo con `reclamo_contactos` y solo habla de «evidencia
 *    fotográfica» si viaja una foto; los que van sin foto se nombran
 *    (`mensajeAlEnviar`).
 */
export const RECLAMOS_ZIP_2026_12 = true;
export const RECLAMOS_CC_FIJO_2026_12 = true;
export const RECLAMOS_SALUDO_Y_FOTOS_2026_12 = true;

/**
 * `RECLAMOS_SIN_SOBRANTES_2026_12` (2-dic-2026, Daniel: «Lo que se manda por
 * mail es solo lo que nos deben») — el renglón «Sobrante» no viaja al proveedor
 * ni suma al monto del reclamo (`lib/reclamos/sobrante.ts`).
 */
export const RECLAMOS_SIN_SOBRANTES_2026_12 = true;

/**
 * `RECLAMOS_SOBRANTE_APARTE_2026_12` (2-dic-2026, Daniel corrige: «sobrante no
 * afuera, ya que igual lo tienen que aplicar. Solo que no sume como los otros»)
 * — al proveedor (correo, Excel, PDF, ZIP) el sobrante SÍ viaja, en su sección
 * «Sobrante de mercancía — a favor del proveedor» con su subtotal, y NO suma al
 * TOTAL A ACREDITAR. El reclamo 100 % sobrante también se manda. `false` = el
 * sobrante no viaja (lo del #971).
 */
export const RECLAMOS_SOBRANTE_APARTE_2026_12 = true;

/**
 * `RECLAMOS_EXCEL_LINK_FOTOS_2026_12` (2-dic-2026, Daniel: «prefiero link de
 * foto como Marketing… no es que entran al sistema, es como catálogo
 * público») — la hoja de cada reclamo con fotos lleva «Ver fotos (N)», un
 * enlace firmado (HMAC por reclamo) a `/reclamos/fotos/<id>`: solo lectura,
 * sin sesión, solo las fotos de ESE reclamo, firmadas de vida corta en cada
 * visita (`lib/reclamos/fotos-publicas.ts`). `false` = el Excel sin links.
 */
export const RECLAMOS_EXCEL_LINK_FOTOS_2026_12 = true;

/**
 * `RECLAMOS_BUSCAR_REFERENCIA_2026_12` (2-dic-2026, Daniel: «aprobado») — la
 * referencia se busca sin importar espacios, guiones ni mayúsculas
 * («AM0AM14155 BDS» encuentra «AM0AM14155BDS»), en Reclamos (celular y
 * computadora, `matchReclamo`) y en la búsqueda global ⌘K, que además busca en
 * los renglones (`reclamo_items.referencia`). `false` = lo de antes.
 */
export const RECLAMOS_BUSCAR_REFERENCIA_2026_12 = true;
