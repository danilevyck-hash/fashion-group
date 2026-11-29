import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import {
  agruparPorTipo,
  articulosDeFila,
  margenTexto,
  opcionesPeriodoTipo,
  periodoTipoValido,
  piezasTexto,
  rangoPeriodoTipo,
  sinValor,
  tieneTipo,
  type ArticuloVendido,
} from "@/lib/vista-general/vendido-por-tipo";
import { MAX_VALORES } from "@/lib/vista-general/inventario-por-tipo";
import { resumir, utilidadDeMeses, type EmpresaHoy, type SeriesVentas } from "@/lib/vista-general/hoy";
import { B2B_EMPRESA_KEYS } from "@/lib/empresa-mapping";

const art = (
  empresa: string,
  tipo: string | null,
  piezas: number,
  venta: number,
  costo: number | null = null,
  codigo = `${tipo}-${piezas}-${venta}`,
): ArticuloVendido => ({ empresa, codigo, descripcion: codigo, tipo, piezas, venta, costo });

describe("Vendido por tipo — el valor de Switch, tal cual (29-nov-2026)", () => {
  it("cada fila es el valor de la ficha; sin ficha va a «Sin subrubro» / «Sin rubro» / «Sin marca», al final", () => {
    const r = agruparPorTipo([
      art("active_shoes", "SHOES", 100, 5000, 3800),
      art("active_shoes", "T-SHIRTS", 50, 1000, 600),
      art("active_shoes", null, 3, 90),
    ]);
    expect(r.filas.map((f) => f.tipo)).toEqual(["SHOES", "T-SHIRTS", "Sin rubro"]);
    expect(sinValor("american_classic")).toBe("Sin marca");
    expect(sinValor("vistana")).toBe("Sin subrubro");
  });

  it("Boston no tiene renglones por artículo; las seis y Multifashion sí", () => {
    expect(tieneTipo("confecciones_boston")).toBe(false);
    for (const e of [...B2B_EMPRESA_KEYS, "american_classic"]) expect(tieneTipo(e)).toBe(true);
  });

  it("la ruta del servidor lee la ficha con la regla de Inventario (campoDe), sin diccionario propio", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "src/lib/vista-general/vendido-por-tipo-server.ts"), "utf8");
    expect(src).toMatch(/from\("switch_articulo_info"\)/);
    expect(src).toMatch(/campoDe\(f\.empresa_key\) === "Rubro" \? f\.rubro : f\.subrubro/);
    expect(src).not.toMatch(/tipoDe|DICCIONARIOS/);
    // Sin ficha: el valor del renglón de factura más reciente, mismo campo (Daniel, 29-nov-2026).
    expect(src).toMatch(/a\.tipo \?\?= deLaFactura\.get\(k\)\?\.v \?\? null/);
    expect(src).toMatch(/f\.fecha > prev\.fecha/);
    expect(src).not.toMatch(/from\("switch_articulo_info"\)[\s\S]{0,200}\.(upsert|update|insert)\(/);
  });
});

describe("Vendido por tipo — las sumas", () => {
  it("el total es la suma de las filas (venta y piezas), con las notas de crédito restando", () => {
    const arts = [art("vistana", "BRAS", 10, 200, 120), art("vistana", "BRAS", -2, -40, -24), art("vistana", "SOCKS", 5, 50, 30), art("vistana", null, 1, 9)];
    const r = agruparPorTipo(arts);
    expect(r.total).toMatchObject({ piezas: 14, venta: 219 });
    expect(r.filas.reduce((s, f) => s + f.venta, 0)).toBe(r.total.venta);
    expect(r.filas.reduce((s, f) => s + f.piezas, 0)).toBe(r.total.piezas);
  });

  it("utilidad = venta − costo; el % solo sobre la venta CON costo; sin costo «—»", () => {
    const r = agruparPorTipo([art("fashion_wear", "POLOS S-S", 10, 1000, 700), art("fashion_wear", "POLOS S-S", 1, 500, null), art("fashion_wear", "HATS", 1, 10, null)]);
    expect(r.filas[0]).toMatchObject({ tipo: "POLOS S-S", venta: 1500, utilidad: 300, margen: 0.3 });
    expect(r.filas[1]).toMatchObject({ tipo: "HATS", utilidad: null, margen: null });
    expect(margenTexto(r.filas[1].margen)).toBe("—");
    expect(margenTexto(0.234)).toBe("23%");
    expect(margenTexto(-0.04)).toBe("−4%");
  });

  it(`quedan ${MAX_VALORES} valores con nombre por venta; el resto se pliega en «+N más» (también al tocarlo)`, () => {
    const arts = "ABCDEFGHIJ".split("").map((t, i) => art("fashion_wear", t, 1, 100 - i));
    const r = agruparPorTipo(arts);
    expect(r.filas).toHaveLength(MAX_VALORES + 1);
    expect(r.filas.at(-1)).toMatchObject({ tipo: "+2 más", venta: 91 + 92 });
    expect(articulosDeFila(arts, r, "+2 más").map((a) => a.tipo)).toEqual(["I", "J"]);
  });

  it("Fashion Group suma el MISMO valor entre empresas y cada «Sin …» va aparte", () => {
    const r = agruparPorTipo([
      art("fashion_wear", "SOCKS SPORT", 10, 100),
      art("vistana", "SOCKS SPORT", 5, 50),
      art("active_shoes", null, 1, 5),
      art("vistana", null, 1, 4),
    ]);
    expect(r.filas.map((f) => [f.tipo, f.venta])).toEqual([["SOCKS SPORT", 150], ["Sin rubro", 5], ["Sin subrubro", 4]]);
  });

  it("los artículos de una fila van de más a menos venta", () => {
    const arts = [art("x", "A", 9, 20, null, "a"), art("x", "A", 2, 90, null, "b"), art("x", "B", 5, 5, null, "c")];
    expect(articulosDeFila(arts, agruparPorTipo(arts), "A").map((a) => a.codigo)).toEqual(["b", "a"]);
  });

  it("piezas con signo de verdad y separador de miles", () => {
    expect(piezasTexto(-175)).toBe("−175");
    expect(piezasTexto(26680)).toBe("26,680");
  });
});

describe("Vendido por tipo — el período", () => {
  it("abre en el año en curso y ofrece el mes y los últimos 12 meses", () => {
    expect(opcionesPeriodoTipo("2026-11-28").map((o) => o.etiqueta)).toEqual(["Año 2026", "Noviembre 2026", "Últimos 12 meses"]);
    expect(periodoTipoValido("raro", "2026-11-28")).toBe("anio");
    expect(rangoPeriodoTipo("anio", "2026-11-28")).toEqual({ desde: "2026-01-01", hasta: "2026-11-28" });
    expect(rangoPeriodoTipo("mes", "2026-11-28")).toEqual({ desde: "2026-11-01", hasta: "2026-11-28" });
    expect(rangoPeriodoTipo("12m", "2026-11-28")).toEqual({ desde: "2025-12-01", hasta: "2026-11-28" });
    expect(rangoPeriodoTipo("12m", "2026-01-05")).toEqual({ desde: "2025-02-01", hasta: "2026-01-05" });
  });
});

describe("Utilidad: $ y % de los MISMOS empresa-mes", () => {
  const s = (u: number[], v: number[], c: number[]): SeriesVentas => ({
    serie: v, seriePrev: v, utilidad: u, ventasMargen: v, costo: c,
  });

  it("Active Shoes noviembre: $34,183 y 28%", () => {
    const z = Array(10).fill(0);
    const r = utilidadDeMeses([s([...z, 34182.87], [...z, 122091], [...z, 87908.13])], [10]);
    expect(Math.round(r.utilidad)).toBe(34183);
    expect(Math.round((r.margen ?? 0) * 100)).toBe(28);
  });

  it("un mes sin costo no entra ni al $ ni al %", () => {
    const r = utilidadDeMeses([s([10, 50], [100, 200], [90, 0])], [0, 1]);
    expect(r).toEqual({ utilidad: 10, margen: 0.1 });
  });

  it("resumir trae la utilidad del mes, la del año y los cobros del año", () => {
    const e: EmpresaHoy = { ventas: s([10, 20], [100, 100], [90, 80]), cobros: 5, cobrosAnio: 50 };
    const empresas = Object.fromEntries(B2B_EMPRESA_KEYS.map((k) => [k, e]));
    const r = resumir(B2B_EMPRESA_KEYS, { mes: 2, empresas });
    expect(r.utilidadMes).toEqual({ utilidad: 120, margen: 0.2 });
    expect(r.utilidadAnio).toEqual({ utilidad: 180, margen: 0.15 });
    expect(r.cobrosAnio).toEqual({ estado: "ok", valor: 300 });
  });
});

describe("La pantalla", () => {
  const src = fs.readFileSync(path.join(process.cwd(), "src/app/vista-general/VistaGeneralHoy.tsx"), "utf8");
  it("«Cobros del mes» solo queda en la rama apagada; el mes a mes de cobros vive en Por cobrar", () => {
    expect(src).toMatch(/!nuevo && r\.cobros\.estado/);
    expect(src).toMatch(/extra=\{nuevo \? mantenerCobros : undefined\}/);
    expect(src).toMatch(/Utilidad/);
  });
});

describe("Fashion Group sin filas de Boston ni Multifashion (Daniel, 29-nov-2026)", () => {
  it("solo se ven al elegirlas en el selector", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "src/app/vista-general/VistaGeneralHoy.tsx"), "utf8");
    expect(src).not.toMatch(/FilaAparte|data-fila-aparte/);
  });
});

describe("El orden de las tarjetas", () => {
  it("Ventas → Utilidad → Por cobrar → Por pagar → Inventario → Vendido por tipo → Pedidos; sin las que no van", async () => {
    const { ordenTarjetas } = await import("@/lib/ui/vista-general-orden-2026-11");
    expect(ordenTarjetas({ ventas: "V", utilidad: "U", cxc: "C", cxp: "P", inventario: "I", tipo: "T", pedidos: "D" }).join("")).toBe("VUCPITD");
    expect(ordenTarjetas({ ventas: "V", utilidad: "U", cxc: null, cxp: null, inventario: "I", tipo: null, pedidos: null }).join("")).toBe("VUI");
  });

  it("con el punto ámbar, Pedidos sube arriba de Ventas; Disponibilidad ya no se dibuja", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "src/app/vista-general/VistaGeneralHoy.tsx"), "utf8");
    expect(src).toMatch(/\[\.\.\.\(urgente \? \[pedidos\] : \[\]\), \.\.\.ordenTarjetas\(\{[^}]*pedidos: urgente \? null : pedidos \}\)\]/);
    expect(src).toMatch(/const disponibilidad = orden \? null/);
  });
});

describe("Años anteriores en el filtro", () => {
  const hoy = "2026-11-28";
  it("2025 y 2024 para las que tienen ventas; Joystep solo 2025; Boston ninguno; 2023 nunca", () => {
    expect(opcionesPeriodoTipo(hoy, ["active_shoes"]).map((o) => o.etiqueta)).toEqual(["Año 2026", "Año 2025", "Año 2024", "Noviembre 2026", "Últimos 12 meses"]);
    expect(opcionesPeriodoTipo(hoy, ["joystep"]).map((o) => o.valor)).toEqual(["anio", "a2025", "mes", "12m"]);
    expect(opcionesPeriodoTipo(hoy, ["confecciones_boston"]).map((o) => o.valor)).toEqual(["anio", "mes", "12m"]);
    expect(opcionesPeriodoTipo(hoy, ["joystep", "vistana"]).map((o) => o.valor)).toContain("a2024");
  });
  it("un año anterior va entero y solo dentro de la ventana", () => {
    expect(rangoPeriodoTipo(periodoTipoValido("a2025", hoy), hoy)).toEqual({ desde: "2025-01-01", hasta: "2025-12-31" });
    expect(periodoTipoValido("a2024", hoy)).toBe("a2024");
    expect(periodoTipoValido("a2023", hoy)).toBe("anio");
    expect(periodoTipoValido("a2026", hoy)).toBe("anio");
  });
  it("la tarjeta Ventas lleva la utilidad debajo y la de Utilidad se retira", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "src/app/vista-general/VistaGeneralHoy.tsx"), "utf8");
    expect(src).toMatch(/const utilidad = juntas \? null/);
    expect(src).toMatch(/<LineaUtilidad u=\{r\.utilidadMes\} mantener=\{mantenerMargen\} \/>/);
    expect(src).toMatch(/<LineaUtilidad u=\{r\.utilidadAnio\} mantener=\{mantenerMargen\} \/>/);
  });
});
