// ─────────────────────────────────────────────────────────────────────────────
// SALIDAS QUE ANULAN UNA ENTRADA (1-dic-2026, Daniel: «si, dale»). Módulo PURO.
//
// Una compra mal cargada en Switch no se borra: se compensa con una SALIDA en
// Stock › Ajuste de inventario (Egreso o «Ajuste General», cantidad negativa).
// El reporte de ingresos sigue trayendo la entrada, y sin esto el sistema la
// cuenta como compra. 🩸 Fashion Wear 19-000000818 (29-nov-2026): 42 renglones
// de 999.999.999,9999 compensados el mismo día por 1-000001948 y 1-000001949
// («arreglo de error»); el sync quedó frenado desde el 30-nov.
//
// 🔴 SOLO RESTA LA SALIDA QUE ANULA. La mayoría de las salidas (cambio de
// código, regalías, dañada, conteos) NO anulan nada y se ignoran. Una salida
// anula un renglón de entrada si:
//   · mismo artículo (código), misma cantidad absoluta, y
//   · fecha entre la de la entrada y `DIAS_ANULACION` días después.
// Cada salida anula A LO SUMO UN renglón; si hay varios candidatos gana la
// entrada más cercana y anterior (la más nueva). Orden determinista.
//
// ⚠️ Excepción acotada: un renglón con cantidad IMPOSIBLE (≥ `CANTIDAD_IMPOSIBLE`)
// también se anula si las salidas del mismo artículo que quedaron libres en su
// ventana SUMAN exactamente su cantidad (la 818: XW09183MSH = 10.000.000 de la
// 1-948 + 989.999.999,9999 de la 1-949). No se abre para cantidades normales:
// dos regalías de 1 sumarían una entrada de 2 sin anularla.
//
// El renglón anulado se guarda con `cantidad = 0` (ningún lector lo cuenta) y el
// rastro —qué ajuste anuló qué renglón y su cantidad de Switch— va al
// `skip_details` de la corrida en `switch_sync_log`.
// ─────────────────────────────────────────────────────────────────────────────

import { normalizarTexto, parseFechaIngreso, parseNumero, SEPARADOR, IngresosCsvError } from "./ingresos-mercancia";

/** Interruptor. `false` = no se baja el reporte de ajustes y todo queda como antes. */
export const ANULAR_SALIDAS_QUE_ANULAN_2026_12 = true;

/** Días después de la entrada en que una salida todavía la anula. */
export const DIAS_ANULACION = 7;

/** Cantidad que ningún renglón real alcanza: Switch topa en 1.000.000.000. */
export const CANTIDAD_IMPOSIBLE = 999_999_999;

export interface Salida {
  fecha: string;
  n_interno: string;
  tipo: string;
  observacion: string;
  codigo: string;
  /** Magnitud (positiva) de lo que salió. */
  cantidad: number;
}

/** Lo mínimo de un renglón de entrada que hace falta para emparejar. */
export interface RenglonEntrada {
  fecha: string;
  n_interno: string;
  linea: number;
  codigo_articulo: string;
  cantidad: number;
}

export interface Anulacion {
  n_interno: string;
  linea: number;
  codigo: string;
  /** La cantidad que Switch trae en la entrada (la que dejó de contar). */
  cantidad: number;
  /** El o los ajustes que la anulan. */
  ajustes: string[];
}

const COLS = ["FECHA", "N.INTERNO", "TIPO AJUSTE", "OBSERVACION", "CODIGO", "CANTIDAD"] as const;

/** Lee el CSV de «Descargar Detalle» del reporte de ajuste de inventario y
 *  devuelve SOLO las salidas (cantidad < 0). Columnas por NOMBRE. */
export function parseSalidasCsv(csv: string): Salida[] {
  const lineas = csv.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (lineas.length === 0) throw new IngresosCsvError("el CSV de ajustes vino vacío (ni siquiera el encabezado)");
  const cab = lineas[0].split(SEPARADOR).map(normalizarTexto);
  const idx = new Map<string, number>();
  cab.forEach((c, i) => idx.has(c) || idx.set(c, i));
  const faltan = COLS.filter((c) => !idx.has(c));
  if (faltan.length) throw new IngresosCsvError(`el CSV de ajustes no trae: ${faltan.join(", ")}. Vino: ${cab.join(" | ")}`);
  const col = (p: string[], n: string) => p[idx.get(n)!] ?? "";

  const out: Salida[] = [];
  for (let i = 1; i < lineas.length; i++) {
    const p = lineas[i].split(SEPARADOR);
    if (p.length !== cab.length) {
      // Fail-closed: una salida ilegible podría ser justo la que anula.
      throw new IngresosCsvError(`ajustes, línea ${i + 1}: esperaba ${cab.length} columnas y vinieron ${p.length}`);
    }
    const q = parseNumero(col(p, "CANTIDAD"));
    // Switch deja renglones vacíos (sin artículo ni cantidad, 1-000001681 de FW): no son salidas.
    if (q === null && !normalizarTexto(col(p, "CODIGO"))) continue;
    const fecha = parseFechaIngreso(col(p, "FECHA"));
    if (q === null || !fecha) throw new IngresosCsvError(`ajustes, línea ${i + 1}: fecha o cantidad ilegible`);
    if (q >= 0) continue;
    out.push({
      fecha,
      n_interno: normalizarTexto(col(p, "N.INTERNO")),
      tipo: normalizarTexto(col(p, "TIPO AJUSTE")),
      observacion: normalizarTexto(col(p, "OBSERVACION")),
      codigo: normalizarTexto(col(p, "CODIGO")),
      cantidad: -q,
    });
  }
  return out;
}

const r4 = (n: number) => Math.round(n * 10_000) / 10_000;

function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

const llave = (r: { n_interno: string; linea: number }) => `${r.n_interno}#${r.linea}`;

/** Empareja salidas con renglones de entrada. Devuelve los renglones anulados. */
export function anulaciones(entradas: readonly RenglonEntrada[], salidas: readonly Salida[]): Anulacion[] {
  const libres = entradas
    .filter((e) => e.cantidad > 0)
    .map((e) => ({ ...e, hasta: sumarDias(e.fecha, DIAS_ANULACION) }));
  const anulados = new Map<string, Anulacion>();
  const usada = new Set<number>();

  // Orden determinista de las salidas: fecha, documento, posición.
  const orden = salidas
    .map((s, i) => ({ s, i }))
    .sort((a, b) => a.s.fecha.localeCompare(b.s.fecha) || a.s.n_interno.localeCompare(b.s.n_interno) || a.i - b.i);

  // 1) Uno a uno: misma cantidad. Gana la entrada más cercana y anterior.
  for (const { s, i } of orden) {
    let mejor: (typeof libres)[number] | null = null;
    for (const e of libres) {
      if (anulados.has(llave(e)) || e.codigo_articulo !== s.codigo || r4(e.cantidad) !== r4(s.cantidad)) continue;
      if (s.fecha < e.fecha || s.fecha > e.hasta) continue;
      if (
        !mejor ||
        e.fecha > mejor.fecha ||
        (e.fecha === mejor.fecha && (e.n_interno > mejor.n_interno || (e.n_interno === mejor.n_interno && e.linea > mejor.linea)))
      )
        mejor = e;
    }
    if (mejor) {
      anulados.set(llave(mejor), { n_interno: mejor.n_interno, linea: mejor.linea, codigo: mejor.codigo_articulo, cantidad: mejor.cantidad, ajustes: [s.n_interno] });
      usada.add(i);
    }
  }

  // 2) Solo cantidades imposibles: las salidas libres de su ventana que SUMAN exacto.
  for (const e of libres) {
    if (anulados.has(llave(e)) || e.cantidad < CANTIDAD_IMPOSIBLE) continue;
    const grupo = orden.filter(({ s, i }) => !usada.has(i) && s.codigo === e.codigo_articulo && s.fecha >= e.fecha && s.fecha <= e.hasta);
    if (grupo.length < 2 || r4(grupo.reduce((t, { s }) => t + s.cantidad, 0)) !== r4(e.cantidad)) continue;
    grupo.forEach(({ i }) => usada.add(i));
    anulados.set(llave(e), { n_interno: e.n_interno, linea: e.linea, codigo: e.codigo_articulo, cantidad: e.cantidad, ajustes: grupo.map(({ s }) => s.n_interno) });
  }

  return [...anulados.values()].sort((a, b) => a.n_interno.localeCompare(b.n_interno) || a.linea - b.linea);
}

/** Documentos cuyos renglones quedaron TODOS anulados (neto 0). Solo esos salen
 *  del cuadre detalle-vs-resumen: el resto cuadra como siempre. */
export function documentosAnulados(entradas: readonly RenglonEntrada[], anul: readonly Anulacion[]): Set<string> {
  const a = new Set(anul.map(llave));
  const porDoc = new Map<string, boolean>();
  for (const e of entradas) porDoc.set(e.n_interno, (porDoc.get(e.n_interno) ?? true) && a.has(llave(e)));
  return new Set([...porDoc].filter(([, todos]) => todos).map(([d]) => d));
}

/** Aplica las anulaciones: el renglón anulado queda con cantidad 0. */
export function aplicarAnulaciones<T extends RenglonEntrada>(filas: readonly T[], anul: readonly Anulacion[]): T[] {
  const a = new Set(anul.map(llave));
  return filas.map((f) => (a.has(llave(f)) ? { ...f, cantidad: 0 } : f));
}

/** Renglones que, después de anular, siguen con una cantidad imposible. */
export function cantidadesImposibles<T extends RenglonEntrada>(filas: readonly T[]): T[] {
  return filas.filter((f) => Math.abs(f.cantidad) >= CANTIDAD_IMPOSIBLE);
}
