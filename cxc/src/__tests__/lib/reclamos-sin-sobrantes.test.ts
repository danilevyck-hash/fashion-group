/* ─────────────────────────────────────────────────────────────────────────────
 * CANDADO — AL PROVEEDOR SOLO VA LO QUE NOS DEBE (2-dic-2026, Daniel: «Lo que
 * se manda por mail es solo lo que nos deben»).
 *
 * El renglón «Sobrante» es mercancía que el proveedor mandó de más: la debemos
 * NOSOTROS. No sale en el correo ni suma al TOTAL A ACREDITAR; el reclamo que
 * es 100 % sobrante no viaja; si no queda nada, el servidor lo dice.
 * ─────────────────────────────────────────────────────────────────────────── */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const enviados: { html: string; attachments?: unknown[] }[] = [];
const marcados: string[][] = [];
let reclamosEnBase: unknown[] = [];

vi.mock("resend", () => ({
  Resend: class {
    emails = {
      send: async (m: { html: string; attachments?: unknown[] }) => {
        enviados.push(m);
        return { error: null };
      },
    };
  },
}));
vi.mock("@/lib/requireRole", () => ({ requireRole: () => ({ role: "admin", userId: "u", userName: "Daniel" }) }));
vi.mock("@/lib/reclamos/adjuntos", () => ({ candidatosDeReclamos: async () => ({ candidatos: [], noSePudieronBajar: 0 }) }));
vi.mock("@/lib/reclamos/marcar-reclamado", () => ({ marcarReclamados: async (ids: string[]) => { marcados.push(ids); } }));
vi.mock("@/lib/supabase-server", () => {
  const cadena = (tabla: string) => {
    const datos = () => (tabla === "reclamos" ? reclamosEnBase : []);
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "in", "order", "limit", "or", "insert"]) q[m] = () => q;
    q.then = (ok: (v: unknown) => unknown) => ok({ data: datos(), error: null });
    return q;
  };
  return { HAS_SERVICE_ROLE: false, supabaseServer: { from: cadena } };
});

import { POST } from "@/app/api/reclamos/proveedor/[empresa]/send-zip/route";
import { esSobrante, separarMontos, soloLoQueNosDeben } from "@/lib/reclamos/sobrante";
import { totalDe } from "@/lib/reclamos/portada";

const item = (motivo: string, cantidad: number, precio: number) => ({
  referencia: "R", descripcion: "D", talla: "M", cantidad, precio_unitario: precio, motivo,
});
const mixto = {
  id: "11111111-1111-1111-1111-111111111111",
  nro_reclamo: "FW-2026-0001",
  empresa: "Fashion Wear",
  nro_factura: "F-1",
  fecha_reclamo: "2026-11-01",
  estado: "Creado",
  reclamo_items: [item("Mercancía defectuosa", 2, 10), item("sobrante", 5, 100)],
  reclamo_fotos: [],
};
const todoSobrante = {
  ...mixto,
  id: "22222222-2222-2222-2222-222222222222",
  nro_reclamo: "FW-2026-0002",
  reclamo_items: [item("Sobrante de mercancía", 1, 50), item("SOBRANTE", 1, 30)],
};

const pedir = () =>
  POST(
    new NextRequest("http://x/api/reclamos/proveedor/Fashion%20Wear/send-zip", {
      method: "POST",
      body: JSON.stringify({ to: "p@x.com", subject: "Reclamos", message: "Hola", reclamo_ids: [mixto.id, todoSobrante.id] }),
    }),
    { params: { empresa: "Fashion Wear" } },
  );

beforeEach(() => {
  enviados.length = 0;
  marcados.length = 0;
});

describe("esSobrante y separarMontos", () => {
  it("reconoce el sobrante en cualquier grafía", () => {
    for (const m of ["sobrante", "Sobrante", "SOBRANTE", "Sobrante de mercancía", " sobrante de mercancia "]) {
      expect(esSobrante({ motivo: m })).toBe(true);
    }
    for (const m of ["Faltante de mercancía", "Mercancía defectuosa", "", null]) {
      expect(esSobrante({ motivo: m })).toBe(false);
    }
  });

  it("separa lo que nos deben de lo sobrante", () => {
    expect(separarMontos(mixto.reclamo_items)).toEqual({ nosDeben: 20, sobrante: 500 });
  });

  it("la portada cuenta solo lo que nos deben", () => {
    // Fashion Wear: 10 % importación + 7 % ITBMS sobre los $20.
    expect(totalDe(mixto as never)).toBeCloseTo(totalDe({ ...mixto, reclamo_items: [item("x", 2, 10)] } as never), 6);
    expect(totalDe(todoSobrante as never)).toBe(0);
  });

  it("el 100 % sobrante no viaja; el mixto viaja sin su sobrante", () => {
    const r = soloLoQueNosDeben([mixto, todoSobrante]);
    expect(r.soloSobrante).toEqual(["FW-2026-0002"]);
    expect(r.reclamos.map((x) => x.nro_reclamo)).toEqual(["FW-2026-0001"]);
    expect(r.reclamos[0].reclamo_items).toHaveLength(1);
  });
});

describe("el correo al proveedor", () => {
  it("lleva solo lo que nos deben y el TOTAL A ACREDITAR no suma el sobrante", async () => {
    reclamosEnBase = [mixto, todoSobrante];
    const res = await pedir();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.sent).toBe(1);
    expect(json.sinEnviarPorSobrante).toEqual(["FW-2026-0002"]);
    expect(enviados).toHaveLength(1);
    const html = enviados[0].html;
    expect(html).toContain("FW-2026-0001");
    expect(html).not.toContain("FW-2026-0002");
    const esperado = totalDe({ ...mixto, reclamo_items: [item("x", 2, 10)] } as never);
    const total = html.match(/TOTAL A ACREDITAR<\/td>\s*<td[^>]*>\$([\d,.]+)/)?.[1];
    expect(total).toBe(esperado.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    expect(marcados).toEqual([[mixto.id]]);
  });

  it("si todo es sobrante no manda un correo vacío: lo dice", async () => {
    reclamosEnBase = [todoSobrante];
    const res = await pedir();
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/sobrante/);
    expect(enviados).toHaveLength(0);
    expect(marcados).toHaveLength(0);
  });
});
