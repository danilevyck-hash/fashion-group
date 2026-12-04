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
