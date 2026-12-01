// ─────────────────────────────────────────────────────────────────────────────
// 🔴 REINTENTO POR SESIÓN (1-dic-2026, Daniel: opción 1).
//
// 🩸 CKP-046 (Calvin, Vistana): a las 21:02 UTC el envío murió con
// «/apiarticulos/lista → HTTP 401: TOKEN INVALIDO» porque un «Actualizar» del
// catálogo de Calvin entró a Switch con el MISMO usuario (sesión única por
// usuario) y se tumbaron uno al otro.
//
// Regla: si la revisión de artículos (ANTES de anotar 'pendiente' y antes de
// mandar nada) choca con la sesión, el pedido NO queda en «error»: entra a la
// lista de espera de «Pausar Switch» (`switch_pausa_pedidos`) y lo manda el
// siguiente cron que toque Switch, por el MISMO motor y con el MISMO candado
// at-most-once. Tope: `MAX_REINTENTOS_POR_SESION`; pasado el tope queda en
// «error» + 🔧 SISTEMA como siempre. El contador vive en `resultado`
// («sesion:N») de su fila: sin columna nueva.
//
// `false` = lo de antes (error + Reintentar a mano).
// ─────────────────────────────────────────────────────────────────────────────

import { SwitchApiError } from "@/lib/switch-api/client";
import { SWITCH_TOKEN_ERROR_CODES } from "@/lib/switch-api/types";

export const REINTENTO_POR_SESION_2026_12 = true;
export const MAX_REINTENTOS_POR_SESION = 3;
/** La corrida que tumbó la sesión dura ~2 min: no se reintenta antes. */
export const ESPERA_MIN_REINTENTO_MS = 2 * 60_000;
export const TEXTO_EN_ESPERA = "En espera · sale en unos minutos";

/** ¿Este error es la sesión de Switch (token inválido / 401), no el pedido? */
export function esErrorDeSesion(e: unknown): boolean {
  if (!(e instanceof SwitchApiError)) return false;
  if (e.endpoint === "(config)") return false;
  if (e.httpCode === 401) return true;
  return e.code !== null && SWITCH_TOKEN_ERROR_CODES.has(e.code);
}

/** El número de este intento según el `resultado` anterior de la fila. */
export function siguienteIntento(resultadoPrevio: string | null | undefined): number {
  const m = /^sesion:(\d+)$/.exec(resultadoPrevio ?? "");
  return m ? Number(m[1]) + 1 : 1;
}
