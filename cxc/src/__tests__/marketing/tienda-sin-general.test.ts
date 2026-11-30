// 🔴 Marketing › buscador de TIENDA (30-nov-2026, Daniel): el cliente del
// Directorio «GENERAL» (131468) no se ofrece; buscar «general» solo da la opción
// «General» (sin tienda). Por CÓDIGO, en una lista escrita a mano.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CODIGOS_FUERA_DE_TIENDA_MARKETING } from "@/lib/marketing/gasto";

const leer = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const ARCHIVOS = [
  "src/app/marketing/components/BloqueDatosDelGasto.tsx",
  "src/app/marketing/components/RegistroDelCargo.tsx",
];

describe("🔴 la tienda no ofrece «GENERAL» del Directorio", () => {
  it("131468 está en la lista, por código", () => {
    expect(CODIGOS_FUERA_DE_TIENDA_MARKETING).toContain("131468");
  });

  it("todo buscador de tienda de Marketing la pasa al ClientePicker", () => {
    for (const a of ARCHIVOS) {
      const src = leer(a);
      const pickers = src.match(/<ClientePicker[\s\S]*?\/>/g) ?? [];
      expect(pickers.length).toBeGreaterThan(0);
      for (const p of pickers) expect(p).toContain("codigosOcultos={CODIGOS_FUERA_DE_TIENDA_MARKETING}");
    }
  });

  it("y el ClientePicker esconde esos códigos en las tres listas (búsqueda, directorio y frecuentes)", () => {
    const picker = leer("src/components/ClientePicker.tsx");
    expect(picker).toMatch(/const hitsVisibles = ocultar\(hits\)/);
    expect(picker).toMatch(/const directorio = ocultar\(directorioCrudo\)/);
    expect(picker).toMatch(/ocultar\(topClientes \?\? \[\]\)/);
  });
});
