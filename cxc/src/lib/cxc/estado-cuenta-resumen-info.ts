// ─────────────────────────────────────────────────────────────────────────────
// EL RESUMEN DEL LUNES A info@ (30-nov-2026, propuesta).
//
// Daniel: «Si sale desde info@ yo debería de verlo en mi buzón, ¿no?». Resend no
// deja el correo en «Enviados» de info@ (Microsoft 365), y una copia oculta por
// cliente le ensucia el buzón. Entonces: UN correo a info@ por semana, al
// terminar el envío de los lunes, con la lista FINAL leída de la tabla
// (`cxc_estado_cuenta_automatico`): enviados (a qué correo), sin correo y los que
// no salieron, y los PDF de Switch adjuntos si caben.
//
// 🔴 Una vez por semana: la Idempotency-Key de Resend es `…/resumen/<semana>`;
// si corren las dos entradas (10:50 y 11:20 UTC) el segundo intento no duplica.
// 🔴 No es un envío a un cliente: no escribe en la fila (cliente, semana) ni en la
// bitácora. Lo PURO vive aquí; el I/O en el cron.
// ─────────────────────────────────────────────────────────────────────────────
import { escapeHtml } from "@/lib/cxc/estado-cuenta-email";
import { nombreCortoEmpresa } from "@/lib/empresa-mapping";

/** Interruptor. `false` = no sale el resumen. */
export const ESTADO_CUENTA_RESUMEN_INFO_2026_11 = false;
export const DESTINO_RESUMEN = "info@fashiongr.com";

/** Tope del correo YA codificado (Resend 40 MB), con aire. Base64 crece 4/3. */
export const TOPE_RESUMEN_BASE64 = 38 * 1024 * 1024;

export interface FilaResumen {
  codigo: string;
  nombre: string;
  empresas: string[];
  destinatario: string | null;
  estado: string;
  saldo: number;
  whatsappEn: string | null;
  detalle: string | null;
}

/** ¿Ya es la lista final? El reintento (desde las 11:00 UTC) siempre; antes, solo si no queda nada por hacer. */
export function esCorridaFinal(horaUTC: number, pendientes: number, errores: number): boolean {
  return horaUTC >= 11 || (pendientes === 0 && errores === 0);
}

const dinero = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** «30-nov» de «2026-11-30». */
function diaMes(semana: string): string {
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const [, m, d] = semana.split("-").map(Number);
  return `${d}-${meses[m - 1]}`;
}

export function contar(filas: readonly FilaResumen[]) {
  return {
    enviados: filas.filter((f) => f.estado === "enviado").length,
    sinCorreo: filas.filter((f) => f.estado === "sin_correo").length,
    errores: filas.filter((f) => f.estado !== "enviado" && f.estado !== "sin_correo").length,
  };
}

export function asuntoResumen(semana: string, filas: readonly FilaResumen[]): string {
  const n = contar(filas);
  return `Estados de cuenta · semana del ${diaMes(semana)} · ${n.enviados} enviados · ${n.sinCorreo} sin correo · ${n.errores} ${n.errores === 1 ? "error" : "errores"}`;
}

function tabla(titulo: string, filas: readonly FilaResumen[], col4: string, celda4: (f: FilaResumen) => string): string {
  if (!filas.length) return "";
  const th = (t: string, der = false) =>
    `<th style="text-align:${der ? "right" : "left"};padding:6px 8px;border-bottom:1px solid #e5e7eb;font-size:12px;color:#6b7280">${t}</th>`;
  const td = (t: string, der = false) =>
    `<td style="text-align:${der ? "right" : "left"};padding:6px 8px;border-bottom:1px solid #f3f4f6;font-size:13px${der ? ";font-variant-numeric:tabular-nums" : ""}">${t}</td>`;
  const total = filas.reduce((s, f) => s + f.saldo, 0);
  return (
    `<h3 style="font-size:14px;margin:20px 0 6px">${escapeHtml(titulo)} (${filas.length})</h3>` +
    `<table style="border-collapse:collapse;width:100%"><tr>${th("Código")}${th("Cliente")}${th("Empresas")}${th(col4)}${th("Saldo", true)}</tr>` +
    filas
      .map((f) =>
        `<tr>${td(escapeHtml(f.codigo))}${td(escapeHtml(f.nombre))}${td(escapeHtml(f.empresas.map(nombreCortoEmpresa).join(", ")))}${td(escapeHtml(celda4(f)))}${td(dinero(f.saldo), true)}</tr>`,
      )
      .join("") +
    `<tr>${td("")}${td("<b>Total</b>")}${td("")}${td("")}${td(`<b>${dinero(total)}</b>`, true)}</tr></table>`
  );
}

/** El cuerpo: tres tablas (enviados · sin correo · no salieron) y qué va adjunto. */
export function htmlResumen(semana: string, filas: readonly FilaResumen[], adjuntos: { cantidad: number; noCupieron: boolean }): string {
  const orden = [...filas].sort((a, b) => b.saldo - a.saldo);
  const enviados = orden.filter((f) => f.estado === "enviado");
  const sinCorreo = orden.filter((f) => f.estado === "sin_correo");
  const errores = orden.filter((f) => f.estado !== "enviado" && f.estado !== "sin_correo");
  const pie = adjuntos.noCupieron
    ? "Los PDF no caben en un solo correo: están en Cuentas por cobrar, en la hoja de cada cliente."
    : `Van adjuntos ${adjuntos.cantidad} PDF de Switch.`;
  return (
    `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;color:#111827;max-width:760px">` +
    `<p style="font-size:14px">Estados de cuenta de la semana del ${diaMes(semana)}, enviados desde info@fashiongr.com.</p>` +
    tabla("Enviados por correo", enviados, "Correo", (f) => f.destinatario ?? "") +
    tabla("Sin correo — van por WhatsApp", sinCorreo, "WhatsApp", (f) => (f.whatsappEn ? "Enviado" : "Pendiente")) +
    tabla("No salieron", errores, "Motivo", (f) => f.detalle ?? f.estado) +
    `<p style="font-size:12px;color:#6b7280;margin-top:16px">${escapeHtml(pie)}</p></div>`
  );
}
