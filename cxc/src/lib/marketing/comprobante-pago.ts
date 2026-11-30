/**
 * 🔴 EL «COMPROBANTE DE EGRESO» DEL PAGO DE UNA IMPULSADORA (30-nov-2026).
 *
 * Daniel: los viáticos se pagan aparte de lo mensual, así que la planilla no va
 * en el sistema. Por cada pago, el sistema genera este papel: lo emite la
 * EMPRESA QUE PAGA (la de la marca de la impulsadora: Tommy → Fashion Wear,
 * Calvin → Vistana), como una factura. Sin firmas, sin campos en blanco y sin
 * viáticos. Muestra aprobada el 30-nov-2026.
 *
 * UN solo generador, PURO (sin base ni red): lo leen la tarjeta de la
 * impulsadora (en el navegador, para abrirlo con `verPdf`), la ruta que lo
 * sirve con token (el enlace del Excel) y el ZIP del cobro.
 */
import { jsPDF } from "jspdf";
import autoTable from "@/lib/pdf-tabla";
import { MARGEN_PAPEL, PAPEL, cabeceraPapel, piePapel, rotuloPapel, sinMayusculas } from "@/lib/pdf-estilo";
import { fichaFiscal } from "@/lib/cxc/empresa-fiscal";
import { mapEmpresaName } from "@/lib/empresa-mapping";
import { fmtDate } from "@/lib/format";

export interface DatosComprobantePago {
  /** `mk_facturas.id` del pago. */
  facturaId: string;
  impulsadoraId: string;
  /** Correlativo de la empresa (1 → «CP-0001»); `null` = todavía sin número. */
  numero: number | null;
  /** `empresa_key` de la empresa que paga. */
  empresaKey: string;
  /** 🔴 La fecha del papel: el ÚLTIMO DÍA DEL PERÍODO pagado («YYYY-MM-DD»), nunca el día en que se registró. */
  fecha: string;
  impulsadora: string;
  marca: string;
  /** Período trabajado, «YYYY-MM-DD». */
  desde: string;
  hasta: string;
  monto: number;
  /** «YYYY-MM» del mes que cubre (para ubicarlo en la tarjeta). */
  mes: string;
}

/**
 * 🔴 EL PERÍODO Y LA FECHA DEL COMPROBANTE (30-nov-2026, Daniel): la fecha es
 * el ÚLTIMO DÍA DEL PERÍODO del pago — `periodo_hasta`; sin él (pagos viejos),
 * el último día del mes de `impulsadora_mes`. Nunca el día del registro.
 */
export function periodoDelPago(f: {
  periodo_desde?: string | null;
  periodo_hasta?: string | null;
  impulsadora_mes?: string | null;
}): { desde: string; hasta: string; fecha: string } | null {
  const desde = String(f.periodo_desde ?? f.impulsadora_mes ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde)) return null;
  let hasta = String(f.periodo_hasta ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(hasta)) {
    const mes = String(f.impulsadora_mes ?? desde).slice(0, 7);
    const [y, m] = mes.split("-").map(Number);
    hasta = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  }
  return { desde, hasta, fecha: hasta };
}

/** «CP-0007». Sin número, «CP pendiente» (la migración aún no corre). */
export function numeroComprobantePago(n: number | null): string {
  return n != null && n > 0 ? `CP-${String(n).padStart(4, "0")}` : "CP pendiente";
}

const dinero = (n: number) =>
  `$${Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** El nombre del archivo: «Comprobante de pago CP-0007 · Ana Trejos · ago 2026.pdf». */
export function nombreArchivoComprobantePago(d: DatosComprobantePago): string {
  const periodo = fmtDate(d.desde).replace(/^\d+\s+/, "");
  return `Comprobante de pago ${numeroComprobantePago(d.numero)} · ${d.impulsadora} · ${periodo}.pdf`.replace(/[\\/:*?"<>|]/g, "-");
}

/** El PDF, en bytes. Síncrono: en el teléfono el archivo tiene que estar listo antes del toque. */
export function buildComprobantePagoPdf(d: DatosComprobantePago): Uint8Array {
  const emp = fichaFiscal(d.empresaKey, mapEmpresaName(d.empresaKey) || d.empresaKey);
  const periodo = `${fmtDate(d.desde)} – ${fmtDate(d.hasta)}`;
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const W = doc.internal.pageSize.getWidth();
  const m = MARGEN_PAPEL;
  const ancho = W - 2 * m;
  let y = cabeceraPapel(doc, {
    titulo: "Comprobante de pago",
    subtitulo: [sinMayusculas(emp.legal), ...(emp.identificacion ? [`RUC ${emp.identificacion}`] : [])],
    derecha: [numeroComprobantePago(d.numero), fmtDate(d.fecha)],
  });
  const campo = (rotulo: string, valor: string, x: number) => {
    rotuloPapel(doc, rotulo, x, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(...PAPEL.tinta);
    doc.text(valor, x, y + 6);
  };
  const col = ancho / 3;
  y += 4;
  campo("Impulsadora", d.impulsadora, m);
  campo("Marca", d.marca, m + col);
  campo("Período", periodo, m + 2 * col);
  y += 16;
  autoTable(doc, {
    startY: y,
    margin: { left: m, right: m },
    head: [["Concepto", "Período", "Monto"]],
    body: [[`Servicio de impulsadora · ${d.marca}`, periodo, dinero(d.monto)]],
    foot: [["", "Total", dinero(d.monto)]],
    columnStyles: { 2: { halign: "right", cellWidth: 35 }, 1: { cellWidth: 55 } },
    styles: { fontSize: 10, cellPadding: 3 },
    headStyles: { fillColor: PAPEL.azul, textColor: PAPEL.blanco },
    footStyles: { fillColor: PAPEL.blanco, textColor: PAPEL.tinta, fontStyle: "bold" },
  });
  piePapel(doc);
  return new Uint8Array(doc.output("arraybuffer"));
}
