import { supabaseServer } from "@/lib/supabase-server";
import { MKT_ENLACES_COMO_EL_ZIP_2026_12 } from "@/lib/ui/marketing-2026-12";
import { firmarAdjuntos } from "./storage";
import type { MkAdjunto } from "./types";
import {
  codigoDeTiendaDelGasto,
  papelesDelClienteEnElCobro,
  type AdjuntoFila,
  type PapelesDelCliente,
  type ZipMarcaOpciones,
} from "./zip-marca";

// TTL de las URLs firmadas de las fotos de la galería. La galería re-firma en
// cada carga, pero el default de storage.ts (1 hora) hacía que las fotos
// vencieran ("exp claim timestamp check failed") si la página quedaba abierta o
// cacheada un rato. 1 año = en la práctica no expira (el acceso lo controla el
// token HMAC del cliente, no la duración del link).
const GALERIA_LINK_TTL_SECONDS = 60 * 60 * 24 * 365;

/**
 * Datos de la galería pública de un cliente.
 *
 * SEGURIDAD: expone ÚNICAMENTE el nombre del cliente y las URLs firmadas de sus
 * fotos. NUNCA montos, conceptos, proveedores, ni datos de otros clientes.
 */
export interface GaleriaFoto {
  url: string;
  nombre: string;
}

export interface GaleriaCliente {
  nombre: string;
  fotos: GaleriaFoto[];
}

interface FacturaDelCliente {
  id: string;
  proyecto_id: string | null;
  tienda_codigo: string | null;
  fecha_factura: string | null;
}

/**
 * 🔴 PURA (2-dic-2026). Todo lo del cliente, de todos los períodos, con las
 * MISMAS reglas del ZIP (`armarFotosPorCarpeta`): la tienda del gasto es la de
 * la factura y, sin ella, la de su proyecto; fotos = las de instalación de sus
 * facturas + las de sus proyectos + las de la TIENDA (sin proyecto).
 * 🩸 Antes solo miraba lo que colgaba de un PROYECTO, y el gasto nuevo nace
 * sin proyecto: Nova Lux (D-170) decía «Ver todas las fotos (1)» y abría 0.
 */
export function papelesDelClienteSinCobro(
  codigo: string,
  datos: {
    proyectos: ReadonlyArray<{ id: string; tienda_codigo: string | null; anulado_en: string | null }>;
    facturas: ReadonlyArray<FacturaDelCliente & { anulado_en: string | null }>;
    adjuntos: ReadonlyArray<AdjuntoFila>;
  },
): PapelesDelCliente {
  const cod = codigo.trim().toUpperCase();
  const proyectoById = new Map(datos.proyectos.map((p) => [String(p.id), p]));
  const proyectosVivos = new Set(
    datos.proyectos
      .filter((p) => !p.anulado_en && (p.tienda_codigo ?? "").trim().toUpperCase() === cod)
      .map((p) => String(p.id)),
  );
  const facturas = datos.facturas
    .filter((f) => {
      if (f.anulado_en) return false;
      const p = f.proyecto_id ? proyectoById.get(String(f.proyecto_id)) : undefined;
      if (p?.anulado_en) return false;
      const tienda = codigoDeTiendaDelGasto(f, p ? { ...p, nombre: null, tienda: null } : undefined);
      return (tienda ?? "").toUpperCase() === cod;
    })
    .sort((a, b) => ((a.fecha_factura ?? "") < (b.fecha_factura ?? "") ? -1 : 1));
  const facturaIds = facturas.map((f) => String(f.id));
  const deSusFacturas = new Set(facturaIds);
  const fotos = datos.adjuntos.filter(
    (a) =>
      (a.tipo === "foto_instalacion" && !!a.factura_id && deSusFacturas.has(String(a.factura_id))) ||
      (a.tipo === "foto_proyecto" &&
        (a.proyecto_id
          ? proyectosVivos.has(String(a.proyecto_id))
          : (a.tienda_codigo ?? "").trim().toUpperCase() === cod)),
  );
  return { fotos, facturaIds };
}

/** Lee de la base lo que `papelesDelClienteSinCobro` necesita, solo de ese cliente. */
async function leerPapelesSinCobro(codigo: string): Promise<PapelesDelCliente> {
  const { data: proys } = await supabaseServer
    .from("mk_proyectos")
    .select("id, tienda_codigo, anulado_en")
    .eq("tienda_codigo", codigo);
  const proyIds = (proys ?? []).map((p) => String((p as { id: string }).id));
  const filtro = proyIds.length
    ? `tienda_codigo.eq."${codigo}",proyecto_id.in.(${proyIds.join(",")})`
    : `tienda_codigo.eq."${codigo}"`;
  const { data: facts } = await supabaseServer
    .from("mk_facturas")
    .select("id, proyecto_id, tienda_codigo, fecha_factura, anulado_en")
    .or(filtro);
  // Los proyectos de facturas con tienda propia también hacen falta (anulado).
  const extra = (facts ?? [])
    .map((f) => (f as { proyecto_id: string | null }).proyecto_id)
    .filter((id): id is string => !!id && !proyIds.includes(String(id)));
  const { data: proysExtra } = extra.length
    ? await supabaseServer.from("mk_proyectos").select("id, tienda_codigo, anulado_en").in("id", extra)
    : { data: [] };
  const facturaIds = (facts ?? []).map((f) => String((f as { id: string }).id));
  const cols = "id, tipo, factura_id, proyecto_id, url, nombre_original, tienda_codigo, periodo_id";
  const [porFactura, porProyecto, porTienda] = await Promise.all([
    facturaIds.length
      ? supabaseServer.from("mk_adjuntos").select(cols).in("factura_id", facturaIds)
      : Promise.resolve({ data: [] }),
    proyIds.length
      ? supabaseServer.from("mk_adjuntos").select(cols).in("proyecto_id", proyIds)
      : Promise.resolve({ data: [] }),
    supabaseServer.from("mk_adjuntos").select(cols).eq("tienda_codigo", codigo).is("proyecto_id", null),
  ]);
  const adjuntos = new Map<string, AdjuntoFila>();
  for (const a of [...(porFactura.data ?? []), ...(porProyecto.data ?? []), ...(porTienda.data ?? [])] as AdjuntoFila[]) {
    adjuntos.set(String(a.id), a);
  }
  return papelesDelClienteSinCobro(codigo, {
    proyectos: [...(proys ?? []), ...(proysExtra ?? [])] as Array<{ id: string; tienda_codigo: string | null; anulado_en: string | null }>,
    facturas: (facts ?? []) as Array<FacturaDelCliente & { anulado_en: string | null }>,
    adjuntos: Array.from(adjuntos.values()),
  });
}

/**
 * 🔴 UNA SOLA PUERTA para la galería y el PDF de «Ver todas las facturas»:
 * con la marca (y el período) del enlace, lo que el ZIP de ese cobro trae del
 * cliente; sin ella (enlaces viejos) o si el cobro no se puede preparar, todo
 * lo del cliente con las reglas del ZIP.
 */
export async function papelesDelCliente(
  codigo: string,
  cobro?: ZipMarcaOpciones | null,
): Promise<PapelesDelCliente> {
  if (cobro?.marcaCodigo) {
    const exacto = await papelesDelClienteEnElCobro(cobro, codigo);
    if (exacto) return exacto;
  }
  return leerPapelesSinCobro(codigo);
}

/** Lo de antes (interruptor apagado): solo las fotos de sus proyectos. */
async function fotosDeProyectos(clienteCodigo: string): Promise<AdjuntoFila[]> {
  const { data: proys } = await supabaseServer
    .from("mk_proyectos")
    .select("id")
    .eq("tienda_codigo", clienteCodigo)
    .is("anulado_en", null);
  const ids = (proys ?? []).map((p) => String((p as { id: string }).id));
  if (ids.length === 0) return [];
  const { data: adjs } = await supabaseServer
    .from("mk_adjuntos")
    .select("id, proyecto_id, factura_id, tipo, url, nombre_original, size_bytes, created_at")
    .in("proyecto_id", ids)
    .eq("tipo", "foto_proyecto")
    .order("created_at", { ascending: false });
  return (adjs ?? []) as AdjuntoFila[];
}

export async function getGaleriaCliente(
  clienteCodigo: string,
  cobro?: ZipMarcaOpciones | null,
): Promise<GaleriaCliente> {
  const { data: cli } = await supabaseServer
    .from("clientes_master")
    .select("nombre")
    .eq("codigo", clienteCodigo)
    .maybeSingle();
  const nombre = ((cli?.nombre as string | undefined) ?? "").trim() || clienteCodigo;

  const adjs = MKT_ENLACES_COMO_EL_ZIP_2026_12
    ? (await papelesDelCliente(clienteCodigo, cobro)).fotos
    : await fotosDeProyectos(clienteCodigo);
  if (adjs.length === 0) return { nombre, fotos: [] };

  const firmadas = await firmarAdjuntos(adjs as unknown as MkAdjunto[], GALERIA_LINK_TTL_SECONDS);
  const fotos: GaleriaFoto[] = firmadas
    .filter((a) => !!a.url)
    .map((a) => ({ url: a.url, nombre: a.nombre_original ?? "Foto" }));

  return { nombre, fotos };
}
