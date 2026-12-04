// ─────────────────────────────────────────────────────────────────────────────
// 🔴 SE NOTA QUE SE ACTUALIZA (4-dic-2026, `CATALOGO_VIVO_SE_NOTA_2026_12`, Daniel: «a»)
//
// Al abrir un catálogo (4 marcas, público e interno): «Actualizando…» con una
// barra fina mientras corre; nada se bloquea; al terminar la disponibilidad
// cambia en su lugar (relectura en silencio); a los 90 s o si el servidor dice
// que falló: «No se pudo actualizar · Reintentar».
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, renderHook, cleanup, act } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import LineaDeFrescura, { TEXTO_FALLO } from "@/components/shared/LineaDeFrescura";
import { useCatalogoVivo } from "@/components/catalogo/useCatalogoVivo";
import { decidir } from "@/lib/catalogo/catalogo-vivo";
import {
  CATALOGO_VIVO_SE_NOTA_2026_12,
  SONDEO_CATALOGO_VIVO_MS,
  TOPE_CATALOGO_VIVO_MS,
} from "@/lib/ui/disponibilidad-2026-12";
import { TEXTO_ACTUALIZANDO } from "@/lib/ui/actualizar-ahora";

const SRC = path.join(__dirname, "..", "..");
const leer = (rel: string) => fs.readFileSync(path.join(SRC, rel), "utf8");

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** fetch que contesta en orden las respuestas dadas (la última se repite). */
function respuestas(...rs: { estado: string; lastSync: string | null }[]) {
  let i = 0;
  const f = vi.fn(async () => new Response(JSON.stringify(rs[Math.min(i++, rs.length - 1)]), { status: 200 }));
  vi.stubGlobal("fetch", f);
  return f;
}

describe("interruptor y tope", () => {
  it("prendido, tope de 90 s, se pregunta cada 1 s", () => {
    expect(CATALOGO_VIVO_SE_NOTA_2026_12).toBe(true);
    expect(TOPE_CATALOGO_VIVO_MS).toBe(90_000);
    expect(SONDEO_CATALOGO_VIVO_MS).toBe(1_000);
  });
});

describe("la línea", () => {
  it("mientras corre: «Actualizando…» y la barra fina", () => {
    const r = render(<LineaDeFrescura actualizado="2026-12-04T02:27:00Z" forma="celular" conHace cargando />);
    expect(r.container.textContent).toContain(TEXTO_ACTUALIZANDO);
    expect(r.container.querySelector("[data-barra-actualizando]")).not.toBeNull();
  });
  it("la barra se MUEVE: una franja que corre en bucle; quieta y llena con «reducir movimiento»", () => {
    const r = render(<LineaDeFrescura actualizado="2026-12-04T02:27:00Z" forma="celular" conHace cargando />);
    expect(r.container.querySelector("[data-barra-actualizando] .fg-barra-corre")).not.toBeNull();
    const css = leer("app/globals.css");
    expect(css).toMatch(/@keyframes fg-barra-corre\s*\{[^}]*translateX\(-100%\)[\s\S]*?translateX\(300%\)/);
    expect(css).toMatch(/\.fg-barra-corre\s*\{\s*animation: fg-barra-corre [^;]*infinite;/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.fg-barra-corre\s*\{\s*animation: none !important;/);
  });
  it("sin correr: ni barra ni «Actualizando…»", () => {
    const r = render(<LineaDeFrescura actualizado="2026-12-04T02:27:00Z" forma="celular" conHace />);
    expect(r.container.querySelector("[data-barra-actualizando]")).toBeNull();
  });
  it("la falla: «No se pudo actualizar · Reintentar», tocable", () => {
    const r = render(<LineaDeFrescura actualizado={null} forma="celular" conHace fallo onActualizar={() => {}} />);
    expect(r.getByRole("button").textContent).toContain(`${TEXTO_FALLO} · Reintentar`);
  });
});

describe("el gancho", () => {
  it("en curso → «actualizando»; al cambiar la hora relee en silencio y se quita", async () => {
    vi.useFakeTimers();
    respuestas(
      { estado: "en_curso", lastSync: "2026-12-04T02:27:00Z" },
      { estado: "en_curso", lastSync: "2026-12-04T02:27:00Z" },
      { estado: "reciente", lastSync: "2026-12-04T03:10:00Z" },
    );
    const recargar = vi.fn();
    const h = renderHook(() => useCatalogoVivo("/api/catalogo/reebok", recargar));
    await act(async () => { await vi.advanceTimersByTimeAsync(0); });
    expect(h.result.current.estado).toBe("actualizando");
    await act(async () => { await vi.advanceTimersByTimeAsync(SONDEO_CATALOGO_VIVO_MS * 2); });
    expect(recargar).toHaveBeenCalledTimes(1);
    expect(h.result.current.estado).toBeNull();
    expect(h.result.current.lastSync).toBe("2026-12-04T03:10:00Z");
  });
  it("si nunca termina: «fallo» a los 90 s, nunca girando para siempre", async () => {
    vi.useFakeTimers();
    respuestas({ estado: "en_curso", lastSync: "2026-12-04T02:27:00Z" });
    const h = renderHook(() => useCatalogoVivo("/api/catalogo/tommy", () => {}));
    await act(async () => { await vi.advanceTimersByTimeAsync(TOPE_CATALOGO_VIVO_MS - SONDEO_CATALOGO_VIVO_MS); });
    expect(h.result.current.estado).toBe("actualizando");
    await act(async () => { await vi.advanceTimersByTimeAsync(SONDEO_CATALOGO_VIVO_MS * 2); });
    expect(h.result.current.estado).toBe("fallo");
  });
  it("el servidor dice que falló → «fallo»; «Reintentar» vuelve a preguntar", async () => {
    vi.useFakeTimers();
    const f = respuestas(
      { estado: "en_curso", lastSync: null },
      { estado: "fallo", lastSync: null },
      { estado: "en_curso", lastSync: null },
    );
    const h = renderHook(() => useCatalogoVivo("/api/catalogo/calvin", () => {}));
    await act(async () => { await vi.advanceTimersByTimeAsync(SONDEO_CATALOGO_VIVO_MS); });
    expect(h.result.current.estado).toBe("fallo");
    const antes = f.mock.calls.length;
    await act(async () => { h.result.current.reintentar(); await vi.advanceTimersByTimeAsync(0); });
    expect(f.mock.calls.length).toBeGreaterThan(antes);
    expect(h.result.current.estado).toBe("actualizando");
  });
});

describe("el servidor", () => {
  const T = Date.parse("2026-12-04T03:00:00Z");
  const hace = (min: number) => new Date(T - min * 60_000).toISOString();
  it("un intento que falló no frena ni queda «en curso»", () => {
    const base = { syncCompleto: hace(60), syncCompletoCorriendo: false, ok: hace(60) };
    expect(decidir({ ...base, intento: hace(0.5) }, { pausa: false, ahora: T })).toBe("en_curso");
    expect(decidir({ ...base, intento: hace(0.5), fallo: hace(0.2) }, { pausa: false, ahora: T })).toBe("disparar");
  });
  it("la falla queda marcada y el sondeo la dice", () => {
    const io = leer("lib/catalogo/catalogo-vivo-io.ts");
    expect(io).toContain("recordCronHeartbeat(marcaFallo(marca))");
    expect(io).toContain('estado: fallo ? "fallo" : quieto');
  });
});

describe("nada se bloquea y no se recarga la página", () => {
  it("las dos páginas releen en silencio y pasan el estado a la línea", () => {
    const pub = leer("components/catalogo/CatalogoPublicoPage.tsx");
    const ven = leer("components/catalogo/CatalogoVendedorPage.tsx");
    expect(pub).toContain('cargando={estadoVivo === "actualizando"}');
    expect(pub).toMatch(/useCatalogoVivo\(theme\.api, \(\) => \{\s*fetch\(/);
    expect(ven).toContain("useCatalogoVivo(theme.api, () => { void loadProducts(true); })");
    expect(ven.match(/vivoEstado=\{estadoVivo\}/g)?.length).toBeGreaterThanOrEqual(5);
    expect(leer("components/catalogo/useCatalogoVivo.ts")).not.toMatch(/location\.reload|setLoading/);
  });
});
