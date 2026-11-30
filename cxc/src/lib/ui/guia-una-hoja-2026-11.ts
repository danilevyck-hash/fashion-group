// ─────────────────────────────────────────────────────────────────────────────
// LA GUÍA EN UNA SOLA HOJA (30-nov-2026).
//
// Daniel imprimió GT-332 (21 renglones, 391 bultos) y salió en DOS hojas: la
// tabla en la primera y la segunda casi en blanco, solo con las firmas. Pidió:
//   1. Las firmas en la MISMA hoja, debajo de la tabla; que el papel se ajuste.
//   2. Los renglones ORDENADOS al imprimir: destino → cliente → empresa →
//      factura. Lo guardado y la pantalla NO cambian; solo el papel.
//   3. Si no cabe ni compactada: letra más chica hasta un mínimo legible y,
//      pasado ese límite, segunda hoja con las firmas AL FINAL de la tabla,
//      nunca solas en una hoja vacía.
//
// 🩸 LA CAUSA: después de la tabla van observaciones (≈ 20 mm), aire (8 mm) y
// firmas (36 mm), y el pie legal está fijo abajo. Con 21 renglones de 5,8 mm la
// tabla terminaba ≈ 2 mm más abajo de lo que dejaba sitio a las firmas, y
// `cabenLasFirmas` abría una hoja nueva solo para ellas.
//
// 📏 Medido el 30-nov-2026 (`guia_transporte` + `guia_items` vivos, 90 días):
// 89 guías · mediana 2 renglones · p95 14,6 · p99 21 · máximo 22 (también el
// máximo histórico).
//
// `false` = el papel de antes, intacto (orden por cliente, una sola medida de
// letra y la hoja de más para las firmas).
// ─────────────────────────────────────────────────────────────────────────────

export const GUIA_UNA_HOJA_2026_11 = true;

/** Las medidas de la tabla, de la de siempre a la más compacta. */
export interface MedidaDeTabla {
  fontSize: number;
  cellPadding: number;
}

/**
 * 🔑 Primero se aprieta el AIRE de las celdas (la letra no cambia: así cabe
 * GT-332) y recién después se achica la letra. 6 pt es el mínimo legible en
 * papel; más chico no se imprime.
 */
export const MEDIDAS_DE_TABLA: readonly MedidaDeTabla[] = [
  { fontSize: 7, cellPadding: 1.5 },
  { fontSize: 7, cellPadding: 1 },
  { fontSize: 6.5, cellPadding: 0.8 },
  { fontSize: 6, cellPadding: 0.7 },
];

/** Hasta cuántos renglones la guía sale SIEMPRE en una hoja (lo mide el candado). */
export const TOPE_UNA_HOJA = 32;

interface RenglonOrdenable {
  cliente?: string | null;
  direccion?: string | null;
  empresa?: string | null;
  facturas?: string | null;
}

const texto = (v: string | null | undefined) => String(v ?? "").trim();
const comparar = (a: string, b: string) => {
  // Lo vacío va al final, nunca primero.
  if (!a !== !b) return a ? -1 : 1;
  return a.localeCompare(b, "es", { sensitivity: "base", numeric: true });
};
/** La factura se compara por sus últimos dígitos: «3431» junto a «11-000003431». */
const numeroDeFactura = (f: string) => {
  const d = f.replace(/\D/g, "");
  return d ? String(Number(d.slice(-8))).padStart(9, "0") : f;
};

/**
 * 🔴 EL ORDEN DEL PAPEL: destino → cliente → empresa → factura. Estable (dos
 * renglones iguales conservan el orden guardado). La raya gris separa cada
 * cambio de destino o de cliente.
 */
export function ordenDelPapel<T extends RenglonOrdenable>(
  items: readonly T[],
): Array<{ item: T; primeroDeSuGrupo: boolean }> {
  const ordenados = items
    .map((item, i) => ({ item, i }))
    .sort(
      (a, b) =>
        comparar(texto(a.item.direccion), texto(b.item.direccion)) ||
        comparar(texto(a.item.cliente), texto(b.item.cliente)) ||
        comparar(texto(a.item.empresa), texto(b.item.empresa)) ||
        comparar(numeroDeFactura(texto(a.item.facturas)), numeroDeFactura(texto(b.item.facturas))) ||
        a.i - b.i,
    )
    .map((x) => x.item);
  const grupo = (it: T) => `${texto(it.direccion).toUpperCase()}|${texto(it.cliente).toUpperCase()}`;
  return ordenados.map((item, i) => ({ item, primeroDeSuGrupo: i === 0 || grupo(item) !== grupo(ordenados[i - 1]) }));
}
