// 🔴 CANDADO — los bultos escritos al etiquetar quedan en el pedido sin bultos
// (4-dic-2026, `BULTOS_AL_ETIQUETAR_2026_12`). Caso real: Fashion Shoes
// 11-000002709 → pedido 16-000002281, pasó de «En preparación» a Recibido con la
// factura sin bultos; bodega etiquetó 15.
import { describe, it, expect, vi, beforeEach } from "vitest";

const escrituras: Array<{ tabla: string; valores: unknown; filtros: Array<[string, unknown[]]> }> = [];
const logs: unknown[] = [];
let BODEGA: Array<{ pedido_switch_id: number; estado: string; bultos: number | null }> = [];
let FACTURAS_DEL_PEDIDO = 1;

function cadena(tabla: string) {
  const filtros: Array<[string, unknown[]]> = [];
  let update: unknown = null;
  const p: Record<string, unknown> = new Proxy({}, {
    get(_t, k) {
      if (k === "then") {
        return (ok: (v: unknown) => unknown) => {
          let data: unknown[] = [];
          if (update) { escrituras.push({ tabla, valores: update, filtros }); data = [{ estado: BODEGA[0]?.estado }]; }
          else if (tabla === "switch_facturas" && filtros.some(([m]) => m === "in" && filtros.find(([, a]) => a[0] === "pedido_referencia"))) {
            data = Array.from({ length: FACTURAS_DEL_PEDIDO }, () => ({ pedido_referencia: "16-000002281" }));
          } else if (tabla === "switch_facturas") data = [{ switch_factura_id: 7192, pedido_referencia: "16-000002281" }];
          else if (tabla === "pedidos_bodega_estado") data = BODEGA;
          return Promise.resolve({ data, error: null }).then(ok);
        };
      }
      if (k === "update") return (v: unknown) => { update = v; return p; };
      return (...a: unknown[]) => { filtros.push([String(k), a]); return p; };
    },
  });
  return p;
}
vi.mock("@/lib/supabase-server", () => ({ supabaseServer: { from: (t: string) => cadena(t) } }));
vi.mock("@/lib/log-activity", () => ({ logActivity: (...a: unknown[]) => { logs.push(a); return Promise.resolve(); } }));

const { anotarBultosDeEtiquetas, bultosParaPedidos } = await import("@/lib/guias/pedido-bultos-por-etiqueta");
const ETIQUETA = [{ switch_factura_id: 7192, cajas: 15 }];

beforeEach(() => {
  escrituras.length = 0;
  logs.length = 0;
  BODEGA = [{ pedido_switch_id: 2281, estado: "recibido", bultos: null }];
  FACTURAS_DEL_PEDIDO = 1;
});

describe("Etiquetas › los bultos pasan al pedido que no tenía", () => {
  it("el pedido sin bultos se queda con los de la etiqueta, con rastro cambiar_bultos", async () => {
    const r = await anotarBultosDeEtiquetas("fashion_shoes", ETIQUETA, "bodega", "julio", "julio");
    expect(r).toEqual(["16-000002281"]);
    expect(escrituras).toHaveLength(1);
    expect(escrituras[0].valores).toEqual({ bultos: 15 });
    // Guarda en el UPDATE: si bodega lo anotó entretanto, no se pisa.
    expect(escrituras[0].filtros).toContainEqual(["is", ["bultos", null]]);
    expect((logs[0] as unknown[])[1]).toBe("cambiar_bultos");
  });

  it("lo anotado por bodega nunca se pisa", async () => {
    BODEGA = [{ pedido_switch_id: 2281, estado: "recibido", bultos: 18 }];
    expect(await anotarBultosDeEtiquetas("fashion_shoes", ETIQUETA, "bodega", "julio")).toEqual([]);
    expect(escrituras).toHaveLength(0);
  });

  it("el pedido partido en varias facturas no se toca", async () => {
    FACTURAS_DEL_PEDIDO = 2;
    expect(await anotarBultosDeEtiquetas("fashion_shoes", ETIQUETA, "bodega", "julio")).toEqual([]);
    expect(escrituras).toHaveLength(0);
  });

  it("mismo rol que «+ Bultos»: la secretaria no escribe en el pedido", async () => {
    expect(await anotarBultosDeEtiquetas("fashion_shoes", ETIQUETA, "secretaria", "angela")).toEqual([]);
    expect(escrituras).toHaveLength(0);
  });

  it("sin fila de bodega (Pendiente) no se crea nada", () => {
    expect(bultosParaPedidos(ETIQUETA, new Map([[7192, "16-000002281"]]), new Map([[2281, 1]]), new Map()).size).toBe(0);
  });
});
