/**
 * Los datos del «Comprobante de pago» de cada pago de impulsadora
 * (30-nov-2026), leídos de la base. El papel lo arma `comprobante-pago.ts`.
 *
 * 🔴 EL N.º LO DA LA BASE, UNA SOLA PUERTA: `mk_asignar_comprobante_pago`
 * (migración 20270209120000) da el siguiente de la empresa, con candado, y si
 * la factura ya tiene número devuelve el mismo. Se pide al registrar el pago y,
 * si aquella vez falló, la primera vez que alguien mira el comprobante.
 * Falla ABIERTA: sin la tabla (migración sin aplicar) el papel sale con
 * «CP pendiente» y nada se rompe.
 */
import { supabaseServer } from "@/lib/supabase-server";
import { periodoDelPago, type DatosComprobantePago } from "./comprobante-pago";

/** Da (o devuelve) el N.º del comprobante de esa factura. `null` si no se pudo. */
export async function asignarNumeroComprobantePago(facturaId: string): Promise<number | null> {
  try {
    const { data, error } = await supabaseServer.rpc("mk_asignar_comprobante_pago", { p_factura_id: facturaId });
    if (error) {
      console.error("[marketing/comprobante-pago] asignar:", error.message);
      return null;
    }
    const n = Number(data);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch (e) {
    console.error("[marketing/comprobante-pago] asignar:", e instanceof Error ? e.message : String(e));
    return null;
  }
}

interface FilaPago {
  id: string;
  impulsadora_id: string | null;
  proveedor: string | null;
  periodo_desde: string | null;
  periodo_hasta: string | null;
  impulsadora_mes: string | null;
  total: number | string | null;
}

/**
 * Los comprobantes de los pagos VIGENTES (sin anular) de esas impulsadoras, o
 * de esas facturas. Solo pagos de impulsadora; uno por factura.
 */
export async function cargarComprobantesPago(
  filtro: { impulsadoraIds?: readonly string[]; facturaIds?: readonly string[] },
): Promise<Map<string, DatosComprobantePago>> {
  const out = new Map<string, DatosComprobantePago>();
  const imp = [...new Set(filtro.impulsadoraIds ?? [])];
  const fac = [...new Set(filtro.facturaIds ?? [])];
  if (imp.length === 0 && fac.length === 0) return out;

  let q = supabaseServer
    .from("mk_facturas")
    .select("id, impulsadora_id, proveedor, periodo_desde, periodo_hasta, impulsadora_mes, total")
    .not("impulsadora_id", "is", null)
    .is("anulado_en", null);
  q = imp.length > 0 ? q.in("impulsadora_id", imp) : q.in("id", fac);
  const { data: pagos, error } = await q;
  if (error) throw new Error(`cargarComprobantesPago: ${error.message}`);
  const filas = (pagos ?? []) as FilaPago[];
  if (filas.length === 0) return out;
  const ids = filas.map((f) => String(f.id));

  const [fmRes, numRes] = await Promise.all([
    supabaseServer.from("mk_factura_marcas").select("factura_id, marca_id, empresa_pagadora_codigo").in("factura_id", ids),
    supabaseServer.from("mk_comprobantes_pago").select("factura_id, numero").in("factura_id", ids),
  ]);
  if (fmRes.error) throw new Error(`cargarComprobantesPago[marcas]: ${fmRes.error.message}`);
  // Sin la tabla (migración pendiente): sin número, el papel sale igual.
  if (numRes.error) console.error("[marketing/comprobante-pago] números:", numRes.error.message);
  const marcaDe = new Map<string, { marca_id: string; empresa_pagadora_codigo: string | null }>();
  for (const r of (fmRes.data ?? []) as Array<{ factura_id: string; marca_id: string; empresa_pagadora_codigo: string | null }>) {
    if (!marcaDe.has(String(r.factura_id))) marcaDe.set(String(r.factura_id), r);
  }
  const numeroDe = new Map<string, number>();
  for (const r of (numRes.data ?? []) as Array<{ factura_id: string; numero: number }>) numeroDe.set(String(r.factura_id), Number(r.numero));

  const marcaIds = [...new Set([...marcaDe.values()].map((r) => String(r.marca_id)))];
  const { data: marcas, error: mErr } = marcaIds.length
    ? await supabaseServer.from("mk_marcas").select("id, nombre, empresa_codigo").in("id", marcaIds)
    : { data: [], error: null };
  if (mErr) throw new Error(`cargarComprobantesPago[mk_marcas]: ${mErr.message}`);
  const marcaPorId = new Map(((marcas ?? []) as Array<{ id: string; nombre: string; empresa_codigo: string }>).map((m) => [String(m.id), m]));

  for (const f of filas) {
    const fm = marcaDe.get(String(f.id));
    const marca = fm ? marcaPorId.get(String(fm.marca_id)) : undefined;
    const empresaKey = (fm?.empresa_pagadora_codigo || marca?.empresa_codigo || "").trim();
    if (!marca || !empresaKey) continue; // sin marca no hay quién lo emita
    const per = periodoDelPago(f);
    if (!per) continue;
    const { desde, hasta } = per;
    let numero = numeroDe.get(String(f.id)) ?? null;
    // Si al registrar no se pudo dar el número (y la tabla existe), se da ahora.
    if (numero == null && !numRes.error) numero = await asignarNumeroComprobantePago(String(f.id));
    out.set(String(f.id), {
      facturaId: String(f.id),
      impulsadoraId: String(f.impulsadora_id),
      numero,
      empresaKey,
      // 🔴 La fecha es el ÚLTIMO DÍA DEL PERÍODO pagado, no el día del registro (Daniel, 30-nov-2026).
      fecha: hasta,
      impulsadora: String(f.proveedor ?? "").trim(),
      marca: marca.nombre,
      desde,
      hasta,
      monto: Math.round(Number(f.total ?? 0) * 100) / 100,
      mes: String(f.impulsadora_mes ?? desde).slice(0, 7),
    });
  }
  return out;
}
