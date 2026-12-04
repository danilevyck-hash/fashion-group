// Regla ÚNICA de "cuántas piezas puedo vender de verdad" en los catálogos.
//
// Switch da dos números por artículo (`/apiarticulos/stock`):
//   saldo      → EXISTENCIA   — lo que hay físicamente en la bodega.
//   disponible → DISPONIBILIDAD — existencia menos lo ya apartado/comprometido
//                (lo apartado en Switch; los pedidos del catálogo que todavía
//                no se mandaron NO restan).
//
// 🔴 3-dic-2026 (`SOLO_DISPONIBILIDAD_2026_12`, Daniel: «te tienes que basar en
// disponibilidad no en existencia»): TODO —lo que se ve, lo que se vende, los
// contadores, el tope del pedido— sale de la DISPONIBILIDAD. Sin el dato vale
// 0 y el producto no se vende: ya NO se cae a existencia, `stock` ni a la
// tabla `inventory` de Reebok (medido ese día: 0 de 842 productos sin dato).
// Con el interruptor en `false`, lo de antes: caía a existencia.
//
// La fila (`active`) la sigue marcando el sync por existencia: no se borra ni
// se desactiva nada en la base; lo que no tiene disponibilidad simplemente no
// se ofrece.

import { SOLO_DISPONIBILIDAD_2026_12 } from "@/lib/ui/disponibilidad-2026-12";

export interface StockCrudo {
  /** Vendible: saldo − apartado. */
  disponibilidad?: number | null;
  /** Saldo físico. Solo con el interruptor apagado. */
  existencia?: number | null;
  /** Joybees/Tommy/Calvin: espejo de existencia, heredado. Solo con el interruptor apagado. */
  stock?: number | null;
}

/**
 * Piezas realmente vendibles de un producto: su disponibilidad (sin dato = 0).
 *
 * `fallback` (Reebok: la suma de `inventory`) y las columnas de existencia solo
 * cuentan con `SOLO_DISPONIBILIDAD_2026_12` apagado.
 */
export function disponibleVendible(p: StockCrudo, fallback?: number | null): number {
  if (typeof p.disponibilidad === "number") return Math.max(0, p.disponibilidad);
  if (SOLO_DISPONIBILIDAD_2026_12) return 0;
  if (typeof p.existencia === "number") return Math.max(0, p.existencia);
  if (typeof p.stock === "number") return Math.max(0, p.stock);
  if (typeof fallback === "number") return Math.max(0, fallback);
  return 0;
}

/** ¿La disponibilidad viene del dato correcto o es un fallback a existencia? */
export function tieneDisponibilidadReal(p: StockCrudo): boolean {
  return typeof p.disponibilidad === "number";
}
