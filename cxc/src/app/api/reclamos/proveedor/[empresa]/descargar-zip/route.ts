// «Descargar ZIP» de Reclamos (1-dic-2026, `RECLAMOS_ZIP_2026_12`): el Excel
// del reclamo primero y, sueltos al lado, la factura y las fotos (bucket
// privado, bajadas con el service role, las MISMAS del correo al proveedor).
// Varios reclamos = una carpeta por reclamo. Los nombres: `zip-reclamo.ts`.
import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { supabaseServer } from "@/lib/supabase-server";
import { requireRole } from "@/lib/requireRole";
import { buildBulkReclamosExcel, type ReclamoFull } from "@/lib/reclamos/excel-bulk";
import { fetchReclamosParaProveedor, type BulkSelector } from "@/lib/reclamos/fetch-empresa";
import { avisoTodoSobrante } from "@/lib/reclamos/sobrante";
import { candidatosDeReclamos } from "@/lib/reclamos/adjuntos";
import { marcarReclamados } from "@/lib/reclamos/marcar-reclamado";
import { rutasDelZip, tituloDelReclamo, type ArchivoDeReclamo } from "@/lib/reclamos/zip-reclamo";
import { RECLAMOS_ZIP_2026_12 } from "@/lib/ui/reclamos-2026-12";
import { hoyPanama } from "@/lib/fecha-panama";

export const dynamic = "force-dynamic";
// Bajar y achicar las fotos, igual que el correo.
export const maxDuration = 120;

export async function POST(req: NextRequest, { params }: { params: { empresa: string } }) {
  const auth = requireRole(req, ["admin", "secretaria"]);
  if (auth instanceof NextResponse) return auth;
  if (!RECLAMOS_ZIP_2026_12) return NextResponse.json({ error: "No disponible" }, { status: 404 });

  try {
    const empresa = decodeURIComponent(params.empresa || "");
    if (!empresa) return NextResponse.json({ error: "Empresa requerida" }, { status: 400 });

    const body = (await req.json().catch(() => ({}))) as BulkSelector;
    const { reclamos, soloSobrante } = await fetchReclamosParaProveedor<ReclamoFull & { factura_pdf_path?: string | null }>(empresa, body);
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

    const archivos: ArchivoDeReclamo[] = [];
    for (const r of reclamos) {
      const [excel, { candidatos }] = await Promise.all([
        buildBulkReclamosExcel([r], empresa, contacto),
        candidatosDeReclamos([r]),
      ]);
      archivos.push({
        nro: r.nro_reclamo,
        proveedor: r.proveedor,
        excel,
        sueltos: candidatos.map((c) => ({ nombre: c.nombre, contenido: c.contenido })),
      });
    }

    const zip = new JSZip();
    for (const a of rutasDelZip(archivos)) zip.file(a.ruta, a.contenido);
    const buf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 6 } });

    // Descargar es sacarlo de la casa: «reclamado», una sola vez (como el Excel).
    await marcarReclamados(reclamos.map((r) => r.id));

    const nombre =
      reclamos.length === 1
        ? `${tituloDelReclamo(reclamos[0].nro_reclamo, reclamos[0].proveedor)}.zip`
        : `Reclamos ${empresa} ${hoyPanama()}.zip`;
    const ascii = nombre.normalize("NFD").replace(/[^\x20-\x7E]/g, "").replace(/"/g, "");

    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nombre)}`,
        "X-Reclamos-Count": String(reclamos.length),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error interno";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
