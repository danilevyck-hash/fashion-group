// Candado de `PLANILLA_UN_PANTALLAZO_2026_12` (1-dic-2026): la Planilla en un
// pantallazo. Solo cambia la PANTALLA; ningún número, ni el Excel/PDF/cierre.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { COLUMNAS_DINERO_PLANILLA } from "@/lib/asistencia/columnas-dinero-planilla";
import {
  PLANILLA_UN_PANTALLAZO_2026_12,
  ROTULO_CORTO,
  columnasDeLaPantalla,
  selloDiaLibreCorto,
  textoColumnasOcultas,
} from "@/lib/ui/planilla-un-pantallazo-2026-12";

// Fashion Wear 16–30 nov 2026, dos líneas reales (leídas en solo lectura).
const carlos = {
  dinero: { salarioQuincenal: 261.74, extraDiurno: 8.91, extraNocturno: 50.97, domingos: 38.3, ausencias: 2.55, salidaTemprana: 5.22, totalBruto: 352.15, netoPagar: 352.15 },
  manuales: { isr: 0, prestamo: null, terceros: null, mercancia: null, otrosServicios: 0 },
};
const julio = {
  dinero: { salarioQuincenal: 100, extraDiurno: 34.99, extraNocturno: 140.21, totalBruto: 275.2, terceros: 79.94, totalDeducciones: 79.94, netoPagar: 195.26 },
  manuales: { isr: 0, prestamo: null, terceros: null, mercancia: null, otrosServicios: 0 },
};

describe("Planilla en un pantallazo", () => {
  it("prendido el 1-dic-2026 (Daniel: «Sí con esconder 0»)", () => {
    expect(PLANILLA_UN_PANTALLAZO_2026_12).toBe(true);
  });

  it("esconde solo las columnas en cero para TODOS, y nunca salario, bruto ni neto", () => {
    const { visibles, ocultas } = columnasDeLaPantalla(COLUMNAS_DINERO_PLANILLA, [carlos, julio]);
    const v = visibles.map((c) => c.campo);
    expect(v).toEqual([
      "salarioQuincenal", "extraDiurno", "ausencias", "salidaTemprana", "extraNocturno",
      "domingos", "totalBruto", "terceros", "totalDeducciones", "netoPagar",
    ]);
    expect(visibles.length + ocultas.length).toBe(COLUMNAS_DINERO_PLANILLA.length);
    const vacia = columnasDeLaPantalla(COLUMNAS_DINERO_PLANILLA, []).visibles.map((c) => c.campo);
    expect(vacia).toEqual(["salarioQuincenal", "totalBruto", "netoPagar"]);
  });

  it("una casilla escrita deja su columna a la vista (un 0 en préstamo es «no descontar»)", () => {
    const con0 = { ...carlos, manuales: { ...carlos.manuales, prestamo: 0 } };
    const conIsr = { ...carlos, manuales: { ...carlos.manuales, isr: 12.5 } };
    const campos = (l: typeof carlos) => columnasDeLaPantalla(COLUMNAS_DINERO_PLANILLA, [l]).visibles.map((c) => c.campo);
    expect(campos(con0)).toContain("prestamo");
    expect(campos(conIsr)).toContain("isr");
    expect(campos(carlos)).not.toContain("isr");
  });

  it("lo escondido se dice, con cuántas y cuáles", () => {
    const { ocultas } = columnasDeLaPantalla(COLUMNAS_DINERO_PLANILLA, [carlos]);
    const t = textoColumnasOcultas(ocultas)!;
    expect(t).toMatch(new RegExp(`^${ocultas.length} columnas en cero ocultas: `));
    expect(t).toContain("Seguro social");
    expect(textoColumnasOcultas([])).toBeNull();
  });

  it("el sello del día libre sale SOLO si le queda deuda", () => {
    expect(selloDiaLibreCorto({ saldoAntes: 24.16, pagado: 24.16, queda: 0, consumido: {} })).toBeNull();
    expect(selloDiaLibreCorto({ saldoAntes: 24.16, pagado: 10, queda: 14.16, consumido: {} })).toBe("Día libre: debe $14.16");
    expect(selloDiaLibreCorto({ saldoAntes: 24.16, pagado: 0, queda: 24.16, consumido: {} })).toBe("Día libre: debe $24.16");
    expect(selloDiaLibreCorto(null)).toBeNull();
  });

  it("cada columna tiene su rótulo corto en UNA línea y su nombre completo", () => {
    for (const c of COLUMNAS_DINERO_PLANILLA) {
      const [corto, completo] = ROTULO_CORTO[c.campo];
      expect(corto).not.toContain("\n");
      expect(corto.length).toBeLessThanOrEqual(10);
      expect(completo.length).toBeGreaterThan(0);
    }
  });

  it("solo la pantalla: Excel, PDF, comprobante y cierre no leen el interruptor", () => {
    const raiz = path.resolve(__dirname, "../../");
    const lectores: string[] = [];
    const barrer = (d: string) => {
      for (const f of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, f.name);
        if (f.isDirectory()) { if (f.name !== "__tests__") barrer(p); }
        else if (/\.(ts|tsx)$/.test(f.name) && fs.readFileSync(p, "utf8").includes("planilla-un-pantallazo-2026-12")) lectores.push(path.relative(raiz, p));
      }
    };
    barrer(raiz);
    expect(lectores.sort()).toEqual(["app/asistencia/PlanillaTab.tsx"]);
  });
});
