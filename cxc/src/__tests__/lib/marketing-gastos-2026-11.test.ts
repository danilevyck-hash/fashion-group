// Candado de `lib/ui/marketing-gastos-2026-11.ts` (27-nov-2026).
import { describe, expect, it } from "vitest";
import { faltaEnElDestino, PCT_AL_REGISTRAR, tiendaQueSeGuarda } from "@/lib/marketing/solo-cobrable-2026-10";
import {
  MKT_ANULAR_EN_LA_LISTA_2026_11,
  MKT_EDITAR_DESDE_EL_COBRO_2026_11,
  MKT_SIN_TIENDA_AL_REGISTRAR_2026_11,
} from "@/lib/ui/marketing-gastos-2026-11";

const nadaPropio = () => false;

describe("Marketing › Gastos, 27-nov-2026", () => {
  it("los tres interruptores están prendidos", () => {
    expect([MKT_SIN_TIENDA_AL_REGISTRAR_2026_11, MKT_ANULAR_EN_LA_LISTA_2026_11, MKT_EDITAR_DESDE_EL_COBRO_2026_11]).toEqual([true, true, true]);
  });

  it("«Se cobra» nace en 50 %", () => {
    expect(PCT_AL_REGISTRAR).toBe(50);
  });

  it("sin tienda elegida falta la tienda; con «Sin tienda» no, y se guarda en «General» (null)", () => {
    const base = { marcaId: "m-th", tienda: null, pct: 50 as const };
    expect(faltaEnElDestino(base, nadaPropio)).toEqual(["la tienda"]);
    expect(faltaEnElDestino({ ...base, sinTienda: true }, nadaPropio)).toEqual([]);
    expect(tiendaQueSeGuarda(null)).toBeNull();
    // La marca sigue siendo obligatoria.
    expect(faltaEnElDestino({ ...base, marcaId: "", sinTienda: true }, nadaPropio)).toEqual(["la marca"]);
  });
});

describe("Anular desde la lista", () => {
  it("solo facturas e impulsadora, y solo quien escribe", async () => {
    const { seAnulaDesdeLaLista } = await import("@/app/marketing/components/nuevo/GastosNuevo");
    expect(seAnulaDesdeLaLista({ tipo: "factura" }, true)).toBe(true);
    expect(seAnulaDesdeLaLista({ tipo: "impulsadora" }, true)).toBe(true);
    expect(seAnulaDesdeLaLista({ tipo: "mobiliario" }, true)).toBe(false);
    expect(seAnulaDesdeLaLista({ tipo: "factura" }, false)).toBe(false);
  });

  it("usa la MISMA ruta que la ficha de la tienda", async () => {
    const { anularGasto } = await import("@/app/marketing/components/nuevo/GastosNuevo");
    const calls: Array<[string, RequestInit]> = [];
    const f = globalThis.fetch;
    globalThis.fetch = (async (u: string, i: RequestInit) => { calls.push([u, i]); return { ok: true } as Response; }) as typeof fetch;
    try {
      expect(await anularGasto("f-1")).toBe(true);
    } finally {
      globalThis.fetch = f;
    }
    expect(calls[0][0]).toBe("/api/marketing/facturas/f-1/anular");
    expect(calls[0][1].method).toBe("POST");
    expect(JSON.parse(String(calls[0][1].body)).motivo).toBeTruthy();
  });
});

// 🔴 CANDADO (30-nov-2026, `MKT_GENERAL_2026_11`): el gasto sin tienda se llama
// «General» — en el botón y en el filtro «Tienda» de Gastos.
describe("«General» en vez de «Sin tienda»", () => {
  it("el interruptor está prendido y el rótulo es «General»", async () => {
    const ui = await import("@/lib/ui/marketing-gastos-2026-11");
    const prov = await import("@/lib/marketing/proveedores-2026-10");
    expect(ui.MKT_GENERAL_2026_11).toBe(true);
    expect(ui.ROTULO_SIN_TIENDA).toBe("General");
    expect(prov.ROTULO_SIN_TIENDA).toBe("General");
  });

  it("ningún botón vuelve a decir «Sin tienda» escrito a mano", async () => {
    const { readFileSync } = await import("node:fs");
    for (const f of [
      "src/app/marketing/components/RegistroDelCargo.tsx",
      "src/app/marketing/components/BloqueDatosDelGasto.tsx",
      "src/app/marketing/components/nuevo/GastosNuevo.tsx",
      "src/lib/marketing/zip-marca.ts",
    ]) {
      const sinComentarios = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
      expect(sinComentarios, f).not.toMatch(/Sin tienda/);
    }
  });

  it("el filtro «Tienda» trae «General» y deja solo los sin tienda", async () => {
    const { opcionesDeTienda, pasaFiltroTienda } = await import("@/app/marketing/components/nuevo/GastosNuevo");
    const gastos = [
      { tiendaCodigo: "D-25", tiendaNombre: "Paso Canoa" },
      { tiendaCodigo: null, tiendaNombre: "General" },
    ];
    expect(opcionesDeTienda(gastos)[0]).toEqual(["general", "General"]);
    expect(pasaFiltroTienda({ tiendaCodigo: null }, "general")).toBe(true);
    expect(pasaFiltroTienda({ tiendaCodigo: "D-25" }, "general")).toBe(false);
    expect(pasaFiltroTienda({ tiendaCodigo: "D-25" }, "D-25")).toBe(true);
    expect(pasaFiltroTienda({ tiendaCodigo: "D-25" }, "")).toBe(true);
  });
});

// 🔴 CANDADO (30-nov-2026, `MKT_GENERAL_SIN_IMPULSADORAS_2026_11`): en «General»
// la factura sin tienda SÍ y el pago de impulsadora sin tienda NO.
describe("«General» sin los pagos de impulsadora", () => {
  it("la impulsadora sin tienda no entra; la factura sin tienda sí", async () => {
    const ui = await import("@/lib/ui/marketing-gastos-2026-11");
    const { opcionesDeTienda, pasaFiltroTienda } = await import("@/app/marketing/components/nuevo/GastosNuevo");
    expect(ui.MKT_GENERAL_SIN_IMPULSADORAS_2026_11).toBe(true);
    expect(pasaFiltroTienda({ tiendaCodigo: null, tipo: "impulsadora" }, "general")).toBe(false);
    expect(pasaFiltroTienda({ tiendaCodigo: null, tipo: "factura" }, "general")).toBe(true);
    // Con «Todas» la impulsadora se sigue viendo.
    expect(pasaFiltroTienda({ tiendaCodigo: null, tipo: "impulsadora" }, "")).toBe(true);
    // Si solo hay impulsadoras sin tienda, «General» no se ofrece (quedaría vacío).
    expect(opcionesDeTienda([{ tiendaCodigo: null, tiendaNombre: "Impulsadoras", tipo: "impulsadora" }])).toEqual([]);
  });
});
