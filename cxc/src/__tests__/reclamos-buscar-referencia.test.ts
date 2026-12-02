// Candado `reclamos-buscar-referencia` (2-dic-2026, Daniel: «aprobado»).
// La referencia se busca sin espacios, guiones ni mayúsculas, en la pantalla
// (`matchReclamo`) y en ⌘K (`reclamo_items.referencia`).
import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

vi.mock("@/lib/supabase-server", () => ({ supabaseServer: {} }));

import { matchReclamo, referenciaPlana } from "@/app/reclamos/components/search";
import { regexDeReferencia } from "@/lib/search/reclamos-por-referencia";
import { RECLAMOS_BUSCAR_REFERENCIA_2026_12 } from "@/lib/ui/reclamos-2026-12";
import type { Reclamo } from "@/app/reclamos/components/types";

const r = {
  id: "1", nro_reclamo: "RCL-001", empresa: "Vistana", proveedor: "", marca: "", nro_factura: "F-1",
  nro_orden_compra: "", fecha_reclamo: "2026-12-01", estado: "Creado", notas: "", created_at: "2026-12-01",
  reclamo_items: [{ referencia: "AM0AM14155BDS", descripcion: "", talla: "", cantidad: 1, precio_unitario: 0, subtotal: 0, motivo: "", genero: "", nro_factura: "", nro_orden_compra: "" }],
} as unknown as Reclamo;

describe("buscar reclamo por referencia sin espacios", () => {
  it("el interruptor está prendido", () => expect(RECLAMOS_BUSCAR_REFERENCIA_2026_12).toBe(true));

  it("«AM0AM14155 BDS» encuentra «AM0AM14155BDS» (y con guion y minúsculas)", () => {
    expect(matchReclamo(r, "AM0AM14155 BDS")).toEqual({ tipo: "item", valor: "AM0AM14155BDS" });
    expect(matchReclamo(r, "am0am14155-bds")).toEqual({ tipo: "item", valor: "AM0AM14155BDS" });
  });

  it("apagado = lo de antes (con espacio no encuentra)", () => {
    expect(matchReclamo(r, "AM0AM14155 BDS", false)).toBeNull();
  });

  it("referenciaPlana quita espacios y guiones", () => {
    expect(referenciaPlana(" Am0-AM 14155 ")).toBe("am0am14155");
  });

  it("⌘K: la regex deja espacios o guiones opcionales entre cada carácter", () => {
    const re = new RegExp(regexDeReferencia("AM0AM14155 BDS")!, "i");
    expect(re.test("AM0AM14155BDS")).toBe(true);
    expect(re.test("AM0AM14155 BDS")).toBe(true);
    expect(re.test("AM0AM14280AEP")).toBe(false);
    expect(regexDeReferencia("a")).toBeNull();
    expect(regexDeReferencia("a.b")).toBe("a[\\s-]*\\.[\\s-]*b");
  });

  it("⌘K busca en los renglones vivos de reclamos vivos", () => {
    const src = readFileSync(join(__dirname, "../app/api/search/route.ts"), "utf8");
    expect(src).toMatch(/buscarReclamosPorReferencia\(q\)/);
    expect(src).toMatch(/reclamos: reclamosData/);
    const lib = readFileSync(join(__dirname, "../lib/search/reclamos-por-referencia.ts"), "utf8");
    expect(lib).toMatch(/\.from\("reclamo_items"\)/);
    expect(lib).toMatch(/deleted\.is\.null,deleted\.eq\.false/);
    expect(lib).toMatch(/\.eq\("deleted", false\)/);
  });
});
