// ─────────────────────────────────────────────────────────────────────────────
// ASISTENCIA › PLANILLA EN UN PANTALLAZO (1-dic-2026). Módulo PURO.
//
// Daniel, con dos fotos de Fashion Wear 16–30 nov: «ese renglón amarillo
// ensucia» y «que se vea todo en un solo pantallazo». 🩸 Medido: 20 columnas de
// plata + el nombre con «ver su asistencia ›» y el sello del día libre en CADA
// fila («Sus horas extra pagaron $24.16 de los $24.16 que debía; queda al
// día»): la tabla pedía desplazarse a la derecha para ver Préstamo, Terceros y
// el Neto.
//
// Con el interruptor prendido, SOLO EN LA PANTALLA de la computadora:
//   · el sello del día libre sale solo si le queda deuda, corto («Día libre:
//     debe $X»); al día no dice nada (el resumen de arriba ya lo cuenta);
//   · el nombre sin «ver su asistencia ›» (el nombre ya es el enlace) y los
//     sellos bajo el nombre, sin ensanchar la columna;
//   · encabezados en UNA línea, abreviados como en un ERP (el nombre completo
//     en el `title`);
//   · se esconden las columnas en CERO para todos en esta quincena, y una línea
//     dice cuáles y cuántas, con «Ver todas» (lo escrito a mano nunca se
//     esconde: una casilla con algo escrito deja su columna a la vista).
//
// 🔴 Ningún número ni cálculo cambia. Excel, PDF, comprobante y cierre siguen
// con TODAS las columnas (`COLUMNAS_DINERO_PLANILLA`).
// PRENDIDO el 1-dic-2026 (Daniel: «Sí al mockup planilla. Sí con esconder 0.»).
// ⚠️ `false` = la tabla de siempre.
// ─────────────────────────────────────────────────────────────────────────────

import type { CampoDineroPlanilla, ColumnaDineroPlanilla } from "@/lib/asistencia/columnas-dinero-planilla";
import type { DiaLibreEnLinea } from "@/lib/asistencia/dia-libre-empresa";

export const PLANILLA_UN_PANTALLAZO_2026_12 = true;

/** Encabezado corto (una línea) y el nombre completo para el `title`. */
export const ROTULO_CORTO: Record<CampoDineroPlanilla, [corto: string, completo: string]> = {
  salarioQuincenal: ["Salario", "Salario quincenal"],
  extraDiurno: ["Ext. 1.25", "Horas extra 1.25"],
  ausencias: ["Ausen.", "Ausencias"],
  tardanzas: ["Tard.", "Tardanzas"],
  salidaTemprana: ["Sal. temp.", "Salida temprana"],
  tiempoNoLaborado: ["T. no lab.", "Tiempo no laborado"],
  extraNocturno: ["Ext. 1.50", "Horas extra 1.50"],
  excedente: ["Exced.", "Excedente"],
  domingos: ["Descanso", "Descanso (domingo o sábado trabajado)"],
  feriados: ["Feriados", "Feriados"],
  totalBruto: ["Bruto", "Total bruto"],
  seguroSocial: ["S. social", "Seguro social"],
  seguroEducativo: ["S. educ.", "Seguro educativo"],
  isr: ["ISR", "Impuesto sobre la renta"],
  prestamo: ["Préstamo", "Préstamo"],
  terceros: ["Terceros", "Descuento a terceros"],
  mercancia: ["Mercancía", "Daño de mercancía"],
  totalDeducciones: ["Deducc.", "Total deducciones"],
  otrosServicios: ["Otros (+)", "Otros servicios (suma)"],
  netoPagar: ["Neto", "Neto a pagar"],
};

/** Estas tres nunca se esconden: son lo que la planilla existe para decir. */
const SIEMPRE: ReadonlySet<CampoDineroPlanilla> = new Set(["salarioQuincenal", "totalBruto", "netoPagar"]);

export interface LineaParaColumnas {
  dinero?: Partial<Record<CampoDineroPlanilla, number | null | undefined>> | null;
  manuales?: Partial<Record<CampoDineroPlanilla, number | null | undefined>> | null;
}

/** ¿La columna dice algo en ALGUNA fila? Un monto ≠ 0, o una casilla escrita (un 0 escrito en préstamo/terceros/mercancía es «no descontar», y también cuenta). */
function dice(campo: CampoDineroPlanilla, l: LineaParaColumnas): boolean {
  if (Number(l.dinero?.[campo] ?? 0) !== 0) return true;
  const m = l.manuales?.[campo];
  if (m === null || m === undefined) return false;
  if (campo === "prestamo" || campo === "terceros" || campo === "mercancia") return true;
  return Number(m) !== 0;
}

/** Las columnas que se ven y las que se esconden por estar en cero para todos. */
export function columnasDeLaPantalla(
  todas: readonly ColumnaDineroPlanilla[],
  lineas: readonly LineaParaColumnas[],
): { visibles: ColumnaDineroPlanilla[]; ocultas: ColumnaDineroPlanilla[] } {
  const visibles: ColumnaDineroPlanilla[] = [];
  const ocultas: ColumnaDineroPlanilla[] = [];
  for (const c of todas) {
    (SIEMPRE.has(c.campo) || lineas.some((l) => dice(c.campo, l)) ? visibles : ocultas).push(c);
  }
  return { visibles, ocultas };
}

/** La línea bajo la tabla: qué se escondió y cuántas son. */
export function textoColumnasOcultas(ocultas: readonly ColumnaDineroPlanilla[]): string | null {
  if (ocultas.length === 0) return null;
  const n = ocultas.length;
  return `${n} ${n === 1 ? "columna en cero oculta" : "columnas en cero ocultas"}: ${ocultas.map((c) => ROTULO_CORTO[c.campo][1]).join(" · ")}`;
}

/** El sello del día libre: SOLO si le queda deuda; al día, nada. */
export function selloDiaLibreCorto(dl: DiaLibreEnLinea | null | undefined): string | null {
  if (!dl) return null;
  const queda = dl.pagado <= 0 ? dl.saldoAntes : dl.queda;
  if (!(queda > 0)) return null;
  return `Día libre: debe $${queda.toFixed(2)}`;
}
