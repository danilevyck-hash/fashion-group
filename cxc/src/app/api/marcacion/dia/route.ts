// GET /api/marcacion/dia?dia=AAAA-MM-DD — «Marcaciones del día» (29-nov-2026).
// SOLO LEE. 🔴 Solo `admin`, decidido aquí (403 al resto). Todas las marcas del
// día: teléfono y relojes, con la hora CORREGIDA y el reloj resuelto.

import { NextResponse, type NextRequest } from "next/server";
import { requireMarcacion } from "@/lib/marcacion/acceso";
import { leerMarcasEfectivas } from "@/lib/asistencia/quien-marco-server";
import { supabaseServer } from "@/lib/supabase-server";
import { hoyPanama } from "@/lib/fecha-panama";
import { diaElegido } from "@/lib/ui/marcaciones-dia-2026-11";
import { MARCACION_TODOS_DEL_DIA, ROLES_TODOS_DEL_DIA, origenDeLaMarca } from "@/lib/ui/marcacion-todos-del-dia-2026-11";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = requireMarcacion(req);
  if (auth instanceof NextResponse) return auth;
  if (!MARCACION_TODOS_DEL_DIA || !(ROLES_TODOS_DEL_DIA as readonly string[]).includes(auth.role)) {
    return NextResponse.json({ error: "Sin permiso" }, { status: 403 });
  }
  const dia = diaElegido(req.nextUrl.searchParams.get("dia"), hoyPanama());
  try {
    const [marcas, { data: fichas }] = await Promise.all([
      leerMarcasEfectivas(dia, dia),
      supabaseServer.from("asistencia_personas").select("empleado_codigo, nombre, empresa"),
    ]);
    const nombreDe = new Map<string, string>();
    const empresaDe = new Map<string, string>();
    for (const f of (fichas ?? []) as Array<{ empleado_codigo: string; nombre: string | null; empresa: string | null }>) {
      if (f.nombre) nombreDe.set(String(f.empleado_codigo).trim(), f.nombre);
      if (f.empresa) empresaDe.set(String(f.empleado_codigo).trim(), f.empresa);
    }
    const filas = marcas
      .map((m) => {
        const codigo = String(m.empleado_codigo ?? "").trim();
        return {
          codigo,
          // La ficha manda: el nombre del reloj puede ser de otro (el 5 de dos relojes).
          nombre: nombreDe.get(codigo) ?? m.empleado_nombre ?? codigo,
          // La empresa de la FICHA, para el filtro de la pantalla. Sin ficha, null.
          empresa: empresaDe.get(codigo) ?? null,
          ocurrioEn: m.ocurrio_en,
          origen: origenDeLaMarca((m as { dispositivo?: string | null }).dispositivo),
        };
      })
      .sort((a, b) => a.ocurrioEn.localeCompare(b.ocurrioEn));
    return NextResponse.json({ dia, filas });
  } catch (e) {
    console.error("[marcacion dia]", e instanceof Error ? e.message : e);
    return NextResponse.json(
      { error: "No se pudieron leer las marcaciones. Intenta de nuevo en unos segundos." },
      { status: 500 },
    );
  }
}
