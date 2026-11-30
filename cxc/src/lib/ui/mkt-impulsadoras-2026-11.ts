/**
 * Marketing › Impulsadoras (30-nov-2026, «sí» de Daniel). `false` = lo de antes.
 *
 *  · Los viáticos se pagan aparte de lo mensual: la planilla NO va en el
 *    sistema. Registrar un pago ya no pide comprobante (pantalla y servidor) y
 *    los adjuntos viejos (pdf_factura / foto_factura de los pagos) se esconden:
 *    no se borran, la pantalla y el ZIP dejan de leerlos.
 *  · El sistema genera el «Comprobante de pago» de cada pago
 *    (`lib/marketing/comprobante-pago.ts`), con N.º correlativo POR EMPRESA
 *    (CP-0001…; tabla `mk_comprobantes_pago`). El ZIP lo lleva en vez de la
 *    planilla y la tarjeta lo deja ver o descargar.
 *  · «Nueva impulsadora», «Editar» y «Desactivar» (activa = false, nunca se
 *    borra) en la pestaña. Una marca puede tener más de una impulsadora.
 */
export const MKT_IMPULSADORAS_2026_11 = true;
