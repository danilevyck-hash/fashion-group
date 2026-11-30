// Candado `marcaciones-buscador` (30-nov-2026): el buscador de «Marcaciones del
// día» es el de siempre (`LineaBuscarYCapsulas`) y busca nombre o código sin
// tildes ni mayúsculas.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { filtrarPorTexto } from "@/lib/buscar-en-lista";
import { MARCACIONES_BUSCADOR_2026_11 } from "@/lib/ui/marcaciones-buscador-2026-11";

describe("Marcaciones del día: buscador", () => {
  it("prendido y con el componente de siempre", () => {
    expect(MARCACIONES_BUSCADOR_2026_11).toBe(true);
    const c = readFileSync(join(process.cwd(), "src/app/marcacion/MarcacionesDelDia.tsx"), "utf8");
    expect(c).toMatch(/<LineaBuscarYCapsulas[^>]*placeholder="Buscar colaborador"/);
    expect(c).toMatch(/filtrarPorTexto\(deLaEmpresa, busqueda, \(f\) => \[f\.nombre, f\.codigo\]\)/);
  });

  it("nombre o código, sin tildes ni mayúsculas", () => {
    const l = [{ nombre: "Lucía Angela García", codigo: "41" }, { nombre: "ESMER CRUZ", codigo: "305" }];
    const buscar = (q: string) => filtrarPorTexto(l, q, (f) => [f.nombre, f.codigo]).map((f) => f.codigo);
    expect(buscar("garcia")).toEqual(["41"]);
    expect(buscar("esmer")).toEqual(["305"]);
    expect(buscar("305")).toEqual(["305"]);
    expect(buscar("")).toEqual(["41", "305"]);
  });
});
