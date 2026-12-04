// ─────────────────────────────────────────────────────────────────────────────
// 🔴 LOS BULTOS QUE SE ESCRIBEN AL ETIQUETAR QUEDAN EN EL PEDIDO (4-dic-2026,
// Daniel: «Sí»). Medido del 27-nov al 3-dic: 22 de 51 pedidos que se cerraron
// solos con la factura venían de «En preparación», sin bultos: bodega se saltó
// «Preparado» y el número solo quedó en la etiqueta.
//
// Al guardar Etiquetas › Nuevo envío, el número de cada factura se anota en su
// pedido (`pedidos_bodega_estado.bultos`) SOLO si el pedido no tenía bultos, y
// SOLO si ese pedido está en UNA factura (partido, la etiqueta no es el total).
// Mismo rol (admin y bodega) y mismo rastro (`cambiar_bultos`) que «+ Bultos».
// Lo anotado por bodega nunca se pisa. Falla ABIERTA: la etiqueta ya quedó.
//
// «Preparado» ya pide los bultos en el mismo toque (13-nov-2026) y el servidor
// contesta 400 sin ellos: eso no cambió.
//
// `false` = lo de antes. Candado: `src/__tests__/guias/bultos-al-etiquetar.test.ts`.
// ─────────────────────────────────────────────────────────────────────────────

export const BULTOS_AL_ETIQUETAR_2026_12 = true;
