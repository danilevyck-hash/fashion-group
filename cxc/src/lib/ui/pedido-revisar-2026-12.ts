// Revisar el pedido (3-dic-2026). Un cliente dijo que su pedido «se le borraba».
//
// `PEDIDO_PUBLICO_SIN_AVISO_AL_SALIR_2026_12`: el aviso «¿Deseas abandonar el
// sitio?» seguía puesto cuando el pedido YA estaba confirmado y la pantalla
// saltaba a su página; con «Cancelar» el cliente se quedaba con el carrito
// vacío (el pedido sí había entrado). Ahora el aviso se apaga antes de saltar.
//
// `LINEAS_MENOS_NO_BORRA_2026_12`: en la lista del pedido (las 4 marcas, público
// e interno) «−» en 1 bulto BORRABA el artículo sin aviso. Ahora «−» se queda
// en 1 y quitar es solo con «Quitar», con «Deshacer» de 5 s.
//
// `false` = lo de antes.
export const PEDIDO_PUBLICO_SIN_AVISO_AL_SALIR_2026_12 = true;
export const LINEAS_MENOS_NO_BORRA_2026_12 = true;
