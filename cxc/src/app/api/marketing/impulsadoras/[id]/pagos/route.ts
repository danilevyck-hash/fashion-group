import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/requireRole";
import {
  registrarPagoImpulsadora,
  historialPagosImpulsadora,
  anularPagoImpulsadora,
} from "@/lib/marketing/impulsadoras";
import { firmarPath } from "@/lib/marketing/storage";
import { esErrorDeDuplicado } from "@/lib/marketing/puerta-gasto";
import { logActivity } from "@/lib/log-activity";
import type { RegistrarPagoImpulsadoraInput } from "@/lib/marketing/types";
import { MKT_IMPULSADORAS_2026_11 } from "@/lib/ui/mkt-impulsadoras-2026-11";

export const dynamic = "force-dynamic";

const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/marketing/impulsadoras/[id]/pagos — registra un pago por PERÍODO
// TRABAJADO (desde/hasta: quincena, mes completo o un solo día).
// Crea 1 factura por marca (estado Pagado). Con `MKT_IMPULSADORAS_2026_11`
// apagado lleva el comprobante adjunto y es OBLIGATORIO (sin él, 400); prendido
// no se pide y cada pago recibe su «Comprobante de pago» (CP-0001…).
// Dos pagos en el mismo mes se permiten; lo que se rechaza es que el período
// se solape con otro pago ya registrado (ver registrarPagoImpulsadora).
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = requireRole(req, ["admin", "secretaria"]);
  if (auth instanceof NextResponse) return auth;
  if (!uuidRegex.test(params.id)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }
  try {
    const body = (await req.json()) as Partial<RegistrarPagoImpulsadoraInput>;
    if (!body?.desde || !body?.hasta || body.monto === undefined) {
      return NextResponse.json(
        { error: "Faltan campos obligatorios" },
        { status: 400 },
      );
    }
    // 🔴 30-nov-2026: con `MKT_IMPULSADORAS_2026_11` el pago ya NO pide
    // comprobante (los viáticos van aparte; el sistema genera el comprobante de pago).
    if (!MKT_IMPULSADORAS_2026_11 && !body.comprobante?.path) {
      return NextResponse.json(
        { error: "El comprobante es obligatorio" },
        { status: 400 },
      );
    }
    const res = await registrarPagoImpulsadora(params.id, {
      desde: body.desde,
      hasta: body.hasta,
      monto: Number(body.monto),
      comprobante: body.comprobante ?? null,
      // Foto OPCIONAL del pago (evento/activación) — distinta del comprobante.
      // `fotoGuardada` en la respuesta le dice a la pantalla si entró o no.
      foto: body.foto ?? null,
      // Las tres columnas del rediseño (22-sep-2026, pieza A): si no vienen,
      // no se escriben.
      seReporta: body.seReporta,
      tiendaCodigo: body.tiendaCodigo,
      nota: body.nota,
    });
    logActivity(
      auth.role,
      "impulsadora_pago",
      "marketing",
      {
        id: params.id,
        desde: body.desde,
        hasta: body.hasta,
        monto: body.monto,
        facturas: res.facturasCreadas,
      },
      auth.userName,
    ).catch(() => {});
    return NextResponse.json(res);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error";
    // 🔴 El duplicado (misma impulsadora, mismo monto, mismo inicio de
    // período) contesta 400 y no escribió nada.
    if (esErrorDeDuplicado(err)) {
      return NextResponse.json({ error: message, duplicado: true }, { status: 400 });
    }
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

// GET /api/marketing/impulsadoras/[id]/pagos — historial COMPLETO de pagos.
//
// 🩸 Antes no existía y por eso el módulo era de solo escritura: los pagos se
// guardaban desde abril-2024 pero la pantalla solo enseñaba los últimos 3
// períodos como texto. Daniel: *"quiero ver y editar el historial"*.
//
// Incluye los ANULADOS, marcados: esconderlos sería esconder justo lo que
// alguien viene a auditar. El comprobante se devuelve ya FIRMADO (el path de
// Storage no sirve solo).
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = requireRole(req, ["admin", "secretaria"]);
  if (auth instanceof NextResponse) return auth;
  if (!uuidRegex.test(params.id)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }
  try {
    const pagos = await historialPagosImpulsadora(params.id);
    // Firmar en paralelo. Si una firma falla, ese pago queda sin enlace pero el
    // historial se muestra igual — perder el comprobante de uno no puede
    // esconder los otros nueve.
    const conUrl = await Promise.all(
      pagos.map(async (p) => {
        // 🔴 30-nov-2026: la planilla de viáticos ya no se lee (se esconde, no se borra).
        if (MKT_IMPULSADORAS_2026_11 || !p.comprobantePath) return { ...p, comprobantePath: null, comprobanteUrl: null };
        try {
          return { ...p, comprobanteUrl: await firmarPath(p.comprobantePath) };
        } catch {
          return { ...p, comprobanteUrl: null };
        }
      }),
    );
    return NextResponse.json({ pagos: conUrl });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error";
    console.error("marketing/impulsadoras/[id]/pagos GET:", message);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

// DELETE /api/marketing/impulsadoras/[id]/pagos?ref=IMP-2026-06-01 — ANULA un
// pago (no lo borra).
//
// ⚠️ Anular, no borrar: los pagos alimentan el reporte por marca, la card de
// marca y el Excel de gastos, y los tres filtran por `anulado_en` (verificado
// uno por uno). Anular lo saca de TODOS esos números y deja rastro de que el
// gasto existió y por qué se dio de baja.
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  const auth = requireRole(req, ["admin", "secretaria"]);
  if (auth instanceof NextResponse) return auth;
  if (!uuidRegex.test(params.id)) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }
  try {
    const ref = req.nextUrl.searchParams.get("ref") ?? "";
    const motivo = req.nextUrl.searchParams.get("motivo") ?? "";
    const res = await anularPagoImpulsadora(params.id, ref, motivo);
    logActivity(
      auth.role,
      "impulsadora_pago_anulado",
      "marketing",
      { id: params.id, ref, motivo, filas: res.filasAnuladas },
      auth.userName,
    ).catch(() => {});
    return NextResponse.json(res);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error";
    console.error("marketing/impulsadoras/[id]/pagos DELETE:", message);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
