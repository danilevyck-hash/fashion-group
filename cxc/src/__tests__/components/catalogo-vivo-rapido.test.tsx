// ─────────────────────────────────────────────────────────────────────────────
// 🔴 EL CATÁLOGO VIVO, MÁS RÁPIDO (4-dic-2026, `CATALOGO_VIVO_ESPERA_2026_12`)
//
// Medido en producción (latidos `catalogo-vivo*`): Reebok 22,6 s y Calvin
// 41,4 s en segundo plano, + hasta 3 s de sondeo. Candados:
//   (1) `/refrescar` ESPERA a que termine (tope 60 s) y contesta «listo»;
//   (2) con «listo», la pantalla relee en el acto (sin un solo sondeo);
//   (3) la lista general va de a PAGINAS_VIVO_A_LA_VEZ (40 desde el 4-dic);
//       `/stock` sigue de a 8.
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
  it("prendido, espera hasta 60 s, lista de a 40 (una ronda para Reebok)", () => {
    expect(CATALOGO_VIVO_ESPERA_2026_12).toBe(true);
    expect(ESPERA_CATALOGO_VIVO_MS).toBe(60_000);
    expect(PAGINAS_VIVO_A_LA_VEZ).toBe(40);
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
  it("la lista general usa PAGINAS_VIVO_A_LA_VEZ; /stock sigue de a 8", () => {
    const io = leer("lib/catalogo/catalogo-vivo-io.ts");
    expect(io).toContain("concurrencia: PAGINAS_VIVO_A_LA_VEZ");
    expect(io).toContain("const CONCURRENCIA = 8;");
  });
});

describe("Calvin por el reporte de inventario; Reebok vuelve a la lista (4-dic-2026)", () => {
  const io = leer("lib/catalogo/catalogo-vivo-io.ts");
  it("prendido solo para Calvin (marcas 8 y 69): Reebok en vivo tardó más por el reporte", async () => {
    const ui = await import("@/lib/ui/disponibilidad-2026-12");
    expect(ui.DISPONIBILIDAD_POR_REPORTE_2026_12).toBe(true);
    expect(ui.MARCAS_POR_REPORTE).toEqual({ calvin: [8, 69] });
    expect(ui.MARCAS_POR_LISTA).toContain("reebok");
  });
  it("lo que falta en el reporte va por /stock; si el reporte falla, el camino de antes", () => {
    const fn = io.slice(io.indexOf("async function leerPorReporte"), io.indexOf("/** Por artículo:"));
    expect(fn).toContain("leerReporteConSesion(empresaKey, marcas, f)");
    expect(io).toContain("fetchExistenciaInventario(sesion, { marcas, pasos: f })");
    expect(fn).toMatch(/leerPorStock\(client, empresaKey, resto/);
    expect(io).toMatch(/leerPorReporte\([^)]*\)\.catch\([\s\S]{0,400}return porListaOStock\(\)/);
    const pl = io.slice(io.indexOf("const porListaOStock"), io.indexOf("let leido;"));
    expect(pl).toContain("leerPorLista(");
    expect(pl).toContain("leerPorStock(");
  });
  it("el reporte manda el filtro de marcas como arreglo JSON (vacío = entero)", () => {
    expect(leer("lib/switch-api/web-client.ts")).toContain("marcas: JSON.stringify((opts.marcas ?? []).map(String))");
  });
});

describe("las fases se miden y se guardan (4-dic-2026)", () => {
  const io = leer("lib/catalogo/catalogo-vivo-io.ts");
  it("cada paso con su tiempo, y la respuesta las trae", () => {
    for (const paso of ["estado", "productos", "login_panel", "reporte", "cerrar_panel", "lista", "stock", "escritura", "logout"]) {
      expect(io).toContain(`medir(f, "${paso}"`);
    }
    expect(leer("app/api/catalogo/[marca]/public/refrescar/route.ts")).toMatch(/ms: Date\.now\(\) - t0,[\s\S]{0,120}fases,/);
  });
  it("una fila terminada en switch_sync_log (catalogo_vivo) por corrida, que nunca lanza", async () => {
    expect(io).toMatch(/finally \{[\s\S]{0,300}guardarFases\(/);
    expect(io).toMatch(/sync_type: tipo[\s\S]{0,400}skip_details: \[\{ campo: "fases"/);
    const { SYNC_LOG_TYPES } = await import("@/lib/switch-api/sync-log-tipos");
    expect(SYNC_LOG_TYPES).toContain("catalogo_vivo");
  });
  it("Ventas no toma una fila del catálogo vivo como carga nueva", () => {
    expect(leer("lib/ventas/guardado-hasta-carga.ts")).toContain('.neq("sync_type", "catalogo_vivo")');
  });
});

describe("entrar al panel más rápido y reutilizar la sesión (4-dic-2026)", () => {
  const io = leer("lib/catalogo/catalogo-vivo-io.ts");
  const web = leer("lib/switch-api/web-client.ts");
  it("prendido: login de 2 pedidos y sesión viva 4 min", async () => {
    const ui = await import("@/lib/ui/disponibilidad-2026-12");
    expect(ui.LOGIN_PANEL_RAPIDO_2026_12).toBe(true);
    expect(ui.SESION_PANEL_VIVA_MS).toBe(4 * 60_000);
  });
  it("el login rápido no sigue la redirección ni verifica, y rechaza volver al login", () => {
    expect(web).toContain("followRedirects: opts.rapido ? 0 : 4");
    expect(web).toMatch(/if \(opts\.rapido\) \{[\s\S]{0,400}users\\\/\(login\|opensession\)[\s\S]{0,300}return \{ empresaKey/);
  });
  it("una sesión guardada que falla se olvida y se entra UNA vez más", () => {
    const fn = io.slice(io.indexOf("async function leerReporteConSesion"), io.indexOf("/** Por artículo:"));
    expect(fn).toMatch(/catch \(e\) \{[\s\S]{0,200}sesionesPanel\.delete\(empresaKey\)/);
    expect(fn).toContain("loginSwitchWeb(empresaKey, { pasos: f, rapido: LOGIN_PANEL_RAPIDO_2026_12 })");
    expect(fn).toMatch(/if \(!guardar\) await medir\(f, "cerrar_panel"/);
  });
  it("salir del API va en segundo plano cuando se puede", () => {
    expect(io).toMatch(/if \(!entregarAWaitUntil\(salir\)\) await medir\(f, "logout"/);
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
