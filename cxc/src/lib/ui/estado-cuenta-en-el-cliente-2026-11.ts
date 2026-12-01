// ─────────────────────────────────────────────────────────────────────────────
// EL ESTADO DE CUENTA DE LA SEMANA, EN EL CLIENTE (30-nov-2026, propuesta).
//
// Daniel: «El cobro a WhatsApp debería yo buscar el cliente normal y poner
// enviar por WhatsApp y ya.» Con el interruptor prendido, la hoja «Estado de
// cuenta» de CUALQUIER cliente trae «Enviar por WhatsApp» con el PDF DE SWITCH
// guardado de la semana + el texto de saldos (lo mismo que la lista de los sin
// correo), sin pedir el celular cargado: ella elige el chat. La fila aparte
// «Semana del … · N clientes sin correo» ya no se dibuja.
// El lunes guarda los PDF de TODOS (correo y sin correo; Daniel: «sí») y, al
// terminar, borra los del bucket con MÁS de 7 días (nunca la semana vigente; la
// fila de la base se queda). Sin PDF guardado, «WhatsApp» sigue como antes (texto
// al celular); con el PDF ya borrado, la hoja lo dice.
// Apagado = lo de antes. Lo PURO vive aquí.
// ─────────────────────────────────────────────────────────────────────────────

/** PRENDIDO el 30-nov-2026 (Daniel aprobó el mockup). */
export const ESTADO_CUENTA_EN_EL_CLIENTE_2026_11 = true;

/** Cuántos días se guardan los PDF de Switch en el bucket `estados-cuenta`. */
export const DIAS_PDF_GUARDADO = 7;

const DIA_MS = 86_400_000;

/**
 * Qué carpetas de semana del bucket se pueden borrar: nombre `AAAA-MM-DD`,
 * ANTERIOR a la semana vigente y con más de 7 días respecto de `ahora`.
 * 🔴 La semana vigente NUNCA (ni una carpeta posterior, ni un nombre raro).
 */
export function semanasABorrar(carpetas: readonly string[], semanaVigente: string, ahora: Date): string[] {
  return carpetas.filter((c) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c) || c >= semanaVigente) return false;
    const t = Date.parse(`${c}T00:00:00Z`);
    return !Number.isNaN(t) && ahora.getTime() - t > DIAS_PDF_GUARDADO * DIA_MS;
  });
}

/** Un archivo se borra solo si tiene MÁS de 7 días (segunda llave, por su fecha de creación). */
export function archivoVencido(creadoEn: string | null | undefined, ahora: Date): boolean {
  const t = creadoEn ? Date.parse(creadoEn) : NaN;
  return !Number.isNaN(t) && ahora.getTime() - t > DIAS_PDF_GUARDADO * DIA_MS;
}

/** Lo que el envío de los lunes dejó de un cliente (`cxc_estado_cuenta_automatico`). */
export interface EnvioSemanal {
  semana: string;
  estado: string;
  destinatario: string | null;
  /** Cuándo salió el correo (ISO). */
  enviadoEn: string | null;
  whatsappEn: string | null;
  /** PDF de Switch guardados (sin el `path` del bucket). */
  pdfs: { empresa: string; nombreEmpresa: string; total: number; archivo: string }[];
}

/** «lun 30 nov», en hora de Panamá. */
export function diaCorto(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T17:00:00Z` : iso);
  const dias = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const p = new Date(d.getTime() - 5 * 3_600_000); // Panamá, UTC−5 fijo
  return `${dias[p.getUTCDay()]} ${p.getUTCDate()} ${meses[p.getUTCMonth()]}`;
}
