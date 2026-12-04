// Huecos libres de pg_cron para la disponibilidad del catálogo (4-dic-2026,
// `DISPONIBILIDAD_CON_LAS_CORRIDAS_2026_12`). Una ruta por marca para que el
// registro sea ruta ↔ horario sin ambigüedad. Solo API, misma decisión que al
// abrir (pausa, sync completo corriendo, dato < 15 min). El latido solo dice que
// pg_cron sigue llamando: Switch lento no es una alarma.
import { NextRequest, NextResponse } from "next/server";
import { logoutAllSwitchSessions } from "@/lib/switch-api/client";
import { MARCAS_CONFIG } from "@/lib/catalogo/marcas";
import { recordCronHeartbeat } from "@/lib/cron-telemetry";
import { refrescarDisponibilidadDeEmpresas } from "@/lib/catalogo/catalogo-vivo-io";
import type { MarcaViva } from "@/lib/catalogo/catalogo-vivo";

export async function cronCatalogoVivo(
  req: NextRequest,
  marca: MarcaViva,
  pausa: () => Promise<NextResponse | null>,
): Promise<NextResponse> {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ ok: false, error: "CRON_SECRET no configurado" }, { status: 500 });
  if ((req.headers.get("authorization") ?? "") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const cron = `catalogo-vivo-${marca}`;
  const enPausa = await pausa();
  if (enPausa) return enPausa;
  try {
    const disponibilidad = await refrescarDisponibilidadDeEmpresas([MARCAS_CONFIG[marca].empresaKey], cron);
    await recordCronHeartbeat(cron);
    return NextResponse.json({ ok: true, disponibilidad });
  } finally {
    await logoutAllSwitchSessions();
  }
}
