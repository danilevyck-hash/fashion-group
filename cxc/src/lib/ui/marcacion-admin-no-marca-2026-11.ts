// ─────────────────────────────────────────────────────────────────────────────
// MARCACIÓN › EL ADMIN NO MARCA (29-nov-2026, Daniel).
//
// Daniel (admin) veía «Marcar entrada» en `/marcacion` porque su usuario está
// atado a la ficha 52 (`fg_users.empleado_codigo`), y él no marca asistencia.
// Con esto, para un `admin` `leerEmpleadoCodigo` contesta `null`: la pantalla
// va por el camino «sin ficha» (sin botón ni «Mis marcaciones»; quedan
// «Marcaciones del día» y «Recordatorios › Probar aviso») y el servidor
// rechaza marcar (409, `AVISO_SIN_CODIGO`). La ficha 52 no se toca.
// Rol `marcacion` y quien marca por su módulo: igual que antes.
//
// ⚠️ `false` = el admin con ficha vuelve a marcar como antes.
// ─────────────────────────────────────────────────────────────────────────────

export const MARCACION_ADMIN_NO_MARCA = true;
