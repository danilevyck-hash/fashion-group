/**
 * Candado `RECLAMOS_EXCEL_LINK_FOTOS_2026_12` (2-dic-2026). Daniel: *«prefiero
 * link de foto como Marketing… no es que entran al sistema, es como catálogo
 * público»*.
 *
 *   1. La hoja del reclamo CON fotos lleva «Ver fotos (N)» firmado; SIN fotos, nada.
 *   2. La página `/reclamos/fotos/<id>`: firma mala → 404; firma buena → solo
 *      las fotos de ESE reclamo, firmadas al servir, sin montos.
 *   3. El middleware la deja pasar sin sesión, y la galería vieja sigue cerrada.
 */
import { describe, it, expect, beforeAll, vi } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import XLSX from "xlsx-js-style";

const { ID, OTRO, consultas } = vi.hoisted(() => ({
  ID: "11111111-2222-3333-4444-555555555555",
  OTRO: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  consultas: [] as { col: string; val: unknown }[],
}));

vi.mock("@/lib/supabase-server", () => {
  const filas: Record<string, unknown> = {
    [ID]: {
      nro_reclamo: "REC-2026-0026",
      empresa: "Fashion Wear",
      reclamo_fotos: [
        { storage_path: "r1/b.jpg", created_at: "2026-06-02" },
        { storage_path: "r1/a.jpg", created_at: "2026-06-01" },
      ],
    },
  };
  return {
    supabaseServer: {
      from: () => {
        let id = "";
        const q = {
          select: () => q,
          eq: (col: string, val: unknown) => {
            consultas.push({ col, val });
            if (col === "id") id = String(val);
            return q;
          },
          maybeSingle: async () => ({ data: filas[id] ?? null, error: null }),
        };
        return q;
      },
      storage: {
        from: () => ({
          createSignedUrl: async (path: string, ttl: number) => ({
            data: { signedUrl: `https://firmado.example/${path}?ttl=${ttl}` },
            error: null,
          }),
        }),
      },
    },
  };
});

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

import { buildReclamoSheet } from "@/lib/excel-reclamo";
import { buildBulkReclamosExcel } from "@/lib/reclamos/excel-bulk";
import { signReclamoFotosToken, signGalleryToken } from "@/lib/marketing/gallery-token";
import FotosReclamoPage from "@/app/reclamos/fotos/[id]/page";

beforeAll(() => {
  process.env.SESSION_SECRET = "test-secret-reclamo-fotos";
});

const RAIZ = join(__dirname, "..", "..", "..");
const rec = { id: ID, nro_reclamo: "REC-2026-0026", empresa: "Fashion Wear", reclamo_items: [{ referencia: "R", cantidad: 1, precio_unitario: 5 }] };

function links(ws: XLSX.WorkSheet): { v: unknown; target: string }[] {
  return Object.keys(ws)
    .filter((k) => !k.startsWith("!") && (ws[k] as { l?: unknown }).l)
    .map((k) => ({ v: (ws[k] as { v: unknown }).v, target: (ws[k] as { l: { Target: string } }).l.Target }));
}

describe("1 · el Excel", () => {
  it("con fotos: «Ver fotos (2)» con el enlace firmado de ESE reclamo", () => {
    const ws = buildReclamoSheet(rec, [], [{ storage_path: "a" }, { storage_path: "b" }]);
    const l = links(ws);
    expect(l).toHaveLength(1);
    expect(l[0].v).toBe("Ver fotos (2)");
    expect(l[0].target.endsWith(`/reclamos/fotos/${ID}?t=${signReclamoFotosToken(ID)}`)).toBe(true);
  });

  it("sin fotos: nada", () => {
    const ws = buildReclamoSheet(rec, [], []);
    expect(links(ws)).toEqual([]);
    expect(JSON.stringify(ws)).not.toContain("Ver fotos");
  });
});

describe("1b · la hoja Resumen", () => {
  it("«# Fotos» es el mismo enlace firmado: con fotos link al número N, sin fotos 0 sin link", async () => {
    const A = { ...rec, reclamo_fotos: [{ storage_path: "a" }, { storage_path: "b" }] };
    const B = { ...rec, id: OTRO, nro_reclamo: "REC-2", reclamo_fotos: [] };
    const buf = await buildBulkReclamosExcel([A, B] as unknown as Parameters<typeof buildBulkReclamosExcel>[0], "Fashion Wear", null);
    const wb = XLSX.read(buf, { type: "buffer", cellStyles: true });
    const ws = wb.Sheets["Resumen"];
    expect(ws["H1"].v).toBe("# Fotos");
    expect(ws["H2"].v).toBe(2);
    expect(ws["H2"].l.Target.endsWith(`/reclamos/fotos/${ID}?t=${signReclamoFotosToken(ID)}`)).toBe(true);
    expect(ws["H3"].v).toBe(0);
    expect(ws["H3"].l).toBeUndefined();
  });
});

describe("2 · la página pública", () => {
  const abrir = (id: string, t?: string) =>
    FotosReclamoPage({ params: Promise.resolve({ id }), searchParams: Promise.resolve({ t }) });

  it("sin firma, con firma mala, o con la de OTRO reclamo → 404", async () => {
    await expect(abrir(ID)).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(abrir(ID, "malo")).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(abrir(ID, signReclamoFotosToken(OTRO))).rejects.toThrow("NEXT_NOT_FOUND");
    // La firma de la galería de Marketing (otro namespace) tampoco abre.
    await expect(abrir(ID, signGalleryToken(ID))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("firma buena de un reclamo que no existe o está borrado → 404", async () => {
    await expect(abrir(OTRO, signReclamoFotosToken(OTRO))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("firma buena → solo las fotos de ESE reclamo, firmadas de vida corta, sin montos", async () => {
    consultas.length = 0;
    const el = (await abrir(ID, signReclamoFotosToken(ID))) as { props: { nombre: string; fotos: { url: string; nombre: string }[] } };
    expect(consultas).toContainEqual({ col: "id", val: ID });
    expect(consultas).toContainEqual({ col: "deleted", val: false });
    expect(el.props.nombre).toBe("Reclamo REC-2026-0026 · Fashion Wear");
    expect(el.props.fotos).toEqual([
      { url: "https://firmado.example/r1/a.jpg?ttl=3600", nombre: "Foto 1" },
      { url: "https://firmado.example/r1/b.jpg?ttl=3600", nombre: "Foto 2" },
    ]);
    expect(JSON.stringify(el.props)).not.toMatch(/\$|precio|total/i);
  });
});

describe("3 · la puerta", () => {
  it("el middleware deja pasar /reclamos/fotos/ y no la galería vieja", () => {
    const mw = readFileSync(join(RAIZ, "src/middleware.ts"), "utf8").replace(/\/\/.*$/gm, "");
    expect(mw).toContain('"/reclamos/fotos/"');
    expect(mw).not.toContain("/reclamos/galeria/");
  });

  it("la lectura pública solo pide N.º, empresa y fotos (nada de plata)", () => {
    const src = readFileSync(join(RAIZ, "src/lib/reclamos/fotos-publicas-leer.ts"), "utf8");
    expect(src).toContain('.select("nro_reclamo, empresa, reclamo_fotos(storage_path, created_at)")');
  });
});
