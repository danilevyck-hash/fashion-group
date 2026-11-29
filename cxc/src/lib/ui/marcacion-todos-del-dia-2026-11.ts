// ─────────────────────────────────────────────────────────────────────────────
// MARCACIÓN › «MARCACIONES DEL DÍA», SOLO ADMIN (29-nov-2026, Daniel: «B»).
//
// Daniel es admin y no tiene ficha: «Mis marcaciones» le salía vacía. En
// `/marcacion` el admin ve las marcas de TODOS en un día —teléfono y los dos
// relojes (Boston y Multifashion)—, cada una con su origen, colaborador y
// hora. Hora CORREGIDA (`leerMarcasEfectivas`, con `conCodigoPorReloj`).
// Un día a la vez con ‹ › (`SelectorDia`, `?dia=`), nunca después de hoy.
//
// 🔴 El permiso lo decide el SERVIDOR (`/api/marcacion/dia`): solo `admin`,
// 403 al resto. Los colaboradores siguen viendo solo lo suyo.
//
// ⚠️ `false` = la pantalla del admin queda como antes (el aviso sin ficha).
// ─────────────────────────────────────────────────────────────────────────────

export const MARCACION_TODOS_DEL_DIA = true;

export const ROLES_TODOS_DEL_DIA = ["admin"] as const;

export const TITULO_TODOS_DEL_DIA = "Marcaciones del día";
export const SIN_MARCAS_TODOS = "Nadie marcó este día.";

/** El origen de una marca, por su `dispositivo`. Sin dispositivo = agregada a mano. */
export function origenDeLaMarca(dispositivo: string | null | undefined): string {
  const d = String(dispositivo ?? "").trim().toLowerCase();
  if (!d) return "Corrección";
  if (d === "telefono") return "Teléfono";
  if (d === "reloj cboston") return "Reloj Boston";
  if (d === "reloj acs") return "Reloj Multifashion";
  return d;
}
