// ─────────────────────────────────────────────────────────────────────────────
// VISTA GENERAL › SIN LA TARJETA «VENTAS» (29-nov-2026, Daniel: aprobado).
// La tarjeta «Ventas» (mes y año) sale. La comparación contra los MISMOS DÍAS
// del año pasado (la misma de esa tarjeta, `resumir` › `ventasAnio`/`ventasMes`)
// pasa a la fila «Total» de «Vendido por tipo»: «▲ +5% vs 2025» con «Año» y
// «▲ +11% vs nov 2025» con el mes en curso; los años cerrados y 12 meses, sin
// comparación. Mantener presionado el Total = ventas mes a mes.
// `false` = la tarjeta «Ventas» de antes.
// ─────────────────────────────────────────────────────────────────────────────
export const VG_SIN_TARJETA_VENTAS_2026_11 = true;

// ─────────────────────────────────────────────────────────────────────────────
// VISTA GENERAL › «DÓNDE ESTÁ TU PLATA» SIN TOCAR (29-nov-2026, PROPUESTA v12,
// esperando el sí de Daniel: «No quiero tener que tocar para ver +120 días»).
// Lo que hoy abre una hoja se ve en la tarjeta: Inventario al costo con sus
// 90 días y el desglose por rubro / subrubro / marca; Por cobrar con sus 120 días
// y lo cobrado del mes y del año; Por pagar con sus 120 días. Ningún número
// cambia: son los mismos de la hoja. Cada rótulo con › lleva a su módulo.
// En la computadora, Inventario · Por cobrar · Por pagar en tres columnas.
// `false` = las hojas al tocar (lo de hoy).
// ─────────────────────────────────────────────────────────────────────────────
export const VG_PLATA_SIN_TOCAR_2026_11 = false;
