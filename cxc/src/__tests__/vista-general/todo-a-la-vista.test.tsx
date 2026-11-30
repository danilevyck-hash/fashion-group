// Vista general v12 (29-nov-2026): sin la tarjeta «Ventas» (su comparación pasa
// al Total de «Vendido por tipo») y el tramo viejo bajo cada cifra (propuesta v14, la barra).
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import * as flags from "@/lib/ui/vista-general-todo-a-la-vista-2026-11";
import { resumir, type VistaGeneralHoyData } from "@/lib/vista-general/hoy";
import { resumirPlata } from "@/lib/vista-general/plata";
import { totalConFacturas } from "@/lib/vista-general/vendido-por-tipo";
import { tituloVendido } from "@/lib/vista-general/inventario-por-tipo";

vi.mock("@/lib/supabase-server", () => ({ supabaseServer: {} }));
vi.mock("@/lib/ui/vista-general-todo-a-la-vista-2026-11", async (orig) => ({ ...(await orig<object>()), VG_PLATA_SIN_TOCAR_2026_11: true }));

const data = {
  anio: 2026,
  mes: 11,
  empresas: {
    active_shoes: {
      ventas: null,
      cobros: 76688,
      cobrosAnio: 595594,
      pedidos: null,
      cxc: { total: 475368, mas120: 120000 },
      cxp: { total: 345914, mas120: 90000 },
      inventario: { costo: 184673, unidades: 9316, precio: 216298, antiguedad: { nuevo: 122358, viejo: 62315, sinFecha: 0 }, porTipo: [{ e: "active_shoes", g: "SHOES", u: 4783, c: 124550, p: 171260 }] },
      ritmo12m: null,
    },
  },
} as unknown as VistaGeneralHoyData;

describe("Vista general v12", () => {
  it("A y B prendidos (Daniel aprobó la v14)", async () => {
    const real = await vi.importActual<typeof flags>("@/lib/ui/vista-general-todo-a-la-vista-2026-11");
    expect(real.VG_SIN_TARJETA_VENTAS_2026_11).toBe(true);
    expect(real.VG_PLATA_SIN_TOCAR_2026_11).toBe(true);
  });

  it("la tarjeta queda igual y suma UNA barra bajo cada cifra: 0-90 / +90 y 0-120 / +120, con los mismos números", async () => {
    const { default: DondeEstaTuPlata } = await import("@/app/vista-general/DondeEstaTuPlata");
    const r = resumir(["active_shoes"], data);
    const { container } = render(
      <DondeEstaTuPlata plata={resumirPlata(["active_shoes"], r, data)} r={r} keys={["active_shoes"]} nombreEmpresa="Active Shoes" rotuloMes="noviembre" anio={2026} enlaceCxc={null} enlaceCxp={null} enlaceInventario={null} />,
    );
    const barras = [...container.querySelectorAll("[data-barra-tramos]")].map((e) => e.textContent);
    expect(barras).toEqual(["0-90 días $122k+90 días $62k", "0-120 días $355k+120 días $120k", "0-120 días $256k+120 días $90k"]);
    expect(screen.getByRole("button", { name: "Inventario: ver detalle" })).toBeTruthy();
    expect(screen.queryByText("Cobrado en noviembre")).toBeNull();
  });

  it("el Total es la venta de las facturas y la diferencia va en «Sin detalle por artículo»", () => {
    const fila = { tipo: "Total", piezas: 387750, venta: 8_500_000.4, utilidad: 2_400_000, margen: 0.28 };
    const c = totalConFacturas(fila, 8_680_123.45);
    expect(c.total.venta).toBe(8_680_123.45);
    expect(c.sinDetalle).toBeCloseTo(180_123.05, 2);
    expect(fila.venta + c.sinDetalle!).toBeCloseTo(c.total.venta, 2);
    expect(c.total.piezas).toBe(387750);
    expect(totalConFacturas(fila, null)).toEqual({ total: fila, sinDetalle: null });
    expect(totalConFacturas(fila, 8_500_000.4).sinDetalle).toBeNull();
  });

  it("el título dice el campo de Switch, nunca «tipo»", () => {
    expect(tituloVendido(["vistana", "fashion_wear", "fashion_shoes", "active_shoes", "active_wear", "joystep"])).toBe("Vendido por subrubro");
    expect(tituloVendido(["active_shoes"])).toBe("Vendido por rubro");
    expect(tituloVendido(["american_classic"])).toBe("Vendido por marca");
    expect(tituloVendido(["fashion_wear"])).toBe("Vendido por subrubro");
  });
});
