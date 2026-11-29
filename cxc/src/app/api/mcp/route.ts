import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { ALCANCES, conectorPrendido, noEncontrado, origenDe, recursoDe } from "@/lib/conector-claude/config";
import { autenticar, crearServidor } from "@/lib/conector-claude/servidor";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** El conector de Claude: MCP por Streamable HTTP, sin estado, respuestas JSON. */
async function manejar(req: Request): Promise<Response> {
  if (!conectorPrendido()) return noEncontrado();
  const origen = origenDe(req);
  const sesion = await autenticar(req, recursoDe(req));
  if (!sesion) {
    return new Response(JSON.stringify({ error: "invalid_token" }), {
      status: 401,
      headers: {
        "Content-Type": "application/json",
        "WWW-Authenticate": `Bearer resource_metadata="${origen}/.well-known/oauth-protected-resource/api/mcp", scope="${ALCANCES.join(" ")}"`,
      },
    });
  }
  if (req.method !== "POST") {
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  }
  const transporte = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  const servidor = crearServidor(sesion, origen);
  await servidor.connect(transporte);
  return transporte.handleRequest(req);
}

export const POST = manejar;
export const GET = manejar;
export const DELETE = manejar;
