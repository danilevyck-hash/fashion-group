/**
 * Candado de «la guía en una sola hoja» (30-nov-2026, `GUIA_UNA_HOJA_2026_11`).
 *
 * 🩸 GT-332 (21 renglones) salió en dos hojas: la segunda solo con las firmas.
 *   1. El orden del papel: destino → cliente → empresa → factura.
 *   2. Hasta `TOPE_UNA_HOJA` renglones, UNA hoja (máximo medido en 90 días: 22).
 *   3. Pasado el tope, las firmas caen en la hoja donde TERMINA la tabla, nunca
 *      solas en una hoja vacía.
 */
import { describe, expect, it } from "vitest";
import { construirPdfGuia } from "@/lib/guias/pdf-guia";
import { GUIA_UNA_HOJA_2026_11, TOPE_UNA_HOJA, ordenDelPapel } from "@/lib/ui/guia-una-hoja-2026-11";
import type { Guia } from "@/app/despachos/components/types";

const r = (cliente: string, direccion: string, empresa: string, facturas: string, bultos = 1) => ({
  cliente, direccion, empresa, facturas, bultos, numero_guia_transp: "",
});

// Un trozo real de GT-332, en el orden guardado.
const GT332 = [
  r("Jerusalem Duty Free", "Paso Canoas", "Vistana International", "11-000003254"),
  r("City Mall Paso Canoa", "Paso Canoas", "Fashion Wear", "11-000003430"),
  r("City Mall Paso Canoa", "Paso Canoas", "Fashion Shoes", "11-000002677"),
  r("American Classics Store", "David", "Fashion Wear", "11-000003429"),
  r("City Mall Paso Canoa", "Paso Canoas", "Active Shoes", "11-000000547"),
  r("American Classics Store", "David", "Fashion Wear", "3431"),
  r("Dollar Mall", "Paso Canoas", "Fashion Shoes", "11-000002680"),
  r("City Mall Paso Canoa", "Paso Canoas", "Fashion Wear", "11-000003425"),
];

const guia = (items: ReturnType<typeof r>[], observaciones = ""): Guia =>
  ({
    id: "x", numero: 332, fecha: "2026-11-30", estado: "Pendiente Bodega",
    modo_entrega: "transportista", tipo_despacho: "externo", transportista: "Edwin",
    entregado_por: "", observaciones, guia_items: items,
  }) as unknown as Guia;

const largos = (n: number) =>
  Array.from({ length: n }, (_, i) =>
    r(`Super Centro La Competencia S.A. Sucursal ${i}`, "Paso Canoas", "Vistana International", `11-00000${3000 + i}`, 12),
  );

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const paginaDondeTerminaLaTabla = (doc: any): number => doc.lastAutoTable.pageNumber ?? doc.lastAutoTable.pageCount;

describe("la guía en una hoja", () => {
  it("el interruptor está prendido", () => {
    expect(GUIA_UNA_HOJA_2026_11).toBe(true);
  });

  it("ordena destino → cliente → empresa → factura, y la factura por su número", () => {
    const orden = ordenDelPapel(GT332).map(({ item }) => `${item.direccion}|${item.cliente}|${item.empresa}|${item.facturas}`);
    expect(orden).toEqual([
      "David|American Classics Store|Fashion Wear|11-000003429",
      "David|American Classics Store|Fashion Wear|3431",
      "Paso Canoas|City Mall Paso Canoa|Active Shoes|11-000000547",
      "Paso Canoas|City Mall Paso Canoa|Fashion Shoes|11-000002677",
      "Paso Canoas|City Mall Paso Canoa|Fashion Wear|11-000003425",
      "Paso Canoas|City Mall Paso Canoa|Fashion Wear|11-000003430",
      "Paso Canoas|Dollar Mall|Fashion Shoes|11-000002680",
      "Paso Canoas|Jerusalem Duty Free|Vistana International|11-000003254",
    ]);
  });

  it("la raya separa cada destino o cliente nuevo", () => {
    expect(ordenDelPapel(GT332).map((x) => x.primeroDeSuGrupo)).toEqual([true, false, true, false, false, false, true, true]);
  });

  it("no toca lo guardado: devuelve los mismos objetos y no muta la lista", () => {
    const copia = [...GT332];
    const salida = ordenDelPapel(GT332);
    expect(GT332).toEqual(copia);
    expect(new Set(salida.map((x) => x.item))).toEqual(new Set(GT332));
  });

  it("lo vacío va al final y lo igual conserva el orden guardado", () => {
    const a = r("B", "", "E", "1");
    const b = r("A", "Paso Canoas", "E", "1");
    const c1 = r("A", "Paso Canoas", "E", "1");
    expect(ordenDelPapel([a, c1, b]).map((x) => x.item)).toEqual([c1, b, a]);
  });

  it(`hasta ${TOPE_UNA_HOJA} renglones (máximo medido: 22) sale UNA hoja`, () => {
    expect(TOPE_UNA_HOJA).toBeGreaterThanOrEqual(22);
    for (const n of [1, 21, 22, TOPE_UNA_HOJA]) {
      expect(construirPdfGuia(guia(largos(n))).getNumberOfPages(), `${n} renglones`).toBe(1);
    }
  });

  it("GT-332 real (21 renglones) cabe en una hoja", () => {
    const items = Array.from({ length: 21 }, (_, i) => GT332[i % GT332.length]);
    expect(construirPdfGuia(guia(items)).getNumberOfPages()).toBe(1);
  });

  it("pasado el tope, las firmas van en la hoja donde termina la tabla, nunca solas", () => {
    const obsLargas = "Entregar en horario de la mañana. ".repeat(12);
    for (const n of [TOPE_UNA_HOJA + 1, 40, 60, 90, 130]) {
      for (const obs of ["", obsLargas]) {
        const doc = construirPdfGuia(guia(largos(n), obs));
        expect(paginaDondeTerminaLaTabla(doc), `${n} renglones`).toBe(doc.getNumberOfPages());
      }
    }
  });
});
