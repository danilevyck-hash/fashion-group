// ─────────────────────────────────────────────────────────────────────────────
// EL CATÁLOGO SE SIENTE VIVO (3-dic-2026, `CATALOGO_VIVO_2026_12`).
//
// Daniel: «al entrar de una mandar a actualizarse para que se sienta que vive
// actualizado» y «10 min es mucho, tiene que ser mucho más rápido».
//
// Al abrir un catálogo (público o interno) se trae de Switch SOLO la
// DISPONIBILIDAD de esa marca, por el camino corto:
//   · El sync completo (cron) barre `/apiarticulos/lista` de la empresa entera
//     (Vistana: ~9.000 artículos, 181 páginas), pregunta `/stock` de cada uno,
//     clasifica y escribe precio, nombre y visibilidad: ~119 s.
//   · Aquí NO: el `articulo_id` ya está en la base (`switch_articulo_info`) y
//     se pregunta `/stock` solo de los productos ACTIVOS de la marca, de a 8
//     (Tommy 365 · Reebok 220 · Calvin 176 · Joybees 81; ~8 por segundo), y se
//     escribe SOLO `disponibilidad` donde cambió (Reebok: también su fila de
//     `inventory`). Precio, nombre, fotos, `active` y productos nuevos los sigue
//     poniendo el cron.
//   · Tommy, Reebok y Joybees (`DISPONIBILIDAD_POR_LISTA_2026_12`): una sola
//     barrida de `/apiarticulos/lista` de su empresa. Medido contra `/stock`
//     en la misma ventana el 3-dic-2026, TODOS los activos: 365/365 · 220/220
//     · 81/81 iguales (la nota anterior, «504 = la existencia», comparaba la
//     lista contra la BASE, no contra `/stock`). Calvin sigue por artículo: la
//     lista de Vistana no filtra por marca y son 181 páginas.
//
// Freno: si la marca se actualizó (o se empezó a actualizar) hace menos de
// `FRENO_CATALOGO_VIVO_MIN`, abrir no dispara nada; si hay un sync del catálogo
// corriendo, la pantalla se une a él (espera su resultado). «Pausar Switch»
// manda: en pausa no se dispara.
//
// 🔴 No escribe en `switch_sync_log`: ese registro es el de los CRON y lo
// vigilan las alertas (silencio A, la regla 2, «dato viejo»); una actualización
// parcial ahí taparía un cron caído. Las marcas van a `cron_heartbeats` con
// nombres de `HEARTBEATS_NO_CRON` (`catalogo-vivo:<marca>` = el intento,
// `catalogo-vivo-ok:<marca>` = terminó bien), igual que la marca de agua de
// Ventas › Clientes.
// ─────────────────────────────────────────────────────────────────────────────

import {
  DISPONIBILIDAD_CON_LAS_CORRIDAS_2026_12,
  DISPONIBILIDAD_DATO_FRESCO_MIN,
  FRENO_CATALOGO_VIVO_MIN,
} from "@/lib/ui/disponibilidad-2026-12";

export type MarcaViva = "reebok" | "joybees" | "tommy" | "calvin";

export const MARCAS_VIVAS: readonly MarcaViva[] = ["reebok", "joybees", "tommy", "calvin"];

/** Marca del intento: se escribe al disparar y es el freno. */
export function marcaIntento(marca: MarcaViva): string {
  return `catalogo-vivo:${marca}`;
}
/** Marca del éxito: la hora que dice «Actualizado hace X». */
export function marcaOk(marca: MarcaViva): string {
  return `catalogo-vivo-ok:${marca}`;
}
/** Marca de la falla (4-dic-2026): el intento terminó mal; la pantalla lo dice y deja reintentar. */
export function marcaFallo(marca: MarcaViva): string {
  return `catalogo-vivo-fallo:${marca}`;
}
/** Las 12, para `HEARTBEATS_NO_CRON`. */
export const MARCAS_CATALOGO_VIVO: readonly string[] = MARCAS_VIVAS.flatMap((m) => [marcaIntento(m), marcaOk(m), marcaFallo(m)]);

export interface EstadoLeido {
  /** Último éxito del sync completo (switch_sync_log). */
  syncCompleto: string | null;
  /** ¿Hay un sync completo de esta marca corriendo ahora? */
  syncCompletoCorriendo: boolean;
  /** No se pudo leer el estado a tiempo (4-dic-2026): ni se dispara ni se dice «en curso». */
  lecturaFallida?: boolean;
  /** Último intento por apertura. */
  intento: string | null;
  /** Último éxito por apertura. */
  ok: string | null;
  /** Última falla por apertura (4-dic-2026). */
  fallo?: string | null;
}

export type Decision = "pausa" | "en_curso" | "reciente" | "disparar";

/** ¿El último intento terminó en falla? (la falla es igual o posterior al intento) */
export function intentoFallido(e: Pick<EstadoLeido, "intento" | "fallo">): boolean {
  if (!e.intento || !e.fallo) return false;
  return Date.parse(e.fallo) >= Date.parse(e.intento);
}

/** La hora que se muestra: la más nueva de las dos actualizaciones. */
export function ultimaActualizacion(e: Pick<EstadoLeido, "syncCompleto" | "ok">): string | null {
  const a = e.syncCompleto ? Date.parse(e.syncCompleto) : NaN;
  const b = e.ok ? Date.parse(e.ok) : NaN;
  if (Number.isNaN(a) && Number.isNaN(b)) return null;
  if (Number.isNaN(b) || (!Number.isNaN(a) && a >= b)) return e.syncCompleto;
  return e.ok;
}

/**
 * ¿Abrir el catálogo dispara la actualización? Pura.
 *   · en pausa → nada.
 *   · sync completo corriendo → «en_curso» (la pantalla espera su resultado).
 *   · otra corrida de Switch de la misma empresa NO frena (3-dic-2026, medido
 *     30 días: 13.142 corridas, 19 se solaparon y 0 fallaron).
 *   · intento sin terminar hace < freno → «en_curso».
 *   · actualizado (o intentado) hace < freno → «reciente».
 *   · si no → «disparar».
 */
export function decidir(
  e: EstadoLeido,
  opts: { pausa: boolean; ahora?: number; frenoMin?: number; frescoMin?: number },
): Decision {
  if (opts.pausa) return "pausa";
  if (e.syncCompletoCorriendo) return "en_curso";
  const ahora = opts.ahora ?? Date.now();
  const freno = (opts.frenoMin ?? FRENO_CATALOGO_VIVO_MIN) * 60_000;
  // 4-dic-2026: el DATO vale `DISPONIBILIDAD_DATO_FRESCO_MIN` (15); el intento, `freno` (2).
  const fresco = opts.frescoMin != null
    ? opts.frescoMin * 60_000
    : DISPONIBILIDAD_CON_LAS_CORRIDAS_2026_12 ? DISPONIBILIDAD_DATO_FRESCO_MIN * 60_000 : freno;
  const t = (iso: string | null) => (iso ? Date.parse(iso) : NaN);
  const intento = t(e.intento);
  const ok = t(e.ok);
  // Un intento que FALLÓ no frena: ni «en curso» ni cuenta como reciente.
  const fallido = intentoFallido(e);
  const intentoVivo = !fallido && !Number.isNaN(intento) && ahora - intento < freno;
  if (intentoVivo && (Number.isNaN(ok) || ok < intento)) return "en_curso";
  const dato = Math.max(...[t(e.syncCompleto), ok].filter((x) => !Number.isNaN(x)), -Infinity);
  if (ahora - dato < fresco) return "reciente";
  if (intentoVivo) return "reciente";
  return "disparar";
}

// ponytail: límite en la memoria de cada instancia (no global). La protección
// real de Switch es el freno por marca, que vive en la base; esto solo corta el
// martilleo de una IP. Una tabla, si algún día hace falta.
const VENTANA_MS = 60_000;
const MAX_POR_VENTANA = 20;
const golpes = new Map<string, number[]>();
export function permitidoPorIp(ip: string, ahora: number = Date.now()): boolean {
  const recientes = (golpes.get(ip) ?? []).filter((t) => ahora - t < VENTANA_MS);
  if (recientes.length >= MAX_POR_VENTANA) {
    golpes.set(ip, recientes);
    return false;
  }
  recientes.push(ahora);
  golpes.set(ip, recientes);
  if (golpes.size > 5_000) golpes.clear();
  return true;
}
