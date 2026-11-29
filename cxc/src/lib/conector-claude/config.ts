// ═══════════════════════════════════════════════════════════════════════════
//   El conector de Claude (28-nov-2026) — fase 1, SOLO LECTURA.
//
//   Daniel agrega fashiongr.com en claude.ai › Ajustes › Conectores y le
//   pregunta cosas del sistema desde el iPhone, claude.ai o Claude Code.
//
//   🔴 Apagado (`false`) todas sus rutas contestan 404, como si no existieran.
//   🔴 Solo entra quien está en `USUARIOS_DEL_CONECTOR` Y es admin activo en
//      `fg_users` — se mira en CADA llamada, no solo al conectar.
// ═══════════════════════════════════════════════════════════════════════════

export const CONECTOR_CLAUDE_2026_11 = true;

/** Prendido y NO en una vista previa de Vercel (comparte base y secreto con producción). */
export function conectorPrendido(): boolean {
  return CONECTOR_CLAUDE_2026_11 && process.env.VERCEL_ENV !== "preview";
}

/** Usuarios que pueden conectar Claude. Medido en `fg_users` el 28-nov-2026:
 *  «daniel» (admin, dueño). Agregar a alguien es decisión de Daniel. */
export const USUARIOS_DEL_CONECTOR: readonly string[] = [
  "10948974-05bb-4e58-b708-a450cfd45d6c", // daniel
];

/** Tanda 1 de gestiones (28-nov-2026): Claude puede HACER cosas sencillas, sin
 *  plata y sin borrar, en dos pasos (preparar → «sí» de Daniel → confirmar).
 *  🔴 Apagado hasta aplicar `20270204120000_conector_claude_confirmaciones.sql`:
 *  sin esa migración no hay dónde guardar el pase de confirmación. */
export const CONECTOR_CLAUDE_ESCRIBIR_2026_11 = false;

export function escribirPrendido(): boolean {
  return CONECTOR_CLAUDE_ESCRIBIR_2026_11 && conectorPrendido();
}

export const RUTA_MCP = "/api/mcp";
export const ALCANCE_LEER = "leer";
export const ALCANCE_ESCRIBIR = "escribir";
export const ALCANCES: readonly string[] = CONECTOR_CLAUDE_ESCRIBIR_2026_11 ? [ALCANCE_LEER, ALCANCE_ESCRIBIR] : [ALCANCE_LEER];

/** ¿El permiso (texto OAuth «leer escribir») deja hacer gestiones? */
export function puedeEscribir(alcance: string | null | undefined): boolean {
  return String(alcance ?? "").split(" ").includes(ALCANCE_ESCRIBIR);
}

/** El pase de «confirmar» vence a los 10 minutos. */
export const VIDA_CONFIRMACION_S = 10 * 60;

export const VIDA_CODIGO_S = 5 * 60;
export const VIDA_ACCESO_S = 60 * 60;
export const VIDA_RENOVACION_S = 30 * 24 * 60 * 60;

/** Llamadas a herramientas por minuto y por usuario. */
export const LLAMADAS_POR_MINUTO = 60;
/** Registros de apps nuevas por hora, en total (el registro es público). */
export const REGISTROS_POR_HORA = 30;
/** …y por dirección IP. */
export const REGISTROS_POR_HORA_POR_IP = 5;

/** Las direcciones de regreso que se aceptan: las de Anthropic y la del
 *  propio aparato (Claude Code, cualquier puerto). Ninguna otra. */
export function redirectPermitido(uri: string): boolean {
  if (uri === "https://claude.ai/api/mcp/auth_callback") return true;
  if (uri === "https://claude.com/api/mcp/auth_callback") return true;
  let u: URL;
  try { u = new URL(uri); } catch { return false; }
  return (
    u.protocol === "http:" &&
    (u.hostname === "localhost" || u.hostname === "127.0.0.1") &&
    u.pathname === "/callback" &&
    !u.username && !u.password && !u.hash
  );
}

/** La dirección pública desde la que se pidió (www.fashiongr.com en producción). */
export function origenDe(req: Request): string {
  return new URL(req.url).origin;
}

export function recursoDe(req: Request): string {
  return origenDe(req) + RUTA_MCP;
}

export function noEncontrado(): Response {
  return new Response("Not Found", { status: 404 });
}
