/**
 * CANDADO — LA BARRA DE SELECCIÓN DE COMPROBANTES (3-dic-2026,
 * `COMPROBANTES_LOTE_2026_12`). Daniel: «dale aprobado sin mockup».
 *
 *   1. El envío en lote usa la MISMA ruta que el botón «Pedido» del detalle,
 *      uno por uno y en secuencia. Nunca un camino nuevo a Switch.
 *   2. El botón se apaga si a uno le falta el cliente (o ya está en Switch) y
 *      dice cuál.
 *   3. «Eliminar seleccionados» ya no es la acción principal: vive en el «···».
 *
 * Todo con `fetch` simulado: nada sale a Switch ni a la base.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import ComprobantesPanel, { type UnifiedPedido } from "@/components/catalogo/ComprobantesPanel";
import {
  enviarLote,
  faltaParaEnviarLote,
  textoConfirmarEnvio,
  textoEnviarLote,
  textoResumenEnvio,
} from "@/lib/catalogo/lote-comprobantes";
import { COMPROBANTES_LOTE_2026_12 } from "@/lib/ui/comprobantes-lote-2026-12";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/catalogo/tommy/pedidos",
  useSearchParams: () => new URLSearchParams(""),
}));
vi.mock("@/lib/hooks/useSidebarCollapsed", () => ({
  useSidebarCollapsed: () => false,
  readSidebarCollapsed: () => false,
}));

const leer = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");
const hace = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

const fila = (i: number, over: Partial<UnifiedPedido> = {}): UnifiedPedido => ({
  origen: "mio",
  id_natural: `2222222${i}-2222-4222-8222-22222222222${i % 10}`,
  cliente: "Sport Fashion",
  total: 10820,
  created_at: hace(2),
  vendor: "REY",
  item_count: 3,
  fuente: "orders",
  confirmado_cliente_at: null,
  switch_numero: null,
  en_switch: false,
  numero_pedido: `TOM-1${28 + i}`,
  switch_documento: null,
  status: "confirmado",
  client_email: null,
  cliente_switch_id: 500 + i,
  ...over,
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

beforeEach(() => vi.restoreAllMocks());
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("las reglas, en palabras", () => {
  it("el interruptor está prendido", () => expect(COMPROBANTES_LOTE_2026_12).toBe(true));

  it("dice cuál falta: sin cliente, el del link sin abrir, el que ya está en Switch", () => {
    expect(faltaParaEnviarLote([fila(0), fila(1)])).toBeNull();
    expect(faltaParaEnviarLote([fila(0), fila(1, { cliente_switch_id: null })])).toBe("Falta el cliente en TOM-129");
    expect(faltaParaEnviarLote([fila(0, { fuente: "publicos", numero_pedido: null, cliente: "Tienda X" })]))
      .toBe("Falta el cliente en Tienda X");
    expect(faltaParaEnviarLote([fila(2, { en_switch: true })])).toBe("TOM-130 ya está en Switch");
  });

  it("confirmación y resumen", () => {
    expect(textoConfirmarEnvio([fila(0), fila(1), fila(2)])).toBe("Enviar 3 pedidos a Switch · $32,460 · Sport Fashion");
    expect(textoResumenEnvio([0, 1, 2].map((i) => ({ etiqueta: `TOM-${i}`, estado: "enviado" as const })))).toBe("3 enviados");
    expect(textoResumenEnvio([
      { etiqueta: "TOM-128", estado: "enviado" },
      { etiqueta: "TOM-129", estado: "enviado" },
      { etiqueta: "TOM-130", estado: "error" },
    ])).toBe("2 enviados · 1 con error (TOM-130)");
  });
});

describe("🔴 el envío en lote usa la MISMA ruta del detalle, en secuencia", () => {
  it("confirma el borrador con el PUT de solo status y manda `{auto, documento: pedido}`", async () => {
    const llamadas: string[] = [];
    const f = vi.fn(async (url: string, init?: RequestInit) => {
      llamadas.push(`${init?.method} ${url} ${init?.body ?? ""}`);
      if (url.endsWith("/enviar-switch")) {
        if (url.includes(fila(1).id_natural)) return json({ enEspera: true, mensaje: "En espera" }, 202);
        if (url.includes(fila(2).id_natural)) return json({ error: "Switch rechazó" }, 502);
        return json({ ok: true, numeroInterno: "16-1" });
      }
      return json({ ok: true });
    });
    const res = await enviarLote("/api/catalogo/tommy", [fila(0, { status: "borrador" }), fila(1), fila(2)], f as unknown as typeof fetch);
    expect(llamadas).toEqual([
      `PUT /api/catalogo/tommy/orders/${fila(0).id_natural} {"status":"confirmado"}`,
      `POST /api/catalogo/tommy/orders/${fila(0).id_natural}/enviar-switch {"auto":true,"documento":"pedido"}`,
      `POST /api/catalogo/tommy/orders/${fila(1).id_natural}/enviar-switch {"auto":true,"documento":"pedido"}`,
      `POST /api/catalogo/tommy/orders/${fila(2).id_natural}/enviar-switch {"auto":true,"documento":"pedido"}`,
    ]);
    expect(res.map((r) => r.estado)).toEqual(["enviado", "espera", "error"]);
  });

  it("el detalle usa esa misma ruta y ese mismo cuerpo", () => {
    const detalle = leer("src/components/catalogo/PedidoDetalleClient.tsx");
    expect(detalle).toContain("/orders/${id}/enviar-switch");
    expect(detalle).toContain("{ auto: true, documento }");
    const lote = leer("src/lib/catalogo/lote-comprobantes.ts");
    expect(lote).toContain("/orders/${f.id_natural}/enviar-switch");
    // Ninguna otra ruta que toque Switch.
    expect(lote).not.toMatch(/switch-api|pedidos-publicos|convertir/);
  });
});

function pintar(pedidos: UnifiedPedido[]) {
  return render(
    <ComprobantesPanel marca="tommy" pedidos={pedidos} onRefresh={async () => {}} showToast={vi.fn()} puedeAdministrar puedeEditar />,
  );
}
const marcarTodos = () =>
  fireEvent.click(screen.getAllByText(/^Seleccionar todos/).at(-1)!.closest("label")!.querySelector("input")!);
const botonEnviar = () => document.querySelector("[data-enviar-lote]") as HTMLButtonElement;

describe("la barra en la pantalla", () => {
  it("con todo en regla: la acción principal es enviar, y Eliminar no está a la vista", () => {
    pintar([fila(0), fila(1), fila(2)]);
    marcarTodos();
    expect(screen.getByText("3 seleccionados · $32,460")).toBeTruthy();
    expect(screen.getByText("Descargar PDF (3)")).toBeTruthy();
    expect(botonEnviar().textContent).toBe(textoEnviarLote(3));
    expect(botonEnviar().disabled).toBe(false);
    expect([...document.querySelectorAll("button")].some((b) => (b.textContent || "").startsWith("Eliminar seleccionados"))).toBe(false);
  });

  it("apagado y diciendo cuál, si a uno le falta el cliente", () => {
    pintar([fila(0), fila(1, { cliente_switch_id: null })]);
    marcarTodos();
    expect(botonEnviar().disabled).toBe(true);
    expect(botonEnviar().textContent).toBe("Falta el cliente en TOM-129");
  });

  it("confirmar manda los pedidos y dice el resumen", async () => {
    const f = vi.fn(async (url: string) =>
      url.endsWith("/enviar-switch") ? json({ ok: true, numeroInterno: "16-9" }) : json({ ok: true }));
    vi.stubGlobal("fetch", f);
    pintar([fila(0), fila(1)]);
    marcarTodos();
    fireEvent.click(botonEnviar());
    expect(screen.getByText("Enviar 2 pedidos a Switch · $21,640 · Sport Fashion")).toBeTruthy();
    fireEvent.click(screen.getAllByText(textoEnviarLote(2)).at(-1)!);
    await waitFor(() => expect(f.mock.calls.filter(([u]) => String(u).endsWith("/enviar-switch")).length).toBe(2));
  });
});
