// ─────────────────────────────────────────────────────────────────────────────
// Catálogos › orden «Género y nombre» (3-dic-2026, Daniel: quiere ordenar
// «Género → Nombre»). Una opción más en el selector de orden, en las 4 marcas,
// interno y público: género (el orden de los chips de la marca) → nombre →
// código. Con ella los encabezados son por género, sin categoría. No toca el
// PDF ni «Seleccionar para PDF». `false` = el selector y el orden de antes.
// ─────────────────────────────────────────────────────────────────────────────

export const CATALOGO_ORDEN_GENERO_2026_12 = true;

export const ORDEN_GENERO_NOMBRE = "genero-nombre";

/** ¿Este orden es «Género y nombre» (y el interruptor está prendido)? */
export function esOrdenGeneroNombre(sortBy: string): boolean {
  return CATALOGO_ORDEN_GENERO_2026_12 && sortBy === ORDEN_GENERO_NOMBRE;
}

/** La vista agrupa con encabezados: Relevancia y Género y nombre. */
export function ordenAgrupa(sortBy: string): boolean {
  return sortBy === "relevancia" || esOrdenGeneroNombre(sortBy);
}

/** Las opciones del selector (rótulo largo o corto), con la nueva al final. */
export function opcionesDeOrden<T extends { valor: string; etiqueta: string }>(base: T[], corto = false): T[] {
  if (!CATALOGO_ORDEN_GENERO_2026_12) return base;
  return [...base, { valor: ORDEN_GENERO_NOMBRE, etiqueta: corto ? "Género" : "Género y nombre" } as T];
}
