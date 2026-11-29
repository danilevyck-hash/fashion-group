// @vitest-environment node
// Conector de Claude — tanda 1 de gestiones (28-nov-2026).
// Candados: los dos pasos, el pase reusado o vencido, el de otro usuario u otra
// conexión, lo que cambió entre preparar y confirmar, el permiso solo «leer»,
// el rastro en activity_logs, la red cerrada fuera de la base y la pantalla de
// autorización que da «leer escribir».

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextResponse } from "next/server";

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
    in(c: string, v: unknown[]) { this.filtros.push((f) => v.includes(f[c])); return this; }
    is(c: string, v: unknown) { this.filtros.push((f) => (f[c] ?? null) === v); return this; }
    gte(c: string, v: string) { this.filtros.push((f) => String(f[c]) >= v); return this; }
    update(c: Fila) { this.cambios = c; return this; }
    async insert(f: Fila) {
      // La base (jsonb) no conserva el orden de las llaves: se invierte a propósito.
      const g = { ...f };
      if (g.parametros) g.parametros = Object.fromEntries(Object.entries(g.parametros as Fila).reverse());
      (base.tablas[this.tabla] ??= []).push({ id: crypto.randomUUID(), usado_en: null, revocado_en: null, creado_en: new Date().toISOString(), ...g });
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
const log = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/lib/log-activity", () => ({ logActivity: log }));

vi.mock("@/lib/conector-claude/config", async (orig) => ({
  ...(await orig<typeof import("@/lib/conector-claude/config")>()),
  conectorPrendido: () => true,
  escribirPrendido: () => true,
  ALCANCES: ["leer", "escribir"],
}));

// Una gestión de prueba: «poner nota» sobre un registro en memoria.
const registro = vi.hoisted(() => ({ nota: "vieja", llamadas: 0, salirA: "" }));
vi.mock("@/lib/conector-claude/gestiones", async () => {
  const { z } = await import("zod");
  return {
    GESTIONES: [{
      nombre: "poner_nota", titulo: "Poner nota", descripcion: "Prueba.",
      entrada: { id: z.string(), nota: z.string() },
      preparar: async (a: Record<string, unknown>) => ({
        ok: true,
        plan: {
          antes: { nota: registro.nota },
          resumen: `Nota: «${registro.nota}» → «${String(a.nota)}»`,
          llamada: {
            ruta: `/api/x/${String(a.id)}`, metodo: "PATCH", cuerpo: { nota: a.nota },
            handler: async (req: Request) => {
              if (registro.salirA) await fetch(registro.salirA, { method: "POST" });
              registro.llamadas++;
              registro.nota = (await req.json()).nota;
              return NextResponse.json({ ok: true });
            },
          },
        },
      }),
    }],
  };
});

process.env.SESSION_SECRET = "secreto-de-prueba";
process.env.SUPABASE_URL = "https://base.supabase.co";

import { preparar, confirmar, PASE_INVALIDO, CAMBIO, SIN_PERMISO, canonico, type Sesion } from "@/lib/conector-claude/confirmar";
import { GESTIONES } from "@/lib/conector-claude/gestiones";
import { permitido } from "@/lib/conector-claude/solo-lectura";
import type { Fila } from "@/lib/conector-claude/tokens";

const ORIGEN = "https://www.fashiongr.com";
const acceso = (extra: Partial<Fila> = {}): Fila => ({
  id: "a1", tipo: "acceso", familia: "fam-1", cliente_id: "c1", user_id: "u1", alcance: "leer escribir",
  recurso: ORIGEN + "/api/mcp", code_challenge: null, redirect_uri: null,
  expira_en: new Date(Date.now() + 3600_000).toISOString(), usado_en: null, revocado_en: null, ...extra,
});
const daniel: Sesion = { usuario: { id: "u1", name: "daniel", is_owner: true }, acceso: acceso() };
const g = GESTIONES[0];
const pase = (texto: string) => /fgc_k_\S+/.exec(texto)?.[0] ?? "";

beforeEach(() => {
  base.tablas = { conector_claude_tokens: [], activity_logs: [] };
  registro.nota = "vieja"; registro.llamadas = 0; registro.salirA = "";
  log.mockClear();
});

describe("dos pasos", () => {
  it("preparar no cambia nada y da un pase; confirmar ejecuta una vez y deja rastro", async () => {
    const p = await preparar(g, { id: "r1", nota: "nueva" }, daniel, ORIGEN);
    expect(p.ok).toBe(true);
    expect(p.texto).toContain("«vieja» → «nueva»");
    expect(p.texto).toMatch(/espera su «sí»/);
    expect(registro.llamadas).toBe(0);
    // En la base vive la huella, nunca el pase.
    const fila = base.tablas.conector_claude_tokens[0];
    expect(fila.tipo).toBe("confirmacion");
    expect(JSON.stringify(fila)).not.toContain(pase(p.texto));
    expect(new Date(String(fila.expira_en)).getTime() - Date.now()).toBeLessThanOrEqual(10 * 60_000);

    const c = await confirmar(pase(p.texto), daniel, ORIGEN);
    expect(c).toEqual({ ok: true, texto: "Hecho. Nota: «vieja» → «nueva»" });
    expect(registro.nota).toBe("nueva");
    expect(log).toHaveBeenCalledWith("admin", "conector_claude_gestion", "conector_claude",
      expect.objectContaining({ gestion: "poner_nota", ok: true, origen: "claude", antes: { nota: "vieja" }, cambio: "Nota: «vieja» → «nueva»" }), "daniel");
  });

  it("un pase reusado no ejecuta otra vez", async () => {
    const t = pase((await preparar(g, { id: "r1", nota: "nueva" }, daniel, ORIGEN)).texto);
    expect((await confirmar(t, daniel, ORIGEN)).ok).toBe(true);
    registro.nota = "nueva"; // aunque la huella volviera a coincidir
    expect(await confirmar(t, daniel, ORIGEN)).toEqual({ ok: false, texto: PASE_INVALIDO });
    expect(registro.llamadas).toBe(1);
  });

  it("un pase vencido no sirve", async () => {
    const t = pase((await preparar(g, { id: "r1", nota: "nueva" }, daniel, ORIGEN)).texto);
    base.tablas.conector_claude_tokens[0].expira_en = new Date(Date.now() - 1000).toISOString();
    expect(await confirmar(t, daniel, ORIGEN)).toEqual({ ok: false, texto: PASE_INVALIDO });
    expect(registro.llamadas).toBe(0);
  });

  it("el pase de otro usuario o de otra conexión no sirve", async () => {
    const t = pase((await preparar(g, { id: "r1", nota: "nueva" }, daniel, ORIGEN)).texto);
    const otro: Sesion = { usuario: { id: "u2", name: "alberto", is_owner: false }, acceso: acceso({ user_id: "u2" }) };
    expect(await confirmar(t, otro, ORIGEN)).toEqual({ ok: false, texto: PASE_INVALIDO });
    const otraConexion: Sesion = { ...daniel, acceso: acceso({ familia: "fam-2" }) };
    expect(await confirmar(t, otraConexion, ORIGEN)).toEqual({ ok: false, texto: PASE_INVALIDO });
    expect(registro.llamadas).toBe(0);
    // …y sigue valiendo para quien lo pidió.
    expect((await confirmar(t, daniel, ORIGEN)).ok).toBe(true);
  });

  it("si el registro cambió entre preparar y confirmar, no se ejecuta", async () => {
    const t = pase((await preparar(g, { id: "r1", nota: "nueva" }, daniel, ORIGEN)).texto);
    registro.nota = "la cambió otra persona";
    expect(await confirmar(t, daniel, ORIGEN)).toEqual({ ok: false, texto: CAMBIO });
    expect(registro.llamadas).toBe(0);
  });

  it("si los datos guardados del pase se alteran, no se ejecuta", async () => {
    const t = pase((await preparar(g, { id: "r1", nota: "nueva" }, daniel, ORIGEN)).texto);
    base.tablas.conector_claude_tokens[0].parametros = { id: "r1", nota: "otra cosa" };
    expect(await confirmar(t, daniel, ORIGEN)).toEqual({ ok: false, texto: CAMBIO });
    expect(registro.llamadas).toBe(0);
  });

  it("datos de más o mal puestos se rechazan al preparar", async () => {
    expect((await preparar(g, { id: "r1", nota: "x", estado: "pagado" }, daniel, ORIGEN)).ok).toBe(false);
    expect((await preparar(g, { id: 3 }, daniel, ORIGEN)).ok).toBe(false);
    expect(base.tablas.conector_claude_tokens).toHaveLength(0);
  });
});

describe("permiso solo «leer»", () => {
  it("no prepara ni confirma", async () => {
    const t = pase((await preparar(g, { id: "r1", nota: "nueva" }, daniel, ORIGEN)).texto);
    const lector: Sesion = { ...daniel, acceso: acceso({ alcance: "leer" }) };
    expect(await preparar(g, { id: "r1", nota: "x" }, lector, ORIGEN)).toEqual({ ok: false, texto: SIN_PERMISO });
    expect(await confirmar(t, lector, ORIGEN)).toEqual({ ok: false, texto: SIN_PERMISO });
    expect(registro.llamadas).toBe(0);
  });
});

describe("red mientras corre una gestión", () => {
  it("la base sí, Switch y Telegram no", () => {
    const b = "https://base.supabase.co";
    expect(permitido(b, `${b}/rest/v1/recordatorios?id=eq.1`, "PATCH", true)).toBe(true);
    expect(permitido(b, `${b}/auth/v1/admin/users`, "POST", true)).toBe(false);
    expect(permitido(b, `${b}/storage/v1/object/x`, "DELETE", true)).toBe(false);
    expect(permitido(b, `${b}/rest/v1/recordatorios`, "PATCH", false)).toBe(false);
    expect(permitido(b, "https://api.telegram.org/bot/x", "POST", true)).toBe(false);
    expect(permitido(b, "https://activeshoes.switch-soft.com/api", "GET", true)).toBe(false);
  });

  it("una ruta que intenta mandar un Telegram se corta y se dice", async () => {
    const original = vi.fn(async () => new Response("ok"));
    globalThis.fetch = original as unknown as typeof fetch;
    registro.salirA = "https://api.telegram.org/bot/x";
    const t = pase((await preparar(g, { id: "r1", nota: "nueva" }, daniel, ORIGEN)).texto);
    const c = await confirmar(t, daniel, ORIGEN);
    expect(c.ok).toBe(false);
    expect(c.texto).toMatch(/se bloqueó/);
    expect(original).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith("admin", "conector_claude_gestion", "conector_claude", expect.objectContaining({ ok: false, origen: "claude" }), "daniel");
  });
});

describe("huella", () => {
  it("no depende del orden de las llaves", () => {
    expect(canonico({ b: 1, a: { d: [1, { y: 2, x: 1 }], c: null } })).toBe(canonico({ a: { c: null, d: [1, { x: 1, y: 2 }] }, b: 1 }));
    expect(canonico({ a: undefined, b: 1 })).toBe(canonico({ b: 1 }));
  });
});

describe("la pantalla de autorización", () => {
  beforeEach(() => {
    base.tablas.conector_claude_clientes = [{ id: "c1", nombre: "Claude", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"] }];
  });
  const q = (scope?: string) => ({
    response_type: "code", code_challenge_method: "S256", code_challenge: "a".repeat(43), state: "s",
    client_id: "c1", redirect_uri: "https://claude.ai/api/mcp/auth_callback", ...(scope !== undefined ? { scope } : {}),
  });

  it("da «leer escribir» salvo que pidan solo «leer»; un permiso desconocido se rechaza", async () => {
    const { leerPedido } = await import("@/lib/conector-claude/autorizacion");
    const r = ORIGEN + "/api/mcp";
    const sin = await leerPedido(q(), r);
    expect(sin.ok && sin.pedido.scope).toBe("leer escribir");
    const ambos = await leerPedido(q("leer escribir"), r);
    expect(ambos.ok && ambos.pedido.scope).toBe("leer escribir");
    const lee = await leerPedido(q("leer"), r);
    expect(lee.ok && lee.pedido.scope).toBe("leer");
    expect((await leerPedido(q("admin"), r)).ok).toBe(false);
  });

  it("el sello cambia si cambia el permiso (el formulario no se puede retocar)", async () => {
    const { leerPedido, sello } = await import("@/lib/conector-claude/autorizacion");
    const l = await leerPedido(q(), ORIGEN + "/api/mcp");
    if (!l.ok) throw new Error();
    expect(sello("t", l.pedido)).not.toBe(sello("t", { ...l.pedido, scope: "leer" }));
  });

  it("el código solo acepta «leer» o «leer escribir»", async () => {
    const { emitirCodigo } = await import("@/lib/conector-claude/tokens");
    await emitirCodigo({ clienteId: "c1", userId: "u1", recurso: "r", codeChallenge: "x", redirectUri: "y", alcance: "leer escribir admin" });
    await emitirCodigo({ clienteId: "c1", userId: "u1", recurso: "r", codeChallenge: "x", redirectUri: "y", alcance: "leer escribir" });
    expect(base.tablas.conector_claude_tokens.map((f) => f.alcance)).toEqual(["leer", "leer escribir"]);
  });
});
