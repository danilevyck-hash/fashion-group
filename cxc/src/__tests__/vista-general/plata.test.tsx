import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { agruparInventarioPorTipo, campoDe, rotuloCampo, type FilaInventarioTipo } from "@/lib/vista-general/inventario-por-tipo";
import { EMPRESAS_CON_FICHA, claseDe, planDeFichas } from "@/lib/switch-api/sync-articulo-info";
import { resumirPlata, ventana12m } from "@/lib/vista-general/plata";
import { resumir, type VistaGeneralHoyData } from "@/lib/vista-general/hoy";
vi.mock("@/lib/supabase-server", () => ({ supabaseServer: {} }));
vi.mock("@/lib/switch-api/client", () => ({ createSwitchClient: () => ({}) }));
import DondeEstaTuPlata from "@/app/vista-general/DondeEstaTuPlata";
import { VG_PLATA_2026_11 } from "@/lib/ui/vista-general-plata-2026-11";

// Active Shoes medido el 29-nov-2026 (inventario_por_tipo_v1: rubro de la ficha).
const AS: FilaInventarioTipo[] = [
  { e: "active_shoes", g: "SHOES", u: 4783, c: 124550, p: 171260 },
  { e: "active_shoes", g: "T-SHIRTS", u: 2108, c: 12611, p: 21080 },
  { e: "active_shoes", g: "APPAREL", u: 2069, c: 14995, p: 20780 },
  { e: "active_shoes", g: "BAGS", u: 63, c: 888, p: 1161 },
  { e: "active_shoes", g: "SOCKS", u: 215, c: 908, p: 1119 },
  { e: "active_shoes", g: "HEADWEAR", u: 58, c: 482, p: 591 },
  { e: "active_shoes", g: "OTHERS", u: 20, c: 202, p: 300 },
];

describe("inventario por rubro / subrubro / marca", () => {
  it("el valor de Switch va tal cual, de mayor a menor valor de venta", () => {
    const t = agruparInventarioPorTipo(AS, ["active_shoes"]);
    expect(t.map((x) => x.tipo)).toEqual(["SHOES", "T-SHIRTS", "APPAREL", "BAGS", "SOCKS", "HEADWEAR", "OTHERS"]);
    expect(t[0]).toMatchObject({ unidades: 4783, venta: 171260, costo: 124550 });
  });

  it("más de 8 se pliegan en «+N más», sin ficha va al final, y todo suma exacto", () => {
    const fs_: FilaInventarioTipo[] = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"].map((g, i) => ({ e: "fashion_shoes", g, u: 1, c: 1, p: 20 - i }));
    const t = agruparInventarioPorTipo([...fs_, { e: "fashion_shoes", g: null, u: 5, c: 3, p: 7 }], ["fashion_shoes"]);
    expect(t.map((x) => x.tipo).slice(-2)).toEqual(["+2 más", "Sin subrubro"]);
    expect(t[8]).toMatchObject({ unidades: 2, venta: 11 + 12 });
    expect(t.reduce((s, x) => s + x.unidades, 0)).toBe(15);
    expect(t.reduce((s, x) => s + x.venta, 0)).toBe(fs_.reduce((s, x) => s + Number(x.p), 0) + 7);
  });

  it("cada empresa con su campo, y solo cuenta las elegidas", () => {
    expect(campoDe("active_shoes")).toBe("Rubro");
    expect(campoDe("american_classic")).toBe("Marca");
    expect(campoDe("vistana")).toBe("Subrubro");
    expect(rotuloCampo(["active_shoes", "vistana"])).toBe("Rubro / Subrubro");
    expect(agruparInventarioPorTipo([{ e: "active_shoes", g: null, u: 1, c: 1, p: 1 }], ["active_shoes"])[0].tipo).toBe("Sin rubro");
    expect(agruparInventarioPorTipo(AS, ["vistana"])).toEqual([]);
  });
});

describe("la ficha se pide cada noche, una por clase", () => {
  const u = (codigo: string, existencia: number, clase: string | null, codigoBarra: string | null = codigo) => ({ codigo, existencia, codigoBarra, clase });
  it("la clase son los tres ids; sin alguno, el artículo va solo", () => {
    expect(claseDe({ rubroId: 67, subrubroId: 80, marcaId: 11 })).toBe("67|80|11");
    expect(claseDe({ rubroId: 65, subrubroId: null, marcaId: 9 })).toBeNull();
    expect(claseDe({})).toBeNull();
  });
  it("una ficha por clase se copia a todos; sin existencia no entra; primero lo que falta; con tope", () => {
    const universo = [u("a1", 3, "1|2|3"), u("a2", 1, "1|2|3", null), u("b1", 2, "1|5|3"), u("x", 0, "9|9|9"), u("s1", 4, null), u("s2", 1, null)];
    const fichaAt = new Map([["b1", "2026-11-28T00:00:00Z"]]);
    const plan = planDeFichas(universo, fichaAt, 10);
    expect(plan).toEqual([
      { codigoBarra: "a1", codigos: ["a1", "a2"] },
      { codigoBarra: "s1", codigos: ["s1"] },
      { codigoBarra: "s2", codigos: ["s2"] },
      { codigoBarra: "b1", codigos: ["b1"] },
    ]);
    expect(planDeFichas(universo, fichaAt, 1)).toHaveLength(1);
  });
  it("lo vendido sin ficha entra aunque esté agotado, y se junta con su clase", () => {
    const universo = [u("v1", 0, "9|9|9"), u("v2", 0, "1|2|3"), u("a1", 2, "1|2|3"), u("nada", 0, "8|8|8")];
    const fichaAt = new Map([["a1", "2026-11-28T00:00:00Z"]]);
    expect(planDeFichas(universo, fichaAt, 10, new Set(["v1", "v2"]))).toEqual([
      { codigoBarra: "v1", codigos: ["v1"] },
      { codigoBarra: "v2", codigos: ["v2", "a1"] },
    ]);
  });
  // 29-nov-2026 (Daniel): cambió de dirección. Multifashion SÍ tiene rubro y
  // subrubro en Switch y quedaban vacíos por no estar en esta lista. Boston sigue afuera.
  it("las 6 de Fashion Group y Multifashion; Boston no", () => {
    expect([...EMPRESAS_CON_FICHA].sort()).toEqual(["active_shoes", "active_wear", "american_classic", "fashion_shoes", "fashion_wear", "joystep", "vistana"]);
    expect(EMPRESAS_CON_FICHA).not.toContain("confecciones_boston");
  });
});

describe("dónde está tu plata", () => {
  it("la ventana son los 12 meses cerrados", () => {
    expect(ventana12m("2026-11-28")).toEqual({ desde: "2025-11-01", hasta: "2026-10-31" });
    expect(ventana12m("2026-01-05")).toEqual({ desde: "2025-01-01", hasta: "2025-12-31" });
  });

  const data: Pick<VistaGeneralHoyData, "mes" | "empresas"> = {
    mes: 11,
    empresas: {
      active_shoes: {
        ventas: null,
        cxc: { total: 475368, mas120: 217733 },
        cxp: { total: 345914, mas120: 132508 },
        inventario: { costo: 154704, unidades: 9387, precio: 216298, porTipo: AS },
        ritmo12m: { venta: 852210, ventaConItbms: 852210 * 1.0687, costo: 55403 * 12 },
      },
    },
  };

  it("capital = inventario al costo + por cobrar − por pagar; meses y días con los 12 meses", () => {
    const p = resumirPlata(["active_shoes"], resumir(["active_shoes"], data), data);
    expect(p.capital).toBe(154704 + 475368 - 345914);
    expect(p.meses).toBeCloseTo(2.79, 2);
    expect(Math.round(p.dias!)).toBe(191);
    expect(p.venta).toEqual({ estado: "ok", valor: 216298 });
  });

  it("sin uno de los tres no hay capital, y sin ritmo no hay meses ni días", () => {
    const sinCxp = { ...data, empresas: { active_shoes: { ...data.empresas.active_shoes, cxp: null, ritmo12m: null } } };
    const p = resumirPlata(["active_shoes"], resumir(["active_shoes"], sinCxp), sinCxp);
    expect(p.capital).toBeNull();
    expect(p.meses).toBeNull();
    expect(p.dias).toBeNull();
  });

  it("tocar Inventario abre el desglose por rubro", () => {
    const r = resumir(["active_shoes"], data);
    render(
      <DondeEstaTuPlata
        plata={resumirPlata(["active_shoes"], r, data)}
        r={r}
        keys={["active_shoes"]}
        nombreEmpresa="Active Shoes"
        rotuloMes="noviembre"
        anio={2026}
        enlaceCxc={null}
        enlaceCxp={null}
        enlaceInventario={null}
      />,
    );
    expect(screen.getByText("Capital de trabajo")).toBeTruthy();
    expect(screen.getByText("$284k")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Inventario: ver detalle" }));
    expect(screen.getByText("Inventario por rubro")).toBeTruthy();
    expect(screen.getByText("SHOES")).toBeTruthy();
  });

  it("prendido, y la función de la base es de SOLO lectura", () => {
    expect(VG_PLATA_2026_11).toBe(true);
    const sql = fs.readFileSync(path.join(process.cwd(), "supabase/migrations/20270205120000_inventario_por_tipo.sql"), "utf8").replace(/--.*$/gm, "");
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION inventario_por_tipo_v1/);
    expect(sql).not.toMatch(/\b(INSERT|UPDATE|DELETE|DROP|TRUNCATE|ALTER)\b/i);
    expect(sql).not.toMatch(/switch_factura_lineas/);
  });
});
