// ─────────────────────────────────────────────────────────────────────────────
// AVISO DE PEDIDO DEL CLIENTE (3-dic-2026, Daniel: «a»).
//   Cada vez que un CLIENTE confirma un pedido del catálogo público sale UN
//   mensaje al grupo 📊 NEGOCIO: marca · cliente · comprobante, total y piezas,
//   y «N artículos con menos existencia» solo si falta algo (sin lista de
//   códigos). Reemplaza el viejo «menos piezas de las pedidas».
// `false` = lo de antes (solo cuando faltan piezas, con la lista de códigos).
// ─────────────────────────────────────────────────────────────────────────────
export const AVISO_PEDIDO_CLIENTE_2026_12 = true;
