import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { agruparInventarioPorTipo, type FilaInventarioTipo } from "@/lib/vista-general/inventario-por-tipo";
import { resumirPlata, ventana12m } from "@/lib/vista-general/plata";
import { resumir, type VistaGeneralHoyData } from "@/lib/vista-general/hoy";
import DondeEstaTuPlata from "@/app/vista-general/DondeEstaTuPlata";
import { VG_PLATA_2026_11 } from "@/lib/ui/vista-general-plata-2026-11";

// Active Shoes medido el 28-nov-2026 (inventario_por_tipo_v1, sin fantasmas).
const AS: FilaInventarioTipo[] = [
  { e: "active_shoes", r: "SHOES", s: "FEMALE", d: null, u: 2254, c: 60439.26, p: 84370 },
  { e: "active_shoes", r: "SHOES", s: "MALE", d: null, u: 1986, c: 50829.65, p: 71116 },
  { e: "active_shoes", r: "APPAREL", s: "UNISEX", d: null, u: 2039, c: 14690.95, p: 20480 },
  { e: "active_shoes", r: "T-SHIRTS", s: "MALE", d: null, u: 1784, c: 10728.58, p: 17840 },
  { e: "active_shoes", r: "SOCKS", s: "UNISEX", d: null, u: 215, c: 907.55, p: 1119 },
  { e: "active_shoes", r: "BAGS", s: "UNISEX", d: null, u: 63, c: 888.15, p: 1161 },
];

describe("inventario por tipo", () => {
  it("usa los tipos de «Vendido por tipo»: Camisetas se suma a Ropa y lo desconocido cae en Otros", () => {
    const t = agruparInventarioPorTipo(AS, ["active_shoes"]);
    expect(t.map((x) => x.tipo)).toEqual(["Calzado", "Ropa", "Medias", "Otros"]);
    expect(t[0]).toMatchObject({ unidades: 4240, venta: 155486 });
    expect(t[1]).toMatchObject({ unidades: 3823, venta: 38320 });
    expect(t[3]).toMatchObject({ tipo: "Otros", unidades: 63 });
  });

  it("las filas suman exacto lo que entra", () => {
    const t = agruparInventarioPorTipo(AS, ["active_shoes"]);
    expect(t.reduce((s, x) => s + x.unidades, 0)).toBe(8341);
    expect(t.reduce((s, x) => s + x.venta, 0)).toBeCloseTo(196086, 2);
  });

  it("solo cuenta las empresas elegidas y pliega más de 6 tipos en Otros", () => {
    const muchas: FilaInventarioTipo[] = ["FLIP FLOPS", "SNEAKERS", "SANDALS", "SHOES", "SLIPPERS"].map((s, i) => ({ e: "fashion_shoes", r: "MEN", s, d: null, u: 1, c: 1, p: 10 - i }));
    const t = agruparInventarioPorTipo([...AS, ...muchas], ["active_shoes", "fashion_shoes"]);
    expect(t.length).toBe(7);
    expect(t[6].tipo).toBe("Otros");
    expect(agruparInventarioPorTipo(AS, ["vistana"])).toEqual([]);
  });

  it("Joystep sin subrubro se clasifica por la descripción", () => {
    const t = agruparInventarioPorTipo([{ e: "joystep", r: null, s: null, d: "Adults Work Clog Solid Black", u: 234, c: 4092.66, p: 4680 }], ["joystep"]);
    expect(t[0].tipo).toBe("Zuecos");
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

  it("tocar Inventario abre el desglose por tipo", () => {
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
    expect(screen.getByText("Inventario por tipo")).toBeTruthy();
    expect(screen.getByText("Calzado")).toBeTruthy();
  });

  it("publicado apagado, y la función de la base es de SOLO lectura", () => {
    expect(VG_PLATA_2026_11).toBe(false);
    const sql = fs.readFileSync(path.join(process.cwd(), "supabase/migrations/20270205120000_inventario_por_tipo.sql"), "utf8").replace(/--.*$/gm, "");
    expect(sql).toMatch(/CREATE OR REPLACE FUNCTION inventario_por_tipo_v1/);
    expect(sql).not.toMatch(/\b(INSERT|UPDATE|DELETE|DROP|TRUNCATE|ALTER)\b/i);
  });
});
