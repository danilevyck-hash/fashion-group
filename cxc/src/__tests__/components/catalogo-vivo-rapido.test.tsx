// ─────────────────────────────────────────────────────────────────────────────
// 🔴 EL CATÁLOGO VIVO, MÁS RÁPIDO (4-dic-2026, `CATALOGO_VIVO_ESPERA_2026_12`)
//
// Medido en producción (latidos `catalogo-vivo*`): Reebok 22,6 s y Calvin
// 41,4 s en segundo plano, + hasta 3 s de sondeo. Candados:
//   (1) `/refrescar` ESPERA a que termine (tope 60 s) y contesta «listo»;
//   (2) con «listo», la pantalla relee en el acto (sin un solo sondeo);
//   (3) la lista general va de a 12 páginas; `/stock` sigue de a 8.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, cleanup, act } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import { useCatalogoVivo } from "@/components/catalogo/useCatalogoVivo";
import {
  CATALOGO_VIVO_ESPERA_2026_12,
  ESPERA_CATALOGO_VIVO_MS,
  PAGINAS_VIVO_A_LA_VEZ,
} from "@/lib/ui/disponibilidad-2026-12";

const SRC = path.join(__dirname, "..", "..");
const leer = (rel: string) => fs.readFileSync(path.join(SRC, rel), "utf8");

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("interruptor y números", () => {
  it("prendido, espera hasta 60 s, lista de a 12", () => {
    expect(CATALOGO_VIVO_ESPERA_2026_12).toBe(true);
    expect(ESPERA_CATALOGO_VIVO_MS).toBe(60_000);
    expect(PAGINAS_VIVO_A_LA_VEZ).toBe(12);
  });
});

describe("la ruta espera y contesta «listo»", () => {
  const ruta = leer("app/api/catalogo/[marca]/public/refrescar/route.ts");
  it("espera la tarea con tope y no la manda a segundo plano si terminó", () => {
    expect(ruta).toMatch(/if \(tarea && CATALOGO_VIVO_ESPERA_2026_12\)/);
    expect(ruta).toContain("ESPERA_CATALOGO_VIVO_MS");
    expect(ruta).toMatch(/: "listo"/);
  });
  it("pasado el tope, sigue en segundo plano (nunca se corta a medias)", () => {
    expect(ruta).toMatch(/if \(!termino\) \{[\s\S]{0,200}entregarAWaitUntil\(p\)/);
  });
  it("la lista general usa las 12 páginas a la vez; /stock sigue de a 8", () => {
    const io = leer("lib/catalogo/catalogo-vivo-io.ts");
    expect(io).toContain("concurrencia: PAGINAS_VIVO_A_LA_VEZ");
    expect(io).toContain("const CONCURRENCIA = 8;");
  });
});

describe("Calvin y Reebok por el reporte de inventario (4-dic-2026)", () => {
  const io = leer("lib/catalogo/catalogo-vivo-io.ts");
  it("prendido: Calvin con sus marcas 8 y 69, Reebok entero", async () => {
    const ui = await import("@/lib/ui/disponibilidad-2026-12");
    expect(ui.DISPONIBILIDAD_POR_REPORTE_2026_12).toBe(true);
    expect(ui.MARCAS_POR_REPORTE).toEqual({ calvin: [8, 69], reebok: [] });
  });
  it("lo que falta en el reporte va por /stock; si el reporte falla, el camino de antes", () => {
    const fn = io.slice(io.indexOf("async function leerPorReporte"), io.indexOf("/** Por artículo:"));
    expect(fn).toContain("fetchExistenciaInventario(sesion, { marcas })");
    expect(fn).toContain("cerrarSesionWeb(sesion)");
    expect(fn).toMatch(/leerPorStock\(client, empresaKey, resto/);
    expect(io).toMatch(/leerPorReporte\([^)]*\)\.catch\([\s\S]{0,400}leerPorLista[\s\S]{0,120}leerPorStock/);
  });
  it("el reporte manda el filtro de marcas como arreglo JSON (vacío = entero)", () => {
    expect(leer("lib/switch-api/web-client.ts")).toContain("marcas: JSON.stringify((opts.marcas ?? []).map(String))");
  });
});

describe("la pantalla relee en el acto", () => {
  it("«listo» → recarga una vez, sin sondear, y queda sin «Actualizando…»", async () => {
    vi.useFakeTimers();
    const f = vi.fn(async () =>
      new Response(JSON.stringify({ estado: "listo", lastSync: "2026-12-04T09:00:00Z", ms: 4200 }), { status: 200 }),
    );
    vi.stubGlobal("fetch", f);
    const recargar = vi.fn();
    const h = renderHook(() => useCatalogoVivo("/api/catalogo/calvin", recargar));
    await act(async () => { await vi.advanceTimersByTimeAsync(5_000); });
    expect(recargar).toHaveBeenCalledTimes(1);
    expect(f).toHaveBeenCalledTimes(1);
    expect(h.result.current.estado).toBeNull();
    expect(h.result.current.lastSync).toBe("2026-12-04T09:00:00Z");
  });
  it("mientras la ruta espera, ya dice «actualizando»", async () => {
    vi.useFakeTimers();
    let contestar: (r: Response) => void = () => {};
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((r) => { contestar = r; })));
    const h = renderHook(() => useCatalogoVivo("/api/catalogo/reebok", () => {}));
    await act(async () => { await vi.advanceTimersByTimeAsync(400); });
    expect(h.result.current.estado).toBe("actualizando");
    await act(async () => {
      contestar(new Response(JSON.stringify({ estado: "listo", lastSync: "2026-12-04T09:00:00Z" }), { status: 200 }));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(h.result.current.estado).toBeNull();
  });
});
