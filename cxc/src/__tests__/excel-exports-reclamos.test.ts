// 1-oct-2026, Daniel: nombres normales de ERP — «N° de reclamo».
// Tests del export Excel de Reclamos tras la homogeneización I11:
// - buildReclamoSheet (ficha por reclamo) — src/lib/excel-reclamo.ts
// - buildBulkReclamosExcel (Resumen + 1 hoja por reclamo) — src/lib/reclamos/excel-bulk.ts
// Round-trip XLSX.write → XLSX.read: hojas, título, hipervínculos (.l.Target)
// y celdas de moneda como NÚMERO real con MONEY_FMT.
import { describe, it, expect, beforeAll, vi } from "vitest";
import XLSX from "xlsx-js-style";
import { MONEY_FMT } from "@/lib/excel-export";

// El módulo excel-bulk importa supabase-server (crea el cliente al cargar) —
// se mockea para no requerir env de Supabase. createSignedUrls firma "en seco"
// para que adjuntarFacturaUrls produzca factura_pdf_url determinística.
vi.mock("@/lib/supabase-server", () => ({
  HAS_SERVICE_ROLE: false,
  supabaseServer: {
    storage: {
      from: () => ({
        createSignedUrls: async (paths: string[]) => ({
          data: paths.map((p) => ({ path: p, signedUrl: `https://signed.example/${p}` })),
          error: null,
        }),
      }),
    },
  },
}));

import { buildReclamoSheet } from "@/lib/excel-reclamo";
import { buildBulkReclamosExcel } from "@/lib/reclamos/excel-bulk";

beforeAll(() => {
  // 🔄 11-sep-2026 (tarde): acá se fijaba el secret porque la hoja firmaba un
  // token de galería al dibujar el link «Ver fotos». Ese link se fue con todos
  // los demás; el secret se deja puesto para que el Excel no dependa de que no
  // esté, y ya no hay nada que firmar.
  process.env.SESSION_SECRET = "test-secret-excel";
});

const items = [
  { referencia: "REF-1", descripcion: "Zapato deportivo", talla: "42", genero: "Hombre", cantidad: 2, precio_unitario: 10.5, motivo: "Dañado" },
  { referencia: "REF-2", descripcion: "Camisa", talla: "M", genero: "Dama", cantidad: 1, precio_unitario: 5, motivo: "Faltante" },
];
const fotos = [{ storage_path: "reclamos/r1/foto1.jpg" }];

const rec1 = {
  id: "11111111-2222-3333-4444-555555555555",
  nro_reclamo: "R-001",
  empresa: "Fashion Wear",
  proveedor: "Proveedor X",
  nro_factura: "F-100",
  nro_orden_compra: "OC-9",
  fecha_reclamo: "2026-06-01",
  estado: "Creado",
  factura_pdf_path: "r1/factura.pdf",
  reclamo_items: items,
  reclamo_fotos: fotos,
};

const rec2 = {
  id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  nro_reclamo: "R-002",
  empresa: "Active Shoes",
  proveedor: "Proveedor Y",
  nro_factura: "F-200",
  fecha_reclamo: "2026-06-15",
  estado: "En proceso",
  reclamo_items: [{ referencia: "REF-3", descripcion: "Tenis", cantidad: 3, precio_unitario: 8, motivo: "Cambio" }],
  reclamo_fotos: [],
};

/** Targets de todos los hipervínculos (.l.Target) de una hoja. */
function linkTargets(ws: XLSX.WorkSheet): string[] {
  return Object.keys(ws)
    .filter((k) => !k.startsWith("!") && (ws[k] as { l?: { Target: string } }).l)
    .map((k) => (ws[k] as { l: { Target: string } }).l.Target);
}

function roundTrip(wb: XLSX.WorkBook): XLSX.WorkBook {
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  return XLSX.read(buf, { type: "buffer", cellNF: true });
}

describe("buildReclamoSheet (ficha por reclamo)", () => {
  it("round-trip: título, SOLO el link de fotos, y moneda numérica", () => {
    const ws = buildReclamoSheet(
      { ...rec1, factura_pdf_url: "https://signed.example/r1/factura.pdf" },
      items as unknown as Record<string, unknown>[],
      fotos,
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "R-001");
    const rt = roundTrip(wb);

    expect(rt.SheetNames).toEqual(["R-001"]);
    const sheet = rt.Sheets["R-001"];

    // Bandas de título/subtítulo. 🔄 11-sep-2026: la segunda banda dice la
    // EMPRESA del reclamo, no «Reclamo a Proveedor» — el mockup pone
    // «Fashion Group / <empresa>» a la izquierda de la cabecera, igual que el
    // PDF, y el nombre del archivo ya dice que es un reclamo a proveedor.
    expect(sheet.A1?.v).toBe("FASHION GROUP");
    expect(sheet.A2?.v).toBe("Fashion Wear");

    // 🔄 11-sep-2026 (tarde) — ESTE CASO CAMBIÓ DE DIRECCIÓN, CON NOTA Y SIN
    // BORRARSE. Exigía DOS hipervínculos —la factura firmada por un año y la
    // galería pública de fotos—; Daniel los cerró los dos: *«sin links»*. La
    // hoja no puede tener NI UN hipervínculo, ni siquiera cuando se le pasa una
    // `factura_pdf_url` ya firmada, que es justo lo que se hace acá arriba.
    // 🔄 2-dic-2026 — CAMBIA OTRA VEZ, CON NOTA. Daniel: *«prefiero link de
    // foto como Marketing»*. Vuelve UN solo hipervínculo: «Ver fotos (N)» a la
    // página pública firmada del reclamo. La factura sigue sin link, aunque se
    // le pase una `factura_pdf_url` ya firmada.
    const targets = linkTargets(sheet);
    expect(targets).toHaveLength(1);
    expect(targets[0]).toMatch(new RegExp(`/reclamos/fotos/${rec1.id}\\?t=[A-Za-z0-9_-]+$`));
    expect(targets[0]).not.toContain("signed.example");

    // 🔄 11-sep-2026: la fila del primer renglón se mide BUSCÁNDOLA, no contando
    // renglones de ficha a mano — la ficha dejó de tener 5 filas fijas (ahora
    // solo escribe los datos que existen: fecha de factura, proveedor, marca,
    // factura, PO, contacto). Lo que el candado protege no cambió: el precio es
    // un NÚMERO real con MONEY_FMT y el subtotal es 2 × 10.50.
    const filaPrecio = Object.keys(sheet)
      .filter((k) => /^F\d+$/.test(k))
      .find((k) => (sheet[k] as { v?: unknown }).v === 10.5);
    expect(filaPrecio).toBeDefined();
    const n = filaPrecio!.slice(1);
    expect(sheet[filaPrecio!]?.t).toBe("n");
    expect(sheet[filaPrecio!]?.z).toBe(MONEY_FMT);
    expect(sheet[`G${n}`]?.v).toBe(21);
  });
});

describe("buildBulkReclamosExcel (Resumen + hojas por reclamo)", () => {
  it("round-trip con 2 reclamos: hoja Resumen + una por reclamo", async () => {
    const buf = await buildBulkReclamosExcel(
      [rec1, rec2] as unknown as Parameters<typeof buildBulkReclamosExcel>[0],
      "Fashion Wear",
      null,
    );
    const rt = XLSX.read(buf, { type: "buffer", cellNF: true });

    expect(rt.SheetNames).toEqual(["Resumen", "R-001", "R-002"]);
    const resumen = rt.Sheets["Resumen"];

    // Encabezados en la fila 1: nada arriba de ellos. 🔄 11-sep-2026 (tarde):
    // la última columna es «# Fotos» —un DATO— porque las dos de links,
    // «Factura PDF» y «Fotos», se retiraron. 🔄 20-sep-2026: se fue «Estado»,
    // así que «# Fotos» pasó de la I a la H.
    expect(resumen.A1?.v).toBe("N° de reclamo");
    expect(resumen.H1?.v).toBe("# Fotos");
    expect(resumen.I1?.v).toBeUndefined();

    // Fila de datos del rec1 (fila 2): subtotal 2×10.50 + 1×5 = 26, número real
    expect(resumen.A2?.v).toBe("R-001");
    expect(resumen.D2?.t).toBe("n");
    expect(resumen.D2?.v).toBe(26);
    expect(resumen.D2?.z).toBe(MONEY_FMT);

    // 🔄 11-sep-2026 (tarde): el Resumen tampoco lleva un solo hipervínculo.
    // 🔄 2-dic-2026: solo «# Fotos» del reclamo CON fotos (rec1) lleva el enlace.
    const t = linkTargets(resumen);
    expect(t).toHaveLength(1);
    expect(t[0]).toContain(`/reclamos/fotos/${rec1.id}?t=`);
    expect(resumen.H2?.l?.Target).toBe(t[0]);
  });

  it("con 1 solo reclamo no genera hoja Resumen", async () => {
    const buf = await buildBulkReclamosExcel(
      [rec2] as unknown as Parameters<typeof buildBulkReclamosExcel>[0],
      "Active Shoes",
      null,
    );
    const rt = XLSX.read(buf, { type: "buffer" });
    expect(rt.SheetNames).toEqual(["R-002"]);
  });
});
