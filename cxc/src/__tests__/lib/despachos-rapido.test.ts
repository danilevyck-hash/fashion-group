// ─────────────────────────────────────────────────────────────────────────────
// 🔴 CANDADO — DESPACHOS NO SE PONE LENTO CON LOS AÑOS (4-dic-2026,
// `DESPACHOS_RAPIDO_2026_12`). Daniel: «más óptimo, más perfecto, más duradero
// a largo plazo, sin fallas».
//
// No barre texto: corre las lecturas REALES de Pedidos, Facturados y «Nueva
// guía › etiquetas» contra una base simulada que ANOTA cada consulta, y exige:
//   1. Toda lectura de una tabla que crece con la historia va acotada por ids
//      (`pedido_switch_id`, `id`, `secuencial`…) o por fecha (`gte`). Nunca la
//      tabla entera.
//   2. Ninguna usa `.limit(n)` (corta en silencio en 1.000): se pagina.
// Y además: «Actualizar» baja las líneas de Switch de a 3 y cae a uno ante
// 401/429; los bultos que anotó bodega se ven aunque la factura no tenga etiqueta.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect, vi, beforeAll } from "vitest";
import { NextRequest } from "next/server";

type Consulta = { tabla: string; metodos: Array<[string, unknown[]]> };
const consultas: Consulta[] = [];
const HOY = new Date().toISOString();

const FILAS: Record<string, unknown[]> = {
  switch_pedidos: [
    { empresa_key: "fashion_shoes", pedido_switch_id: 2254, secuencial: "16-000002254", fecha: HOY, cliente_codigo: "D-142", cliente_nombre: "X", vendedor_nombre: null, synced_at: HOY, subtotal: 10 },
  ],
  switch_facturas: [
    { id: "f1", empresa_key: "fashion_shoes", secuencial: "11-000002689", fecha: HOY, subtotal: 10, total: 10, cliente_switch_id: 1, cliente_nombre: "X", pedido_referencia: "16-000002254", pedido_leido_en: HOY, tipo_comprobante: "Factura" },
  ],
};

function cadena(tabla: string) {
  const c: Consulta = { tabla, metodos: [] };
  consultas.push(c);
  const datos = FILAS[tabla] ?? [];
  const respuesta = { data: datos, error: null, count: datos.length };
  const p: Record<string, unknown> = new Proxy({}, {
    get(_t, k) {
      if (k === "then") return (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) => Promise.resolve(respuesta).then(ok, ko);
      if (k === "maybeSingle" || k === "single") return () => Promise.resolve({ data: null, error: null });
      return (...a: unknown[]) => { c.metodos.push([String(k), a]); return p; };
    },
  });
  return p;
}
vi.mock("@/lib/supabase-server", () => ({
  supabaseServer: { from: (t: string) => cadena(t), rpc: () => Promise.resolve({ data: null, error: null }) },
}));

/** Tablas que crecen con cada día de trabajo: nunca se leen enteras. */
const HISTORICAS = ["pedidos_lineas", "pedidos_bodega_estado", "pedidos_linea_bulto", "pedidos_muestras", "guia_transporte", "guia_items", "activity_logs", "switch_facturas"];
/** Lo que cuenta como «acotada». */
const ACOTA = /^(in|eq|gte)$/;
const COLUMNAS_QUE_ACOTAN = ["pedido_switch_id", "id", "secuencial", "pedido_referencia", "cliente_switch_id", "created_at", "fecha", "fecha_factura", "guia_id"];

function revisar() {
  const malas: string[] = [];
  for (const c of consultas) {
    if (c.metodos.some(([m, a]) => m === "limit" && Number(a[0]) > 1)) malas.push(`${c.tabla}: usa .limit()`);
    if (!HISTORICAS.includes(c.tabla)) continue;
    if (!c.metodos.some(([m, a]) => m === "select")) continue; // escrituras: no aplican
    const acotada = c.metodos.some(([m, a]) => ACOTA.test(m) && COLUMNAS_QUE_ACOTAN.includes(String(a[0])));
    if (!acotada) malas.push(`${c.tabla}: lee toda la tabla`);
  }
  return malas;
}

beforeAll(() => {
  process.env.SESSION_SECRET = "prueba-despachos-rapido";
});

describe("DESPACHOS_RAPIDO_2026_12 — ninguna lectura de toda la historia", () => {
  it("el interruptor está prendido", async () => {
    const { DESPACHOS_RAPIDO_2026_12 } = await import("@/lib/ui/despachos-rapido-2026-12");
    expect(DESPACHOS_RAPIDO_2026_12).toBe(true);
  });

  it("Pedidos (GET /api/guias/pedidos)", async () => {
    consultas.length = 0;
    const { signSession } = await import("@/lib/session-cookie");
    const { GET } = await import("@/app/api/guias/pedidos/route");
    const cookie = signSession({ role: "admin", userId: "t", userName: "daniel", sessionToken: "t" });
    const r = await GET(new NextRequest(new URL("http://x/api/guias/pedidos"), { headers: { cookie: `cxc_session=${cookie}` } }));
    expect(r.status).toBe(200);
    expect(consultas.some((c) => c.tabla === "pedidos_lineas")).toBe(true);
    expect(revisar()).toEqual([]);
  });

  it("Facturados y «Nueva guía › etiquetas»", async () => {
    consultas.length = 0;
    const { leerFacturadosYQuitadas } = await import("@/lib/guias/facturados-sin-guia-server");
    const { leerEtiquetasParaGuia } = await import("@/lib/guias/etiquetas-server");
    await leerFacturadosYQuitadas(["fashion_shoes"]);
    await leerEtiquetasParaGuia();
    expect(consultas.some((c) => c.tabla === "guia_transporte")).toBe(true);
    expect(revisar()).toEqual([]);
  });
});

describe("«Actualizar» baja las líneas de Switch en tandas (bajarEnTandas)", () => {
  it("de a 3 a la vez, nunca más", async () => {
    const { bajarEnTandas } = await import("@/lib/guias/pedido-detalle-server");
    let vivas = 0;
    let maximo = 0;
    const n = await bajarEnTandas([1, 2, 3, 4, 5, 6, 7], async () => {
      vivas++;
      maximo = Math.max(maximo, vivas);
      await new Promise((r) => setTimeout(r, 5));
      vivas--;
    }, 3, 0);
    expect(n).toBe(7);
    expect(maximo).toBe(3);
  });

  it("ante 401 o 429 reintenta de uno y sigue en serie", async () => {
    const { bajarEnTandas } = await import("@/lib/guias/pedido-detalle-server");
    const { SwitchApiError } = await import("@/lib/switch-api/client");
    const intentos = new Map<number, number>();
    let vivas = 0;
    const despues: number[] = [];
    const n = await bajarEnTandas([1, 2, 3, 4, 5, 6], async (id) => {
      intentos.set(id, (intentos.get(id) ?? 0) + 1);
      if (id === 2 && intentos.get(id) === 1) {
        throw new SwitchApiError({ message: "x", code: null, httpCode: 429, empresaKey: "vistana", endpoint: "/apipedido/info" });
      }
      vivas++;
      despues.push(vivas);
      await new Promise((r) => setTimeout(r, 2));
      vivas--;
    }, 3, 0);
    expect(n).toBe(6);
    expect(intentos.get(2)).toBe(2);
    // Los 3 últimos (4, 5, 6) fueron de a uno.
    expect(despues.slice(-3)).toEqual([1, 1, 1]);
  });

  it("otro error no frena a los demás ni se reintenta (falla abierta, como antes)", async () => {
    const { bajarEnTandas } = await import("@/lib/guias/pedido-detalle-server");
    const llamados: number[] = [];
    const n = await bajarEnTandas([1, 2, 3, 4], async (id) => {
      llamados.push(id);
      if (id === 3) throw new Error("timeout");
    }, 3, 0);
    expect(n).toBe(3);
    expect(llamados.filter((x) => x === 3)).toHaveLength(1);
  });
});

describe("Facturados: si bodega anotó los bultos, se ven aunque la factura no tenga etiqueta", () => {
  // Medido el 4-dic-2026 en producción: los cuatro tienen UNA factura y su pedido Recibido con bultos.
  const CASOS = [
    { empresa_key: "fashion_shoes", secuencial: "11-000002689", pedido_referencia: "16-000002254", pedido: 2254, bultos: 27 },
    { empresa_key: "fashion_shoes", secuencial: "11-000002698", pedido_referencia: "16-000002264", pedido: 2264, bultos: 6 },
    { empresa_key: "active_shoes", secuencial: "11-000000548", pedido_referencia: "16-000000575", pedido: 575, bultos: 15 },
    { empresa_key: "vistana", secuencial: "11-000003273", pedido_referencia: "16-000002534", pedido: 2534, bultos: 5 },
  ];

  it.each(CASOS)("$empresa_key $secuencial → pedido $pedido", async (c) => {
    const { pedidoDeReferencia } = await import("@/lib/guias/pedidos-flujo-simple");
    const { bultosDe, bultosDelCliente } = await import("@/lib/ui/facturados-por-cliente-2026-11");
    expect(pedidoDeReferencia(c.pedido_referencia)).toBe(c.pedido);
    // Sin etiqueta (`bultos: null`), manda lo que anotó bodega en el pedido.
    expect(bultosDe({ bultos: null, bultos_pedido: c.bultos })).toBe(c.bultos);
    expect(bultosDelCliente([{ bultos: null, bultos_pedido: c.bultos }])).toBe(c.bultos);
  });
});

describe("Etiquetas › Nuevo envío: los bultos del pedido llenan el campo desde el primer segundo", () => {
  // Caso real (3-dic-2026): Fashion Shoes 11-000002703, pedido 16-000002271 Preparado con 18 bultos
  // (facturada 11:07, pedido leído 11:11, etiquetada 11:12). Marcada desde «o N.° de factura», que no
  // trae bultos: el campo nacía vacío y la lista que llegaba con los 18 ya no lo llenaba.
  const F = { empresa_key: "fashion_shoes", secuencial: "11-000002703", pedidoBultos: 18, pedidoFacturas: 1 };

  it("la lista que llega con los bultos llena el campo vacío, una sola vez", async () => {
    const { bultosDeLaLista, llenarUnaVez } = await import("@/lib/guias/bultos-del-respaldo");
    const ya = new Set<string>();
    const marcadas = [{ clave: "fashion_shoes-11-000002703", bultos: "", nota: "" }];
    expect(llenarUnaVez(marcadas, bultosDeLaLista([F]), ya)[0].bultos).toBe("18");
    // Lo escrito a mano manda…
    expect(llenarUnaVez([{ ...marcadas[0], bultos: "20" }], bultosDeLaLista([F]), new Set())[0].bultos).toBe("20");
    // …y si bodega lo borra, no vuelve a aparecer.
    expect(llenarUnaVez(marcadas, bultosDeLaLista([F]), ya)[0].bultos).toBe("");
  });

  it("el pedido partido en varias facturas no pone número (la nota da el total)", async () => {
    const { bultosDeLaLista } = await import("@/lib/guias/bultos-del-respaldo");
    expect(bultosDeLaLista([{ ...F, pedidoFacturas: 2 }]).size).toBe(0);
  });

  it("la pantalla llena desde la lista, busca en Switch lo que falta y lo dice", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/app/despachos/components/EtiquetasPorEnvio.tsx", "utf8");
    expect(src).toMatch(/setFacturas\(conLoHallado\);\s*aplicarBultos\(\);/);
    expect(src).toMatch(/bultosDeLaLista\(r\.facturas\)/);
    expect(src).toContain("Buscando bultos del pedido…");
    expect(src).not.toMatch(/llenarBultosVacios\(/);
  });
});

describe("«Actualizar» dice cuáles faltan", () => {
  it("«faltan Fashion Shoes y Vistana», no «(5/6)»", async () => {
    const { juntarConY } = await import("@/components/shared/LineaDeFrescura");
    expect(juntarConY(["Vistana"])).toBe("Vistana");
    expect(juntarConY(["Fashion Shoes", "Vistana"])).toBe("Fashion Shoes y Vistana");
    expect(juntarConY(["Joystep", "Fashion Shoes", "Vistana"])).toBe("Joystep, Fashion Shoes y Vistana");
  });
  it("cuando ya no falta ninguna dice «Actualizando…» a secas, nunca «(6/6)»", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/components/shared/LineaDeFrescura.tsx", "utf8");
    expect(src).toMatch(/const progresoFaltan = faltan \? \(porPartes \? `.*` : ""\) : null;/);
  });
  it("Pedidos relee al terminar CADA empresa (y `SyncNowButton` lo llama por paso)", async () => {
    const { readFileSync } = await import("node:fs");
    const ped = readFileSync("src/app/despachos/components/PedidosView.tsx", "utf8");
    expect(ped).toMatch(/alTerminarCada=\{DESPACHOS_RAPIDO_2026_12 && PEDIDOS_ACTUALIZAR_EN_PARALELO \? \(\) => cargar\(true, true\)/);
    const btn = readFileSync("src/components/shared/SyncNowButton.tsx", "utf8");
    expect(btn).toMatch(/if \(alTerminarCada && bien\)/);
  });
});
