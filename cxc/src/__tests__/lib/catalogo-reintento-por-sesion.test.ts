// ─────────────────────────────────────────────────────────────────────────────
// 🔴 CANDADO «reintento por sesión» (1-dic-2026). 🩸 CKP-046: un «Actualizar»
// del catálogo de Calvin tumbó la sesión de Switch y el pedido quedó en
// «error». Desde hoy, un choque de SESIÓN en la revisión de artículos (antes de
// anotar 'pendiente' y de mandar nada) deja el pedido EN ESPERA, con tope de 3;
// pasado el tope, «error» como siempre. Lo demás (SKU que no existe, Switch
// caído por otra causa, dry) no cambia.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect, beforeEach, vi } from "vitest";
import { readFileSync } from "fs";
import path from "path";

vi.mock("@/lib/alertas/canal", () => ({
  enviarNegocio: vi.fn(async () => true),
  enviarNegocioPrivado: vi.fn(async () => true),
  enviarSistema: vi.fn(async () => true),
}));

const intentoSiguiente = { valor: 1 as number | null };
vi.mock("@/lib/catalogo/pedidos-en-espera", () => ({
  TABLA_EN_ESPERA: "switch_pausa_pedidos",
  encolarPedidoEnEspera: vi.fn(async () => undefined),
  encolarPorSesion: vi.fn(async () => intentoSiguiente.valor),
}));

const fallo = { error: null as Error | null };
vi.mock("@/lib/switch-api/client", async (orig) => {
  const real = await orig<typeof import("@/lib/switch-api/client")>();
  return {
    ...real,
    createSwitchClient: () => ({
      getArticulos: async () => {
        if (fallo.error) throw fallo.error;
        return { articulos: [] };
      },
      apiarticulosTallaColor: async () => ({ tallacolor: [] }),
    }),
  };
});

import { SwitchApiError } from "@/lib/switch-api/client";
import { enviarPedidoSwitch } from "@/lib/catalogo/switch-envio";
import { motivoSinEnvio } from "@/lib/catalogo/envio-en-segundo-plano";
import { encolarPorSesion } from "@/lib/catalogo/pedidos-en-espera";
import { _fijarPausaParaPruebas } from "@/lib/switch-api/pausa-io";
import {
  MAX_REINTENTOS_POR_SESION,
  REINTENTO_POR_SESION_2026_12,
  TEXTO_EN_ESPERA,
  esErrorDeSesion,
  siguienteIntento,
} from "@/lib/catalogo/reintento-por-sesion";

const SRC = path.resolve(__dirname, "../..");
const leer = (rel: string) => readFileSync(path.join(SRC, rel), "utf8");

const tokenInvalido = () =>
  new SwitchApiError({ message: "HTTP 401: TOKEN INVALIDO", code: null, httpCode: 401, empresaKey: "vistana", endpoint: "/apiarticulos/lista" });

const inserts: unknown[] = [];
const db = {
  from: () => ({
    select: () => ({ eq: () => ({ neq: () => ({ limit: () => ({ maybeSingle: async () => ({ data: null }) }) }) }) }),
    insert: (f: unknown) => {
      inserts.push(f);
      return { select: () => ({ single: async () => ({ data: { id: "x" }, error: null }) }) };
    },
  }),
};
const params = (dry = false) => ({
  empresaKey: "vistana",
  enviosTable: "calvin_switch_envios",
  db: db as never,
  orderId: "128a3a99-d392-4182-accd-e80e4a7d4cce",
  orderNumber: "CKP-046",
  marcaLabel: "Calvin Klein",
  items: [{ product_id: "p1", sku: "HW0HW037240JN", name: "x", quantity: 1, unit_price: 10 }],
  bultoSize: () => 1,
  categoryByProduct: new Map<string, string>(),
  bultoPzasByProduct: new Map<string, number | null>(),
  clienteId: 23,
  vendedorId: 5,
  dry,
});

describe("reintento por sesión", () => {
  beforeEach(() => {
    _fijarPausaParaPruebas(null);
    vi.mocked(encolarPorSesion).mockClear();
    inserts.length = 0;
    intentoSiguiente.valor = 1;
    fallo.error = tokenInvalido();
  });

  it("está prendido, con tope 3", () => {
    expect(REINTENTO_POR_SESION_2026_12).toBe(true);
    expect(MAX_REINTENTOS_POR_SESION).toBe(3);
  });

  it("reconoce el choque de sesión y nada más", () => {
    expect(esErrorDeSesion(tokenInvalido())).toBe(true);
    expect(esErrorDeSesion(new SwitchApiError({ message: "x", code: "0006", httpCode: 200, empresaKey: "v", endpoint: "/a" }))).toBe(true);
    expect(esErrorDeSesion(new SwitchApiError({ message: "x", code: null, httpCode: 500, empresaKey: "v", endpoint: "/a" }))).toBe(false);
    expect(esErrorDeSesion(new SwitchApiError({ message: "x", code: null, httpCode: 401, empresaKey: "v", endpoint: "(config)" }))).toBe(false);
    expect(esErrorDeSesion(new Error("TOKEN INVALIDO"))).toBe(false);
  });

  it("cuenta los intentos desde «sesion:N»", () => {
    expect(siguienteIntento(null)).toBe(1);
    expect(siguienteIntento("ok")).toBe(1);
    expect(siguienteIntento("sesion:2")).toBe(3);
  });

  it("TOKEN INVALIDO → en espera, sin fila 'pendiente', sin error ni 🔧 SISTEMA", async () => {
    const r = await enviarPedidoSwitch({ ...params(), documento: "pedido" });
    expect(r).toEqual({ kind: "en_espera", mensaje: TEXTO_EN_ESPERA, intento: 1 });
    expect(encolarPorSesion).toHaveBeenCalledWith(
      expect.objectContaining({ enviosTable: "calvin_switch_envios", orderNumber: "CKP-046", documento: "pedido" }),
    );
    expect(inserts).toHaveLength(0); // at-most-once: nada anotado, nada mandado
    expect(motivoSinEnvio(r)).toBeNull();
  });

  it("pasado el tope queda en «error» como siempre", async () => {
    intentoSiguiente.valor = null;
    const r = await enviarPedidoSwitch(params());
    expect(r.kind).toBe("switch_caido");
    expect(motivoSinEnvio(r)).toMatch(/TOKEN INVALIDO/);
  });

  it("otra caída de Switch (500) no se encola", async () => {
    fallo.error = new SwitchApiError({ message: "HTTP 500", code: null, httpCode: 500, empresaKey: "vistana", endpoint: "/apiarticulos/lista" });
    const r = await enviarPedidoSwitch(params());
    expect(r.kind).toBe("switch_caido");
    expect(encolarPorSesion).not.toHaveBeenCalled();
  });

  it("una vista previa (dry) no deja nada en espera", async () => {
    const r = await enviarPedidoSwitch(params(true));
    expect(r.kind).toBe("switch_caido");
    expect(encolarPorSesion).not.toHaveBeenCalled();
  });
});

describe("barrido: las salidas dicen «en espera», no «error»", () => {
  it("la ruta, el checkout y la confirmación tratan «en_espera» como la pausa", () => {
    expect(leer("lib/catalogo/enviar-switch-route.ts")).toMatch(/case "en_pausa":\s*case "en_espera":/);
    expect(leer("app/api/catalogo/checkout/route.ts")).toMatch(/case "en_pausa":\s*case "en_espera":/);
    expect(leer("components/catalogo/ConfirmacionClient.tsx")).toContain('eRes.envio.estado !== "error"');
    expect(leer("components/catalogo/PedidoDetalleClient.tsx")).toContain("d.enEspera");
  });
  it("la puesta al día espera 2 min y no pisa el «sesion:N»", () => {
    const s = leer("lib/catalogo/pedidos-en-espera.ts");
    expect(s).toContain("ESPERA_MIN_REINTENTO_MS");
    expect(s).toContain('resultado !== "en_espera"');
  });
});
