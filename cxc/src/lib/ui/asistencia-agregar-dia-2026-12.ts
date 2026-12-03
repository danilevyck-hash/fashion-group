// ─────────────────────────────────────────────────────────────────────────────
// ASISTENCIA › REPORTE › «+ AGREGAR DÍA» (3-dic-2026). Módulo PURO.
//
// Daniel, al mockup «agregar día»: «a». 🩸 Un domingo (o sábado no laborable,
// o feriado) trabajado SIN marcas no tiene fila en el Reporte —el motor solo
// dibuja el día no laborable que tiene algo—, así que la contadora no podía
// cargarlo y nadie podía aprobarlo. Caso real: Domingo Henríquez (32, Boston),
// dom 15-nov-2026.
//
// «+ Agregar día» al pie del colaborador: una FECHA del período que hoy no se
// ve (solo días ya pasados) y sus 4 horas. Se guarda por la MISMA puerta del
// día (`POST /api/asistencia/correcciones/dia`) como 4 correcciones
// «Marcación agregada»: la marca del reloj no se toca, sin motivo, con firma y
// «Deshacer». El día entra al motor como cualquier marcado y se aprueba en
// Aprobaciones (domingo/sábado/feriado trabajado, `diasConExtra`).
//
// PRENDIDO el 3-dic-2026. ⚠️ `false` = lo de antes (sin botón, y la ruta
// rechaza `agregarDia`).
// ─────────────────────────────────────────────────────────────────────────────

import { fechaValida, normalizarHora } from "@/lib/asistencia/correcciones";

export const AGREGAR_DIA_2026_12 = true;

export const ROTULO_AGREGAR_DIA = "+ Agregar día";
export const GUARDAR_DIA = "Guardar día";
export const NOMBRES_DE_LAS_HORAS = ["Entrada", "Salida alm.", "Regreso alm.", "Salida"] as const;

function sumarDia(fecha: string, n: number): string {
  const [a, m, d] = fecha.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10);
}

/**
 * Las fechas que se pueden agregar: del período mostrado, ya pasadas (nunca
 * hoy ni el futuro), que no tienen fila, y dentro de la vigencia de la persona
 * (un día visible «fuera de vigencia» corta hacia ese lado).
 */
export function diasQueSePuedenAgregar(
  desde: string,
  hasta: string,
  hoy: string,
  dias: ReadonlyArray<{ fecha: string; fueraDeVigencia?: boolean }>,
): string[] {
  if (!fechaValida(desde) || !fechaValida(hasta)) return [];
  const vistos = new Set(dias.map((d) => d.fecha));
  const vigentes = dias.filter((d) => !d.fueraDeVigencia).map((d) => d.fecha).sort();
  const fuera = dias.filter((d) => d.fueraDeVigencia).map((d) => d.fecha);
  const primero = vigentes[0];
  const ultimo = vigentes[vigentes.length - 1];
  // Lo fuera de vigencia ANTES del primer día vigente marca el ingreso; lo de
  // DESPUÉS del último, la baja. Sin días vigentes visibles no se ofrece nada
  // si hay alguno fuera de vigencia.
  if (!primero && fuera.length > 0) return [];
  const piso = fuera.filter((f) => !primero || f < primero).sort().pop() ?? "";
  const techo = fuera.filter((f) => !ultimo || f > ultimo).sort()[0] ?? "9999-12-31";
  const out: string[] = [];
  for (let f = desde; f <= hasta && f < hoy; f = sumarDia(f, 1)) {
    if (!vistos.has(f) && f > piso && f < techo) out.push(f);
  }
  return out;
}

/**
 * Valida el día agregado, en la pantalla y en el SERVIDOR: fecha pasada y
 * EXACTAMENTE 4 horas, en orden y sin repetirse (la regla de las 4 marcas).
 */
export function validarDiaAgregado(
  fecha: unknown,
  horas: readonly unknown[],
  hoy: string,
): { ok: true; fecha: string; horas: string[] } | { ok: false; error: string } {
  const f = String(fecha ?? "").trim();
  if (!fechaValida(f)) return { ok: false, error: "La fecha no sirve." };
  if (f >= hoy) return { ok: false, error: "Solo se puede agregar un día que ya pasó." };
  if (horas.length !== 4) return { ok: false, error: "El día lleva exactamente 4 horas." };
  const norm = horas.map((h) => normalizarHora(h));
  if (norm.some((h) => !h)) return { ok: false, error: "Falta una hora o no sirve. Se espera algo como 8:00." };
  const hs = norm as string[];
  for (let i = 1; i < 4; i++) {
    if (hs[i] <= hs[i - 1]) {
      return { ok: false, error: "Las 4 horas van en orden: entrada, salida al almuerzo, regreso y salida." };
    }
  }
  return { ok: true, fecha: f, horas: hs };
}

/** Los 4 cambios que viajan a la ruta del día: cuatro «agregar». */
export function cambiosDelDiaAgregado(horas: readonly string[]) {
  return horas.map((hora, i) => ({ clave: `nueva-${i + 1}`, tipo: "agregar" as const, hora }));
}
