// CANDADO — «Reportar un problema» avisa por sí mismo, sin depender de que el
// módulo monte su ToastProvider (Recordatorios, Inicio, CxC… no lo montan).
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/components/ToastSystem";

vi.mock("next/navigation", () => ({ usePathname: () => "/recordatorios" }));
vi.mock("@/lib/reportar-problema/captura", () => ({ capturarPantalla: async () => null }));
vi.mock("@/lib/ui/reportar-problema-2026-12", () => ({ REPORTAR_PROBLEMA_2026_12: true }));

vi.mock("@/lib/hooks/useSidebarCollapsed", () => ({ useSidebarCollapsed: () => false, plegadoPorPantalla: () => false }));

import { useReportarProblema } from "@/components/estructura/ReportarProblema";

function Abierta() {
  const { ventana, abrir } = useReportarProblema();
  return <><button onClick={() => void abrir()}>abrir</button>{ventana}</>;
}

async function enviar() {
  fireEvent.click(screen.getByText("abrir"));
  const ta = await screen.findByRole("textbox");
  fireEvent.change(ta, { target: { value: "algo falla" } });
  fireEvent.click(screen.getByText("Enviar reporte"));
}

describe("Reportar un problema · aviso", () => {
  it("sin ToastProvider arriba, igual dice «Reporte enviado»", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ telegram: true }) })));
    render(<Abierta />);
    await enviar();
    expect(await screen.findByText("Reporte enviado")).toBeTruthy();
  });

  it("sin ToastProvider, el aviso de Telegram caído se ve", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ telegram: false }) })));
    render(<Abierta />);
    await enviar();
    expect(await screen.findByText(/no llegó el aviso por Telegram/)).toBeTruthy();
  });

  it("con ToastProvider arriba, el aviso sale UNA sola vez", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ telegram: true }) })));
    render(<ToastProvider><Abierta /></ToastProvider>);
    await enviar();
    await waitFor(() => expect(screen.getAllByText("Reporte enviado")).toHaveLength(1));
  });
});
