// 🔴 Despachos › Nueva guía › «Facturas etiquetadas pendientes» (30-nov-2026,
// `ETIQUETAS_PENDIENTES_LIMPIAS_2026_11`). Casos REALES medidos ese día en
// `guias_etiquetas` (todas sin `guia_item_id`) y los renglones de guías vivas.
import { describe, it, expect, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";

vi.mock("@/lib/supabase-server", () => ({ supabaseServer: {} }));

import { etiquetasParaOfrecer } from "@/lib/guias/etiquetas-server";
import { indiceEnGuia, primerDiaDeFacturados } from "@/lib/guias/facturados-sin-guia";
import { fechaDeFacturaCorta } from "@/lib/ui/etiquetas-pendientes-2026-11";
import type { EtiquetaFila } from "@/lib/guias/etiquetas";

const RAIZ = path.resolve(__dirname, "../../..");
const leer = (p: string) => fs.readFileSync(path.join(RAIZ, p), "utf8");

const et = (id: number, empresa_key: string, secuencial: string, fecha_factura: string): EtiquetaFila => ({
  id, empresa_key, empresa: empresa_key, switch_factura_id: id, secuencial, fecha_factura,
  cliente_codigo: "D-1", cliente_nombre: "Cliente", destino: "Destino", cajas: 1, creado_en: `${fecha_factura}T12:00:00Z`,
  guia_numero: null, envio_id: String(id), orden_en_envio: 1, nota: null, pedido: null,
});

const ETIQUETAS = [
  et(94, "fashion_wear", "11-000003326", "2026-10-15"), // City Mall David, vieja
  et(104, "vistana", "11-000003164", "2026-10-28"), // Novedades La Reina, vieja
  et(178, "fashion_shoes", "11-000002438", "2026-06-18"), // Sporting: salió en GT-134 (Completada)
  et(280, "active_shoes", "11-000000545", "2026-11-27"),
  et(283, "vistana", "11-000003257", "2026-11-29"),
  et(291, "fashion_wear", "11-000003429", "2026-11-29"), // en GT-332 (Pendiente Bodega)
  et(294, "active_shoes", "11-000000547", "2026-11-30"), // en GT-332 (Pendiente Bodega)
];
const RENGLONES_VIVOS = [
  { empresa: "Fashion Shoes", facturas: "2438-2439" }, // GT-134 Completada
  { empresa: "Fashion Wear", facturas: "11-000003429" }, // GT-332 Pendiente Bodega
  { empresa: "Active Shoes", facturas: "11-000000547" }, // GT-332 Pendiente Bodega
];
const HOY = "2026-11-30";
const ofrecidas = () => etiquetasParaOfrecer(ETIQUETAS, indiceEnGuia(RENGLONES_VIVOS), primerDiaDeFacturados(HOY)).map((e) => e.id);

describe("🔴 Nueva guía no ofrece etiquetas que ya se fueron", () => {
  it("en una guía PENDIENTE (GT-332: #291 FW 3429 y #294 AS 547) → no sale", () => {
    expect(ofrecidas()).not.toContain(291);
    expect(ofrecidas()).not.toContain(294);
  });

  it("en una guía COMPLETADA (GT-134: #178 FS 2438) → no sale", () => {
    expect(ofrecidas()).not.toContain(178);
  });

  it("con más de 5 días hábiles (#94 del 15-oct, #104 del 28-oct) → no sale en la lista", () => {
    expect(ofrecidas()).not.toContain(94);
    expect(ofrecidas()).not.toContain(104);
  });

  it("control: las de esta semana que no están en ninguna guía SÍ salen", () => {
    expect(ofrecidas()).toEqual([280, 283]);
  });

  it("control: la misma factura de OTRA empresa no la tapa", () => {
    const r = etiquetasParaOfrecer([et(1, "vistana", "11-000003429", HOY)], indiceEnGuia([{ empresa: "Fashion Wear", facturas: "11-000003429" }]), primerDiaDeFacturados(HOY));
    expect(r.map((e) => e.id)).toEqual([1]);
  });

  it("la búsqueda SÍ la encuentra: la pestaña Etiquetas lee la lista completa; solo Nueva guía pide `paraGuia=1`", () => {
    expect(leer("src/app/api/guias/etiquetas/route.ts")).toMatch(/get\("paraGuia"\) === "1" \? await leerEtiquetasParaGuia\(\) : await leerEtiquetas\(\)/);
    expect(leer("src/app/despachos/components/useEtiquetasVivas.ts")).toContain('"/api/guias/etiquetas?paraGuia=1"');
    for (const p of ["src/app/despachos/components/EtiquetasView.tsx", "src/app/despachos/components/EtiquetasPorEnvio.tsx"]) {
      expect(leer(p), p).not.toContain("paraGuia");
    }
  });

  it("la ventana sale del MISMO lugar que «Facturados»", () => {
    expect(leer("src/lib/guias/etiquetas-server.ts")).toContain("etiquetasParaOfrecer(pendientes, enGuia, primerDiaDeFacturados(hoy))");
  });

  it("la fecha de la factura se ve («27 nov») en las dos listas", () => {
    expect(fechaDeFacturaCorta("2026-11-27")).toBe("27 nov");
    for (const p of ["src/app/despachos/components/EtiquetasPendientes.tsx", "src/app/despachos/components/DetalleDeEnvio.tsx"]) {
      expect(leer(p), p).toContain("fechaDeFacturaCorta(");
    }
  });
});
