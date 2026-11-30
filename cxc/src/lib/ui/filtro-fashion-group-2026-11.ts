// ─────────────────────────────────────────────────────────────────────────────
// «FASHION GROUP» EN EL FILTRO DE EMPRESA (29-nov-2026, Daniel).
//
// 1. Marcación › «Marcaciones del día» (solo admin) lleva el filtro de empresa
//    junto al ‹ día ›: el MISMO `ChipSelector` de Vista general, en `?empresa=`.
// 2. Asistencia y planilla: su selector suma «Fashion Group» = las empresas del
//    grupo con colaboradores (hoy Vistana y Fashion Wear), sin Boston ni
//    Multifashion. Solo se ofrece cuando no es lo mismo que «Todas» ni que una
//    sola empresa: a David (solo Boston) y a bodega (Vistana + Fashion Wear) no.
//
// 🔴 Es filtro de LECTURA. Lo que pide UNA empresa (cerrar la planilla) trata
// «Fashion Group» como «Todas»: el tablero de cierre pide elegirla.
// ⚠️ `false` = el selector de antes y la lista del día sin filtro.
// ─────────────────────────────────────────────────────────────────────────────

export const FILTRO_FASHION_GROUP_2026_11 = true;

/** Las del `ChipSelector` de Marcaciones del día: las MISMAS de Asistencia
 *  (admin), con Boston y Multifashion aparte, como en Vista general. */
export const APARTE_EN_EL_SELECTOR: readonly string[] = ["confecciones_boston", "american_classic"];
export const ROTULO_OTRAS = "Otras empresas";
