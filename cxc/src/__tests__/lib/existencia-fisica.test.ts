// Existencia física (29-nov-2026): el panel trae existencia y disponibilidad;
// la Vista general va por EXISTENCIA y dice aparte lo apartado en pedidos.
import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/supabase-server", () => ({ supabaseServer: { from: vi.fn() } }));

import { filaDeExistencia, numeroDelPanel } from "@/lib/switch-api/web-client";
import { filasParaEscribir } from "@/lib/switch-api/sync-existencia-web";
import { agregarEmpresa } from "@/lib/inventario/valorizado";
import { apartadoTexto } from "@/lib/vista-general/plata";

describe("el reporte de inventario del panel", () => {
  it("saldoTotal es la existencia y total la disponibilidad (100297251 de Active Shoes)", () => {
    const f = filaDeExistencia({ codigo: "100297251", total: "120.00", saldoTotal: "180.00", costoPromedio: "21.95", costoTotal: "3,951.00" });
    expect(f).toEqual({ codigo: "100297251", existencia: 180, disponible: 120, costoPromedio: 21.95 });
    expect(numeroDelPanel("3,951.00")).toBe(3951);
    expect(numeroDelPanel("")).toBeNull();
  });

  it("solo escribe lo del barrido de la noche, y lo que el reporte no trae (S1) queda en 0", () => {
    const filas = filasParaEscribir(
      "vistana",
      [{ codigo: "A", existencia: 5, disponible: 3, costoPromedio: 2 }, { codigo: "NO-BARRIDO", existencia: 9, disponible: 9, costoPromedio: 1 }],
      new Set(["A", "S1"]),
      "2026-11-30T04:35:00Z",
    );
    expect(filas.map((f) => [f.codigo, f.existencia_fisica])).toEqual([["A", 5], ["S1", 0]]);
  });
});

describe("la Vista general va por existencia, solo si es de la misma corrida", () => {
  const base = { empresa_key: "vistana", costo_api: 4, precio_etiqueta: 10, synced_at: "2026-11-30T04:30:00Z" };
  it("fresca: existencia y costo del panel; disponible aparte, nunca más que la existencia", () => {
    const e = agregarEmpresa("vistana", [{ ...base, existencia: 120, existencia_fisica: 180, costo_promedio: 5, existencia_at: "2026-11-30T04:34:00Z" }]);
    expect([e.unidades, e.costo, e.precio, e.precioDisponible]).toEqual([180, 900, 1800, 1200]);
  });
  it("vieja (otra noche): vuelve a la disponibilidad y al costo del API", () => {
    const e = agregarEmpresa("vistana", [{ ...base, existencia: 120, existencia_fisica: 180, costo_promedio: 5, existencia_at: "2026-11-29T04:34:00Z" }]);
    expect([e.unidades, e.costo, e.precio]).toEqual([120, 480, 1200]);
  });
  it("el texto del apartado", () => {
    const fmt = (n: number) => `$${n}`;
    expect(apartadoTexto(1800, 1200, fmt)).toBe("Apartado en pedidos $600 (disponible $1200)");
    expect(apartadoTexto(1200, 1200, fmt)).toBeNull();
  });
});
