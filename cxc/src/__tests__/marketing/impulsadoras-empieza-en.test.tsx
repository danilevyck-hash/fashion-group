// 🔴 Marketing › Impulsadoras › «Empieza en» (30-nov-2026,
// `MKT_IMPULSADORAS_EMPIEZA_EN_2026_11`, «sí» de Daniel).
//
//  1. `empieza_en` decide los meses de la tarjeta: de ese mes al mes en curso,
//     sin el tope de 4 (Yeisbeth: mayo a noviembre de 2026).
//  2. NULL = los últimos 4 meses, como antes.
//  3. Tocar un mes pendiente abre «Registrar pago» de ESE mes; el botón sigue
//     en el más viejo.
//  4. El servidor rechaza un «Empieza en» inválido (POST obligatorio; PUT si viene).
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { NextRequest, NextResponse } from "next/server";

vi.mock("@/lib/fecha-panama", async (orig) => ({
  ...(await orig<typeof import("@/lib/fecha-panama")>()),
  hoyPanama: () => "2026-11-30",
}));
vi.mock("@/lib/requireRole", () => ({
  requireRole: () => ({ role: "secretaria", userName: "prueba" }),
}));
vi.mock("@/lib/log-activity", () => ({ logActivity: async () => {} }));
const creadas: unknown[] = [];
const actualizadas: unknown[] = [];
vi.mock("@/lib/marketing/impulsadoras", () => ({
  listImpulsadoras: async () => [],
  createImpulsadora: async (i: unknown) => { creadas.push(i); return { id: "x", nombre: "X" }; },
  actualizarImpulsadora: async (_id: string, i: unknown) => { actualizadas.push(i); return { id: "x" }; },
  eliminarImpulsadora: async () => ({}),
  desactivarImpulsadora: async () => ({}),
}));
vi.mock("@/app/marketing/components/RegistrarPagoModal", () => ({
  default: ({ mesInicial }: { mesInicial: string }) => <div data-testid="modal-pago">{mesInicial}</div>,
}));
vi.mock("@/components/ToastSystem", () => ({ useToast: () => ({ toast: () => {} }) }));
vi.mock("@/lib/hooks/useReleerAlVolver", () => ({ useReleerAlVolver: () => {} }));

import { mesesDeLaTarjeta, mesesPlegados } from "@/app/marketing/components/nuevo/ImpulsadorasNuevo";
import ImpulsadorasNuevo from "@/app/marketing/components/nuevo/ImpulsadorasNuevo";
import { validarEmpiezaEn } from "@/lib/marketing/empieza-en";
import { POST } from "@/app/api/marketing/impulsadoras/route";
import { PUT } from "@/app/api/marketing/impulsadoras/[id]/route";

const HOY = "2026-11-30";

beforeEach(() => {
  creadas.length = 0;
  actualizadas.length = 0;
});

describe("los meses de la tarjeta", () => {
  it("empieza_en decide los meses: Yeisbeth de mayo a noviembre", () => {
    expect(mesesDeLaTarjeta(HOY, "2026-05-01")).toEqual([
      "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11",
    ]);
  });
  it("cruza de año sin tope de 4", () => {
    expect(mesesDeLaTarjeta(HOY, "2025-10-01")).toHaveLength(14);
    expect(mesesDeLaTarjeta(HOY, "2025-10-01")[0]).toBe("2025-10");
  });
  it("NULL da los últimos 4 meses, como antes", () => {
    expect(mesesDeLaTarjeta(HOY, null)).toEqual(["2026-08", "2026-09", "2026-10", "2026-11"]);
    expect(mesesDeLaTarjeta(HOY, undefined)).toHaveLength(4);
  });
  it("se pliegan solo los pagados del principio, sin desordenar", () => {
    const e = (s: string) => [...s].map((c) => ({ estado: c === "p" ? ("comprobante" as const) : ("falta" as const) }));
    expect(mesesPlegados(e("pppff"))).toBe(3);
    expect(mesesPlegados(e("pfppp"))).toBe(0); // uno solo no se pliega
    expect(mesesPlegados(e("pppf"))).toBe(0); // 4 o menos: todo a la vista
  });
});

describe("el servidor valida «Empieza en»", () => {
  it("validarEmpiezaEn", () => {
    expect(validarEmpiezaEn("2026-05", HOY)).toEqual({ ok: true, valor: "2026-05-01" });
    expect(validarEmpiezaEn("2026-05-01", HOY)).toEqual({ ok: true, valor: "2026-05-01" });
    for (const malo of [undefined, null, "", "mayo", "2026-13", "2026-00", "2026-05-15", "1999-01", "2026-12"]) {
      expect(validarEmpiezaEn(malo, HOY).ok).toBe(false);
    }
  });

  const pedir = (method: string, body: unknown) =>
    new NextRequest("http://x/api/marketing/impulsadoras", { method, body: JSON.stringify(body) });
  const base = { nombre: "Ana", montoMensual: 900, marcas: [{ marcaId: "m", porcentaje: 100 }] };

  it("POST sin «Empieza en» o con uno inválido: 400 y no crea", async () => {
    for (const empiezaEn of [undefined, "2027-01", "2026-05-02"]) {
      const r = (await POST(pedir("POST", { ...base, empiezaEn }))) as NextResponse;
      expect(r.status).toBe(400);
    }
    expect(creadas).toHaveLength(0);
  });
  it("POST válido guarda el día 1", async () => {
    const r = (await POST(pedir("POST", { ...base, empiezaEn: "2026-05" }))) as NextResponse;
    expect(r.status).toBe(200);
    expect(creadas[0]).toMatchObject({ empiezaEn: "2026-05-01" });
  });
  it("PUT con uno inválido: 400; sin él, edita lo demás", async () => {
    const id = "7cf89e59-605d-4f56-b229-8277819ce5c5";
    const r1 = (await PUT(pedir("PUT", { empiezaEn: "2026-99" }), { params: { id } })) as NextResponse;
    expect(r1.status).toBe(400);
    const r2 = (await PUT(pedir("PUT", { montoMensual: 950 }), { params: { id } })) as NextResponse;
    expect(r2.status).toBe(200);
    expect(actualizadas[0]).toEqual({ montoMensual: 950 });
  });
});

describe("tocar un mes abre ese mes", () => {
  it("Yeisbeth: mayo a noviembre en la tarjeta; tocar agosto abre agosto; el botón es mayo", async () => {
    const yeisbeth = {
      id: "y", nombre: "Yeisbeth", monto_mensual: 900, activa: true, empieza_en: "2026-05-01",
      created_at: "", updated_at: "", marcas: [], mesAnterior: {}, mesActual: {}, mesesSinPagar: [], ultimosPeriodos: [], comprobantes: [],
    };
    global.fetch = vi.fn(async () => new Response(JSON.stringify([yeisbeth]))) as unknown as typeof fetch;
    const datos = { gastos: [{ impulsadoraId: "y", impulsadoraMes: "2026-06", estado: "por_cobrar", monto: 900, aCobrar: 900 }] };
    render(<ImpulsadorasNuevo datos={datos as never} escribe onCambio={() => {}} />);
    await waitFor(() => expect(screen.getAllByTestId("mes-impulsadora")).toHaveLength(7));
    const meses = screen.getAllByTestId("mes-impulsadora");
    expect(meses[0].textContent).toContain("Mayo 2026");
    expect(meses[1].getAttribute("data-estado")).toBe("comprobante");
    expect(meses[6].textContent).toContain("Noviembre 2026");
    fireEvent.click(screen.getByRole("button", { name: "Registrar pago de agosto 2026" }));
    expect(screen.getByTestId("modal-pago").textContent).toBe("2026-08-01");
    expect(screen.getByRole("button", { name: /Registrar pago · mayo 2026/ })).toBeTruthy();
  });
});
