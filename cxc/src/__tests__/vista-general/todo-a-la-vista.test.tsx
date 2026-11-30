// Vista general v12 (29-nov-2026): sin la tarjeta «Ventas» (su comparación pasa
// al Total de «Vendido por tipo») y el tramo viejo bajo cada cifra (propuesta v13).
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

  it("la tarjeta queda igual y suma UNA línea bajo cada cifra: +90 días y +120 días, con los mismos números", async () => {
    const { default: DondeEstaTuPlata } = await import("@/app/vista-general/DondeEstaTuPlata");
    const r = resumir(["active_shoes"], data);
    const { container } = render(
      <DondeEstaTuPlata plata={resumirPlata(["active_shoes"], r, data)} r={r} keys={["active_shoes"]} nombreEmpresa="Active Shoes" rotuloMes="noviembre" anio={2026} enlaceCxc={null} enlaceCxp={null} enlaceInventario={null} />,
    );
    const lineas = [...container.querySelectorAll("[data-tramo-viejo]")].map((e) => e.textContent);
    expect(lineas).toEqual(["+90 días $62k", "+120 días $120k", "+120 días $90k"]);
    expect(screen.getByRole("button", { name: "Inventario: ver detalle" })).toBeTruthy();
    expect(screen.queryByText("Cobrado en noviembre")).toBeNull();
  });
});
