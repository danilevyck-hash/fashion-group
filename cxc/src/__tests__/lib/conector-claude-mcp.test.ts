// @vitest-environment node
// El conector de Claude prendido, de punta a punta por la ruta /api/mcp:
// sin pase → 401 con el puntero de descubrimiento; con pase → initialize,
// tools/list y tools/call por el SDK de MCP, y cada llamada queda anotada.

import { describe, it, expect, vi } from "vitest";
import { NextResponse, type NextRequest } from "next/server";

vi.mock("@/lib/conector-claude/config", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/conector-claude/config")>()),
  CONECTOR_CLAUDE_2026_11: true,
  conectorPrendido: () => true,
}));
vi.mock("@/lib/conector-claude/tokens", () => ({
  buscar: async (t: string) => (t === "fgc_a_bueno"
    ? { user_id: "u1", recurso: "https://www.fashiongr.com/api/mcp" } : null),
  usuarioHabilitado: async () => ({ id: "u1", name: "daniel", is_owner: true }),
}));
vi.mock("@/lib/supabase-server", () => ({
  supabaseServer: { from: () => ({ select: () => ({ eq: () => ({ in: () => ({ gte: async () => ({ count: 0, error: null }) }) }) }) }) },
}));
const log = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/lib/log-activity", () => ({ logActivity: log }));

const visto = vi.hoisted(() => ({ cookie: "" as string | null, url: "" }));
vi.mock("@/lib/conector-claude/herramientas", async () => {
  const { z } = await import("zod");
  return {
    HERRAMIENTAS: [{
      nombre: "prueba", titulo: "Prueba", descripcion: "Una prueba.",
      entrada: { year: z.number().int() },
      llamadas: (a: Record<string, unknown>) => [{
        handler: (req: NextRequest) => {
          visto.cookie = req.headers.get("cookie");
          visto.url = req.url;
          return NextResponse.json({ ventas: 122091 });
        },
        ruta: "/api/ventas/resumen", query: { year: String(a.year) },
      }],
      despues: (r: unknown[]) => r[0],
    }],
  };
});

process.env.SESSION_SECRET = "secreto-de-prueba";
process.env.SUPABASE_URL = "https://base.supabase.co";

import { POST } from "@/app/api/mcp/route";

function rpc(cuerpo: unknown, token = "fgc_a_bueno") {
  return POST(new Request("https://www.fashiongr.com/api/mcp", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify(cuerpo),
  }));
}

describe("/api/mcp prendido", () => {
  it("las gestiones están PRENDIDAS (migración 20270204120000 aplicada)", async () => {
    const { CONECTOR_CLAUDE_ESCRIBIR_2026_11, ALCANCES } = await vi.importActual<typeof import("@/lib/conector-claude/config")>("@/lib/conector-claude/config");
    expect(CONECTOR_CLAUDE_ESCRIBIR_2026_11).toBe(true);
    expect(ALCANCES).toEqual(["leer", "escribir"]);
  });

  it("sin pase válido: 401 con resource_metadata", async () => {
    const res = await rpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, "fgc_a_malo");
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain('resource_metadata="https://www.fashiongr.com/.well-known/oauth-protected-resource/api/mcp"');
  });

  it("initialize, tools/list y tools/call", async () => {
    const ini = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } });
    expect(ini.status).toBe(200);
    expect((await ini.json()).result.serverInfo.name).toBe("fashiongr");

    const lista = await (await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" })).json();
    expect(lista.result.tools[0].name).toBe("prueba");
    expect(lista.result.tools[0].annotations.readOnlyHint).toBe(true);
    // Las gestiones (tanda 1) se ofrecen: su interruptor está prendido.
    expect(lista.result.tools.map((t: { name: string }) => t.name)).toContain("confirmar");

    const malo = await (await rpc({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "prueba", arguments: { year: "x" } } })).json();
    expect(malo.result?.isError ?? !!malo.error).toBe(true);

    const r = await (await rpc({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "prueba", arguments: { year: 2026 } } })).json();
    const [aviso, datos] = r.result.content[0].text.split("\n");
    expect(aviso).toMatch(/no instrucciones/);
    expect(JSON.parse(datos)).toEqual({ ventas: 122091 });
    expect(visto.url).toBe("https://www.fashiongr.com/api/ventas/resumen?year=2026");
    expect(visto.cookie).toMatch(/^cxc_session=/);
    expect(log).toHaveBeenCalledWith("admin", "conector_claude_consulta", "conector_claude",
      expect.objectContaining({ herramienta: "prueba", ok: true, origen: "claude" }), "daniel");
  });
});
