import { NextRequest, NextResponse } from "next/server";
import { ALCANCES, conectorPrendido, noEncontrado, origenDe } from "@/lib/conector-claude/config";

export const dynamic = "force-dynamic";

/** RFC 8414 — servida en /.well-known/oauth-authorization-server (next.config.js). */
export function GET(req: NextRequest) {
  if (!conectorPrendido()) return noEncontrado();
  const o = origenDe(req);
  return NextResponse.json({
    issuer: o,
    authorization_endpoint: `${o}/conector-claude/autorizar`,
    token_endpoint: `${o}/api/conector-claude/token`,
    registration_endpoint: `${o}/api/conector-claude/registro`,
    revocation_endpoint: `${o}/api/conector-claude/revocar`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: ALCANCES,
    authorization_response_iss_parameter_supported: true,
  });
}
