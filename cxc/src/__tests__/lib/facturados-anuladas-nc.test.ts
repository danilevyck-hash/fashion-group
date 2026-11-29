import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { FACTURADOS_SIN_ANULADAS_2026_11, claveAnulada, facturasAnuladas } from "@/lib/ui/facturados-anuladas-nc-2026-11";

// Caso real: Almacen New Fashion (D-169, cliente_switch_id 259), Vistana, 20-nov-2026.
const fac = (secuencial: string, fecha: string, total = "1138.4800", cliente: number | null = 259, empresa_key = "vistana") => ({
  empresa_key,
  secuencial,
  fecha,
  total,
  cliente_switch_id: cliente,
});
const F3226 = fac("11-000003226", "2026-11-20T15:29:35+00:00");
const F3227 = fac("11-000003227", "2026-11-20T15:39:51+00:00");
const F3230 = fac("11-000003230", "2026-11-20T20:19:00+00:00");
const NC861 = fac("13-000000861", "2026-11-20T15:32:51+00:00");
const NC862 = fac("13-000000862", "2026-11-20T15:47:57+00:00");

describe("Facturados — la anulada con nota de crédito sale sola", () => {
  it("está prendido", () => expect(FACTURADOS_SIN_ANULADAS_2026_11).toBe(true));

  it("D-169: 3226 y 3227 salen; la 3230 (refacturada) se queda", () => {
    const fuera = facturasAnuladas([F3230, F3227, F3226], [NC862, NC861]);
    expect([...fuera].sort()).toEqual([claveAnulada(F3226), claveAnulada(F3227)].sort());
    expect(fuera.has(claveAnulada(F3230))).toBe(false);
  });

  it("una sola NC anula UNA sola factura (la primera)", () => {
    expect([...facturasAnuladas([F3226, F3227, F3230], [NC861])]).toEqual([claveAnulada(F3226)]);
  });

  it("otro monto, otro cliente, otra empresa o fuera de los 7 días no anula", () => {
    expect(facturasAnuladas([F3226], [fac("13-1", "2026-11-20T16:00:00Z", "1138.47")]).size).toBe(0);
    expect(facturasAnuladas([F3226], [fac("13-1", "2026-11-20T16:00:00Z", "1138.48", 260)]).size).toBe(0);
    expect(facturasAnuladas([F3226], [fac("13-1", "2026-11-20T16:00:00Z", "1138.48", 259, "fashion_wear")]).size).toBe(0);
    expect(facturasAnuladas([F3226], [fac("13-1", "2026-11-28T16:00:00Z")]).size).toBe(0);
    expect(facturasAnuladas([F3226], [fac("13-1", "2026-11-27T16:00:00Z")]).size).toBe(1);
    expect(facturasAnuladas([F3226], [fac("13-1", "2026-11-19T16:00:00Z")]).size).toBe(0);
  });

  it("la NC ANTERIOR a la factura (al segundo) no la anula: es la refacturada (Active Shoes 535)", () => {
    const f535 = fac("11-000000535", "2026-11-19T16:31:40+00:00", "128.4000", 87, "active_shoes");
    const nc184 = fac("13-000000184", "2026-11-19T16:29:08+00:00", "128.4000", 87, "active_shoes");
    expect(facturasAnuladas([f535], [nc184]).size).toBe(0);
  });

  it("el lector la saca antes del filtro de guía (lista, «Ver anteriores» y el paso)", () => {
    const src = readFileSync("src/lib/guias/facturados-sin-guia-server.ts", "utf8");
    expect(src).toMatch(/!anuladas\.has\(claveAnulada\(f\)\) && !esCobroSuelto/);
  });
});
