// ─────────────────────────────────────────────────────────────────────────────
// Catálogos › orden «Nombre y género» (3-dic-2026, Daniel: «nombre y después
// género»). Una opción más en el selector de orden, en las 4 marcas, interno y
// público: nombre A-Z → género (el orden de los chips de la marca) → código.
// Lista plana A-Z, sin encabezados. No toca el PDF ni «Seleccionar para PDF».
// `false` = el selector y el orden de antes.
// ─────────────────────────────────────────────────────────────────────────────

export const CATALOGO_ORDEN_GENERO_2026_12 = true;

export const ORDEN_NOMBRE_GENERO = "nombre-genero";

/** ¿Este orden es «Nombre y género» (y el interruptor está prendido)? */
export function esOrdenNombreGenero(sortBy: string): boolean {
  return CATALOGO_ORDEN_GENERO_2026_12 && sortBy === ORDEN_NOMBRE_GENERO;
}

/** Las opciones del selector (rótulo largo o corto), con la nueva al final. */
export function opcionesDeOrden<T extends { valor: string; etiqueta: string }>(base: T[], corto = false): T[] {
  if (!CATALOGO_ORDEN_GENERO_2026_12) return base;
  return [...base, { valor: ORDEN_NOMBRE_GENERO, etiqueta: corto ? "Nombre, género" : "Nombre y género" } as T];
}
