/* ─────────────────────────────────────────────────────────────────────────────
 * «+ AGREGAR DÍA» EN EL REPORTE (3-dic-2026) — el candado
 *
 * Daniel, al mockup «agregar día»: «a». Caso real: Domingo Henríquez (32,
 * Boston) trabajó el dom 15-nov-2026 sin marcar y el día no tenía fila.
 *
 * 1. 🔴 Se ofrecen SOLO fechas del período sin fila, ya pasadas.
 * 2. 🔴 Exactamente 4 horas, en orden.
 * 3. 🔴 La ruta del día escribe 4 «Marcación agregada» (sin marcación del
 *    reloj), rechaza un día futuro, uno que ya tiene marcas y menos de 4.
 * 4. 🔴 El día agregado entra al motor y a Aprobaciones como DOMINGO trabajado.
 * ─────────────────────────────────────────────────────────────────────────── */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REGLAS_DEFAULT } from "@/lib/asistencia/config";
import { clasificarDia } from "@/lib/asistencia/planilla";
import { armarReporte } from "@/lib/asistencia/reporte";
import { diasConExtra } from "@/lib/asistencia/aprobaciones";
import { aplicarCorrecciones, type Correccion } from "@/lib/asistencia/correcciones";
import {
  AGREGAR_DIA_2026_12, cambiosDelDiaAgregado, diasQueSePuedenAgregar, validarDiaAgregado,
} from "@/lib/ui/asistencia-agregar-dia-2026-12";

const DOM_15 = "2026-11-15";
const HORAS = ["08:00", "12:00", "12:30", "17:00"];

describe("🔴 qué fechas se ofrecen", () => {
  it("está prendido", () => expect(AGREGAR_DIA_2026_12).toBe(true));

  it("solo las del período que no se ven (11 al 25-nov: sáb 14 · dom 15 · sáb 21)", () => {
    const visibles = ["11", "12", "13", "16", "17", "18", "19", "20", "22", "23", "24", "25"]
      .map((d) => ({ fecha: `2026-11-${d}` }));
    expect(diasQueSePuedenAgregar("2026-11-11", "2026-11-25", "2026-12-03", visibles))
      .toEqual(["2026-11-14", "2026-11-15", "2026-11-21"]);
  });

  it("nunca hoy ni el futuro", () => {
    expect(diasQueSePuedenAgregar("2026-11-11", "2026-11-25", "2026-11-15", []))
      .toEqual(["2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14"]);
  });

  it("nada antes del ingreso (un día visible fuera de vigencia corta)", () => {
    const dias = [{ fecha: "2026-11-13", fueraDeVigencia: true }, { fecha: "2026-11-16" }];
    expect(diasQueSePuedenAgregar("2026-11-13", "2026-11-16", "2026-12-03", dias))
      .toEqual(["2026-11-14", "2026-11-15"]);
  });
});

describe("🔴 exactamente 4 horas, en orden", () => {
  it("vale con 4 en orden", () => {
    expect(validarDiaAgregado(DOM_15, HORAS, "2026-12-03"))
      .toEqual({ ok: true, fecha: DOM_15, horas: ["08:00:00", "12:00:00", "12:30:00", "17:00:00"] });
  });
  it("no con 3, ni desordenadas, ni futuro", () => {
    expect(validarDiaAgregado(DOM_15, HORAS.slice(0, 3), "2026-12-03").ok).toBe(false);
    expect(validarDiaAgregado(DOM_15, ["08:00", "12:30", "12:00", "17:00"], "2026-12-03").ok).toBe(false);
    expect(validarDiaAgregado(DOM_15, HORAS, DOM_15).ok).toBe(false);
  });
});

describe("🔴 el día agregado entra a Aprobaciones como domingo trabajado", () => {
  it("4 agregadas el dom 15 → fila en el Reporte, domingoMin y tipo «domingo»", () => {
    const correcciones: Correccion[] = HORAS.map((h, i) => ({
      id: `c${i}`, marcacionId: null, empleadoCodigo: "32", fecha: DOM_15, hora: `${h}:00`,
      motivo: "—", creadaPor: "Contabilidad", creadaEn: "2026-12-03T10:00:00-05:00",
    }) as unknown as Correccion);
    const { marcaciones } = aplicarCorrecciones([], correcciones);
    const rep = armarReporte({
      marcaciones,
      horarios: [{ empleado_codigo: "32", entrada: "08:00", salida: "17:00", almuerzo_minutos: 30 }],
      justificaciones: [], feriados: new Map(),
      desde: "2026-11-13", hasta: "2026-11-16", reglas: REGLAS_DEFAULT, diaEnCurso: "2026-12-03",
    });
    const p = rep.find((x) => x.codigo === "32")!;
    const dia = p.dias.find((d) => d.fecha === DOM_15)!;
    expect(dia).toBeTruthy();
    expect(clasificarDia(dia, REGLAS_DEFAULT).domingoMin).toBeGreaterThan(0);
    const aprob = diasConExtra(p, REGLAS_DEFAULT).find((d) => d.fecha === DOM_15)!;
    expect(aprob.tipo).toBe("domingo");
    expect(aprob.domFerMin).toBeGreaterThan(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// LA RUTA: la MISMA del día, con `agregarDia`
// ─────────────────────────────────────────────────────────────────────────────

const escrituras: unknown[] = [];
let yaTiene: unknown[] = [];

vi.mock("@/lib/asistencia/guard", async () => {
  const real = await vi.importActual<typeof import("@/lib/asistencia/guard")>("@/lib/asistencia/guard");
  return { ...real, requireAsistencia: () => ({ role: "admin", userName: "Contabilidad" }) };
});
vi.mock("@/lib/asistencia/alcance-boston-server", () => ({ rechazarFueraDeAlcance: async () => null }));
vi.mock("@/lib/asistencia/entrada-autorizada-server", () => ({
  leerEntradaVivaDelDia: async () => ({ entrada: null, faltaMigracion: false }),
  crearEntradaAutorizada: async () => ({ ok: true as const }),
  anularEntradaAutorizada: async () => ({ ok: true as const }),
}));
vi.mock("@/lib/asistencia/quien-marco-server", () => ({ leerMarcasEfectivas: async () => yaTiene }));
vi.mock("@/lib/asistencia/correcciones-server", () => ({
  leerMarcacion: async () => null,
  crearCorreccion: async (c: unknown) => { escrituras.push(c); return { ok: true as const, id: "c" }; },
  anularCorreccion: async () => ({ ok: true as const }),
}));

async function post(body: unknown) {
  const { POST } = await import("@/app/api/asistencia/correcciones/dia/route");
  const req = { json: async () => body, nextUrl: { searchParams: new URLSearchParams() } } as unknown as Parameters<typeof POST>[0];
  const res = await POST(req);
  return res.status;
}
const cuerpo = (horas: string[], fecha = DOM_15) =>
  ({ codigo: "32", fecha, agregarDia: true, cambios: cambiosDelDiaAgregado(horas) });

describe("🔴 la ruta escribe 4 «Marcación agregada»", () => {
  beforeEach(() => { escrituras.length = 0; yaTiene = []; });

  it("4 horas → 4 correcciones sin marcación del reloj, con firma y sin motivo", async () => {
    expect(await post(cuerpo(HORAS))).toBe(200);
    expect(escrituras).toEqual(HORAS.map((h) => ({
      marcacionId: null, empleadoCodigo: "32", fecha: DOM_15, hora: `${h}:00`, motivo: "—", creadaPor: "Contabilidad",
    })));
  });
  it("3 horas → 400 sin escribir", async () => {
    expect(await post(cuerpo(HORAS.slice(0, 3)))).toBe(400);
    expect(escrituras).toEqual([]);
  });
  it("un día futuro → 400 sin escribir", async () => {
    expect(await post(cuerpo(HORAS, "2099-01-04"))).toBe(400);
    expect(escrituras).toEqual([]);
  });
  it("un día que ya tiene marcas → 409 sin escribir", async () => {
    yaTiene = [{ empleado_codigo: "32", ocurrio_en: "2026-11-15T08:00:00-05:00" }];
    expect(await post(cuerpo(HORAS))).toBe(409);
    expect(escrituras).toEqual([]);
  });
});

describe("🔴 la pantalla lo dibuja y usa la MISMA puerta", () => {
  it("ReporteTab monta «+ Agregar día» y manda agregarDia a la ruta del día", () => {
    const src = readFileSync(join(__dirname, "..", "..", "app", "asistencia", "ReporteTab.tsx"), "utf8");
    expect(src).toMatch(/<AgregarDia\s/);
    expect(src).toMatch(/agregarDia: true/);
    expect(src).toContain('"/api/asistencia/correcciones/dia"');
  });
});
