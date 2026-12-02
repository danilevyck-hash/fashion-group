/* ─────────────────────────────────────────────────────────────────────────────
 * CANDADO — AL PROVEEDOR SE COBRA SOLO LO QUE NOS DEBE (2-dic-2026, Daniel:
 * «Lo que se manda por mail es solo lo que nos deben»; y corrige el mismo día:
 * «sobrante no afuera, ya que igual lo tienen que aplicar. Solo que no sume
 * como los otros»).
 *
 * El renglón «Sobrante» es mercancía que el proveedor mandó de más: la debemos
 * NOSOTROS. Viaja APARTE («Sobrante de mercancía — a favor del proveedor») y
 * NO suma al TOTAL A ACREDITAR; el reclamo 100 % sobrante también se manda.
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
import { reclamoTaxes } from "@/lib/reclamos/tax";
import { ROTULO_SOBRANTE, ROTULO_TOTAL_SOBRANTE } from "@/lib/reclamos/papel";
import { LINEA_SOBRANTE, mensajePorDefecto } from "@/lib/reclamos/correo-proveedor";
import { buildBulkReclamosExcel } from "@/lib/reclamos/excel-bulk";
import { buildBulkReclamosPdf } from "@/lib/reclamos/pdf-bulk";
import XLSX from "xlsx-js-style";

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
      body: JSON.stringify({ to: "p@x.com", subject: "Reclamos", message: mensajePorDefecto(2, "Fashion Wear", "Ana"), reclamo_ids: [mixto.id, todoSobrante.id] }),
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

// 2-dic-2026, Daniel corrige: «sobrante no afuera, ya que igual lo tienen que
// aplicar. Solo que no sume como los otros» (formato aprobado «a»).
const tx = (sub: number) => reclamoTaxes("Fashion Wear", sub).total;
const dinero = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TOTAL_ACREDITAR = /TOTAL A ACREDITAR<\/td>\s*<td[^>]*>\$([\d,.]+)/;

describe("el correo al proveedor: el sobrante va aparte y no suma", () => {
  it("mixto + 100 % sobrante: los dos viajan; el TOTAL A ACREDITAR es solo lo que nos deben", async () => {
    reclamosEnBase = [mixto, todoSobrante];
    const res = await pedir();
    expect(res.status).toBe(200);
    expect((await res.json()).sent).toBe(2);
    expect(enviados).toHaveLength(1);
    const [principal, aparte] = enviados[0].html.split(ROTULO_SOBRANTE);
    expect(aparte).toBeDefined();
    // Tabla principal: el mixto con SOLO su parte no sobrante; el 100 % sobrante no sale.
    expect(principal).toContain("FW-2026-0001");
    expect(principal).not.toContain("FW-2026-0002");
    expect(principal.match(TOTAL_ACREDITAR)?.[1]).toBe(dinero(tx(20)));
    // Tabla aparte: un renglón por reclamo con su parte sobrante, y su total.
    expect(aparte).toContain("FW-2026-0001");
    expect(aparte).toContain(`$${dinero(tx(500))}`);
    expect(aparte).toContain("FW-2026-0002");
    expect(aparte).toContain(`$${dinero(tx(80))}`);
    const totalSobrante = aparte.match(new RegExp(`${ROTULO_TOTAL_SOBRANTE}<\\/td>\\s*<td[^>]*>\\$([\\d,.]+)`))?.[1];
    expect(totalSobrante).toBe(dinero(tx(500) + tx(80)));
    // UNA línea en el texto, justo después de la frase principal.
    expect(principal).toMatch(new RegExp(`Adjuntamos[^\\n<]*(<br>|\\n)${LINEA_SOBRANTE}`));
    // Los dos quedan «reclamados».
    expect(marcados).toEqual([[mixto.id, todoSobrante.id]]);
  });

  it("si TODO es sobrante se manda igual: TOTAL A ACREDITAR $0 y la sección lo explica", async () => {
    reclamosEnBase = [todoSobrante];
    const res = await pedir();
    expect(res.status).toBe(200);
    expect(enviados).toHaveLength(1);
    const html = enviados[0].html;
    expect(html.match(TOTAL_ACREDITAR)?.[1]).toBe("0.00");
    expect(html).toContain(ROTULO_SOBRANTE);
    expect(html).toContain(`$${dinero(tx(80))}`);
    expect(marcados).toEqual([[todoSobrante.id]]);
  });

  it("sin sobrante no hay sección ni línea", async () => {
    reclamosEnBase = [{ ...mixto, reclamo_items: [item("Mercancía defectuosa", 2, 10)] }];
    await pedir();
    expect(enviados[0].html).not.toContain(ROTULO_SOBRANTE);
    expect(enviados[0].html).not.toContain(LINEA_SOBRANTE);
  });
});

describe("el Excel y el PDF al proveedor: misma regla", () => {
  it("Excel: el Resumen no suma el sobrante y la hoja «Sobrante» lo trae aparte", async () => {
    const buf = await buildBulkReclamosExcel([mixto, todoSobrante] as never, "Fashion Wear", null);
    const wb = XLSX.read(buf, { type: "buffer" });
    const resumen = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets["Resumen"], { header: 1 });
    expect(JSON.stringify(resumen)).not.toContain("FW-2026-0002");
    expect(resumen.find((f) => f[0] === "TOTAL GENERAL")?.[6]).toBeCloseTo(tx(20), 6);
    const sob = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets["Sobrante"], { header: 1 });
    expect(sob.find((f) => f[0] === "FW-2026-0002")?.[2]).toBeCloseTo(tx(80), 6);
    expect(sob.find((f) => f[0] === ROTULO_TOTAL_SOBRANTE)?.[2]).toBeCloseTo(tx(500) + tx(80), 6);
    // La hoja del mixto: el Total es solo lo que nos deben; el sobrante va debajo, con su total.
    const hoja = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets["FW-2026-0001"], { header: 1, defval: "" });
    const fila = (r: string) => hoja.findIndex((f) => f.includes(r));
    expect(hoja[fila("Total:")].at(-1)).toBeCloseTo(tx(20), 6);
    expect(hoja[fila(`${ROTULO_TOTAL_SOBRANTE}:`)].at(-1)).toBeCloseTo(tx(500), 6);
    expect(fila(ROTULO_SOBRANTE)).toBeGreaterThan(fila("Total:"));
  });

  it("PDF: «Total a acreditar» es solo lo que nos deben y el sobrante sale aparte", async () => {
    const doc = await buildBulkReclamosPdf([mixto, todoSobrante] as never, "Fashion Wear");
    const texto = doc.output();
    expect(texto).toContain(`Total a acreditar $${dinero(tx(20))}`);
    expect(texto).toContain("Total sobrante");
    expect(texto).toContain(dinero(tx(500) + tx(80)));
  });
});
