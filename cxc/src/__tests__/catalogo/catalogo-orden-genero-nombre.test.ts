// Candado: orden «Género y nombre» (3-dic-2026) en las dos páginas del catálogo
// y en el selector. Falla si se quita el cambio.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CATALOGO_ORDEN_GENERO_2026_12, esOrdenGeneroNombre, ordenAgrupa, opcionesDeOrden,
} from "@/lib/ui/catalogo-orden-genero-2026-12";
import { textoOrdenCorto } from "@/lib/catalogo/catalogos-2026-10";

const leer = (p: string) => readFileSync(join(process.cwd(), "src", p), "utf8");

describe("catálogo › orden «Género y nombre»", () => {
  it("interruptor prendido y las funciones lo respetan", () => {
    expect(CATALOGO_ORDEN_GENERO_2026_12).toBe(true);
    expect(esOrdenGeneroNombre("genero-nombre")).toBe(true);
    expect(esOrdenGeneroNombre("nombre-az")).toBe(false);
    expect(ordenAgrupa("relevancia")).toBe(true);
    expect(ordenAgrupa("genero-nombre")).toBe(true);
    expect(ordenAgrupa("precio-asc")).toBe(false);
  });

  it("agrega la opción al final y el chip corto la nombra", () => {
    const base = [{ valor: "relevancia", etiqueta: "Relevancia" }];
    expect(opcionesDeOrden(base).map(o => o.valor)).toEqual(["relevancia", "genero-nombre"]);
    expect(opcionesDeOrden(base)[1].etiqueta).toBe("Género y nombre");
    expect(textoOrdenCorto("genero-nombre")).toBe("Género");
  });

  it.each(["components/catalogo/CatalogoVendedorPage.tsx", "components/catalogo/CatalogoPublicoPage.tsx"])(
    "%s ordena género → nombre y agrupa solo por género",
    (ruta) => {
      const s = leer(ruta);
      expect(s).toContain("esOrdenGeneroNombre(sortBy)");
      expect(s).toContain("ordenAgrupa(sortBy)");
      expect(s).toMatch(/porGenero \? theme\.genero\.groupKey\(p\.gender\)/);
    },
  );

  it("el selector (computadora y celular) ofrece la opción", () => {
    const s = leer("components/catalogo/CatalogoFilters.tsx");
    expect(s).toContain("opcionesDeOrden(ORDEN_CORTO, true)");
    expect(s).toContain("opcionesDeOrden(ORDEN_CATALOGO)");
    expect(s).toContain('value="genero-nombre"');
  });
});
