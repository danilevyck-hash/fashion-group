/**
 * Marketing › Impulsadoras › «Empieza en» (30-nov-2026, «sí» de Daniel).
 * `false` = lo de antes (la tarjeta muestra los últimos 4 meses y el botón es
 * el único camino para registrar un pago).
 *
 *  · `mk_impulsadoras.empieza_en` (día 1; migración `20270210120000`): la
 *    tarjeta muestra TODOS los meses desde ahí hasta el mes en curso. NULL = los
 *    últimos 4 meses, como antes.
 *  · «Empieza en» (mes y año) en Nueva impulsadora (obligatorio, el mes en curso
 *    por defecto) y en Editar; el servidor lo valida (POST/PUT).
 *  · Tocar un mes pendiente abre «Registrar pago» de ESE mes; el botón sigue
 *    siendo el más viejo. Los meses pagados del principio se pliegan en
 *    «N meses pagados».
 */
export const MKT_IMPULSADORAS_EMPIEZA_EN_2026_11 = true;
