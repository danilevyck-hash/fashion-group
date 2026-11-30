// ─────────────────────────────────────────────────────────────────────────────
// VISTA GENERAL › SIN LA TARJETA «VENTAS» (29-nov-2026, Daniel: aprobado).
// La tarjeta «Ventas» (mes y año) sale. La comparación contra los MISMOS DÍAS
// del año pasado (la misma de esa tarjeta, `resumir` › `ventasAnio`/`ventasMes`)
// pasa a la fila «Total» de «Vendido por tipo»: «▲ +5% vs 2025» con «Año» y
// «▲ +11% vs nov 2025» con el mes en curso; los años cerrados y 12 meses, sin
// comparación. Mantener presionado el Total = ventas mes a mes. Con «Año» y el
// mes, el Total ES la venta de Ventas (facturas) y la diferencia con las filas por
// artículo va en «Sin detalle por artículo» (`totalConFacturas`).
// `false` = la tarjeta «Ventas» de antes.
// ─────────────────────────────────────────────────────────────────────────────
export const VG_SIN_TARJETA_VENTAS_2026_11 = true;

// ─────────────────────────────────────────────────────────────────────────────
// VISTA GENERAL › LOS TRAMOS EN UNA BARRA (29-nov-2026, v14, APROBADA por Daniel
// y prendida; rechazó las tablas de la v12 y la línea gris de la v13: «¿Cómo
// hacen los profesionales?»). Como la barra de Almacenamiento del iPhone: bajo la
// cifra de Inventario al costo, Por cobrar y Por pagar, una barra delgada partida
// en 0-90 / +90 días (inventario) o 0-120 / +120 días, gris oscuro + rojo (por
// cobrar) o ámbar, y los dos montos con su punto. La tarjeta no cambia de lugar ni
// de cifras; la hoja sigue abriendo al tocar.
// `false` = sin la barra (lo de hoy).
// ─────────────────────────────────────────────────────────────────────────────
export const VG_PLATA_SIN_TOCAR_2026_11 = true;
