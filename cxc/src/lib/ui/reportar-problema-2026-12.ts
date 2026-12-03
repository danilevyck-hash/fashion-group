/**
 * `REPORTAR_PROBLEMA_2026_12` (3-dic-2026, Daniel aprobó el mockup: «a») —
 * «Reportar un problema»: botón en el encabezado de la computadora (entre ⌘K y
 * «?») y primera opción del menú de la cuenta en el celular. Toma la captura de
 * la pantalla, pide la «Descripción del problema» y lo manda al Telegram privado de Daniel con
 * quién, el módulo, la hora de Panamá y el enlace. Se guarda en
 * `reportes_problema` y la foto en el bucket privado `reportes-problema`
 * (`lib/reportar-problema/`, `/api/reportar-problema`).
 *
 * 🔴 PRENDIDO el 3-dic-2026 («sí» de Daniel), con
 * `20270216120000_reportes_problema.sql` aplicada. `false` = el botón no se
 * dibuja y la ruta contesta 404.
 */
export const REPORTAR_PROBLEMA_2026_12 = true;
