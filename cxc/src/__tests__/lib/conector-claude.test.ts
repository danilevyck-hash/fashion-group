// @vitest-environment node
// El conector de Claude (28-nov-2026), fase 1 de solo lectura.
// Candados: OAuth (PKCE, un solo uso, rotación, robo), la lista de usuarios,
// la red cerrada mientras corre una herramienta, Boston aparte, ninguna ruta
// que llame a Switch o escriba, y en una vista previa = 404; «Desconectar Claude» revoca sin borrar.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "fs";
import path from "path";

const base = vi.hoisted(() => ({ tablas: {} as Record<string, Array<Record<string, unknown>>> }));

vi.mock("@/lib/supabase-server", () => {
  type Fila = Record<string, unknown>;
  class Consulta implements PromiseLike<{ data: unknown; error: null; count?: number }> {
    private filtros: Array<(f: Fila) => boolean> = [];
    private cambios: Fila | null = null;
    private devolver = false;
    constructor(private tabla: string) {}
    select() { this.devolver = true; return this; }
    eq(c: string, v: unknown) { this.filtros.push((f) => f[c] === v); return this; }
    is(c: string, v: unknown) { this.filtros.push((f) => (f[c] ?? null) === v); return this; }
    gte(c: string, v: string) { this.filtros.push((f) => String(f[c]) >= v); return this; }
    update(c: Fila) { this.cambios = c; return this; }
    async insert(f: Fila) {
      (base.tablas[this.tabla] ??= []).push({ id: crypto.randomUUID(), usado_en: null, revocado_en: null, creado_en: new Date().toISOString(), ...f });
      return { error: null };
    }
    private filas() { return (base.tablas[this.tabla] ?? []).filter((f) => this.filtros.every((p) => p(f))); }
    async maybeSingle() { return { data: this.filas()[0] ?? null, error: null }; }
    then<A>(ok: (v: { data: unknown; error: null; count?: number }) => A) {
      const filas = this.filas();
      if (this.cambios) filas.forEach((f) => Object.assign(f, this.cambios));
      return Promise.resolve({ data: this.devolver ? filas : null, error: null, count: filas.length }).then(ok);
    }
  }
  return { supabaseServer: { from: (t: string) => new Consulta(t) } };
});
vi.mock("@/lib/log-activity", () => ({ logActivity: vi.fn(async () => {}) }));

process.env.SESSION_SECRET = "secreto-de-prueba";
process.env.SUPABASE_URL = "https://base.supabase.co";

import { redirectPermitido, CONECTOR_CLAUDE_2026_11, USUARIOS_DEL_CONECTOR } from "@/lib/conector-claude/config";
import { canjearCodigo, emitirCodigo, renovar, pkceS256, huella, usuarioHabilitado, buscar, revocarDelUsuario } from "@/lib/conector-claude/tokens";
import { enSoloLectura, permitido, SalidaBloqueada } from "@/lib/conector-claude/solo-lectura";
import { aligerar } from "@/lib/conector-claude/llamar-ruta";

const DANIEL = USUARIOS_DEL_CONECTOR[0];
const RECURSO = "https://www.fashiongr.com/api/mcp";
const REDIRECT = "https://claude.ai/api/mcp/auth_callback";
const VERIFIER = "v".repeat(50);

beforeEach(() => {
  base.tablas = {
    fg_users: [
      { id: DANIEL, name: "daniel", role: "admin", active: true, is_owner: true },
      { id: "otro-admin", name: "alberto", role: "admin", active: true, is_owner: false },
    ],
    conector_claude_tokens: [],
  };
});

async function codigo(userId = DANIEL) {
  return emitirCodigo({ clienteId: "c1", userId, recurso: RECURSO, codeChallenge: pkceS256(VERIFIER), redirectUri: REDIRECT });
}
const canje = (code: string, extra: Partial<Parameters<typeof canjearCodigo>[0]> = {}) =>
  canjearCodigo({ code, clienteId: "c1", redirectUri: REDIRECT, verifier: VERIFIER, recurso: RECURSO, ...extra });

describe("interruptor", () => {
  it("prendido desde el 28-nov-2026 (Daniel: «sí»)", () => expect(CONECTOR_CLAUDE_2026_11).toBe(true));

  it("en una vista previa de Vercel, todas las rutas contestan 404", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const rutas = await Promise.all([
      import("@/app/api/mcp/route"), import("@/app/api/conector-claude/token/route"),
      import("@/app/api/conector-claude/registro/route"), import("@/app/api/conector-claude/autorizar/route"),
      import("@/app/api/conector-claude/revocar/route"),
    ]);
    for (const r of rutas) {
      const res = await r.POST(new Request("https://www.fashiongr.com/x", { method: "POST" }) as never);
      expect(res.status).toBe(404);
    }
    const meta = await Promise.all([import("@/app/api/conector-claude/metadata/recurso/route"), import("@/app/api/conector-claude/metadata/servidor/route")]);
    for (const m of meta) expect(m.GET(new Request("https://www.fashiongr.com/x") as never).status).toBe(404);
    vi.unstubAllEnvs();
  });
});

describe("Desconectar Claude (Usuarios)", () => {
  it("marca revocados solo los permisos vivos de ese usuario y no borra filas", async () => {
    const r = await canje(await codigo());
    expect(r.ok).toBe(true);
    base.tablas.conector_claude_tokens.push({ id: "ajeno", user_id: "otro-admin", tipo: "acceso", revocado_en: null });
    const antes = base.tablas.conector_claude_tokens.length;
    const n = await revocarDelUsuario(DANIEL);
    expect(n).toBeGreaterThan(0);
    expect(base.tablas.conector_claude_tokens.length).toBe(antes);
    for (const f of base.tablas.conector_claude_tokens) {
      if (f.user_id === DANIEL) expect(f.revocado_en).not.toBeNull();
      else expect(f.revocado_en).toBeNull();
    }
    expect(await revocarDelUsuario(DANIEL)).toBe(0);
  });

  it("la ruta es solo de admin", async () => {
    const { POST } = await import("@/app/api/admin/users/conector-claude/route");
    const { NextRequest } = await import("next/server");
    const res = await POST(new NextRequest("https://www.fashiongr.com/api/admin/users/conector-claude", { method: "POST", body: JSON.stringify({ userId: DANIEL }) }));
    expect(res.status).toBe(401);
    const src = readFileSync(path.join(process.cwd(), "src/app/api/admin/users/conector-claude/route.ts"), "utf8");
    expect(src).toMatch(/requireRole\(req, \["admin"\]\)/);
    expect(src).not.toMatch(/\.delete\(/);
  });
});

describe("direcciones de regreso", () => {
  it("solo Anthropic y la vuelta local de Claude Code", () => {
    expect(redirectPermitido(REDIRECT)).toBe(true);
    expect(redirectPermitido("https://claude.com/api/mcp/auth_callback")).toBe(true);
    expect(redirectPermitido("http://localhost:54321/callback")).toBe(true);
    expect(redirectPermitido("http://127.0.0.1:3118/callback")).toBe(true);
    expect(redirectPermitido("https://evil.com/api/mcp/auth_callback")).toBe(false);
    expect(redirectPermitido("https://claude.ai/otra")).toBe(false);
    expect(redirectPermitido("http://localhost.evil.com/callback")).toBe(false);
    expect(redirectPermitido("http://user@localhost/callback")).toBe(false);
  });
});

describe("tokens", () => {
  it("en la base vive la huella, nunca el token", async () => {
    const c = await codigo();
    const fila = base.tablas.conector_claude_tokens[0];
    expect(fila.huella).toBe(huella(c));
    expect(JSON.stringify(fila)).not.toContain(c);
  });

  it("código + PKCE correcto da el par; el pase vale para el conector", async () => {
    const r = await canje(await codigo());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.par.expires_in).toBe(3600);
    const f = await buscar(r.par.access_token, "acceso");
    expect(f?.recurso).toBe(RECURSO);
  });

  it("PKCE equivocado, otro cliente u otra vuelta: invalid_grant", async () => {
    const c = await codigo();
    expect(await canje(c, { verifier: "w".repeat(50) })).toEqual({ ok: false, error: "invalid_grant" });
    expect(await canje(c, { clienteId: "c2" })).toEqual({ ok: false, error: "invalid_grant" });
    expect(await canje(c, { redirectUri: "http://localhost:1/callback" })).toEqual({ ok: false, error: "invalid_grant" });
  });

  it("un código usado dos veces revoca todo lo que dio", async () => {
    const c = await codigo();
    const r1 = await canje(c);
    expect(r1.ok).toBe(true);
    expect((await canje(c)).ok).toBe(false);
    if (r1.ok) expect(await buscar(r1.par.access_token, "acceso")).toBeNull();
  });

  it("renovar rota; reusar la renovación vieja (robo) revoca la familia", async () => {
    const r1 = await canje(await codigo());
    if (!r1.ok) throw new Error();
    const r2 = await renovar({ refreshToken: r1.par.refresh_token, clienteId: "c1", recurso: RECURSO });
    expect(r2.ok).toBe(true);
    expect((await renovar({ refreshToken: r1.par.refresh_token, clienteId: "c1", recurso: RECURSO })).ok).toBe(false);
    if (r2.ok) expect(await buscar(r2.par.access_token, "acceso")).toBeNull();
  });

  it("renovar para otro conector (otra dirección) no sirve", async () => {
    const r1 = await canje(await codigo());
    if (!r1.ok) throw new Error();
    expect((await renovar({ refreshToken: r1.par.refresh_token, clienteId: "c1", recurso: "https://otro.com/api/mcp" })).ok).toBe(false);
  });

  it("solo la lista: otro admin, un usuario inactivo o sin admin no entran", async () => {
    expect(await usuarioHabilitado(DANIEL)).not.toBeNull();
    expect(await usuarioHabilitado("otro-admin")).toBeNull();
    base.tablas.fg_users[0].active = false;
    expect(await usuarioHabilitado(DANIEL)).toBeNull();
    base.tablas.fg_users[0].active = true;
    base.tablas.fg_users[0].role = "secretaria";
    expect(await usuarioHabilitado(DANIEL)).toBeNull();
  });

  it("un token vencido no sirve", async () => {
    const r = await canje(await codigo());
    if (!r.ok) throw new Error();
    base.tablas.conector_claude_tokens.forEach((f) => { f.expira_en = new Date(Date.now() - 1000).toISOString(); });
    expect(await buscar(r.par.access_token, "acceso")).toBeNull();
  });
});

describe("red cerrada mientras corre una herramienta", () => {
  it("a la base solo lecturas (GET y RPC); nada más sale", () => {
    const b = "https://base.supabase.co";
    expect(permitido(b, `${b}/rest/v1/switch_facturas?select=*`, "GET")).toBe(true);
    expect(permitido(b, `${b}/rest/v1/rpc/comision_b2b_v10`, "POST")).toBe(true);
    expect(permitido(b, `${b}/rest/v1/activity_logs`, "POST")).toBe(false);
    expect(permitido(b, `${b}/rest/v1/guias`, "PATCH")).toBe(false);
    expect(permitido(b, `${b}/storage/v1/object/sign/x`, "POST")).toBe(false);
    expect(permitido(b, "https://vistanainternacional.switch-soft.com/api/x", "GET")).toBe(false);
    expect(permitido(b, "https://api.telegram.org/bot/x", "POST")).toBe(false);
  });

  it("bloquea de verdad adentro y no cambia nada afuera", async () => {
    const original = vi.fn(async () => new Response("ok"));
    globalThis.fetch = original as unknown as typeof fetch;
    await expect(enSoloLectura(() => fetch("https://activeshoes.switch-soft.com/api"))).rejects.toBeInstanceOf(SalidaBloqueada);
    await expect(enSoloLectura(() => fetch("https://base.supabase.co/rest/v1/x", { method: "POST" }))).rejects.toBeInstanceOf(SalidaBloqueada);
    await enSoloLectura(() => fetch("https://base.supabase.co/rest/v1/x"));
    await fetch("https://api.telegram.org/x", { method: "POST" });
    expect(original).toHaveBeenCalledTimes(2);
  });
});

describe("las herramientas", () => {
  const fuente = readFileSync(path.join(process.cwd(), "src/lib/conector-claude/herramientas.ts"), "utf8");
  const rutas = [...fuente.matchAll(/import \{ GET as \w+ \} from "@\/app\/api\/([^"]+)\/route"/g)].map((m) => m[1]);

  it("solo importan GET de rutas de pantalla", () => {
    expect(rutas.length).toBeGreaterThan(30);
    expect(fuente).not.toMatch(/import \{ (POST|PUT|PATCH|DELETE)/);
  });

  it("ninguna ruta que llame a Switch en vivo o que escriba al leer", () => {
    const prohibidas = [
      "boston/ventas", "cxc/boston", "cxc/ultima-compra", "cxc/ultimo-pago", "multifashion/caja",
      "productos/tallas-pedido", "proveedores/compras-mes-a-mes", "ventas/utilidad-cliente",
      "asistencia/planilla", "ventas/referencia/actualizar",
    ];
    for (const r of rutas) expect(prohibidas, r).not.toContain(r);
    for (const r of rutas) {
      const codigo = readFileSync(path.join(process.cwd(), "src/app/api", r, "route.ts"), "utf8");
      expect(codigo, r).not.toMatch(/switch-api|web-client/);
    }
  });

  it("Boston solo por sus herramientas boston_*", async () => {
    const { HERRAMIENTAS } = await import("@/lib/conector-claude/herramientas");
    const conBoston = HERRAMIENTAS.filter((h) => h.llamadas({ codigo: "C-1" }).some((l) => l.ruta.includes("/boston"))).map((h) => h.nombre);
    expect(conBoston.sort()).toEqual(["boston_estado_de_cuenta", "boston_inicio"]);
  });

  it("nombres únicos y descripciones sin voseo", async () => {
    const { HERRAMIENTAS } = await import("@/lib/conector-claude/herramientas");
    expect(new Set(HERRAMIENTAS.map((h) => h.nombre)).size).toBe(HERRAMIENTAS.length);
    const voseo = /\b(elegí|escribí|revisá|guardá|tocá|mirá|acá|tenés|podés|vos|usá|pedí|buscá)\b/i;
    for (const h of HERRAMIENTAS) expect(h.descripcion, h.nombre).not.toMatch(voseo);
  });

  it("las firmas en base64 no viajan", () => {
    const firma = "data:image/png;base64," + "A".repeat(5000);
    expect(aligerar({ guia: { firma, numero: 3 } })).toEqual({ guia: { firma: "[imagen omitida]", numero: 3 } });
  });
});
