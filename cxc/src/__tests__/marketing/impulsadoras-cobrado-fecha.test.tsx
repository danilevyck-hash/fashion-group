// 🔴 Marketing › Impulsadoras › «Cobrado · 15 dic» (30-nov-2026,
// `MKT_IMPULSADORAS_COBRADO_FECHA_2026_11`, «sí» de Daniel).
//
//  1. El mes cobrado dice la fecha en que se cerró SU período (`cerradoEn` del
//     cierre cuyo `periodoId` es el del gasto), en hora de Panamá.
//  2. El mes pagado sin cerrar sigue con «✓ Pagado»; el pendiente, «Pago pendiente».
import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

vi.mock("@/lib/fecha-panama", async (orig) => ({
  ...(await orig<typeof import("@/lib/fecha-panama")>()),
  hoyPanama: () => "2026-12-20",
}));
vi.mock("@/app/marketing/components/RegistrarPagoModal", () => ({ default: () => null }));
vi.mock("@/components/ToastSystem", () => ({ useToast: () => ({ toast: () => {} }) }));
vi.mock("@/lib/hooks/useReleerAlVolver", () => ({ useReleerAlVolver: () => {} }));

import ImpulsadorasNuevo, { fechaDelCobro, rotuloDelMes } from "@/app/marketing/components/nuevo/ImpulsadorasNuevo";

const g = (mes: string, estado: string, periodoId: string | null) => ({
  impulsadoraId: "y", impulsadoraMes: mes, estado, periodoId, monto: 900, aCobrar: 900,
});
const cerrados = [
  { periodoId: "p-oct", cerradoEn: "2026-11-02T15:00:00Z" },
  // 9:30 p. m. del 15-dic en Panamá = 16-dic en UTC: manda Panamá.
  { periodoId: "p-nov", cerradoEn: "2026-12-16T02:30:00Z" },
];

describe("la fecha del cobro", () => {
  it("cruza el periodoId del gasto con cerrados[] y la dice en hora de Panamá", () => {
    const gastos = [g("2026-11", "cobrado", "p-nov")];
    expect(fechaDelCobro(gastos as never, cerrados, "y", "2026-11", "2026-12-20")).toBe("15 dic");
    expect(rotuloDelMes("cobrado", "15 dic")).toBe("Cobrado · 15 dic");
  });
  it("sin cierre conocido, «Cobrado» a secas; los otros estados no cambian", () => {
    expect(fechaDelCobro([g("2026-11", "cobrado", "otro")] as never, cerrados, "y", "2026-11", "2026-12-20")).toBeNull();
    expect(rotuloDelMes("cobrado", null)).toBe("Cobrado");
    expect(rotuloDelMes("comprobante", "15 dic")).toBe("✓ Pagado");
    expect(rotuloDelMes("falta", "15 dic")).toBe("Pago pendiente");
  });
});

describe("la tarjeta", () => {
  it("mes cobrado con su fecha; mes pagado sin cerrar sigue con «✓ Pagado»", async () => {
    const imp = {
      id: "y", nombre: "Yeisbeth", monto_mensual: 900, activa: true, empieza_en: "2026-10-01",
      created_at: "", updated_at: "", marcas: [], mesAnterior: {}, mesActual: {}, mesesSinPagar: [], ultimosPeriodos: [], comprobantes: [],
    };
    global.fetch = vi.fn(async () => new Response(JSON.stringify([imp]))) as unknown as typeof fetch;
    const datos = {
      gastos: [g("2026-10", "cobrado", "p-oct"), g("2026-11", "por_cobrar", null)],
      cerrados,
      abiertos: [],
    };
    render(<ImpulsadorasNuevo datos={datos as never} escribe={false} onCambio={() => {}} />);
    await waitFor(() => expect(screen.getAllByTestId("mes-impulsadora")).toHaveLength(3));
    const [oct, nov, dic] = screen.getAllByTestId("mes-impulsadora");
    expect(oct.textContent).toContain("Cobrado · 2 nov");
    expect(nov.textContent).toContain("✓ Pagado");
    expect(nov.textContent).not.toContain("Cobrado");
    expect(dic.textContent).toContain("Pago pendiente");
  });
});
