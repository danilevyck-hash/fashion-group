// ─────────────────────────────────────────────────────────────────────────────
// MARCACIÓN › «MARCACIONES DEL DÍA» UNA FILA POR PERSONA (29-nov-2026, Daniel).
//
// Una fila por marca se hacía larguísima. Ahora: el nombre y sus horas del día
// (Entrada · Almuerzo · Regreso · Salida), la que falta «—» en gris; el origen
// de cada marca solo al tocar la fila. Orden: por la primera marca del día.
// Mismos datos de `GET /api/marcacion/dia` (hora CORREGIDA, `leerMarcasEfectivas`);
// el agrupado es solo de pantalla.
//
// ⚠️ `false` = la tabla de antes, una fila por marca.
// ─────────────────────────────────────────────────────────────────────────────

export const MARCACIONES_POR_PERSONA = true;

export const COLUMNAS_DEL_DIA = ["Entrada", "Almuerzo", "Regreso", "Salida"] as const;

export interface MarcaDelDia {
  codigo: string;
  nombre: string;
  ocurrioEn: string;
  origen: string;
}

export interface PersonaDelDia {
  codigo: string;
  nombre: string;
  marcas: { ocurrioEn: string; origen: string }[];
}

/** Agrupa por colaborador, marcas en orden de hora, personas por su primera marca. */
export function porPersona(filas: MarcaDelDia[]): PersonaDelDia[] {
  const mapa = new Map<string, PersonaDelDia>();
  for (const f of [...filas].sort((a, b) => a.ocurrioEn.localeCompare(b.ocurrioEn))) {
    const p = mapa.get(f.codigo) ?? { codigo: f.codigo, nombre: f.nombre, marcas: [] };
    p.marcas.push({ ocurrioEn: f.ocurrioEn, origen: f.origen });
    mapa.set(f.codigo, p);
  }
  return [...mapa.values()];
}
