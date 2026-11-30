// @vitest-environment node
//
// 🔴 CANDADO — «Marcaciones del día», una fila por persona (29-nov-2026):
// agrupa por código, horas en orden, personas por su primera marca.

import { describe, it, expect } from "vitest";
import { COLUMNAS_DEL_DIA, MARCACIONES_POR_PERSONA, porPersona } from "@/lib/ui/marcaciones-por-persona-2026-11";

describe("Marcaciones del día por persona", () => {
  it("interruptor prendido y las cuatro columnas", () => {
    expect(MARCACIONES_POR_PERSONA).toBe(true);
    expect(COLUMNAS_DEL_DIA).toEqual(["Entrada", "Almuerzo", "Regreso", "Salida"]);
  });

  it("una fila por persona, en orden de primera marca", () => {
    const r = porPersona([
      { codigo: "2", nombre: "Bea", ocurrioEn: "2026-11-27T17:00:00Z", origen: "Teléfono" },
      { codigo: "1", nombre: "Ana", ocurrioEn: "2026-11-27T14:00:00Z", origen: "Reloj Boston" },
      { codigo: "2", nombre: "Bea", ocurrioEn: "2026-11-27T13:00:00Z", origen: "Corrección" },
    ]);
    expect(r.map((p) => p.codigo)).toEqual(["2", "1"]);
    expect(r[0].marcas.map((m) => m.origen)).toEqual(["Corrección", "Teléfono"]);
    expect(r[1].marcas).toHaveLength(1);
  });
});
