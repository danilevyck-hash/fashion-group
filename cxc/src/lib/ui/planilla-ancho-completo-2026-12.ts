// ─────────────────────────────────────────────────────────────────────────────
// ASISTENCIA › PLANILLA A TODO EL ANCHO (3-dic-2026).
//
// Contabilidad: «No quiero la pantalla así, la pantalla debe estar reducida que
// se pueda ver todo». 🩸 La tabla vivía en la caja de 72rem del módulo
// (`max-w-6xl`), con blanco a los lados; el nombre y «Día libre: debe $X» se
// partían en dos o tres renglones y las casillas de Préstamo y Mercancía medían
// 44 px: las filas quedaban altas y no cabía la quincena.
//
// Prendido, SOLO en la computadora y SOLO en la pestaña Planilla:
//   · la página usa todo el ancho (`md:max-w-none`);
//   · cada colaborador en UN renglón: el nombre sin partirse y los sellos
//     («Día libre: debe $X») en línea, chicos y sin caja alta;
//   · las casillas de Préstamo, Mercancía, etc. del alto de una línea.
// 🔴 Ningún número cambia; Excel, PDF, comprobante y cierre no se tocan; el
// celular no cambia. ⚠️ `false` = lo de antes.
// ─────────────────────────────────────────────────────────────────────────────

export const PLANILLA_ANCHO_COMPLETO_2026_12 = true;

/** La caja de la página: a todo el ancho desde `md` solo en la Planilla. */
export function claseContenedorAsistencia(enLaPlanilla: boolean): string {
  return PLANILLA_ANCHO_COMPLETO_2026_12 && enLaPlanilla
    ? "mx-auto max-w-6xl md:max-w-none px-4 py-6"
    : "mx-auto max-w-6xl px-4 py-6";
}
