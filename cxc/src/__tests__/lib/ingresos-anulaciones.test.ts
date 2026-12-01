/**
 * Candado: SOLO la salida que ANULA una entrada resta de las compras (1-dic-2026).
 * Casos reales: la 818 de Fashion Wear (42 renglones de 999.999.999,9999 compensados
 * por 1-000001948 + 1-000001949), Fashion Shoes FM0FM04474 (400 → 360) y Fashion
 * Wear DM0DM229811A5 (42 → 0, «se devuelve a la Tommy»).
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
  ANULAR_SALIDAS_QUE_ANULAN_2026_12,
  parseSalidasCsv,
  anulaciones,
  documentosAnulados,
  aplicarAnulaciones,
  cantidadesImposibles,
  type RenglonEntrada,
} from "@/lib/switch-api/ingresos-anulaciones";
import { parseDetalleCsv } from "@/lib/switch-api/ingresos-mercancia";

const fx = (n: string) => fs.readFileSync(path.join(__dirname, "../fixtures", n), "utf8");
const salidas = parseSalidasCsv(fx("ajustes-salidas-reales.csv"));
const fw818 = parseDetalleCsv("fashion_wear", fx("ingresos-fw-818.csv")).filas;

const e = (fecha: string, n_interno: string, linea: number, codigo_articulo: string, cantidad: number): RenglonEntrada => ({
  fecha,
  n_interno,
  linea,
  codigo_articulo,
  cantidad,
});

describe("salidas que anulan una entrada", () => {
  it("el interruptor está prendido", () => {
    expect(ANULAR_SALIDAS_QUE_ANULAN_2026_12).toBe(true);
  });

  it("lee solo las salidas y salta los renglones vacíos de Switch", () => {
    expect(salidas.every((s) => s.cantidad > 0)).toBe(true);
    expect(salidas.some((s) => s.n_interno === "1-000001681")).toBe(false);
    expect(salidas.filter((s) => s.n_interno === "1-000001949")).toHaveLength(42);
  });

  it("🩸 la 818 queda anulada ENTERA (42 de 42), XW09183MSH por la suma de dos ajustes", () => {
    const a = anulaciones(fw818, salidas);
    expect(fw818).toHaveLength(42);
    expect(a).toHaveLength(42);
    expect(documentosAnulados(fw818, a)).toEqual(new Set(["19-000000818"]));
    const msh = a.find((x) => x.codigo === "XW09183MSH")!;
    expect(msh.ajustes).toEqual(["1-000001948", "1-000001949"]);
    const filas = aplicarAnulaciones(fw818, a);
    expect(filas.every((f) => f.cantidad === 0)).toBe(true);
    expect(cantidadesImposibles(filas)).toHaveLength(0);
  });

  it("sin el ajuste, la 818 sigue siendo un dato imposible (fail-closed)", () => {
    const sinAjuste = salidas.filter((s) => s.n_interno !== "1-000001949");
    const filas = aplicarAnulaciones(fw818, anulaciones(fw818, sinAjuste));
    expect(cantidadesImposibles(filas)).toHaveLength(42);
    expect(documentosAnulados(fw818, anulaciones(fw818, sinAjuste)).size).toBe(0);
  });

  it("Fashion Shoes FM0FM04474: la salida de 40 anula el renglón de 40, no el de 360 (400 → 360)", () => {
    const ent = [
      e("2025-12-10", "19-000000174", 1, "FM0FM04474-BDS", 40),
      e("2025-12-10", "19-000000174", 2, "FM0FM04474-DW5", 40),
      e("2025-12-10", "19-000000175", 1, "FM0FM04474-BDS", 360),
      e("2025-12-10", "19-000000175", 2, "FM0FM04474-DW5", 360),
    ];
    const a = anulaciones(ent, salidas);
    expect(a.filter((x) => x.codigo === "FM0FM04474-BDS")).toEqual([
      { n_interno: "19-000000174", linea: 1, codigo: "FM0FM04474-BDS", cantidad: 40, ajustes: ["1-000000356"] },
    ]);
    const bds = aplicarAnulaciones(ent, a).filter((f) => f.codigo_articulo === "FM0FM04474-BDS");
    expect(bds.reduce((t, f) => t + f.cantidad, 0)).toBe(360);
  });

  it("Fashion Wear DM0DM229811A5: la devolución de 42 a los 4 días deja Compré en 0", () => {
    const ent = [e("2026-04-23", "19-000000675", 1, "DM0DM229811A5", 42)];
    const a = anulaciones(ent, salidas);
    expect(a).toHaveLength(1);
    expect(a[0].ajustes).toEqual(["1-000001557"]);
    expect(aplicarAnulaciones(ent, a)[0].cantidad).toBe(0);
  });

  it("no anula: otra cantidad, antes de la entrada o pasados 7 días", () => {
    const s = [{ fecha: "2026-04-27", n_interno: "1-X", tipo: "Egreso", observacion: "", codigo: "DM0DM229811A5", cantidad: 42 }];
    expect(anulaciones([e("2026-04-23", "19-A", 1, "DM0DM229811A5", 41)], s)).toHaveLength(0);
    expect(anulaciones([e("2026-04-28", "19-A", 1, "DM0DM229811A5", 42)], s)).toHaveLength(0);
    expect(anulaciones([e("2026-04-19", "19-A", 1, "DM0DM229811A5", 42)], s)).toHaveLength(0);
    expect(anulaciones([e("2026-04-20", "19-A", 1, "DM0DM229811A5", 42)], s)).toHaveLength(1);
  });

  it("cada salida anula UN renglón: el más cercano y anterior", () => {
    const s = [{ fecha: "2026-05-05", n_interno: "1-X", tipo: "Egreso", observacion: "", codigo: "C", cantidad: 10 }];
    const a = anulaciones([e("2026-05-01", "19-A", 1, "C", 10), e("2026-05-03", "19-B", 1, "C", 10)], s);
    expect(a.map((x) => x.n_interno)).toEqual(["19-B"]);
  });

  it("dos salidas chicas NO suman para anular una entrada normal", () => {
    const s = [1, 1].map((q, i) => ({ fecha: "2026-05-02", n_interno: `1-${i}`, tipo: "Egreso", observacion: "regalia", codigo: "C", cantidad: q }));
    expect(anulaciones([e("2026-05-01", "19-A", 1, "C", 2)], s)).toHaveLength(0);
  });
});
