// ─────────────────────────────────────────────────────────────────────────────
// EL ESTADO DE CUENTA DE LA SEMANA, EN EL CLIENTE (30-nov-2026, propuesta).
//
// Daniel: «El cobro a WhatsApp debería yo buscar el cliente normal y poner
// enviar por WhatsApp y ya.» Con el interruptor prendido, la hoja «Estado de
// cuenta» de CUALQUIER cliente trae «Enviar por WhatsApp» con el PDF DE SWITCH
// guardado de la semana + el texto de saldos (lo mismo que la lista de los sin
// correo), sin pedir el celular cargado: ella elige el chat. La fila aparte
// «Semana del … · N clientes sin correo» ya no se dibuja.
// ⚠️ Hoy el lunes solo guarda los PDF de los SIN correo; para que todos tengan
// el suyo, el cron tiene que guardar también los de correo (decisión de Daniel).
// Sin PDF guardado, «Enviar por WhatsApp» sigue como antes (texto al celular).
// Apagado = lo de antes. Lo PURO vive aquí.
// ─────────────────────────────────────────────────────────────────────────────

export const ESTADO_CUENTA_EN_EL_CLIENTE_2026_11 = false;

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
