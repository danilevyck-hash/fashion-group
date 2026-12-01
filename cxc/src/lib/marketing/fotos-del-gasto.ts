// ============================================================================
// Marketing › LAS FOTOS DEL GASTO (1-dic-2026). Módulo PURO: lo comparten la
// pantalla («Falta: la foto») y el servidor (POST /api/marketing/facturas).
//
// Daniel: «Cada factura o gasto debe de tener foto; impulsadora no» y «La
// factura de proveedor que no se pueda sin foto desde ahora en adelante».
// Solo la factura de proveedor NUEVA: editar una vieja no la exige, y ni el
// pago de impulsadora ni el mueble pasan por aquí.
// ============================================================================

import { MKT_FOTOS_DEL_GASTO_2026_12, MKT_FOTOS_OBLIGATORIAS_2026_12 } from "@/lib/ui/marketing-2026-12";

export const FALTA_LA_FOTO = "Falta la foto: una factura de proveedor nueva no se guarda sin al menos una foto.";

/** ¿Hoy se exige la foto a una factura de proveedor nueva? */
export function fotoObligatoria(): boolean {
  return MKT_FOTOS_DEL_GASTO_2026_12 && MKT_FOTOS_OBLIGATORIAS_2026_12;
}

/**
 * Las fotos que la factura nueva trae: rutas del cajón de una TIENDA
 * (`tienda/<código>/…`, como las sube «＋ Gasto»). Lo demás no cuenta.
 */
export function fotosValidasDelCuerpo(fotos: unknown): string[] {
  if (!Array.isArray(fotos)) return [];
  return [
    ...new Set(
      fotos
        .map((f) => String(f ?? "").trim())
        .filter((f) => /^tienda\/[A-Z0-9-]{1,40}\/[^/]+$/.test(f) && !f.includes("..")),
    ),
  ];
}
