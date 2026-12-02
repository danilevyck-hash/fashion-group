import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { requireRole } from "@/lib/requireRole";
import { buildBulkReclamosExcel, type ReclamoFull } from "@/lib/reclamos/excel-bulk";
import { fetchReclamosParaProveedor, type BulkSelector } from "@/lib/reclamos/fetch-empresa";
import { avisoTodoSobrante } from "@/lib/reclamos/sobrante";
import { marcarReclamados } from "@/lib/reclamos/marcar-reclamado";
import { hoyPanama } from "@/lib/fecha-panama";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest, { params }: { params: { empresa: string } }) {
  const auth = requireRole(req, ["admin", "secretaria"]);
  if (auth instanceof NextResponse) return auth;

  try {
    const empresa = decodeURIComponent(params.empresa || "");
    if (!empresa) return NextResponse.json({ error: "Empresa requerida" }, { status: 400 });

    const body = (await req.json().catch(() => ({}))) as BulkSelector;
    const { reclamos, soloSobrante } = await fetchReclamosParaProveedor<ReclamoFull>(empresa, body);
    if (!reclamos.length) {
      if (soloSobrante.length) return NextResponse.json({ error: avisoTodoSobrante(soloSobrante) }, { status: 400 });
      return NextResponse.json({ error: "No hay reclamos para los criterios indicados." }, { status: 404 });
    }

    const { data: contactos } = await supabaseServer
      .from("reclamo_contactos")
      .select("*")
      .eq("empresa", empresa)
      .limit(1);
    const contacto = contactos?.[0] || null;

    // Excel pelado con links WEB (factura firmada + fotos públicas) → abre con un
    // clic en Mac/Windows, sin extraer ni permisos. Ya no se arma ZIP con binarios.
    const buf = await buildBulkReclamosExcel(reclamos, empresa, contacto);
    // Descargar el archivo es sacarlo de la casa: «reclamado», una sola vez.
    await marcarReclamados(reclamos.map((r) => r.id));

    const safeName = empresa.replace(/[^A-Za-z0-9_-]+/g, "_");
    const filename = `Reclamos_${safeName}_${hoyPanama()}.xlsx`;

    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Reclamos-Count": String(reclamos.length),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error interno";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
