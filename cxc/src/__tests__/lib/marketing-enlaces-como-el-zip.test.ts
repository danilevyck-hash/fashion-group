// 🔴 CANDADO — los enlaces del Excel abren lo mismo que trae el ZIP (2-dic-2026).
// 🩸 Nova Lux (D-170): «Ver todas las fotos (1)» abría «0 fotos». Su factura
// 0000000014 no tiene proyecto y su foto es de INSTALACIÓN (cuelga de la
// factura); la galería solo miraba las fotos de PROYECTOS.
import { describe, it, expect, vi } from "vitest";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://test.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "test-anon-key";
  process.env.SESSION_SECRET ||= "test-secret";
});

import { papelesDelClienteSinCobro } from "@/lib/marketing/galeria";
import { papelesDeLaPreparacion, type AdjuntoFila } from "@/lib/marketing/zip-marca";
import { MKT_ENLACES_COMO_EL_ZIP_2026_12 } from "@/lib/ui/marketing-2026-12";

const adj = (id: string, tipo: string, o: Partial<AdjuntoFila> = {}): AdjuntoFila => ({
  id,
  tipo,
  factura_id: null,
  proyecto_id: null,
  url: `marketing/${id}.jpg`,
  nombre_original: `${id}.jpg`,
  ...o,
});

describe("enlaces del Excel = ZIP", () => {
  it("el interruptor está prendido", () => {
    expect(MKT_ENLACES_COMO_EL_ZIP_2026_12).toBe(true);
  });

  it("D-170: la foto de instalación de una factura SIN proyecto sale en la galería y la factura en el PDF", () => {
    const r = papelesDelClienteSinCobro("D-170", {
      proyectos: [],
      facturas: [{ id: "f14", proyecto_id: null, tienda_codigo: "D-170", fecha_factura: "2026-10-12", anulado_en: null }],
      adjuntos: [
        adj("mueble", "foto_instalacion", { factura_id: "f14" }),
        adj("pdf14", "pdf_factura", { factura_id: "f14" }),
      ],
    });
    expect(r.fotos.map((a) => a.id)).toEqual(["mueble"]);
    expect(r.facturaIds).toEqual(["f14"]);
  });

  it("mismas reglas del ZIP: proyecto vivo, foto de la tienda, nada anulado ni de otro cliente", () => {
    const r = papelesDelClienteSinCobro("D-118", {
      proyectos: [
        { id: "p1", tienda_codigo: "D-118", anulado_en: null },
        { id: "p2", tienda_codigo: "D-118", anulado_en: "2026-01-01" },
      ],
      facturas: [
        { id: "fa", proyecto_id: "p1", tienda_codigo: null, fecha_factura: "2026-09-02", anulado_en: null },
        { id: "fb", proyecto_id: null, tienda_codigo: "D-118", fecha_factura: "2026-09-01", anulado_en: null },
        { id: "fx", proyecto_id: null, tienda_codigo: "D-118", fecha_factura: "2026-09-03", anulado_en: "2026-09-04" },
        // Factura del proyecto de D-118 pero de OTRA tienda: en el ZIP va a la otra.
        { id: "fo", proyecto_id: "p1", tienda_codigo: "D-25", fecha_factura: "2026-09-05", anulado_en: null },
      ],
      adjuntos: [
        adj("proy", "foto_proyecto", { proyecto_id: "p1" }),
        adj("proyAnulado", "foto_proyecto", { proyecto_id: "p2" }),
        adj("tienda", "foto_proyecto", { tienda_codigo: "D-118" }),
        adj("otraTienda", "foto_proyecto", { tienda_codigo: "D-25" }),
        adj("instFb", "foto_instalacion", { factura_id: "fb" }),
        adj("instFx", "foto_instalacion", { factura_id: "fx" }),
        adj("instFo", "foto_instalacion", { factura_id: "fo" }),
      ],
    });
    expect(r.fotos.map((a) => a.id).sort()).toEqual(["instFb", "proy", "tienda"]);
    expect(r.facturaIds).toEqual(["fb", "fa"]);
  });

  it("con marca y período: las fotos de la carpeta y las facturas de la hoja de ESE cliente", () => {
    const fotos = new Map<string, AdjuntoFila[]>([
      ["Nova Lux, S.A.", [adj("mueble", "foto_instalacion", { factura_id: "f14" })]],
      ["Otro", [adj("ajena", "foto_proyecto")]],
    ]);
    const r = papelesDeLaPreparacion(
      [
        { tipo: "factura", documentoId: "f14", carpeta: "Nova Lux, S.A.", clienteCodigo: "D-170" },
        { tipo: "entrega", documentoId: "e1", carpeta: "Nova Lux, S.A.", clienteCodigo: "D-170" },
        { tipo: "factura", documentoId: "f9", carpeta: "Otro", clienteCodigo: "D-9" },
      ],
      fotos,
      "d-170",
    );
    expect(r.fotos.map((a) => a.id)).toEqual(["mueble"]);
    expect(r.facturaIds).toEqual(["f14"]);
  });
});
