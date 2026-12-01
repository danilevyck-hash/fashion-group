// ─────────────────────────────────────────────────────────────────────────────
// 🔴 BOSTON SOLO DE NOCHE (1-dic-2026, Daniel: «Quiero que se use solo de 6 pm a
// 8 am. Al hacer refresh, que sean de todas las empresas menos Boston.»).
// Módulo PURO: ni base ni red.
//
// En Confecciones Boston la gente trabaja de día en Switch, y cada entrada del
// sistema (API o panel) le roba la sesión al usuario. Por eso:
//   · El sistema entra a Switch de Boston SOLO de 6:00 p. m. a 8:00 a. m. de
//     Panamá (UTC−5 fijo). El freno vive en las dos puertas de red (`rawCall` ·
//     `webFetch`) y en `createSwitchSyncLog`, igual que «Pausar Switch».
//   · «Actualizar» (lo que inicia una persona) NUNCA toca Boston, a ninguna hora.
//   · Los crons que de día tocaban Boston la SALTAN (sin fila, sin heartbeat,
//     sin 🔧 SISTEMA) y siguen con las demás empresas.
// `false` = lo de antes. Candado: `boston-solo-de-noche.test.ts`.
// ─────────────────────────────────────────────────────────────────────────────

import { resolveSwitchEnvKey } from "./empresas";

export const BOSTON_SOLO_DE_NOCHE_2026_12 = true;

export const EMPRESA_BOSTON_KEY = "confecciones_boston";

/** Ventana permitida en hora de Panamá: desde las 18:00 hasta antes de las 08:00. */
export const BOSTON_DESDE_HORA = 18;
export const BOSTON_HASTA_HORA = 8;

/** La línea que se ve en pantalla. */
export const TEXTO_HORARIO_BOSTON = "Boston se actualiza de 6 p. m. a 8 a. m.";

/** Marca que lleva el error del freno (la reconocen las alertas, como la de la pausa). */
export const MARCA_BOSTON_FUERA_DE_HORARIO = "BOSTON_FUERA_DE_HORARIO";

const PANAMA_MS = -5 * 3_600_000; // UTC−5 fijo, sin horario de verano.

/** Boston por su key canónica o por su nombre de variables («CONFECCIONES_BOSTON»). */
export function esEmpresaBoston(empresaKey: string): boolean {
  return empresaKey === EMPRESA_BOSTON_KEY || resolveSwitchEnvKey(empresaKey) === resolveSwitchEnvKey(EMPRESA_BOSTON_KEY);
}

/** ¿Puede el sistema entrar AHORA a Switch de esta empresa? Solo Boston tiene horario. */
export function entraASwitchAhora(empresaKey: string, ahora: number = Date.now()): boolean {
  if (!BOSTON_SOLO_DE_NOCHE_2026_12 || !esEmpresaBoston(empresaKey)) return true;
  const h = new Date(ahora + PANAMA_MS).getUTCHours();
  return h >= BOSTON_DESDE_HORA || h < BOSTON_HASTA_HORA;
}

/** Las empresas de la lista que se pueden tocar ahora (Boston sale de día). */
export function empresasQueEntranAhora<T extends string>(empresas: readonly T[], ahora: number = Date.now()): T[] {
  return empresas.filter((e) => entraASwitchAhora(e, ahora));
}

/** Lo que inicia una persona («Actualizar», deslizar): nunca Boston. */
export function sinBostonParaPersonas<T extends string>(empresas: readonly T[]): T[] {
  return BOSTON_SOLO_DE_NOCHE_2026_12 ? empresas.filter((e) => !esEmpresaBoston(e)) : [...empresas];
}

/** Lo que lanza el freno. Las alertas lo tratan como la pausa: no es una avería. */
export class BostonFueraDeHorarioError extends Error {
  constructor() {
    super(`${TEXTO_HORARIO_BOSTON} [${MARCA_BOSTON_FUERA_DE_HORARIO}]`);
    this.name = "BostonFueraDeHorarioError";
  }
}

/** El freno puro: lanza si es Boston fuera de su ventana. */
export function frenoHorarioBoston(empresaKey: string, ahora: number = Date.now()): void {
  if (!entraASwitchAhora(empresaKey, ahora)) throw new BostonFueraDeHorarioError();
}
