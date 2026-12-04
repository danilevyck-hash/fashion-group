// POST /api/catalogo/<marca>/public/refrescar — el catálogo vivo (3-dic-2026).
//
// Lo llama el catálogo al abrirse (público e interno). SIN sesión, por eso:
//   · nunca fuerza: el freno de 2 min, «Pausar Switch» y unirse al sync del
//     catálogo que ya corre los decide el servidor (`catalogo-vivo.ts`);
//   · no recibe nada del navegador salvo `?solo=estado` (un sondeo, que nunca
//     dispara) y no devuelve nada interno: el estado y una hora;
//   · límite por IP.
// Lo que trae de Switch corre en segundo plano (`waitUntil`).

import { NextRequest, NextResponse } from "next/server";
import { CATALOGO_VIVO_2026_12 } from "@/lib/ui/disponibilidad-2026-12";
import { MARCAS_VIVAS, permitidoPorIp, type MarcaViva } from "@/lib/catalogo/catalogo-vivo";
import { abrirCatalogoVivo } from "@/lib/catalogo/catalogo-vivo-io";
import { invalidarCatalogoPublico } from "@/lib/catalogo/cache";
import { entregarAWaitUntil } from "@/lib/catalogo/envio-en-segundo-plano";

export const dynamic = "force-dynamic";
// Lo de segundo plano vive dentro de este presupuesto (Tommy: ~365 `/stock` de a 8).
export const maxDuration = 300;

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: NextRequest, { params }: { params: { marca: string } }) {
  if (!(MARCAS_VIVAS as readonly string[]).includes(params.marca)) {
    return NextResponse.json({ error: "Marca desconocida" }, { status: 404 });
  }
  if (!CATALOGO_VIVO_2026_12) return NextResponse.json({ estado: "apagado", lastSync: null }, { headers: NO_STORE });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "desconocida";
  if (!permitidoPorIp(ip)) {
    return NextResponse.json({ error: "Demasiadas consultas seguidas." }, { status: 429, headers: NO_STORE });
  }

  const marca = params.marca as MarcaViva;
  const soloEstado = req.nextUrl.searchParams.get("solo") === "estado";
  try {
    const { respuesta, tarea } = await abrirCatalogoVivo(marca, { soloEstado });
    if (tarea) {
      const p = tarea();
      // Sin `waitUntil` (local, pruebas) se espera aquí: nunca se deja colgando.
      if (!entregarAWaitUntil(p)) await p;
    }
    // La pantalla va a pedir el catálogo de nuevo: que no le toque la copia vieja.
    const desde = req.nextUrl.searchParams.get("desde");
    if (soloEstado && respuesta.lastSync && respuesta.lastSync !== desde) invalidarCatalogoPublico(marca);
    return NextResponse.json(respuesta, { headers: NO_STORE });
  } catch (e) {
    console.error(`[catalogo-vivo ${marca}] ${e instanceof Error ? e.message : String(e)}`);
    return NextResponse.json({ estado: "error", lastSync: null }, { headers: NO_STORE });
  }
}
