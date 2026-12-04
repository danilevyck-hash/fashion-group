// ─────────────────────────────────────────────────────────────────────────────
// EL TOPE DEL PEDIDO = LA DISPONIBILIDAD, EN BULTOS REDONDEADOS HACIA ARRIBA (3-dic-2026).
//
// Daniel: no se puede pedir más de lo disponible («Punto 3 sí obvio»). La
// tarjeta, la ventanita de cantidad y «Revisa tu pedido» frenan aquí y lo
// dicen («Quedan N bultos»); el servidor vuelve a mirar al confirmar
// (`lineasQuePasanDelDisponible`).
//
// 🔴 NO se restan los pedidos del catálogo que todavía no se mandaron a Switch
// (Daniel: «se enreda»; él sube a Switch directo). El número es el de Switch.
// La preventa no tiene tope: por definición no hay disponibilidad todavía.
//
// Módulo puro. Interruptor `TOPE_DISPONIBLE_2026_12` (`false` = sin tope).
// ─────────────────────────────────────────────────────────────────────────────

import { TOPE_DISPONIBLE_2026_12 } from "@/lib/ui/disponibilidad-2026-12";
import { disponibleVendible, type StockCrudo } from "@/lib/catalogos/disponible";

/**
 * Bultos que se pueden pedir con `disponiblePzas` piezas: redondeo HACIA ARRIBA
 * (3-dic-2026, Daniel: «Debe de dejar aunque haya 1»). 11 piezas en bulto de
 * 12 → 1; 13 → 2; 0 → 0. `null` = sin tope (interruptor apagado, sin dato o
 * bulto inválido).
 */
export function topeEnBultos(disponiblePzas: number | null | undefined, bulto: number): number | null {
  if (!TOPE_DISPONIBLE_2026_12) return null;
  if (typeof disponiblePzas !== "number" || !Number.isFinite(disponiblePzas)) return null;
  if (!(bulto > 0)) return null;
  return Math.ceil(Math.max(0, disponiblePzas) / bulto);
}

/** El tope y lo que se le dice a la persona al llegar a él. */
export interface Tope { bultos: number; texto: string }

/**
 * El tope de un producto del catálogo. `null` = sin tope: preventa, o un
 * producto que llega sin la columna (la barra arma uno desde la línea del
 * carrito: ahí vale el tope guardado en la línea).
 */
export function topeDeProducto(p: StockCrudo, bulto: number, esPreventa: boolean): Tope | null {
  if (esPreventa) return null;
  if (!("disponibilidad" in p)) return null;
  const pzas = disponibleVendible(p);
  const bultos = topeEnBultos(pzas, bulto);
  return bultos == null ? null : { bultos, texto: textoQuedan(pzas, bulto) };
}

/** La cantidad pedida, frenada en el tope. */
export function limitarAlTope(qty: number, tope: number | null | undefined): number {
  return tope == null ? qty : Math.min(qty, tope);
}

/** ¿El «+» ya no puede subir? */
export function enElTope(qty: number, tope: number | null | undefined): boolean {
  return tope != null && qty >= tope;
}

/**
 * «Quedan 3 bultos» · «Quedan 11 piezas» · «Quedan 2 bultos · 13 piezas» ·
 * «No quedan bultos». Si la disponibilidad no llena el último bulto, dice las
 * piezas (corto, como el aviso de Telegram).
 */
export function textoQuedan(piezas: number, bulto: number): string {
  const pzas = Math.max(0, Math.floor(piezas));
  if (pzas <= 0) return "No quedan bultos";
  const b = bulto > 0 ? Math.ceil(pzas / bulto) : 0;
  const pz = `${pzas} ${pzas === 1 ? "pieza" : "piezas"}`;
  if (!(bulto > 0) || pzas < bulto) return `Quedan ${pz}`;
  const bs = `${b} ${b === 1 ? "bulto" : "bultos"}`;
  return pzas % bulto === 0 ? `Quedan ${bs}` : `Quedan ${bs} · ${pz}`;
}

/** Lo que el servidor necesita de una línea ya resuelta para comparar. */
export interface LineaContraDisponible {
  sku: string;
  name: string;
  pedido_bultos: number;
  pedido_pzas: number;
  disponible_pzas: number;
  bulto_pzas?: number;
}

const bultoDe = (l: LineaContraDisponible) =>
  l.bulto_pzas && l.bulto_pzas > 0 ? l.bulto_pzas : Math.max(1, l.pedido_bultos > 0 ? l.pedido_pzas / l.pedido_bultos : 1);

/** Las líneas que piden más bultos de los que alcanzan (redondeo hacia arriba). */
export function lineasQuePasanDelDisponible<T extends LineaContraDisponible>(lineas: readonly T[]): T[] {
  if (!TOPE_DISPONIBLE_2026_12) return [];
  return lineas.filter((l) => l.pedido_bultos > (topeEnBultos(l.disponible_pzas, bultoDe(l)) ?? Infinity));
}

/**
 * El mensaje del rechazo: qué referencia y cuánto queda. Una línea por
 * referencia, para que la persona sepa exactamente qué bajar.
 */
export function mensajeSobreDisponible(lineas: readonly LineaContraDisponible[]): { error: string; errores: string[] } {
  const errores = lineas.map((l) =>
    `${l.sku || l.name}: pediste ${l.pedido_bultos} ${l.pedido_bultos === 1 ? "bulto" : "bultos"} · ${textoQuedan(l.disponible_pzas, bultoDe(l)).toLowerCase()}`,
  );
  const error = lineas.length === 1
    ? `No hay disponibilidad suficiente — ${errores[0]}. Ajusta la cantidad y confirma de nuevo.`
    : `No hay disponibilidad suficiente en ${lineas.length} artículos. Ajusta las cantidades y confirma de nuevo.`;
  return { error, errores };
}
