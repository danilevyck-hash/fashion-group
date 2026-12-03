// Candado: orden «Nombre y género» (3-dic-2026) en las dos páginas del catálogo
// y en el selector. Falla si se quita el cambio.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CATALOGO_ORDEN_GENERO_2026_12, esOrdenNombreGenero, opcionesDeOrden,
} from "@/lib/ui/catalogo-orden-genero-2026-12";
import { textoOrdenCorto } from "@/lib/catalogo/catalogos-2026-10";

const leer = (p: string) => readFileSync(join(process.cwd(), "src", p), "utf8");

describe("catálogo › orden «Nombre y género»", () => {
  it("interruptor prendido y la función lo respeta", () => {
    expect(CATALOGO_ORDEN_GENERO_2026_12).toBe(true);
    expect(esOrdenNombreGenero("nombre-genero")).toBe(true);
    expect(esOrdenNombreGenero("nombre-az")).toBe(false);
  });

  it("agrega la opción al final y el chip corto la nombra", () => {
    const base = [{ valor: "relevancia", etiqueta: "Relevancia" }];
    expect(opcionesDeOrden(base).map(o => o.valor)).toEqual(["relevancia", "nombre-genero"]);
    expect(opcionesDeOrden(base)[1].etiqueta).toBe("Nombre y género");
    expect(textoOrdenCorto("nombre-genero")).toBe("Nombre y género");
  });

  it.each(["components/catalogo/CatalogoVendedorPage.tsx", "components/catalogo/CatalogoPublicoPage.tsx"])(
    "%s ordena nombre → género → código, sin encabezados",
    (ruta) => {
      const s = leer(ruta);
      expect(s).toMatch(/esOrdenNombreGenero\(sortBy\)\) return a\.name\.localeCompare\(b\.name\) \|\| theme\.genero\.groupOrder\(a\.gender\)/);
      expect(s).toMatch(/esOrdenNombreGenero\(sortBy\)\) return a\.group\.name\.localeCompare/);
      expect(s).toContain('const isGrouped = sortBy === "relevancia";');
    },
  );

  it("el selector (computadora y celular) ofrece la opción", () => {
    const s = leer("components/catalogo/CatalogoFilters.tsx");
    expect(s).toContain("opcionesDeOrden(ORDEN_CORTO, true)");
    expect(s).toContain("opcionesDeOrden(ORDEN_CATALOGO)");
    expect(s).toContain('value="nombre-genero"');
  });
});
