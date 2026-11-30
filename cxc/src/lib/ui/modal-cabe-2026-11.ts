// ─────────────────────────────────────────────────────────────────────────────
// EL MODAL CABE EN LA PANTALLA (27-nov-2026). Angela, en su computadora de
// 1366×768 con Chrome en Windows, abrió «Editar factura» y no veía ni el
// título ni «Guardar factura»: tuvo que achicar el zoom. Daniel: que valga
// para TODO el sistema.
//
// La regla, en todo modal y toda hoja:
//   1. El alto máximo es el de la ventana (`dvh`, con un margen chico).
//   2. La cabecera queda fija arriba.
//   3. El cuerpo hace scroll por dentro.
//   4. El pie con los botones queda siempre visible.
//
// Las piezas base (`Modal`, `ConfirmModal`, `ConfirmDeleteModal`,
// `ConfirmTypeNameModal`, `BottomSheet`) la traen; los modales hechos a mano
// usan estas clases. Candado: `modal-cabe-en-la-pantalla.test.ts` pone el build
// en rojo si aparece un `fixed inset-0` con panel y sin alto máximo.
//
// `false` = los paneles vuelven a su alto de antes (90–92vh, sin pie fijo).
// ─────────────────────────────────────────────────────────────────────────────

export const MODAL_CABE_2026_11 = true;

/**
 * 🔴 PANTALLA BAJA (30-nov-2026, Daniel aprobó publicar): el alto del panel
 * descuenta el zoom de la escala de pantalla y la factura de «＋ Gasto» va en
 * dos columnas en pantalla ancha y baja. `false` = lo de antes, intacto.
 */
export const MODAL_PANTALLA_BAJA_2026_11 = true;

// 🩸 30-nov-2026: desde 1280 px la «escala de pantalla» (globals.css) le pone
// `zoom` a <html> y Chrome MULTIPLICA el `100dvh` por ese zoom: el panel medía
// 7 % más que la ventana (930 px en 1440×900) y se comía la cabecera y el pie.
// Por eso el alto se divide entre `--escala-pantalla` (1 sin escala).
/** El alto de la ventana, ya sin el zoom de la escala de pantalla. */
const ALTO_MAX = MODAL_PANTALLA_BAJA_2026_11
  ? "max-h-[calc(100dvh_/_var(--escala-pantalla,_1)_-_1rem)] sm:max-h-[calc(100dvh_/_var(--escala-pantalla,_1)_-_2rem)]"
  : "max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)]";

/** El panel: nunca más alto que la ventana; lo que sobra se desliza por dentro. */
export const PANEL_CABE = `${ALTO_MAX} overflow-y-auto overscroll-contain`;

/** El panel partido en tres: cabecera · cuerpo con scroll · pie. */
export const PANEL_CABE_COLUMNA = `${ALTO_MAX} flex flex-col overflow-hidden`;
/** El cuerpo del panel partido: el único que se desliza. */
export const CUERPO_CON_SCROLL = "flex-1 min-h-0 overflow-y-auto overscroll-contain";

/** Dentro de un `PANEL_CABE`: la cabecera se queda arriba al deslizar. */
export const CABECERA_FIJA = "sticky top-0 z-10 bg-white";
/** Dentro de un `PANEL_CABE`: el pie con los botones se queda abajo, siempre a la vista. */
export const PIE_FIJO = "sticky bottom-0 z-10 bg-white border-t border-gray-100";

// ─────────────────────────────────────────────────────────────────────────────
// PANTALLA BAJA (30-nov-2026). Con el pie fijo el botón ya se veía, pero en la
// laptop de 1366×768 con Windows al 125 % (≈1093×490 útiles en Chrome) el
// «Registrar gasto» medía 1.148 px en UNA columna: se veían dos campos a la
// vez. En pantalla ancha y baja (`bajo:` en tailwind.config.ts: ≥ 1024 de
// ancho y ≤ 820 de alto) el formulario va en DOS columnas.
// En pantallas grandes y en el celular no cambia nada.
// ─────────────────────────────────────────────────────────────────────────────

/** Las clases de pantalla baja, solo con los dos interruptores prendidos. */
export function enPantallaBaja(clases: string): string {
  return MODAL_CABE_2026_11 && MODAL_PANTALLA_BAJA_2026_11 ? clases : "";
}

/** Panel más ancho en pantalla baja, para que quepan las dos columnas.
 *  `fg-compacto-bajo` (globals.css): campos de 36 px con mouse en pantalla baja. */
export const PANEL_ANCHO_BAJO = "bajo:max-w-5xl fg-compacto-bajo";
/** El formulario en dos columnas: los datos a la izquierda, el resto a la derecha. */
export const GRID_BAJO = "bajo:grid bajo:grid-cols-2 bajo:gap-x-4 bajo:gap-y-3 bajo:space-y-0 bajo:items-start";
export const COL_IZQUIERDA_BAJO = "bajo:col-start-1 bajo:row-start-1 bajo:row-span-2";
/** Arriba a la derecha (el comprobante) y abajo a la derecha (marca, tienda, se cobra). */
export const COL_DERECHA_BAJO = "bajo:col-start-2 bajo:row-start-1";
export const COL_DERECHA_ABAJO_BAJO = "bajo:col-start-2 bajo:row-start-2";

/** Lo nuevo con el interruptor prendido; lo de antes con él apagado. */
export function cabe(nuevo: string, antes: string): string {
  return MODAL_CABE_2026_11 ? nuevo : antes;
}
