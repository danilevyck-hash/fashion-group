// @vitest-environment node
// Las seis gestiones de la tanda 1 validan con las MISMAS reglas de la pantalla
// y escriben por la MISMA ruta, con el cuerpo que la pantalla manda.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import { NextResponse } from "next/server";

const estado = vi.hoisted(() => ({
  pedidos: [] as Array<Record<string, unknown>>,
  filas: {} as Record<string, Record<string, unknown> | null>,
  grupo: true,
  recordatorio: null as Record<string, unknown> | null,
}));

vi.mock("@/app/api/guias/pedidos/route", () => ({
  GET: async () => NextResponse.json({ pedidos: estado.pedidos }),
  PATCH: async () => NextResponse.json({ ok: true }),
}));
vi.mock("@/app/api/recordatorios/route", () => ({ POST: async () => NextResponse.json({}) }));
vi.mock("@/app/api/recordatorios/[id]/route", () => ({ PUT: async () => NextResponse.json({}) }));
vi.mock("@/app/api/clientes/[codigo]/route", () => ({ PATCH: async () => NextResponse.json({}) }));
vi.mock("@/app/api/reclamos/[id]/route", () => ({ PATCH: async () => NextResponse.json({}) }));
vi.mock("@/lib/clientes/mundos", () => ({ esCodigoDelGrupo: async () => estado.grupo }));
vi.mock("@/lib/recordatorios/server", () => ({
  leerRecordatorio: async () => (estado.recordatorio ? { ok: true, recordatorio: estado.recordatorio } : { ok: false, noEsta: true }),
}));
vi.mock("@/lib/cheques-aviso-ventana", async (orig) => ({
  ...(await orig<typeof import("@/lib/cheques-aviso-ventana")>()),
  fechaPanama: () => "2026-11-28",
}));
vi.mock("@/lib/supabase-server", () => ({
  supabaseServer: { from: (t: string) => {
    const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: estado.filas[t] ?? null, error: null }) };
    return q;
  } },
}));

process.env.SESSION_SECRET = "secreto-de-prueba";
process.env.SUPABASE_URL = "https://base.supabase.co";

import { GESTIONES, type Preparado } from "@/lib/conector-claude/gestiones";

const ctx = { usuario: { id: "u1", name: "daniel", is_owner: true }, origen: "https://www.fashiongr.com" };
const g = (n: string) => GESTIONES.find((x) => x.nombre === n)!;
const plan = (p: Preparado) => { if (!p.ok) throw new Error(p.error); return p.plan; };
const error = (p: Preparado) => (p.ok ? "" : p.error);

beforeEach(() => {
  estado.pedidos = [
    { empresa_key: "vistana", pedido_switch_id: 10, secuencial: 501, cliente_nombre: "Tienda A", estado: "en_preparacion", bultos: null, facturado: false },
    { empresa_key: "vistana", pedido_switch_id: 11, secuencial: 502, cliente_nombre: "Tienda B", estado: "recibido", bultos: 4, facturado: true },
    { empresa_key: "vistana", pedido_switch_id: 12, secuencial: 503, cliente_nombre: "Tienda C", estado: "preparado", bultos: 2, facturado: false },
  ];
  estado.grupo = true;
  estado.filas = {};
  estado.recordatorio = null;
});

describe("son seis y nada más", () => {
  it("la tanda 1, sin plata y sin borrar", () => {
    expect(GESTIONES.map((x) => x.nombre)).toEqual([
      "crear_recordatorio", "editar_recordatorio", "editar_cliente", "editar_observaciones_reclamo", "mover_pedido", "cambiar_bultos_pedido",
    ]);
  });

  it("solo usan rutas de pantalla, ninguna DELETE, y ninguna sale a Switch, Telegram o correo", () => {
    const fuente = readFileSync(path.join(process.cwd(), "src/lib/conector-claude/gestiones.ts"), "utf8");
    expect(fuente).not.toMatch(/DELETE/);
    const rutas = [...fuente.matchAll(/from "@\/app\/api\/([^"]+)\/route"/g)].map((m) => m[1]);
    expect(rutas.sort()).toEqual(["clientes/[codigo]", "guias/pedidos", "reclamos/[id]", "recordatorios", "recordatorios/[id]"]);
    for (const r of rutas) {
      const codigo = readFileSync(path.join(process.cwd(), "src/app/api", r, "route.ts"), "utf8");
      expect(codigo, r).not.toMatch(/switch-api|web-client|telegram|enviarNegocio|enviarSistema|resend/i);
    }
  });
});

describe("Despachos › Pedidos", () => {
  it("Preparado exige los bultos", async () => {
    expect(error(await g("mover_pedido").preparar({ empresa_key: "vistana", pedido_switch_id: 10, estado: "preparado" }, ctx))).toMatch(/bultos/);
    const p = plan(await g("mover_pedido").preparar({ empresa_key: "vistana", pedido_switch_id: 10, estado: "preparado", bultos: 3 }, ctx));
    expect(p.llamada).toMatchObject({ ruta: "/api/guias/pedidos", metodo: "PATCH", cuerpo: { empresa_key: "vistana", pedido_switch_id: 10, estado: "preparado", bultos: 3 } });
    expect(p.resumen).toBe("Pedido N.° 501 de Tienda A (vistana): En preparación → Preparado, con 3 bultos. Queda firmado por daniel.");
  });

  it("un paso a la vez, y «Volver a …»", async () => {
    expect(error(await g("mover_pedido").preparar({ empresa_key: "vistana", pedido_switch_id: 10, estado: "recibido" }, ctx))).toMatch(/un paso a la vez/);
    const atras = plan(await g("mover_pedido").preparar({ empresa_key: "vistana", pedido_switch_id: 10, estado: "pendiente" }, ctx));
    expect(atras.resumen).toMatch(/En preparación → Pendiente/);
    expect(error(await g("mover_pedido").preparar({ empresa_key: "vistana", pedido_switch_id: 99, estado: "pendiente" }, ctx))).toBe("Ese pedido no existe.");
  });

  it("bultos: solo el número, y nunca en un pedido facturado", async () => {
    expect(error(await g("cambiar_bultos_pedido").preparar({ empresa_key: "vistana", pedido_switch_id: 11, bultos: 5 }, ctx))).toMatch(/facturado/);
    expect(error(await g("cambiar_bultos_pedido").preparar({ empresa_key: "vistana", pedido_switch_id: 10, bultos: 5 }, ctx))).toMatch(/Preparado o Recibido/);
    expect(error(await g("cambiar_bultos_pedido").preparar({ empresa_key: "vistana", pedido_switch_id: 12, bultos: 0 }, ctx))).toMatch(/de 1 a/);
    const p = plan(await g("cambiar_bultos_pedido").preparar({ empresa_key: "vistana", pedido_switch_id: 12, bultos: 5 }, ctx));
    expect(p.llamada.cuerpo).toEqual({ empresa_key: "vistana", pedido_switch_id: 12, solo_bultos: true, bultos: 5 });
    expect(p.antes).toEqual({ estado: "preparado", bultos: 2, facturado: false });
  });
});

describe("Clientes", () => {
  it("solo los campos que se editan en la ficha, y nunca un cliente de Boston", async () => {
    estado.filas.clientes_master = { codigo: "D-25", nombre: "Tienda A", contacto: "Ana", telefono: null, celular: null, email: null, notas: null };
    const p = plan(await g("editar_cliente").preparar({ codigo: "D-25", contacto: "Luis", notas: " paga los viernes " }, ctx));
    expect(p.llamada).toMatchObject({ ruta: "/api/clientes/D-25", metodo: "PATCH", cuerpo: { contacto: "Luis", notas: " paga los viernes " } });
    expect(p.resumen).toBe("Cliente Tienda A (D-25). Contacto: «Ana» → «Luis» · Notas: (vacío) → «paga los viernes».");
    expect(error(await g("editar_cliente").preparar({ codigo: "D-25" }, ctx))).toMatch(/Indica qué campo/);
    estado.grupo = false;
    expect(error(await g("editar_cliente").preparar({ codigo: "B-1", notas: "x" }, ctx))).toBe("Cliente no encontrado.");
  });
});

describe("Reclamos", () => {
  it("solo las observaciones", async () => {
    estado.filas.reclamos = { id: "r", nro_reclamo: 7, empresa: "vistana", proveedor: "Calvin", notas: "vieja" };
    const id = "00000000-0000-4000-8000-000000000001";
    const p = plan(await g("editar_observaciones_reclamo").preparar({ id, observaciones: "nueva" }, ctx));
    expect(p.llamada).toMatchObject({ ruta: `/api/reclamos/${id}`, metodo: "PATCH", cuerpo: { notas: "nueva" } });
    expect(error(await g("editar_observaciones_reclamo").preparar({ id, observaciones: "vieja" }, ctx))).toMatch(/nada que cambiar/);
  });
});

describe("Recordatorios", () => {
  it("crear: la misma regla de la fecha (mañana en adelante)", async () => {
    expect(error(await g("crear_recordatorio").preparar({ texto: "Llamar", fecha: "2026-11-28" }, ctx))).toMatch(/mañana|fecha/i);
    const p = plan(await g("crear_recordatorio").preparar({ texto: "Llamar a Tienda A", fecha: "2026-11-30" }, ctx));
    expect(p.llamada).toMatchObject({ ruta: "/api/recordatorios", metodo: "POST", cuerpo: { texto: "Llamar a Tienda A", fecha: "2026-11-30" } });
    expect(p.resumen).toMatch(/«Llamar a Tienda A» · el 2026-11-30 · una sola vez · al equipo/);
  });

  it("editar: cambia solo lo que se manda y la fecha vieja no frena", async () => {
    estado.recordatorio = { id: "x", fecha: "2026-10-01", texto: "Pagar alquiler", cliente: "", clienteCodigo: null, repeticion: "mensual", hasta: null, destino: "privado" };
    const id = "00000000-0000-4000-8000-000000000002";
    const p = plan(await g("editar_recordatorio").preparar({ id, texto: "Pagar alquiler y luz" }, ctx));
    expect(p.llamada).toMatchObject({ ruta: `/api/recordatorios/${id}`, metodo: "PUT",
      cuerpo: { texto: "Pagar alquiler y luz", fecha: "2026-10-01", repeticion: "mensual", destino: "privado" } });
    expect(error(await g("editar_recordatorio").preparar({ id, fecha: "2026-11-01" }, ctx))).toMatch(/mañana|fecha/i);
    expect(error(await g("editar_recordatorio").preparar({ id, texto: "Pagar alquiler" }, ctx))).toMatch(/nada que cambiar/);
  });
});
