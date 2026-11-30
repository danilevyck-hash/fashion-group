// ─────────────────────────────────────────────────────────────────────────────
// VISTA GENERAL › «Dónde está tu plata» › INVENTARIO POR RUBRO / SUBRUBRO /
// MARCA (29-nov-2026, `VG_PLATA_2026_11`). Módulo PURO: lo leen la ruta, la
// pantalla y las pruebas.
//
// Daniel: «el inv para saber cuántas unidades y cash vendo de cada rubro», y
// después: el valor sale directo de Switch, sin traducir. Active Shoes por
// rubro, Multifashion por marca, las otras 5 por subrubro — SOLO de la ficha
// (`inventario_por_tipo_v1`). Lo que no tiene ficha se ve como «Sin rubro» /
// «Sin subrubro», nunca escondido.
// ─────────────────────────────────────────────────────────────────────────────

/** Una fila de la RPC: empresa, valor de Switch (null = sin ficha) y sus sumas. */
export interface FilaInventarioTipo {
  e: string;
  g: string | null;
  u: number | string;
  c: number | string;
  p: number | string;
}

export interface TipoInventario {
  tipo: string;
  unidades: number;
  /** A precio de etiqueta. */
  venta: number;
  costo: number;
}

/** Cuántos valores se ven con nombre; el resto se pliega en «+N más». */
export const MAX_VALORES = 8;

/** Qué campo de Switch manda en cada empresa. */
export function campoDe(empresa: string): "Rubro" | "Marca" | "Subrubro" {
  if (empresa === "active_shoes") return "Rubro";
  if (empresa === "american_classic") return "Marca";
  return "Subrubro";
}

/** Rótulo de la columna: el campo si todas usan el mismo; si se mezclan, los dos. */
export function rotuloCampo(empresas: readonly string[]): string {
  const campos = [...new Set(empresas.map(campoDe))];
  return campos.length === 1 ? campos[0] : campos.join(" / ");
}

/**
 * Título de la tarjeta de lo vendido (Daniel, 29-nov-2026: «el tipo no me gusta»):
 * el campo de la empresa elegida; Fashion Group dice «subrubro», el de 5 de las 6.
 */
export function tituloVendido(empresas: readonly string[]): string {
  return `Vendido por ${(empresas.length === 1 ? campoDe(empresas[0]) : "Subrubro").toLowerCase()}`;
}

const n = (v: unknown) => {
  const x = typeof v === "number" ? v : Number.parseFloat(String(v ?? ""));
  return Number.isFinite(x) ? x : 0;
};

/**
 * Suma por valor de Switch, de mayor a menor valor de venta; quedan los
 * `MAX_VALORES` con más valor, el resto se pliega en «+N más» y lo que no tiene
 * ficha va al final, aparte. Las filas suman EXACTO lo que entra.
 */
export function agruparInventarioPorTipo(filas: readonly FilaInventarioTipo[], empresas: readonly string[]): TipoInventario[] {
  const set = new Set(empresas);
  const m = new Map<string, TipoInventario>();
  const sin = new Map<string, TipoInventario>();
  for (const f of filas) {
    if (!set.has(f.e)) continue;
    const destino = f.g ? m : sin;
    const tipo = f.g ?? `Sin ${campoDe(f.e).toLowerCase()}`;
    const a = destino.get(tipo) ?? { tipo, unidades: 0, venta: 0, costo: 0 };
    destino.set(tipo, { tipo, unidades: a.unidades + n(f.u), venta: a.venta + n(f.p), costo: a.costo + n(f.c) });
  }
  const orden = [...m.values()].sort((a, b) => b.venta - a.venta || a.tipo.localeCompare(b.tipo, "es"));
  const resto = orden.slice(MAX_VALORES);
  const mas = resto.reduce(
    (a, t) => ({ ...a, unidades: a.unidades + t.unidades, venta: a.venta + t.venta, costo: a.costo + t.costo }),
    { tipo: `+${resto.length} más`, unidades: 0, venta: 0, costo: 0 },
  );
  return [...orden.slice(0, MAX_VALORES), ...(resto.length ? [mas] : []), ...sin.values()];
}
