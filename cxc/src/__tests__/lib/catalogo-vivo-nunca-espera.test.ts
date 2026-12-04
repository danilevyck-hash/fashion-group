// ─────────────────────────────────────────────────────────────────────────────
// 🔴 EL CATÁLOGO VIVO NUNCA ESPERA A UNA BASE QUE NO CONTESTA (4-dic-2026,
// `TOPE_ESTADO_VIVO_MS`).
//
// 🩸 En vivo, Tommy tardó 65 s, 47,7 s y 116,6 s; la 3.ª dijo «listo» con
// `camino: sync_completo_corriendo` sin que hubiera ningún sync (0 filas
// «running»). Supabase daba 503 tras un checkpoint forzado (10:34:57 UTC) y
// «no se pudo leer» se tomaba como «hay un sync corriendo», sin tope.
// ─────────────────────────────────────────────────────────────────────────────
import { describe, it, expect, vi, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";

const SRC = path.join(__dirname, "..", "..");
const leer = (rel: string) => fs.readFileSync(path.join(SRC, rel), "utf8");
const io = leer("lib/catalogo/catalogo-vivo-io.ts");

// La base «se cuelga»: ninguna consulta contesta nunca.
const colgada = () => {
  const q: Record<string, unknown> = {};
  for (const m of ["select", "in", "eq", "gte", "order", "limit", "upsert", "insert", "update"]) q[m] = () => q;
  q.maybeSingle = () => new Promise(() => {});
  q.then = (_ok: unknown, _mal: unknown) => new Promise(() => {});
  return q;
};
vi.mock("@/lib/supabase-server", () => ({ supabaseServer: { from: () => colgada() } }));
vi.mock("@/lib/switch-api/pausa-io", () => ({ leerPausaSwitch: () => new Promise(() => {}) }));
vi.mock("@/lib/cron-telemetry", () => ({ recordCronHeartbeat: () => new Promise(() => {}) }));

afterEach(() => vi.useRealTimers());

describe("la base no contesta", () => {
  it("tope de 4 s", async () => {
    const ui = await import("@/lib/ui/disponibilidad-2026-12");
    expect(ui.TOPE_ESTADO_VIVO_MS).toBe(4_000);
  });

  it("abrir el catálogo contesta «fallo» al tope, sin disparar nada", async () => {
    vi.useFakeTimers();
    const { abrirCatalogoVivo } = await import("@/lib/catalogo/catalogo-vivo-io");
    const p = abrirCatalogoVivo("tommy");
    await vi.advanceTimersByTimeAsync(4_100);
    const r = await p;
    expect(r.respuesta.estado).toBe("fallo");
    expect(r.tarea).toBeNull();
  });

  it("leer el estado falla a tiempo y NO dice «sync corriendo»", async () => {
    vi.useFakeTimers();
    const { leerEstadoVivo } = await import("@/lib/catalogo/catalogo-vivo-io");
    const p = leerEstadoVivo("tommy");
    await vi.advanceTimersByTimeAsync(4_100);
    const e = await p;
    expect(e.lecturaFallida).toBe(true);
    expect(e.syncCompletoCorriendo).toBe(false);
  });
});

describe("las reglas, en el código", () => {
  it("un error de lectura ya no cuenta como sync corriendo", () => {
    expect(io).not.toMatch(/syncCompletoCorriendo: !!corriendo\.error/);
    expect(io).toContain("syncCompletoCorriendo: tipos.includes(cfg.syncType)");
  });
  it("la marca del intento también tiene tope; sin ella no se dispara", () => {
    expect(io).toMatch(/conTopeVivo\(recordCronHeartbeat\(marcaIntento\(marca\)\)\)[\s\S]{0,200}estado: "fallo"/);
  });
  it("ceder el paso a un sync completo no se anuncia como «listo»", () => {
    expect(leer("app/api/catalogo/[marca]/public/refrescar/route.ts")).toMatch(
      /fases\?\.camino === "sync_completo_corriendo"[\s\S]{0,40}"en_curso"/,
    );
  });
});
