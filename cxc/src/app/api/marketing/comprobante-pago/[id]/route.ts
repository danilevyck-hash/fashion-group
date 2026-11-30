import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/requireRole";
import { ROLES_MARKETING } from "@/lib/marketing/roles";
import { verifyComprobantePagoToken } from "@/lib/marketing/gallery-token";
import { buildComprobantePagoPdf, nombreArchivoComprobantePago } from "@/lib/marketing/comprobante-pago";
import { cargarComprobantesPago } from "@/lib/marketing/comprobante-pago-server";
import { MKT_IMPULSADORAS_2026_11 } from "@/lib/ui/mkt-impulsadoras-2026-11";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// GET /api/marketing/comprobante-pago/[facturaId][?t=<token>]
//
// El «Comprobante de pago» del pago de una impulsadora (30-nov-2026), en PDF
// (`lib/marketing/comprobante-pago.ts`, el MISMO generador de la tarjeta y
// del ZIP). Dos puertas, como el comprobante de entrega de mobiliario:
//   - `?t=<token>` HMAC de scope "comprobante-pago" → el enlace del Excel del ZIP.
//   - sesión de Marketing (incluye a contabilidad, que solo mira).
// FAIL-CLOSED: sin token válido y sin sesión, 401/403.

const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  if (!MKT_IMPULSADORAS_2026_11) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  const id = decodeURIComponent(params.id);
  if (!uuidRegex.test(id)) return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  if (!verifyComprobantePagoToken(id, req.nextUrl.searchParams.get("t"))) {
    const auth = requireRole(req, [...ROLES_MARKETING]);
    if (auth instanceof NextResponse) return auth;
  }

  try {
    const datos = (await cargarComprobantesPago({ facturaIds: [id] })).get(id);
    if (!datos) return NextResponse.json({ error: "Pago no encontrado" }, { status: 404 });
    const pdf = buildComprobantePagoPdf(datos);
    const nombre = nombreArchivoComprobantePago(datos);
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="comprobante-pago.pdf"; filename*=UTF-8''${encodeURIComponent(nombre)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/marketing/comprobante-pago/[id]:", err instanceof Error ? err.message : String(err));
    return NextResponse.json({ error: "No se pudo generar el comprobante. Vuelve a intentarlo." }, { status: 500 });
  }
}
