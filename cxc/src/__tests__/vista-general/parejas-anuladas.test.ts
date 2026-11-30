import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import {
  NOTA_DE_CREDITO as NC,
  NOTA_DE_DEBITO as ND,
  claveComprobante,
  parejasQueSeAnulan,
  type NotaComprobante,
} from "@/lib/vista-general/vendido-por-tipo";
import { VG_SIN_PAREJAS_ANULADAS_2026_11 } from "@/lib/ui/vista-general-todo-a-la-vista-2026-11";

// 🩸 Active Wear, 27-ago-2026: ND 978 (11:35) + NC 979 (11:36), City Moda Chorrera (65), $73.752.
const nota = (tipo: string, id: number, o: Partial<NotaComprobante> = {}): NotaComprobante => ({
  empresa_key: "active_wear",
  switch_factura_id: id,
  tipo_comprobante: tipo,
  cliente_switch_id: 65,
  fecha: "2026-08-27T16:35:00+00:00",
  subtotal: "73752.0000",
  ...o,
});

describe("Vendido por … — las parejas ND + NC que se anulan (30-nov-2026)", () => {
  it("el interruptor está prendido y el lector lo usa", () => {
    expect(VG_SIN_PAREJAS_ANULADAS_2026_11).toBe(true);
    const src = fs.readFileSync(path.join(process.cwd(), "src/lib/vista-general/vendido-por-tipo-server.ts"), "utf8");
    expect(src).toContain("parejasQueSeAnulan(");
    expect(src).toContain("anuladas.has(claveComprobante(");
  });

  it("la pareja de Active Wear se salta entera", () => {
    const s = parejasQueSeAnulan([nota(ND, 978), nota(NC, 979, { fecha: "2026-08-27T16:36:00+00:00" })]);
    expect([...s].sort()).toEqual([claveComprobante("active_wear", NC, 979), claveComprobante("active_wear", ND, 978)].sort());
  });

  it("ND sola o NC sola no se tocan", () => {
    expect(parejasQueSeAnulan([nota(ND, 978)]).size).toBe(0);
    expect(parejasQueSeAnulan([nota(NC, 979)]).size).toBe(0);
  });

  it("monto distinto (un centavo), otro cliente, otra empresa u otro día de Panamá: no es pareja", () => {
    expect(parejasQueSeAnulan([nota(ND, 1), nota(NC, 2, { subtotal: "73752.01" })]).size).toBe(0);
    expect(parejasQueSeAnulan([nota(ND, 1), nota(NC, 2, { cliente_switch_id: 66 })]).size).toBe(0);
    expect(parejasQueSeAnulan([nota(ND, 1), nota(NC, 2, { empresa_key: "vistana" })]).size).toBe(0);
    // 23:30 de Panamá del 27 vs 00:30 del 28.
    expect(parejasQueSeAnulan([nota(ND, 1, { fecha: "2026-08-28T04:30:00Z" }), nota(NC, 2, { fecha: "2026-08-28T05:30:00Z" })]).size).toBe(0);
  });

  it("el mismo día de Panamá aunque en UTC sean días distintos sí es pareja", () => {
    expect(parejasQueSeAnulan([nota(ND, 1, { fecha: "2026-08-27T23:00:00Z" }), nota(NC, 2, { fecha: "2026-08-28T03:00:00Z" })]).size).toBe(2);
  });

  it("se empareja 1 a 1: dos NC y una ND = una pareja, la otra NC sigue restando", () => {
    const s = parejasQueSeAnulan([nota(ND, 10), nota(NC, 12), nota(NC, 11)]);
    expect(s.size).toBe(2);
    expect(s.has(claveComprobante("active_wear", NC, 11))).toBe(true);
    expect(s.has(claveComprobante("active_wear", NC, 12))).toBe(false);
  });

  it("una factura no entra en parejas", () => {
    expect(parejasQueSeAnulan([nota("Factura", 1), nota(NC, 2)]).size).toBe(0);
  });
});
