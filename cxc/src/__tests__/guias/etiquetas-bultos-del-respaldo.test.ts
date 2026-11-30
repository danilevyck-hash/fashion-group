// ─────────────────────────────────────────────────────────────────────────────
// 🔴 LOS BULTOS DEL PEDIDO TAMBIÉN LLEGAN POR EL RESPALDO (30-nov-2026).
// 🩸 Fashion Shoes 11-000002677 (City Mall Paso Canoa): facturada 16:53 UTC, su
// pedido 16-000002251 (Recibido, 109 bultos) se leyó a las 17:02. Etiquetas
// abierta antes: la lista sin pedido, el respaldo traía solo el N.° y «Bultos»
// quedaba vacío. Candado: factura sin pedido leído → el respaldo trae pedido Y
// bultos → el campo queda con 109; lo escrito a mano no se pisa.
// ─────────────────────────────────────────────────────────────────────────────
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { NextRequest } from "next/server";
import { signSession } from "@/lib/session-cookie";

const FILAS: Record<string, unknown[]> = {
  pedidos_bodega_estado: [{ empresa_key: "fashion_shoes", pedido_switch_id: 2251, bultos: 109, preparado_por: "julio" }],
  switch_facturas: [{ empresa_key: "fashion_shoes", pedido_referencia: "16-000002251" }],
};
vi.mock("@/lib/supabase-server", () => ({
  HAS_SERVICE_ROLE: true,
  supabaseServer: {
    from: (tabla: string) => {
      const fin = { data: FILAS[tabla] ?? [], error: null };
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "in", "gte", "limit", "order"]) q[m] = () => q;
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve(fin).then(ok);
      return q;
    },
  },
}));
vi.mock("@/lib/guias/pedido-de-factura", () => ({
  MAX_FACTURAS_PEDIDO: 20,
  buscarPedidosDeFacturas: vi.fn(async () => ({ pedidos: { "70021": "16-000002251" }, leidas: 1 })),
}));

const { GET } = await import("@/app/api/guias/etiquetas/pedido/route");
const { conBultosDelRespaldo, llenarBultosVacios } = await import("@/lib/guias/bultos-del-respaldo");

describe("el respaldo trae los bultos del pedido", () => {
  const PREV = process.env.SESSION_SECRET;
  beforeAll(() => { process.env.SESSION_SECRET = "test-secret-bultos"; });
  afterAll(() => { process.env.SESSION_SECRET = PREV; });

  it("🔴 11-000002677: la factura sin pedido leído → el respaldo trae pedido y 109 bultos → el campo queda con 109", async () => {
    const cookie = `cxc_session=${signSession({ role: "bodega", userId: "u", userName: "julio", sessionToken: "t", modules: ["guias"] })}`;
    const r = await GET(new NextRequest("http://x/api/guias/etiquetas/pedido?empresa=fashion_shoes&ids=70021", { headers: { cookie } }));
    expect(r.status).toBe(200);
    const d = await r.json();
    expect(d.pedidos).toEqual({ "70021": "16-000002251" });
    expect(d.bultos["70021"]).toMatchObject({ pedidoBultos: 109, pedidoPreparadoPor: "julio" });

    // Lo que hace la pantalla con esa respuesta.
    const lista = [{ empresa_key: "fashion_shoes", secuencial: "11-000002677", switch_factura_id: 70021 }];
    const porId = new Map(Object.entries(d.bultos as Record<string, object>).map(([id, b]) => [`fashion_shoes|${id}`, b]));
    const { facturas, nuevas } = conBultosDelRespaldo(lista, porId);
    expect(facturas[0].pedidoBultos).toBe(109);
    const marcadas = llenarBultosVacios([{ clave: "fashion_shoes-11-000002677", bultos: "", nota: "" }], nuevas);
    expect(marcadas[0].bultos).toBe("109");
  });

  it("lo escrito a mano no se pisa, y una factura que ya traía bultos no se vuelve a llenar", () => {
    const porId = new Map([["fashion_shoes|70021", { pedidoBultos: 109 }]]);
    const { nuevas } = conBultosDelRespaldo([{ empresa_key: "fashion_shoes", secuencial: "11-000002677", switch_factura_id: 70021 }], porId);
    expect(llenarBultosVacios([{ clave: "fashion_shoes-11-000002677", bultos: "5" }], nuevas)[0].bultos).toBe("5");
    const ya = conBultosDelRespaldo([{ empresa_key: "fashion_shoes", secuencial: "11-000002677", switch_factura_id: 70021, pedidoBultos: 3 }], porId);
    expect(ya.nuevas.size).toBe(0);
    expect(ya.facturas[0].pedidoBultos).toBe(3);
  });

  it("el pedido partido en varias facturas deja el campo vacío (Revisión 110 · 61)", () => {
    const porId = new Map([["fashion_shoes|70021", { pedidoBultos: 109, pedidoFacturas: 2 }]]);
    const { nuevas } = conBultosDelRespaldo([{ empresa_key: "fashion_shoes", secuencial: "11-000002677", switch_factura_id: 70021 }], porId);
    expect(llenarBultosVacios([{ clave: "fashion_shoes-11-000002677", bultos: "" }], nuevas)[0].bultos).toBe("");
  });
});
