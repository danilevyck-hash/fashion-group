// ============================================================================
// 🔴 CANDADO — EL COBRO A PVH VA SIN ITBMS (1-dic-2026, Daniel: «sí»).
//
// Los documentos son los del cierre «mid 2026» TAL CUAL están en producción
// (subtotal, ITBMS, total de cada factura y el total de cada entrega de
// mobiliario, leídos el 1-dic-2026). PVH pagó Tommy $45.475,81 y Calvin
// $22.629,48: el 50 % de todo, sin ITBMS (A.g. Display con recargo → su
// subtotal), redondeando UNA vez. La regla nueva tiene que dar esos números
// al centavo, y la diferencia con cobrar sobre el total tiene que ser lo que
// faltó ($1.576,41 y $601,59).
// ============================================================================
import { describe, it, expect } from "vitest";
import {
  cobroFacturaSinItbms,
  pctSinItbms,
  repartirCentavos,
} from "@/lib/marketing/cobro-sin-itbms";
import {
  claveDeProveedor,
  destinoDelGasto,
  fichaDeProveedor,
  montoPorCobrar,
  montoRecobrado,
} from "@/lib/marketing/proveedores-2026-10";
import fs from "node:fs";
import path from "node:path";

type Doc = [subtotal: number, itbms: number, total: number];
const MID_2026: Record<"TH" | "CK", { facturas: Doc[]; muebles: number[]; pagado: number; falto: number }> = {
  TH: {
    facturas: [[121.6, 0, 121.6], [25000, 1750, 26750], [1249.5, 87.47, 1336.97], [632.11, 44.25, 676.36], [1000, 70, 1070], [550, 38.5, 588.5], [1790, 0, 1790], [625.8, 43.81, 669.61], [37, 2.59, 39.59], [139.5, 9.77, 149.27], [611.72, 42.82, 654.54], [500, 35, 535], [157.5, 11.03, 168.53], [9000, 0, 9000], [684.53, 47.92, 732.45], [3589.5, 0, 4127.92], [252.88, 17.7, 270.58], [124.84, 8.74, 133.58], [569.9, 39.89, 609.79], [66.6, 4.66, 71.26], [97.97, 6.86, 104.83], [66.6, 4.66, 71.26], [862.89, 60.4, 923.29], [97.97, 6.86, 104.83], [149.43, 10.46, 159.89], [64.77, 4.53, 69.3], [900, 63, 963], [112, 7.84, 119.84], [52, 3.64, 55.64], [1280, 0, 1472]],
    muebles: [3080, 1925, 1155, 2310, 14630, 4630, 2310, 2695, 4750, 3080],
    pagado: 45475.81,
    falto: 1576.41,
  },
  CK: {
    facturas: [[182.4, 0, 182.4], [418.01, 29.26, 447.27], [461.02, 32.27, 493.29], [1000, 70, 1070], [418.51, 29.3, 447.81], [1785, 124.95, 1909.95], [535.5, 37.49, 572.99], [864.97, 60.55, 925.52], [900, 63, 963], [1105, 77.35, 1182.35], [350, 24.5, 374.5], [60.99, 4.27, 65.26], [200, 14, 214], [5000, 350, 5350], [640, 0, 736], [403.29, 28.23, 431.52], [85.11, 5.96, 91.07], [71.68, 5.02, 76.7], [366.05, 25.62, 391.67], [200, 14, 214], [75.61, 5.29, 80.9], [320.29, 22.42, 342.71], [139.22, 9.75, 148.97], [69.27, 4.85, 74.12], [89.5, 6.27, 95.77], [316.06, 22.12, 338.18], [400.8, 28.06, 428.86], [71.68, 5.02, 76.7], [52, 3.64, 55.64], [57, 3.99, 60.99]],
    muebles: [2695, 1155, 770, 1540, 6160, 9240, 1155, 2310, 1540, 2055],
    pagado: 22629.48,
    falto: 601.59,
  },
};

const ABIERTO = { estado: "abierto", cerrado_en: null };
const suma = (xs: number[]) => Math.round(xs.reduce((s, x) => s + x, 0) * 100) / 100;

describe("🔴 PVH: el cierre mid 2026 cuadra al centavo con la regla nueva", () => {
  for (const marca of ["TH", "CK"] as const) {
    it(`${marca}: ${MID_2026[marca].pagado} (50 % de todo, sin ITBMS, un solo redondeo)`, () => {
      const pct = pctSinItbms(marca, ABIERTO)!;
      expect(pct).toBe(50);
      const d = MID_2026[marca];
      // En mid 2026 ninguna factura tenía % escrito (`pct_a_la_marca` NULL).
      const crudo = [
        ...d.facturas.map(([subtotal, , total]) => cobroFacturaSinItbms({ subtotal, total, pct_a_la_marca: null }, pct)),
        ...d.muebles.map((m) => (m * pct) / 100),
      ];
      const lineas = repartirCentavos(crudo);
      expect(suma(lineas)).toBe(d.pagado);
      // Cada línea en centavos y a menos de un centavo de su cuenta exacta.
      lineas.forEach((l, i) => {
        expect(Math.round(l * 100) / 100).toBe(l);
        expect(Math.abs(l - crudo[i])).toBeLessThan(0.01);
      });
      // Lo que faltó por cobrar sobre el total con ITBMS.
      expect(suma(d.facturas.map(([subtotal, , total]) => (total - subtotal) / 2))).toBe(d.falto);
    });
  }
});

describe("la regla, por marca y por período", () => {
  it("solo Tommy y Calvin; Reebok, Joybees y Karl no cambian", () => {
    expect(pctSinItbms("th", ABIERTO)).toBe(50);
    expect(pctSinItbms("CK", ABIERTO)).toBe(50);
    for (const m of ["RBK", "J", "KL", ""]) expect(pctSinItbms(m, ABIERTO)).toBeNull();
  });
  it("un cobro cerrado ANTES del 1-dic-2026 no cambia (mid 2026); uno cerrado después, sí", () => {
    expect(pctSinItbms("TH", { estado: "cerrado", cerrado_en: "2026-08-12T01:20:45Z" })).toBeNull();
    expect(pctSinItbms("TH", { estado: "cerrado", cerrado_en: "2026-12-01T04:59:59Z" })).toBeNull();
    expect(pctSinItbms("TH", { estado: "cerrado", cerrado_en: null })).toBeNull();
    expect(pctSinItbms("TH", { estado: "cerrado", cerrado_en: "2026-12-01T05:00:00Z" })).toBe(50);
  });
  it("factura: sin % = 50 del subtotal; el 0 escrito sigue fuera; un % escrito manda", () => {
    const f = { subtotal: 100, total: 107 };
    expect(cobroFacturaSinItbms({ ...f, pct_a_la_marca: null }, 50)).toBe(50);
    expect(cobroFacturaSinItbms({ ...f, pct_a_la_marca: 50 }, 50)).toBe(50);
    expect(cobroFacturaSinItbms({ ...f, pct_a_la_marca: 0 }, 50)).toBe(0);
    expect(cobroFacturaSinItbms({ ...f, pct_a_la_marca: 100 }, 50)).toBe(100);
    // Recargo de A.g. Display: ITBMS 0 y total = subtotal × 1,15 → el subtotal.
    expect(cobroFacturaSinItbms({ subtotal: 3589.5, total: 4127.92, pct_a_la_marca: null }, 50)).toBe(1794.75);
  });
  it("los centavos se reparten: la suma de las líneas es el total redondeado una vez", () => {
    expect(repartirCentavos([0.005, 0.005, 0.005])).toEqual([0.01, 0.01, 0]);
    expect(repartirCentavos([10, 20.5])).toEqual([10, 20.5]);
  });
});

// 🔴 UN NÚMERO EN TODAS LAS PANTALLAS (1-dic-2026): la ficha de Proveedores
// («Recobrado» · «Por cobrar» y el destino de cada factura) toma lo que dice el
// cobro (`aCobrar`, de `resumenesDeCobro`) y no vuelve a calcular.
describe("Proveedores usa el número del cobro", () => {
  const g = {
    id: "f1", proveedor: "A.g. Display", fecha: "2026-11-20", numeroFactura: "1", concepto: "",
    monto: 4127.92, marcaNombre: "Tommy Hilfiger", tiendaNombre: null, pctALaMarca: null, seReporta: true,
  };
  it("con `aCobrar` manda el cobro (sin él, la cuenta de antes)", () => {
    expect(montoPorCobrar({ ...g, cobrado: false, aCobrar: 1794.75 })).toBe(1794.75);
    expect(montoRecobrado({ ...g, cobrado: true, aCobrar: 1794.75 })).toBe(1794.75);
    expect(montoRecobrado({ ...g, cobrado: true })).toBe(4127.92);
    expect(montoRecobrado({ ...g, cobrado: true, aCobrar: 0 })).toBe(0);
  });
  it("la ficha suma lo del cobro y el destino lo desglosa", () => {
    const f = fichaDeProveedor(claveDeProveedor(g.proveedor), [{ ...g, cobrado: false, aCobrar: 1794.75 }]);
    expect(f.porCobrar).toBe(1794.75);
    expect(f.recobrado).toBe(0);
    expect(destinoDelGasto({ ...g, aCobrar: 1794.75 })).toMatch(/^Tommy Hilfiger \$1794\.75 · .+ \$2333\.17$/);
  });
  it("la ruta de Proveedores lee `resumenesDeCobro` y pasa `aCobrar`", () => {
    const ruta = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/marketing/proveedores-ficha/route.ts"),
      "utf8",
    );
    expect(ruta).toMatch(/resumenesDeCobro\(\)/);
    expect(ruta).toMatch(/aCobrar: z\.aCobrar/);
  });
});
