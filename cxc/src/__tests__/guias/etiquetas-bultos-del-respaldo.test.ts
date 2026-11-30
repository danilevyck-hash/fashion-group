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

let FILAS: Record<string, unknown[]> = {};
const FILAS_2677: Record<string, unknown[]> = {
  pedidos_bodega_estado: [{ empresa_key: "fashion_shoes", pedido_switch_id: 2251, bultos: 109, preparado_por: "julio" }],
  switch_facturas: [{ empresa_key: "fashion_shoes", pedido_referencia: "16-000002251" }],
};
vi.mock("@/lib/supabase-server", () => ({
  HAS_SERVICE_ROLE: true,
  supabaseServer: {
    from: (tabla: string) => {
      const data = FILAS[tabla] ?? [];
      const fin = { data, error: null, count: data.length };
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "in", "gte", "limit", "order", "or", "range"]) q[m] = () => q;
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve(fin).then(ok);
      return q;
    },
  },
}));
const buscar = vi.fn(async () => ({ pedidos: { "70021": "16-000002251" } as Record<string, string | null>, leidas: 1 }));
vi.mock("@/lib/guias/pedido-de-factura", () => ({
  MAX_FACTURAS_PEDIDO: 20,
  buscarPedidosDeFacturas: () => buscar(),
}));

const { GET } = await import("@/app/api/guias/etiquetas/pedido/route");
const { conBultosDelRespaldo, llenarBultosVacios } = await import("@/lib/guias/bultos-del-respaldo");
const { bultosDelPedido } = await import("@/lib/guias/bultos-del-pedido");
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("el respaldo trae los bultos del pedido", () => {
  const PREV = process.env.SESSION_SECRET;
  beforeAll(() => { process.env.SESSION_SECRET = "test-secret-bultos"; });
  afterAll(() => { process.env.SESSION_SECRET = PREV; });

  it("🔴 11-000002677: la factura sin pedido leído → el respaldo trae pedido y 109 bultos → el campo queda con 109", async () => {
    FILAS = FILAS_2677;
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

// ─────────────────────────────────────────────────────────────────────────────
// 🔴 EL PEDIDO PRIMERO, DESPUÉS LA ETIQUETA (30-nov-2026, «sí» de Daniel).
// 🩸 GT-332: la 11-000003429 (Fashion Wear, D-108) tenía su pedido
// 16-000002958 leído pero SIN fila en bodega; la etiqueta 291 (viva, 6 cajas)
// sí existía y la sugerencia de la guía salía «3429 · 29 nov» sin bultos.
// ─────────────────────────────────────────────────────────────────────────────
describe("sin bultos en el pedido, las cajas de la etiqueta viva", () => {
  const ETIQUETA_291 = { id: 291, empresa_key: "fashion_wear", secuencial: "11-000003429", switch_factura_id: 10015, cajas: 6 };

  it("🔴 GT-332: factura sin fila de pedido + etiqueta viva con 6 cajas → la sugerencia dice 6 bultos", async () => {
    FILAS = { pedidos_bodega_estado: [], guias_etiquetas: [ETIQUETA_291] };
    const de = await bultosDelPedido([{ empresa_key: "fashion_wear", secuencial: "11-000003429", switch_factura_id: 10015, pedido_referencia: "16-000002958" }]);
    const b = de({ empresa_key: "fashion_wear", secuencial: "11-000003429", switch_factura_id: 10015, pedido_referencia: "16-000002958" });
    expect(b).toMatchObject({ pedidoBultos: 6, bultosDeEtiqueta: true });
    // La sugerencia de la guía (crear o editar) dibuja ese mismo campo.
    const amarre = readFileSync(join(__dirname, "../../app/despachos/components/AmarreDeFacturas.tsx"), "utf8");
    expect(amarre).toContain("f.pedidoBultos ? ` · ${f.pedidoBultos} bultos` : \"\"");
  });

  it("el pedido manda sobre la etiqueta", async () => {
    FILAS = {
      pedidos_bodega_estado: [{ empresa_key: "fashion_wear", pedido_switch_id: 2958, bultos: 9, preparado_por: "julio" }],
      switch_facturas: [{ empresa_key: "fashion_wear", pedido_referencia: "16-000002958" }],
      guias_etiquetas: [ETIQUETA_291],
    };
    const de = await bultosDelPedido([{ empresa_key: "fashion_wear", secuencial: "11-000003429", pedido_referencia: "16-000002958" }]);
    const b = de({ empresa_key: "fashion_wear", secuencial: "11-000003429", pedido_referencia: "16-000002958" });
    expect(b.pedidoBultos).toBe(9);
    expect(b.bultosDeEtiqueta).toBeUndefined();
  });

  it("el respaldo (/api/guias/etiquetas/pedido) también trae las cajas de la etiqueta", async () => {
    FILAS = { pedidos_bodega_estado: [], guias_etiquetas: [ETIQUETA_291] };
    buscar.mockResolvedValueOnce({ pedidos: { "10015": "16-000002958" }, leidas: 1 });
    const PREV = process.env.SESSION_SECRET;
    process.env.SESSION_SECRET = "test-secret-bultos";
    const cookie2 = `cxc_session=${signSession({ role: "bodega", userId: "u", userName: "julio", sessionToken: "t", modules: ["guias"] })}`;
    const r = await GET(new NextRequest("http://x/api/guias/etiquetas/pedido?empresa=fashion_wear&ids=10015", { headers: { cookie: cookie2 } }));
    process.env.SESSION_SECRET = PREV;
    const d = await r.json();
    expect(d.bultos["10015"]).toMatchObject({ pedidoBultos: 6, bultosDeEtiqueta: true });
  });

  it("una etiqueta borrada no cuenta (se filtra en la lectura) y sin etiqueta no se inventa nada", async () => {
    FILAS = { pedidos_bodega_estado: [], guias_etiquetas: [] };
    const de = await bultosDelPedido([{ empresa_key: "fashion_wear", secuencial: "11-000003429" }]);
    expect(de({ empresa_key: "fashion_wear", secuencial: "11-000003429" })).toEqual({});
    const fuente = readFileSync(join(__dirname, "../../lib/guias/bultos-del-pedido.ts"), "utf8");
    expect(fuente).toContain('.or("deleted.is.null,deleted.eq.false")');
  });
});
