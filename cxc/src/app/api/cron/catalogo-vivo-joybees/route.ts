import type { NextRequest } from "next/server";
import { respuestaSiSwitchEnPausa } from "@/lib/switch-api/pausa-cron";
import { cronCatalogoVivo } from "@/lib/catalogo/catalogo-vivo-cron";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export function GET(req: NextRequest) {
  return cronCatalogoVivo(req, "joybees", async () => await respuestaSiSwitchEnPausa("catalogo-vivo-joybees"));
}
