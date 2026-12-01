/**
 * 🔴 CANDADO DEL SERVIDOR — la factura de proveedor NUEVA no se crea sin foto
 * (Daniel, 1-dic-2026: «La factura de proveedor que no se pueda sin foto desde
 * ahora en adelante»). `POST /api/marketing/facturas` exige al menos una ruta
 * `tienda/<código>/…` que EXISTA en el cajón. Editar (PATCH), impulsadoras y
 * mobiliario van por otras rutas y no se tocan.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { fotosValidasDelCuerpo } from "@/lib/marketing/fotos-del-gasto";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://test.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "test-anon-key";
  process.env.SESSION_SECRET ||= "test-secret-fotos-del-gasto";
});

const createFactura = vi.fn(async () => ({ id: "f-1", numero_factura: "1", proveedor: "P" }));
let existen: string[] = [];

beforeEach(() => {
  vi.resetModules();
  createFactura.mockClear();
  existen = [];
  vi.doMock("@/lib/marketing/mutations", () => ({ createFactura, anularFactura: vi.fn(async () => {}) }));
  vi.doMock("@/lib/marketing/factura-marcas", () => ({ setMarcasDeFactura: vi.fn(async () => {}) }));
  vi.doMock("@/lib/marketing/audit", () => ({ logAudit: vi.fn(async () => {}) }));
  vi.doMock("@/lib/log-activity", () => ({ logActivity: vi.fn(async () => {}) }));
  vi.doMock("@/lib/supabase-server", () => ({
    supabaseServer: {
      storage: {
        from: () => ({
          createSignedUrls: async (paths: string[]) => ({
            data: paths.map((p) =>
              existen.includes(p) ? { path: p, signedUrl: `https://s/${p}`, error: null } : { path: p, signedUrl: "", error: "Object not found" },
            ),
            error: null,
          }),
        }),
      },
    },
  }));
});

async function postFactura(extra: Record<string, unknown>) {
  const { signSession } = await import("@/lib/session-cookie");
  const cookie = signSession({ role: "secretaria", userId: "u1", userName: "Ángela", sessionToken: "t1" });
  const { POST } = await import("@/app/api/marketing/facturas/route");
  return POST(
    new NextRequest("http://localhost/api/marketing/facturas", {
      method: "POST",
      headers: { cookie: `cxc_session=${cookie}`, "content-type": "application/json" },
      body: JSON.stringify({
        numeroFactura: "0000000142",
        fechaFactura: "2026-12-01",
        proveedor: "Proveedor Prueba",
        concepto: "Material POP",
        subtotal: 100,
        pctALaMarca: 0,
        ...extra,
      }),
    }),
  );
}

describe("POST /api/marketing/facturas — sin foto no se crea", () => {
  it("sin fotos: 400 «Falta la foto» y no se crea nada", async () => {
    const res = await postFactura({});
    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("Falta la foto");
    expect(createFactura).not.toHaveBeenCalled();
  });

  it("con una ruta que NO existe en el cajón: 400", async () => {
    const res = await postFactura({ fotos: ["tienda/D-170/1_x.jpg"] });
    expect(res.status).toBe(400);
    expect(createFactura).not.toHaveBeenCalled();
  });

  it("con una foto de verdad en el cajón de la tienda: se crea", async () => {
    existen = ["tienda/D-170/1_x.jpg"];
    const res = await postFactura({ fotos: ["tienda/D-170/1_x.jpg"] });
    expect(res.status).toBe(200);
    expect(createFactura).toHaveBeenCalledTimes(1);
  });

  it("solo cuentan rutas del cajón de una tienda", () => {
    expect(fotosValidasDelCuerpo(["tienda/GENERAL/1_a.jpg", "sin-dueno/1_b.pdf", "tienda/../x", 5, null])).toEqual([
      "tienda/GENERAL/1_a.jpg",
    ]);
    expect(fotosValidasDelCuerpo("tienda/D-1/a.jpg")).toEqual([]);
  });
});

describe("el ZIP lleva las fotos del gasto en la carpeta de SU gasto", () => {
  it("🩸 0000008065 (sin tienda): la foto colgada de la factura sale en «General», con o sin período", async () => {
    const { armarFotosPorCarpeta } = await import("@/lib/marketing/zip-marca");
    const gastos = [
      { tipo: "factura" as const, documentoId: "f-8065", fecha: "2026-10-29", numero: "0000008065", concepto: "", proveedor: "", periodoTrabajado: "", carpeta: "General", clienteCodigo: null, monto: 30 },
    ];
    const adjuntos = [
      { id: "foto", tipo: "foto_instalacion", factura_id: "f-8065", proyecto_id: null, url: "tienda/GENERAL/1_habaldor.jpg", nombre_original: "habaldor.jpeg", tienda_codigo: null, periodo_id: null },
      { id: "otra", tipo: "foto_instalacion", factura_id: "f-otra", proyecto_id: null, url: "x.jpg", nombre_original: "x.jpg", tienda_codigo: null, periodo_id: null },
    ];
    const ctx = { proyectoDeFactura: () => null, proyectoDeEntrega: () => null };
    for (const periodoId of ["per-rbk", null]) {
      const out = armarFotosPorCarpeta(gastos as never, adjuntos as never, { ...ctx, periodoId });
      expect((out.get("General") ?? []).map((a) => a.id)).toEqual(["foto"]);
    }
  });
});
