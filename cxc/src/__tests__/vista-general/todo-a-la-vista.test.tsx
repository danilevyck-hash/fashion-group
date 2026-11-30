// Vista general v12 (29-nov-2026): sin la tarjeta «Ventas» (su comparación pasa
// al Total de «Vendido por tipo») y «Dónde está tu plata» sin tocar (propuesta).
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import * as flags from "@/lib/ui/vista-general-todo-a-la-vista-2026-11";
import { resumir, type VistaGeneralHoyData } from "@/lib/vista-general/hoy";
import { resumirPlata } from "@/lib/vista-general/plata";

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
  it("A prendido; B apagado en el código hasta el sí de Daniel", async () => {
    const real = await vi.importActual<typeof flags>("@/lib/ui/vista-general-todo-a-la-vista-2026-11");
    expect(real.VG_SIN_TARJETA_VENTAS_2026_11).toBe(true);
    expect(real.VG_PLATA_SIN_TOCAR_2026_11).toBe(false);
  });

  it("sin tocar: los tramos, lo cobrado y el desglose se ven en la tarjeta, con los mismos números", async () => {
    const { default: DondeEstaTuPlata } = await import("@/app/vista-general/DondeEstaTuPlata");
    const r = resumir(["active_shoes"], data);
    render(
      <DondeEstaTuPlata plata={resumirPlata(["active_shoes"], r, data)} r={r} keys={["active_shoes"]} nombreEmpresa="Active Shoes" rotuloMes="noviembre" anio={2026} enlaceCxc="/cxc" enlaceCxp={null} enlaceInventario={null} />,
    );
    expect(screen.queryByRole("button", { name: /ver detalle/ })).toBeNull();
    expect(screen.getAllByText("0-120 días")).toHaveLength(2);
    expect(screen.getByText("$355k")).toBeTruthy(); // 475,368 − 120,000
    expect(screen.getByText("Cobrado en noviembre")).toBeTruthy();
    expect(screen.getByText("0-90 días")).toBeTruthy();
    expect(screen.getAllByText("SHOES").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /Por cobrar/ }).getAttribute("href")).toBe("/cxc");
  });
});
