// ─────────────────────────────────────────────────────────────────────────────
// VISTA GENERAL › «DÓNDE ESTÁ TU PLATA» (28-nov-2026, mockup v7 aprobado por
// Daniel; el desglose por tipo, mockup v8, ESPERA su «sí»). Una tarjeta arriba:
// inventario a la venta y al costo (+ meses de inventario), por cobrar (+ días de
// cobro), por pagar y capital de trabajo = inventario al costo + por cobrar − por
// pagar. Reemplaza las tarjetas Por cobrar, Por pagar e Inventario; sus tramos
// (120 y 90 días) y el inventario por tipo se ven al tocar cada renglón.
// Meses y días: los 12 meses CERRADOS (`lib/vista-general/plata.ts`).
// Necesita la migración 20270205120000 (`inventario_por_tipo_v1`); sin ella el
// desglose por tipo dice «No se pudo medir» y el resto funciona.
// `false` = las tarjetas de antes.
// ─────────────────────────────────────────────────────────────────────────────
export const VG_PLATA_2026_11 = false;
