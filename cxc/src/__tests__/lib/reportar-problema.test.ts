// @vitest-environment node
// ─────────────────────────────────────────────────────────────────────────────
// CANDADO — «Reportar un problema» (3-dic-2026, Daniel aprobó el mockup: «a»).
//
//   1. Las reglas puras: módulo por ruta, ruta de la casa, texto obligatorio,
//      hora de Panamá y el mensaje que cabe en el pie de foto de Telegram.
//   2. 🔴 La ruta REAL: quién sale de la SESIÓN (nunca del cuerpo); se guarda
//      ANTES de Telegram y, si Telegram falla, queda guardado y se dice; tope
//      por persona; sin sesión 401; apagada 404.
//   3. 🔴 La foto sale por UNA puerta (`enviarNegocioPrivadoConFoto`), al chat
//      privado, y nadie más importa `sendTelegramPhoto`.
//   4. 🔴 El interruptor se prende con su migración aplicada; la captura
//      (modern-screenshot 4.7.0) se carga solo al tocar y no sale el botón.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { NextRequest } from "next/server";
import { signSession } from "@/lib/session-cookie";
import {
  AVISO_TEXTO_VACIO,
  AVISO_TOPE,
  TOPE_REPORTES,
  armarMensaje,
  fechaHoraPanama,
  moduloDeRuta,
  rutaSegura,
  validarTexto,
} from "@/lib/reportar-problema/reportar-problema";

type Fila = Record<string, unknown>;

const estado = vi.hoisted(() => ({
  prendido: true,
  filas: [] as Fila[],
  subidas: [] as string[],
  telegramOk: true,
  enviosTexto: [] as string[],
  enviosFoto: [] as string[],
}));

vi.mock("@/lib/ui/reportar-problema-2026-12", () => ({
  get REPORTAR_PROBLEMA_2026_12() { return estado.prendido; },
}));

vi.mock("@/lib/alertas/canal", () => ({
  enviarNegocioPrivado: async (t: string) => { estado.enviosTexto.push(t); return estado.telegramOk; },
  enviarNegocioPrivadoConFoto: async (_f: Uint8Array, t: string) => { estado.enviosFoto.push(t); return estado.telegramOk; },
}));

vi.mock("@/lib/supabase-server", () => {
  const from = (tabla: string) => {
    if (tabla !== "reportes_problema") throw new Error(`tabla inesperada: ${tabla}`);
    return {
      select: () => {
        const f: ((x: Fila) => boolean)[] = [];
        const q = {
          eq: (c: string, v: unknown) => { f.push((x) => x[c] === v); return q; },
          gte: (c: string, v: string) => { f.push((x) => String(x[c]) >= v); return q; },
          then: (ok: (r: unknown) => void) => ok({ count: estado.filas.filter((x) => f.every((g) => g(x))).length, error: null }),
        };
        return q;
      },
      insert: (row: Fila) => ({
        select: () => ({
          single: async () => {
            const fila = { id: estado.filas.length + 1, creado_en: new Date().toISOString(), telegram_enviado: false, ...row };
            estado.filas.push(fila);
            return { data: { id: fila.id }, error: null };
          },
        }),
      }),
      update: (cambio: Fila) => ({
        eq: async (_c: string, id: number) => { Object.assign(estado.filas.find((x) => x.id === id)!, cambio); return { error: null }; },
      }),
    };
  };
  return {
    supabaseServer: {
      from,
      storage: { from: () => ({ upload: async (p: string) => { estado.subidas.push(p); return { error: null }; } }) },
    },
  };
});

const RAIZ = process.cwd();
const leer = (p: string) => fs.readFileSync(path.join(RAIZ, p), "utf8");

beforeAll(() => { process.env.SESSION_SECRET = "secreto-de-prueba"; });
beforeEach(() => {
  estado.prendido = true; estado.filas = []; estado.subidas = []; estado.telegramOk = true;
  estado.enviosTexto = []; estado.enviosFoto = [];
});

function pedido(campos: Record<string, string | Blob>, sesion?: Record<string, unknown>) {
  const form = new FormData();
  for (const [k, v] of Object.entries(campos)) form.append(k, v);
  const headers: Record<string, string> = { "user-agent": "iPhone de prueba" };
  if (sesion) headers.cookie = `cxc_session=${signSession(sesion)}`;
  return new NextRequest("https://www.fashiongr.com/api/reportar-problema", { method: "POST", body: form, headers });
}
const ANGELA = { role: "secretaria", userId: "u-1", userName: "Angela", sessionToken: "t" };

describe("1. Las reglas puras", () => {
  it("el módulo sale del primer tramo de la ruta", () => {
    expect(moduloDeRuta("/despachos/12?tab=pedidos")).toBe("Despachos");
    expect(moduloDeRuta("/asistencia?tab=reporte")).toBe("Asistencia y planilla");
    expect(moduloDeRuta("/home")).toBe("Inicio");
    expect(moduloDeRuta("/")).toBe("Inicio");
    expect(moduloDeRuta("/cosa-rara")).toBe("/cosa-rara");
  });

  it("solo rutas de la casa: nada de otro dominio", () => {
    expect(rutaSegura("/cxc?c=D-25")).toBe("/cxc?c=D-25");
    expect(rutaSegura("//malo.com/x")).toBe("/");
    expect(rutaSegura("https://malo.com")).toBe("/");
    expect(rutaSegura(undefined)).toBe("/");
  });

  it("la «Descripción del problema» es obligatoria y tiene tope", () => {
    expect(validarTexto("   ")).toEqual({ ok: false, error: AVISO_TEXTO_VACIO });
    expect(validarTexto(" no carga ")).toEqual({ ok: true, texto: "no carga" });
    expect(validarTexto("x".repeat(1001)).ok).toBe(false);
  });

  it("la hora es la de Panamá (UTC−5)", () => {
    expect(fechaHoraPanama(new Date("2026-12-03T15:42:00Z"))).toBe("3 dic 2026, 10:42 a. m.");
    expect(fechaHoraPanama(new Date("2026-12-04T04:05:00Z"))).toBe("3 dic 2026, 11:05 p. m.");
  });

  it("el mensaje dice quién, módulo, hora, texto y enlace con www, y cabe en 1.024", () => {
    const m = armarMensaje({ usuario: "Angela", modulo: "Despachos", ruta: "/despachos?tab=pedidos", texto: "x".repeat(1000), fecha: new Date("2026-12-03T15:42:00Z") });
    expect(m.startsWith("Reporte de Angela\nDespachos · 3 dic 2026, 10:42 a. m.\n«")).toBe(true);
    expect(m).toContain("https://www.fashiongr.com/despachos?tab=pedidos");
    expect(m.length).toBeLessThanOrEqual(1024);
  });
});

describe("2. La ruta POST /api/reportar-problema", () => {
  it("apagada contesta 404 y no guarda nada", async () => {
    estado.prendido = false;
    const { POST } = await import("@/app/api/reportar-problema/route");
    const res = await POST(pedido({ texto: "hola", ruta: "/cxc" }, ANGELA));
    expect(res.status).toBe(404);
    expect(estado.filas).toHaveLength(0);
  });

  it("sin sesión, 401", async () => {
    const { POST } = await import("@/app/api/reportar-problema/route");
    expect((await POST(pedido({ texto: "hola", ruta: "/cxc" }))).status).toBe(401);
  });

  it("sin texto, 400 con el aviso", async () => {
    const { POST } = await import("@/app/api/reportar-problema/route");
    const res = await POST(pedido({ texto: "  ", ruta: "/cxc" }, ANGELA));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe(AVISO_TEXTO_VACIO);
  });

  it("🔴 quién sale de la SESIÓN, no del cuerpo; con foto va por la puerta de la foto", async () => {
    const { POST } = await import("@/app/api/reportar-problema/route");
    const jpeg = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#fff" } }).jpeg().toBuffer();
    const res = await POST(pedido({
      texto: "No me deja aprobar", ruta: "/asistencia?tab=reporte", pantalla: "390x844",
      usuario: "Daniel", rol: "admin", foto: new Blob([new Uint8Array(jpeg)], { type: "image/jpeg" }),
    }, ANGELA));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, telegram: true, conFoto: true });
    expect(estado.filas[0]).toMatchObject({
      usuario: "Angela", rol: "secretaria", usuario_id: "u-1", modulo: "Asistencia y planilla",
      ruta: "/asistencia?tab=reporte", texto: "No me deja aprobar", pantalla: "390x844",
      user_agent: "iPhone de prueba", telegram_enviado: true,
    });
    expect(estado.filas[0].foto_path).toBe(estado.subidas[0]);
    expect(estado.enviosFoto).toHaveLength(1);
    expect(estado.enviosFoto[0]).toContain("Reporte de Angela");
    expect(estado.enviosTexto).toHaveLength(0);
  });

  it("🔴 si Telegram falla, el reporte queda guardado igual y la respuesta lo dice", async () => {
    estado.telegramOk = false;
    const { POST } = await import("@/app/api/reportar-problema/route");
    const res = await POST(pedido({ texto: "se cayó", ruta: "/cxc" }, ANGELA));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, telegram: false, conFoto: false });
    expect(estado.filas).toHaveLength(1);
    expect(estado.filas[0].telegram_enviado).toBe(false);
    expect(estado.enviosTexto).toHaveLength(1);
  });

  it("una captura ilegible no frena el reporte: sale sin foto", async () => {
    const { POST } = await import("@/app/api/reportar-problema/route");
    const res = await POST(pedido({ texto: "x", ruta: "/cxc", foto: new Blob(["no soy foto"], { type: "image/jpeg" }) }, ANGELA));
    expect(await res.json()).toMatchObject({ ok: true, conFoto: false });
    expect(estado.subidas).toHaveLength(0);
  });

  it(`tope: ${TOPE_REPORTES} por persona cada 10 minutos (429); otra persona sigue pudiendo`, async () => {
    const { POST } = await import("@/app/api/reportar-problema/route");
    for (let i = 0; i < TOPE_REPORTES; i++) expect((await POST(pedido({ texto: `r${i}`, ruta: "/cxc" }, ANGELA))).status).toBe(200);
    const res = await POST(pedido({ texto: "otro", ruta: "/cxc" }, ANGELA));
    expect(res.status).toBe(429);
    expect((await res.json()).error).toBe(AVISO_TOPE);
    expect((await POST(pedido({ texto: "yo", ruta: "/cxc" }, { ...ANGELA, userName: "Rey", userId: "u-2" }))).status).toBe(200);
  });
});

describe("3. La foto por UNA puerta", () => {
  it("enviarNegocioPrivadoConFoto manda sendPhoto al chat privado, con el texto tal cual", async () => {
    const canal = await vi.importActual<typeof import("@/lib/alertas/canal")>("@/lib/alertas/canal");
    process.env.TELEGRAM_BOT_TOKEN = "bot-de-siempre";
    process.env.TELEGRAM_CHAT_ID = "1367251585";
    process.env.TELEGRAM_BOT_TOKEN_NEGOCIO = "bot-negocio";
    process.env.TELEGRAM_CHAT_ID_NEGOCIO = "-100grupo";
    const llamadas: { url: string; body: FormData }[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: { body: FormData }) => { llamadas.push({ url, body: init.body }); return new Response("{}"); }));
    try {
      expect(await canal.enviarNegocioPrivadoConFoto(new Uint8Array([1, 2, 3]), "Reporte de Angela")).toBe(true);
    } finally {
      vi.unstubAllGlobals();
      delete process.env.TELEGRAM_BOT_TOKEN_NEGOCIO; delete process.env.TELEGRAM_CHAT_ID_NEGOCIO;
    }
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0].url).toBe("https://api.telegram.org/botbot-de-siempre/sendPhoto");
    expect(llamadas[0].body.get("chat_id")).toBe("1367251585");
    expect(llamadas[0].body.get("caption")).toBe("Reporte de Angela");
    expect(llamadas[0].body.get("photo")).toBeInstanceOf(Blob);
  });

  it("nadie fuera de canal.ts importa sendTelegramPhoto", () => {
    const culpables: string[] = [];
    const barrer = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { if (e.name !== "__tests__") barrer(p); continue; }
        if (!/\.tsx?$/.test(e.name) || p.endsWith(path.join("lib", "alertas", "canal.ts")) || p.endsWith(path.join("lib", "telegram.ts"))) continue;
        if (/\bsendTelegramPhoto\b/.test(fs.readFileSync(p, "utf8"))) culpables.push(path.relative(RAIZ, p));
      }
    };
    barrer(path.join(RAIZ, "src"));
    expect(culpables).toEqual([]);
  });
});

describe("4. Interruptor, librería y lugar del botón", () => {
  it("🔴 el interruptor se prendió junto con su migración", () => {
    expect(leer("src/lib/ui/reportar-problema-2026-12.ts")).toMatch(/export const REPORTAR_PROBLEMA_2026_12 = true;/);
    expect(fs.existsSync(path.join(RAIZ, "supabase/migrations/20270216120000_reportes_problema.sql"))).toBe(true);
  });

  it("la migración: tabla con soft delete, RLS solo service_role y bucket PRIVADO", () => {
    const sql = leer("supabase/migrations/20270216120000_reportes_problema.sql");
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS reportes_problema/);
    expect(sql).toMatch(/deleted\s+boolean NOT NULL DEFAULT false/);
    expect(sql).toMatch(/ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/TO service_role/);
    expect(sql).toMatch(/'reportes-problema', 'reportes-problema', false/);
  });

  it("la captura usa modern-screenshot (no html2canvas: no entiende `zoom`), cargado SOLO al tocar, sin el propio botón", () => {
    expect(JSON.parse(leer("package.json")).dependencies["modern-screenshot"]).toBe("4.7.0");
    const c = leer("src/lib/reportar-problema/captura.ts");
    expect(c).toContain('await import("modern-screenshot")');
    expect(c).not.toMatch(/^import .*(modern-screenshot|html2canvas)/m);
    expect(c.replace(/^\s*\/\/.*$/gm, "")).not.toContain("html2canvas");
    expect(c).toContain("data-boton-reportar");
    expect(c).toContain("data-modal-overlay");
    expect(c).toContain("document.fonts");
    expect(leer("src/components/estructura/ReportarProblema.tsx")).not.toContain("Tomando captura");
  });

  it("computadora: entre ⌘K y «?»; celular: primera opción de la cuenta", () => {
    const h = leer("src/components/AppHeader.tsx");
    const busca = h.indexOf("<SearchBar compact />");
    const reporta = h.indexOf("<BotonReportarProblema ");
    const ayuda = h.indexOf("<BotonComoSeUsa />");
    expect(busca).toBeGreaterThan(-1);
    expect(reporta).toBeGreaterThan(busca);
    expect(ayuda).toBeGreaterThan(reporta);
    const a = leer("src/components/estructura/AvatarDelUsuario.tsx");
    const rep = a.indexOf("data-boton-reportar");
    expect(rep).toBeGreaterThan(a.indexOf("data-hoja-avatar"));
    expect(rep).toBeLessThan(a.indexOf("{OPCIONES_DEL_USUARIO.map"));
  });
});
