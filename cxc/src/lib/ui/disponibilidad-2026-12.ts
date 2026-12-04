// ─────────────────────────────────────────────────────────────────────────────
// CATÁLOGOS: TODO POR DISPONIBILIDAD, CON TOPE Y VIVOS (3-dic-2026, Daniel).
//
//   A · SOLO_DISPONIBILIDAD: lo que se ve, se vende y se cuenta sale de la
//       DISPONIBILIDAD de Switch (existencia − apartado). Sin dato = 0, nunca
//       se cae a existencia/stock/inventory. Daniel: «te tienes que basar en
//       disponibilidad no en existencia».
//   B · TOPE: no se piden más bultos de los que hay disponibles. El «+» y la
//       ventanita frenan y dicen «Quedan N bultos»; el SERVIDOR, al confirmar
//       (público e interno), vuelve a leer y rechaza con el detalle.
//       Daniel: «Punto 3 sí obvio».
//   C · VIVO: al abrir un catálogo se dispara en segundo plano el sync de ESA
//       marca (freno de 2 min, se une al sync del catálogo si ya corre, respeta «Pausar
//       Switch») trayendo SOLO la disponibilidad, y la pantalla toma los números nuevos sin recargar.
//       Daniel: «al entrar de una mandar a actualizarse para que se sienta que
//       vive actualizado».
//
// `false` = lo de antes, cada uno por su cuenta.
// ─────────────────────────────────────────────────────────────────────────────
export const SOLO_DISPONIBILIDAD_2026_12 = true;
export const TOPE_DISPONIBLE_2026_12 = true;
export const CATALOGO_VIVO_2026_12 = true;

/** Si el catálogo de la marca se actualizó (o empezó a actualizarse) hace menos que esto, abrirlo no dispara nada. */
export const FRENO_CATALOGO_VIVO_MIN = 2;

/**
 * D · LA LISTA GENERAL (3-dic-2026, Daniel: «Si»). Al abrir, la disponibilidad
 * de estas marcas sale de `/apiarticulos/lista` (páginas de 50) en vez de un
 * `/stock` por artículo. Medido el 3-dic-2026, todos los activos, misma
 * ventana: cuadra 81/81 Joybees · 365/365 Tommy · 220/220 Reebok (y 176/176
 * Calvin); Tommy 31 s → 10 s, Reebok 32 s → 10 s, Joybees 6 s → 1 s.
 * Calvin NO: su empresa (Vistana) son 9.027 artículos / 181 páginas (16–30 s)
 * y la lista no filtra por marca (`marcaId` y `proveedorId` se ignoran;
 * `rubroId` es el género y deja afuera la mitad), mientras sus 176 `/stock`
 * tardan ~3 s. `false` = todas por artículo.
 */
export const DISPONIBILIDAD_POR_LISTA_2026_12 = true;
export const MARCAS_POR_LISTA: readonly string[] = ["tommy", "reebok", "joybees"];
