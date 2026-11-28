import { NextRequest, NextResponse } from "next/server";
import { ALCANCES, conectorPrendido, noEncontrado, origenDe, recursoDe } from "@/lib/conector-claude/config";

export const dynamic = "force-dynamic";

/** RFC 9728 — dónde se autoriza el conector. Servida también en
 *  /.well-known/oauth-protected-resource[/api/mcp] (next.config.js). */
export function GET(req: NextRequest) {
  if (!conectorPrendido()) return noEncontrado();
  return NextResponse.json({
    resource: recursoDe(req),
    authorization_servers: [origenDe(req)],
    scopes_supported: ALCANCES,
    bearer_methods_supported: ["header"],
    resource_name: "Fashion Group",
  });
}
