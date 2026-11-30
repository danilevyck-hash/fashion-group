// 🔴 Despachos › etiquetas a una guía ABIERTA (30-nov-2026,
// `AGREGAR_ETIQUETAS_A_GUIA_2026_11`): «Agregar a GT-n» ata y suma el renglón
// con los bultos del envío; Completada → 400; vendedor → 403; guía que cambió
// en el medio → 409. Y «Quitar de pendientes» reusa la puerta de «Anular envío».
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { accionConMarcados, guiasAbiertas } from "@/lib/ui/agregar-a-guia-2026-11";

type Fila = Record<string, unknown>;
const db: Record<string, Fila[]> = {};
let sesion = { role: "bodega", userId: "u1", userName: "julio" };
let robarEstado = false;
const atadas: Array<{ guiaId: string; ids: number[] }> = [];

const etiqueta = (id: number, envio: string, cajas: number, guia: number | null = null) => ({
  id, envio_id: envio, cajas, guia_numero: guia, secuencial: `07-00000${id}`, cliente_codigo: "D-25",
  cliente_nombre: "Cliente de ejemplo", empresa: "Vistana", destino: "Ciudad de Panamá", creado_en: "2026-11-28T15:00:00Z",
});
let etiquetas: ReturnType<typeof etiqueta>[] = [];

vi.mock("@/lib/log-activity", () => ({ logActivity: vi.fn(async () => {}) }));
vi.mock("@/lib/requireRole", async () => {
  const { NextResponse } = await import("next/server");
  return {
    requireRole: (_req: unknown, roles: string[]) =>
      roles.includes(sesion.role) ? sesion : NextResponse.json({ error: "No" }, { status: 403 }),
  };
});
vi.mock("@/lib/guias/etiquetas-server", () => ({
  AVISO_MIGRACION: "falta migración",
  leerEtiquetas: vi.fn(async () => etiquetas),
  importarEtiquetas: vi.fn(async (guiaId: string, ids: number[]) => { atadas.push({ guiaId, ids }); return { ok: true, atadas: ids.length }; }),
}));
vi.mock("@/lib/supabase-server", () => {
  const consulta = (tabla: string) => {
    const filtros: Array<(f: Fila) => boolean> = [];
    let cambio: Fila | null = null;
    let nuevas: Fila[] | null = null;
    const tabl = () => (db[tabla] ??= []);
    const q: Record<string, unknown> = {
      select: () => q,
      update: (f: Fila) => { cambio = f; return q; },
      insert: (f: Fila[]) => { nuevas = f; return q; },
      eq: (c: string, v: unknown) => { filtros.push((f) => f[c] === v); return q; },
      is: (c: string, v: unknown) => { filtros.push((f) => (f[c] ?? null) === v); return q; },
      order: () => q,
      limit: () => q,
      maybeSingle: () => Promise.resolve({ data: tabl().find((f) => filtros.every((p) => p(f))) ?? null, error: null }),
      then: (ok: (r: unknown) => unknown) => {
        if (nuevas) { tabl().push(...nuevas); return Promise.resolve({ data: nuevas, error: null }).then(ok); }
        if (cambio && robarEstado) return Promise.resolve({ data: [], error: null }).then(ok);
        const tocadas = tabl().filter((f) => filtros.every((p) => p(f)));
        if (cambio) tocadas.forEach((f) => Object.assign(f, cambio));
        return Promise.resolve({ data: tocadas.map((f) => ({ ...f })), error: null }).then(ok);
      },
    };
    return q;
  };
  return { supabaseServer: { from: consulta } };
});

const GUIA = "11111111-2222-3333-4444-555555555555";
async function post(ids: number[]) {
  const { POST } = await import("@/app/api/guias/[id]/etiquetas/route");
  const req = new NextRequest(`http://x/api/guias/${GUIA}/etiquetas`, { method: "POST", body: JSON.stringify({ ids }) });
  return POST(req, { params: { id: GUIA } });
}

beforeEach(() => {
  for (const k of Object.keys(db)) delete db[k];
  db.guia_transporte = [{ id: GUIA, numero: 332, estado: "Pendiente Bodega", deleted: false }];
  db.guia_items = [{ guia_id: GUIA, orden: 1, deleted: false, cliente: "Otro", bultos: 3 }];
  etiquetas = [etiqueta(1, "E1", 1), etiqueta(2, "E1", 1), etiqueta(3, "E2", 1), etiqueta(9, "E9", 1, 300)];
  atadas.length = 0;
  sesion = { role: "bodega", userId: "u1", userName: "julio" };
  robarEstado = false;
});

describe("🔴 «Agregar a GT-n» en el servidor", () => {
  it("ata y suma UN renglón por envío, con los bultos del envío, después de los que ya tenía", async () => {
    const r = await post([1, 2, 3]);
    expect(r.status).toBe(200);
    const nuevos = db.guia_items.filter((f) => f.orden !== 1);
    expect(nuevos.map((f) => [f.orden, f.bultos, f.facturas])).toEqual([
      [2, 2, "07-000001, 07-000002"],
      [3, 1, "07-000003"],
    ]);
    expect(atadas).toEqual([{ guiaId: GUIA, ids: [1, 2, 3] }]);
  });

  it("se salta lo que ya salió en otra guía", async () => {
    const r = await post([9]);
    expect(await r.json()).toMatchObject({ ok: true, renglones: 0 });
    expect(db.guia_items).toHaveLength(1);
  });

  it("Completada → 400 y no escribe nada", async () => {
    db.guia_transporte[0].estado = "Completada";
    const r = await post([1]);
    expect(r.status).toBe(400);
    expect(db.guia_items).toHaveLength(1);
  });

  it("vendedor → 403", async () => {
    sesion = { role: "vendedor", userId: "u2", userName: "edwin" };
    expect((await post([1])).status).toBe(403);
    expect(db.guia_items).toHaveLength(1);
  });

  it("la guía cambió en el medio → 409 y no escribe nada", async () => {
    robarEstado = true;
    expect((await post([1])).status).toBe(409);
    expect(db.guia_items).toHaveLength(1);
  });
});

describe("el botón según las guías abiertas", () => {
  const g = (numero: number, estado = "Pendiente Bodega") => ({ id: `g${numero}`, numero, fecha: "2026-11-28", estado, deleted: false, guia_items: [{ cliente: "Cliente", direccion: "" }] });
  it("ninguna → Crear guía · una → Agregar a esa · varias → elegir", () => {
    expect(accionConMarcados([]).tipo).toBe("crear");
    expect(accionConMarcados(guiasAbiertas([g(332), g(331, "Completada")]))).toMatchObject({ tipo: "agregar", guia: { numero: 332 } });
    expect(accionConMarcados(guiasAbiertas([g(330), g(332)])).tipo).toBe("elegir");
  });
});

describe("🔴 «Quitar de pendientes» reusa «Anular envío»", () => {
  const src = readFileSync(join(process.cwd(), "src/app/despachos/components/DetalleDeEnvio.tsx"), "utf8");
  it("soft delete firmado por la MISMA ruta, con «Deshacer» de 5 s", () => {
    expect(src).toMatch(/fetch\(`\/api\/guias\/etiquetas\/\$\{v\.filas\[0\]\.id\}`, \{ method: "DELETE" \}\)/);
    expect(src).toContain("useUndoAction");
  });
});
