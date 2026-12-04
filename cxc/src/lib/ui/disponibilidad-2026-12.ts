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

/**
 * E · SE NOTA QUE SE ACTUALIZA (4-dic-2026, Daniel: «a»). Mientras corre la
 * actualización al abrir, la línea de frescura dice «Actualizando…» con una
 * barra fina; el catálogo NO se bloquea (se mira y se agrega) y al terminar la
 * disponibilidad cambia en su lugar, sin recargar ni mover el scroll. Si pasa
 * `TOPE_CATALOGO_VIVO_MS` o el servidor dice que falló: «No se pudo actualizar
 * · Reintentar». Medido: Tommy 2,3 s · Reebok 5,9 s · Joybees 2,4 s · Calvin 4,5 s.
 * `false` = la hora sola, como antes.
 */
export const CATALOGO_VIVO_SE_NOTA_2026_12 = true;
export const TOPE_CATALOGO_VIVO_MS = 90_000;
/** Cada cuánto se pregunta cómo va (cuando otra pestaña ya la disparó). */
export const SONDEO_CATALOGO_VIVO_MS = 1_000;

/**
 * F · MÁS RÁPIDO (4-dic-2026). Medido en vivo en producción (latidos
 * `catalogo-vivo*`, 08:43 UTC): el trabajo tardaba Reebok 22,6 s y Calvin 41,4 s
 * en segundo plano (`waitUntil`), más hasta 3 s de sondeo. Ahora:
 *   · `/refrescar` ESPERA a que termine (tope `ESPERA_CATALOGO_VIVO_MS`) y
 *     contesta «listo» con la hora nueva: la pantalla relee en el acto.
 *   · la lista general va de a `PAGINAS_VIVO_A_LA_VEZ` páginas (medido Reebok
 *     de noche: 6 → 17,2 s, 12 → 5,5 s). `/stock` se queda de a 8: de a 20 NO
 *     acelera (Calvin 7,7 → 7,5 s; Reebok 9,4 → 32,8 s, Switch frena).
 * `false` = en segundo plano y sondeo, como antes.
 */
export const CATALOGO_VIVO_ESPERA_2026_12 = true;
export const ESPERA_CATALOGO_VIVO_MS = 60_000;
// 4-dic-2026: 12 → 40 (todas las páginas de Reebok en UNA ronda). Medido de
// noche, Reebok, alternando el orden: 40 = 4,0 · 2,3 · 8,4 s; 20 = 10,5 · 4,7 s;
// 12 = 20,2 · 19,2 s. Switch no rechazó ninguna. En vivo con 12: lista 8,6 s.
export const PAGINAS_VIVO_A_LA_VEZ = 40;

/**
 * G · EL REPORTE DE INVENTARIO (4-dic-2026). En producción #995 seguía en
 * Calvin 38,3 s (176 `/stock`) y Reebok 9,3 s (39 páginas de la lista): el API
 * da 50 artículos por página como máximo (medido: `porPagina` 200/500/1000
 * devuelve 50) y va de a uno en `/stock`. El panel web (Stock › Reporte de
 * inventario) da 2.000 filas por página y filtra por marca. Medido de noche,
 * todos los activos contra `/stock`: Calvin 176/176 iguales (marcas 8 y 69:
 * 772 filas en 2,2 s + entrar 1,6–4,7 s; entero 9.024 filas en 7,5 s) y Reebok
 * 220/220 (entero 1.933 filas en 0,7 s). Solo la sucursal principal, como el
 * cron de existencia: los 396 activos medidos tenían todo en una sola.
 * Lo que falte en el reporte se pregunta por `/stock`; si el reporte falla,
 * el camino de antes. `false` = el camino de antes.
 */
export const DISPONIBILIDAD_POR_REPORTE_2026_12 = true;
/** Marcas que van por el reporte y su filtro de marcas de Switch (vacío = entero). */
// 4-dic-2026, medido EN VIVO con #997: Reebok por el reporte tardó 14,2 s (con la
// lista de a 12, 9,3 s): vuelve a la lista. Calvin 38,3 → 10,9 s: se queda.
export const MARCAS_POR_REPORTE: Readonly<Record<string, readonly number[]>> = {
  calvin: [8, 69],
};
export const MARCAS_POR_LISTA: readonly string[] = ["tommy", "reebok", "joybees"];

/**
 * H · ENTRAR AL PANEL MÁS RÁPIDO (4-dic-2026). En vivo, Calvin: login_panel
 * 18.863 ms de 23,8 s (aquí, 1,7 s). El login hacía 4 pedidos (página, envío,
 * la redirección al tablero y otra página para verificar) y cada pedido desde
 * Oregón tarda ~1,5 s. Ahora:
 *   · `LOGIN_PANEL_RAPIDO_2026_12`: 2 pedidos; el primer pedido del reporte
 *     verifica (sin sesión, el panel contesta 302 al login y falla).
 *   · `SESION_PANEL_VIVA_MS`: la sesión del panel se reutiliza unos minutos en
 *     la misma instancia. Es seguro con «un token por usuario»: si otro entró
 *     (un cron, Daniel), el reporte falla, se olvida la sesión y se entra UNA vez
 *     más. Mientras se guarda no se cierra (se cerraba para nada: el que entra
 *     después la toma con `changesession`).
 *   · Las fases dicen cada pedido del login (`login_get`, `login_post`,
 *     `login_intentos`, `login_error_N`) y `sesion_reusada`.
 * `false` / 0 = como antes (4 pedidos, entrar y cerrar cada vez).
 */
export const LOGIN_PANEL_RAPIDO_2026_12 = true;

/**
 * I · NUNCA ESPERAR A LA BASE (4-dic-2026). En vivo, Tommy: 65 s, 47,7 s y
 * 116,6 s, con `estado` en 13,7 s y `camino: sync_completo_corriendo` sin que
 * hubiera ningún sync (0 filas «running»). A las 10:34:57 UTC Postgres hizo un
 * checkpoint forzado y Supabase contestó lento y con 503; la lectura del estado
 * fallaba y «no se pudo leer» se tomaba como «hay un sync corriendo», sin
 * tope. Ahora cada lectura y escritura del estado tiene `TOPE_ESTADO_VIVO_MS`;
 * si no se puede leer, la pantalla recibe «fallo» al instante (Reintentar) y no
 * se dispara nada. Solo una fila «running» de verdad dice «en curso».
 */
export const TOPE_ESTADO_VIVO_MS = 4_000;

/**
 * J · LA DISPONIBILIDAD SE REFRESCA SOLA (4-dic-2026, Daniel: «sí», opción a).
 * En vivo Switch contesta lento (un GET simple, 9,7 s): esperarlo al abrir no
 * baja de 8 s. Teoría del aeropuerto: el dato ya está fresco cuando alguien abre.
 *   · `DISPONIBILIDAD_CON_LAS_CORRIDAS_2026_12`: al final de las corridas que YA
 *     entran a esa empresa — facturas (cada hora) y Pedidos — con la MISMA
 *     sesión del API (sin abrir el panel, sin cerrar la sesión: la cierra la
 *     corrida). Un fallo no toca las facturas ni Pedidos, ni su latido.
 *   · Huecos libres en pg_cron (`catalogo-vivo-<marca>`, ≥15 min de todo cron de
 *     la misma empresa): solo cabían 3–5 por marca entre 8 a. m. y 6 p. m.
 *   · `DISPONIBILIDAD_DATO_FRESCO_MIN`: al abrir (y en esas corridas) solo se le
 *     pregunta a Switch si lo guardado tiene más de 15 min. «En curso» sigue
 *     siendo `FRENO_CATALOGO_VIVO_MIN` (2 min): un intento muerto no frena 15.
 * `false` = solo al abrir, como antes.
 */
export const DISPONIBILIDAD_CON_LAS_CORRIDAS_2026_12 = true;
export const DISPONIBILIDAD_DATO_FRESCO_MIN = 15;
export const SESION_PANEL_VIVA_MS = 4 * 60_000;
