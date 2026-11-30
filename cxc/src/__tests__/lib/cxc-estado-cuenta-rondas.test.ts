// 🔴 Candado del 30-nov-2026: el lunes no salió ningún estado de cuenta (93 en
// error). «Pendientes» del panel va por RONDAS y pedíamos una sola; «Imprimir»
// devolvía su página de excepción con status 200 y el error decía «status 200»;
// y el cron anotó su latido como sano. Ver docs/postmortems/boston-cxc.md.
import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("@/lib/supabase-server", () => ({ supabaseServer: { from: vi.fn() } }));
vi.mock("@/lib/switch-api/pausa-io", () => ({ frenoDePausaSwitch: vi.fn(async () => {}) }));

import { leerEstadoCuentaParaImprimir, mensajeDeExcepcionSwitch, type WebSession } from "@/lib/switch-api/web-client";
import { latidoDeLaCorrida } from "@/lib/cxc/estado-cuenta-automatico";

const FICHA = '<html><head><meta name="csrf-token" content="tok123"></head></html>';
const PAPEL = "<html><title>ESTADO DE CUENTA X</title><body>Total General 95.66</body></html>";
const EXCEPCION = `<!DOCTYPE html><html><head><title>Exception - SWITCH SOFT</title></head><body>
  <div class="messageException">Undefined index: elements (View: /var/www/html/activeshoes/resources/views/clientes/estadodecuentahtml.blade.php)</div>
  <div class="messageException">186</div></body></html>`;

const sesion = (): WebSession => ({ empresaKey: "active_shoes", baseUrl: "https://x.test", cookies: new Map() }) as unknown as WebSession;

/** fetch falso: ficha → N rondas `response:true` → `response:false` → el papel. */
function panel(rondasTrue: number, papel = PAPEL) {
  const keys: string[] = [];
  let ronda = 0;
  const f = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes("/clientes/mostrar/")) return new Response(FICHA, { status: 200 });
    if (url.includes("/clientes/estadodecuenta")) {
      keys.push(new URLSearchParams(String(init?.body)).get("key") ?? "");
      const fin = ronda++ >= rondasTrue;
      const j = fin ? { response: false, recordsTotal: 1, dataComplete: { elements: [{ ccteId: 1 }], saldos: [], saldoTotal: 95.66 } } : { response: true, recordsTotal: 1 };
      return new Response(JSON.stringify(j), { status: 200 });
    }
    if (url.includes("/exportarestadodecuenta/")) return new Response(papel, { status: 200 });
    throw new Error(`url inesperada ${url}`);
  });
  vi.stubGlobal("fetch", f);
  return { keys, f };
}

afterEach(() => vi.unstubAllGlobals());

describe("«Pendientes» se pide por rondas, como el panel", () => {
  it("dos rondas: key 0 y después key 10000; imprime solo al llegar response:false", async () => {
    const { keys, f } = panel(1);
    expect(await leerEstadoCuentaParaImprimir(sesion(), 132)).toContain("Total General");
    expect(keys).toEqual(["0", "10000"]);
    const urls = f.mock.calls.map((c) => String(c[0]));
    expect(urls.findIndex((u) => u.includes("exportarestadodecuenta"))).toBeGreaterThan(urls.lastIndexOf(urls.find((u) => u.includes("/clientes/estadodecuenta"))!));
  });

  it("tres rondas también", async () => {
    const { keys } = panel(2);
    await leerEstadoCuentaParaImprimir(sesion(), 132);
    expect(keys).toEqual(["0", "10000", "20000"]);
  });

  it("si Switch nunca termina, corta con un error claro y no imprime", async () => {
    const { f } = panel(10_000);
    await expect(leerEstadoCuentaParaImprimir(sesion(), 132)).rejects.toThrow(/siguió pidiendo rondas/);
    expect(f.mock.calls.some((c) => String(c[0]).includes("exportarestadodecuenta"))).toBe(false);
  });
});

describe("la página de excepción de Switch se dice con su mensaje", () => {
  it("extrae el mensaje sin la ruta del servidor", () => {
    expect(mensajeDeExcepcionSwitch(EXCEPCION)).toBe("Undefined index: elements");
    expect(mensajeDeExcepcionSwitch(PAPEL)).toBeNull();
  });

  it("«Imprimir» con la excepción (status 200) → el error dice el mensaje de Switch, no «status 200»", async () => {
    panel(1, EXCEPCION);
    const err = await leerEstadoCuentaParaImprimir(sesion(), 132).catch((e: Error) => e);
    expect(String((err as Error).message)).toContain("Switch dio error al imprimir: Undefined index: elements");
    expect(String((err as Error).message)).not.toMatch(/status 200$/);
  });
});

describe("el latido del cron", () => {
  const base = { enviados: 0, pdfs: 0, sinCorreo: [], fallaron: [], yaEnviados: 0, pendientes: 0 };
  const fallo = { nombre: "X", motivo: "m" };
  it("0 enviados y N errores → SIN latido (que suene el vigía)", () => {
    expect(latidoDeLaCorrida({ ...base, fallaron: Array(93).fill(fallo) })).toBe(false);
  });
  it("con algo afuera, o sin fallas, sí hay latido", () => {
    expect(latidoDeLaCorrida({ ...base, enviados: 1, fallaron: [fallo] })).toBe(true);
    expect(latidoDeLaCorrida({ ...base, sinCorreo: [{ nombre: "Y", saldo: 1 }], fallaron: [fallo] })).toBe(true);
    expect(latidoDeLaCorrida({ ...base, yaEnviados: 93 })).toBe(true);
  });
});
