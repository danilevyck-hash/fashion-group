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

// ─────────────────────────────────────────────────────────────────────────────
// VISTA GENERAL › «VENDIDO POR …» SIN LAS PAREJAS QUE SE ANULAN (30-nov-2026,
// Daniel: «Dale»). Una Nota de Débito y una Nota de Crédito de la MISMA empresa,
// mismo cliente, mismo día de Panamá y mismo subtotal al centavo (1 a 1) se
// anulan: la NC no le resta sus artículos a los subrubros y la ND no cae en
// «Sin detalle por artículo». 🩸 Active Wear, 27-ago-2026: ND 14-000000013 + NC
// 13-000000111 de City Moda Chorrera ($73.752), un error de Switch; la NC le
// quitaba 1.329 piezas a los subrubros. El Total no cambia (la pareja suma 0).
// Solo esta tarjeta: Ventas, Comisiones y CxC no se tocan (`parejasQueSeAnulan`).
// `false` = lo de antes.
// ─────────────────────────────────────────────────────────────────────────────
export const VG_SIN_PAREJAS_ANULADAS_2026_11 = true;
