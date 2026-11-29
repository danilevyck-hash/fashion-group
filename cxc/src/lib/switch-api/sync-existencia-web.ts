// ─────────────────────────────────────────────────────────────────────────────
// EXISTENCIA FÍSICA → `switch_articulo_info.existencia_fisica` (29-nov-2026).
//
// `existencia` de esa tabla es la DISPONIBILIDAD (existencia − lo apartado en
// pedidos): es lo que leen catálogos y pedidos, y NO se toca. La Vista general
// necesita la existencia de verdad (Daniel, 29-nov-2026: el inventario va por
// EXISTENCIA y abajo «apartado en pedidos»), y en bloque solo la da el panel
// web: Stock › Reporte de inventario (`fetchExistenciaInventario`).
//
// Corre DENTRO del cron `sync-articulo-info` (04:00–04:50 UTC = 23:00–23:50 de
// Panamá, fuera de la oficina), DESPUÉS del barrido del API de la misma empresa,
// y solo escribe las filas que ese barrido acaba de sellar (`synced_at >=
// desde`). Así `existencia_at >= synced_at` quiere decir «es de la misma noche»
// y las funciones de la Vista general la usan; si una noche esto falla, esas
// funciones vuelven solas a la disponibilidad de esa empresa — nunca mezclan días.
// El botón «Actualizar datos de Switch» de Referencia NO pasa por aquí: abriría
// el login web en horario de oficina.
// ─────────────────────────────────────────────────────────────────────────────

import { supabaseServer } from "@/lib/supabase-server";
import { leerTodoPaginado } from "@/lib/supabase-paginado";
import { loginSwitchWeb, cerrarSesionWeb, fetchExistenciaInventario, type FilaExistencia } from "./web-client";
import { EXISTENCIA_MAX } from "./sync-articulo-info";

const LOTE = 500;

export interface ExistenciaResult {
  empresaKey: string;
  filasReporte: number;
  escritas: number;
  /** Códigos del reporte que no vinieron en el barrido del API de esta noche. */
  sinFila: number;
  /** Códigos del barrido que el reporte no trae (servicios): quedan en 0. */
  fueraDelReporte: number;
}

/** Las filas a escribir: solo códigos del barrido de esta noche. PURA. */
export function filasParaEscribir(
  empresaKey: string,
  reporte: readonly FilaExistencia[],
  codigosDeLaNoche: ReadonlySet<string>,
  ahoraIso: string,
) {
  const sano = (n: number | null) => (n != null && Math.abs(n) <= EXISTENCIA_MAX ? n : null);
  const fila = (codigo: string, existencia: number | null, costo: number | null) => ({
    empresa_key: empresaKey, codigo, existencia_fisica: existencia, costo_promedio: costo, existencia_at: ahoraIso,
  });
  const delReporte = reporte.filter((f) => codigosDeLaNoche.has(f.codigo));
  const vistos = new Set(delReporte.map((f) => f.codigo));
  // Lo que el API lista y el reporte no (servicios como S1, AJUSTE, RETENCION:
  // medido el 29-nov-2026, S1 traía 955 «disponibles» en Vistana) no es
  // mercancía: existencia 0.
  return [
    ...delReporte.map((f) => fila(f.codigo, sano(f.existencia), f.costoPromedio)),
    ...[...codigosDeLaNoche].filter((c) => !vistos.has(c)).map((c) => fila(c, 0, null)),
  ];
}

export async function syncExistenciaFisica(empresaKey: string, desde: string): Promise<ExistenciaResult> {
  const filasDb = await leerTodoPaginado<{ codigo: unknown }>(`switch_articulo_info (barrido de ${empresaKey})`, (pedirCount, a, b) =>
    supabaseServer
      .from("switch_articulo_info")
      .select("codigo", pedirCount ? { count: "exact" } : {})
      .eq("empresa_key", empresaKey)
      .gte("synced_at", desde)
      .order("codigo", { ascending: true })
      .range(a, b),
  );
  const codigos = new Set(filasDb.map((r) => String(r.codigo)));
  if (codigos.size === 0) throw new Error(`existencia ${empresaKey}: el barrido de esta noche no dejó filas`);

  const s = await loginSwitchWeb(empresaKey);
  let reporte: FilaExistencia[];
  try {
    reporte = await fetchExistenciaInventario(s);
  } finally {
    await cerrarSesionWeb(s);
  }
  const filas = filasParaEscribir(empresaKey, reporte, codigos, new Date().toISOString());
  const reconocidos = reporte.filter((f) => codigos.has(f.codigo)).length;
  // Un reporte que no reconoce ni la mitad del catálogo no es el de esta empresa.
  if (reconocidos < codigos.size * 0.5) {
    throw new Error(`existencia ${empresaKey}: el reporte reconoce ${reconocidos} de ${codigos.size} artículos — no se escribe`);
  }
  for (let i = 0; i < filas.length; i += LOTE) {
    const { error } = await supabaseServer.from("switch_articulo_info").upsert(filas.slice(i, i + LOTE), { onConflict: "empresa_key,codigo" });
    if (error) throw new Error(`existencia ${empresaKey}: ${error.message}`);
  }
  return { empresaKey, filasReporte: reporte.length, escritas: filas.length, sinFila: reporte.length - reconocidos, fueraDelReporte: filas.length - reconocidos };
}
