// 🔴 Candado de «Boston solo de noche» (1-dic-2026, Daniel: «Quiero que se use
// solo de 6 pm a 8 am. Al hacer refresh, que sean de todas las empresas menos
// Boston.»). Falla si una llamada a Switch de Boston pasa de día, si «Actualizar»
// vuelve a ofrecer Boston o si un cron de día la reclama.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { readFileSync } from "fs";
import path from "path";

vi.mock("@/lib/supabase-server", () => ({ supabaseServer: {} }));

import {
  BOSTON_SOLO_DE_NOCHE_2026_12,
  BostonFueraDeHorarioError,
  entraASwitchAhora,
  empresasQueEntranAhora,
  sinBostonParaPersonas,
} from "@/lib/switch-api/boston-horario";
import { esErrorDePausa } from "@/lib/switch-api/pausa";
import { _fijarPausaParaPruebas } from "@/lib/switch-api/pausa-io";
import { createSwitchClient } from "@/lib/switch-api/client";
import { loginSwitchWeb } from "@/lib/switch-api/web-client";
import { moduloConfig } from "@/lib/switch-api/sync-now";
import { SYNC_NOW_FACTURAS_OPCIONES, SYNC_NOW_RECIBOS_OPCIONES, SYNC_NOW_VENTAS_SECUENCIA } from "@/components/shared/syncNowOpciones";
import { corridasPorDiaDelPar } from "@/lib/cron-telemetry";

const SRC = path.resolve(__dirname, "../..");
const leer = (rel: string) => readFileSync(path.join(SRC, rel), "utf8");
const B = "confecciones_boston";
// Hora de Panamá (UTC−5) → instante.
const pa = (h: number, m = 0) => Date.UTC(2026, 11, 1, h + 5, m);

describe("A. la ventana: de 6:00 p. m. a 8:00 a. m. de Panamá", () => {
  it("el interruptor está prendido", () => expect(BOSTON_SOLO_DE_NOCHE_2026_12).toBe(true));

  it("de noche entra; de día no", () => {
    for (const h of [18, 19, 23, 0, 1, 3, 7]) expect(entraASwitchAhora(B, pa(h, 0))).toBe(true);
    expect(entraASwitchAhora(B, pa(7, 59))).toBe(true);
    expect(entraASwitchAhora(B, pa(8, 0))).toBe(false);
    for (const h of [8, 9, 12, 15, 17]) expect(entraASwitchAhora(B, pa(h, 30))).toBe(false);
    expect(entraASwitchAhora(B, pa(17, 59))).toBe(false);
    expect(entraASwitchAhora("CONFECCIONES_BOSTON", pa(10))).toBe(false);
  });

  it("las demás empresas no tienen horario", () => {
    for (const e of ["vistana", "american_classic", "joystep"]) expect(entraASwitchAhora(e, pa(10))).toBe(true);
    expect(empresasQueEntranAhora(["american_classic", B], pa(10))).toEqual(["american_classic"]);
    expect(empresasQueEntranAhora(["american_classic", B], pa(1, 30))).toEqual(["american_classic", B]);
  });

  it("el freno no es una avería: las alertas lo tratan como la pausa", () => {
    expect(esErrorDePausa(new BostonFueraDeHorarioError())).toBe(true);
    expect(esErrorDePausa(new BostonFueraDeHorarioError().message)).toBe(true);
  });
});

describe("B. de día, nada sale a la red hacia Boston", () => {
  const fetchOriginal = globalThis.fetch;
  const fetchFalso = vi.fn(async () => new Response("{}", { status: 200 }));
  beforeEach(() => {
    vi.useFakeTimers({ now: pa(10), toFake: ["Date"] });
    _fijarPausaParaPruebas(null);
    globalThis.fetch = fetchFalso as unknown as typeof fetch;
    fetchFalso.mockClear();
    for (const k of ["API_URL", "API_USER", "API_PASSWORD", "WEB_USER", "WEB_PASSWORD"])
      process.env[`SWITCH_CONFECCIONES_BOSTON_${k}`] = "x";
    process.env.SWITCH_CONFECCIONES_BOSTON_API_URL = "https://boston.ejemplo.invalid";
  });
  afterEach(() => {
    vi.useRealTimers();
    _fijarPausaParaPruebas(undefined);
    globalThis.fetch = fetchOriginal;
  });

  it("API con token: ni el login", async () => {
    await expect(createSwitchClient(B).listSucursales()).rejects.toBeInstanceOf(BostonFueraDeHorarioError);
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it("panel web: no se abre", async () => {
    await expect(loginSwitchWeb(B)).rejects.toBeInstanceOf(BostonFueraDeHorarioError);
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it("de noche sí pasa", async () => {
    vi.setSystemTime(pa(19));
    await createSwitchClient(B).listSucursales().catch(() => undefined);
    expect(fetchFalso).toHaveBeenCalled();
  });
});

describe("C. las puertas llaman al freno antes de su fetch", () => {
  it("rawCall · webFetch · createSwitchSyncLog", () => {
    const cuerpo = (txt: string, fn: string) => txt.slice(txt.indexOf(`function ${fn}(`)).split("\n}\n")[0];
    const raw = cuerpo(leer("lib/switch-api/client.ts"), "rawCall");
    expect(raw.indexOf("frenoHorarioBoston(")).toBeGreaterThan(-1);
    expect(raw.indexOf("frenoHorarioBoston(")).toBeLessThan(raw.indexOf("fetch("));
    const web = cuerpo(leer("lib/switch-api/web-client.ts"), "webFetch");
    expect(web.indexOf("frenoHorarioBoston(")).toBeGreaterThan(-1);
    expect(web.indexOf("frenoHorarioBoston(")).toBeLessThan(web.indexOf("fetch("));
    const log = cuerpo(leer("lib/switch-api/sync-log.ts"), "createSwitchSyncLog");
    expect(log.indexOf("frenoHorarioBoston(")).toBeLessThan(log.indexOf(".insert("));
  });

  it("los crons que tocan Boston la saltan de día (sin fila ni heartbeat)", () => {
    for (const rel of [
      "app/api/cron/switch-sync/route.ts",
      "app/api/cron/sync-recibos/route.ts",
      "app/api/cron/switch-articulos/route.ts",
      "app/api/cron/switch-reconciliacion/route.ts",
      "app/api/cron/boston-cartera/route.ts",
      "app/api/cron/sync-clientes-boston/route.ts",
      "lib/switch-api/sync-recibos.ts",
    ])
      expect(leer(rel), rel).toMatch(/empresasQueEntranAhora|entraASwitchAhora/);
  });
});

describe("D. «Actualizar» nunca toca Boston", () => {
  it("ni el menú ni la secuencia de Ventas la ofrecen", () => {
    for (const lista of [SYNC_NOW_FACTURAS_OPCIONES, SYNC_NOW_RECIBOS_OPCIONES, SYNC_NOW_VENTAS_SECUENCIA])
      expect(lista.map((o) => o.empresa)).not.toContain(B);
    expect(sinBostonParaPersonas(["vistana", B])).toEqual(["vistana"]);
  });

  it("el servidor tampoco la acepta", () => {
    for (const m of ["facturas", "recibos", "estadocuenta", "proveedores", "pedidos"] as const)
      expect(moduloConfig(m).empresas ?? []).not.toContain(B);
    expect(leer("app/api/admin/sync-now/route.ts")).toMatch(/sinBostonParaPersonas\(\[body\.empresa\]\)/);
  });
});

describe("E. la regla 2 cuenta solo las corridas de noche de Boston", () => {
  it("facturas de Boston: las de la noche, no las 14 del día", () => {
    expect(corridasPorDiaDelPar(B, "facturas")).toBeLessThan(5);
    expect(corridasPorDiaDelPar("vistana", "facturas")).toBeGreaterThanOrEqual(5);
  });
});
