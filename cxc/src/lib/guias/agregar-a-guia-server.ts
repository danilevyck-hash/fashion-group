/**
 * Sumar envíos etiquetados a una guía ABIERTA (30-nov-2026,
 * `AGREGAR_ETIQUETAS_A_GUIA_2026_11`). Vive aparte de `etiquetas-server.ts`
 * porque esa capa, por candado, no escribe `guia_items` ni `guia_transporte`.
 */
import { supabaseServer } from "@/lib/supabase-server";
import type { EtiquetaFila } from "@/lib/guias/etiquetas";
import { agruparEnEnvios, marcarEnvio, type RenglonConEtiquetas } from "@/lib/guias/etiquetas-por-envio";
import { guiaYaDespachada } from "@/lib/guias/modo-despacho";
import { AVISO_MIGRACION, importarEtiquetas, leerEtiquetas, type ErrorConTabla } from "@/lib/guias/etiquetas-server";

export type ResultadoAgregar =
  | { ok: true; renglones: number; atadas: number }
  | { ok: false; status: 400 | 404 | 409 | 500 | 503; error: string };

/**
 * 🔴 SUMAR ENVÍOS ETIQUETADOS A UNA GUÍA ABIERTA (30-nov-2026,
 * `AGREGAR_ETIQUETAS_A_GUIA_2026_11`). Un renglón por envío armado con
 * `marcarEnvio` —la MISMA función de Nueva guía: bultos = cajas del envío, la
 * regla del PUT— y después `importarEtiquetas` las ata. Completada → 400 (como
 * el PUT); el estado leído se escribe con guarda y si otro la cambió → 409; lo
 * que ya salió en otra guía se salta.
 */
export async function agregarEtiquetasAGuia(guiaId: string, ids: readonly number[]): Promise<ResultadoAgregar> {
  const { data: guia, error: gErr } = await supabaseServer
    .from("guia_transporte")
    .select("id, estado, deleted")
    .eq("id", guiaId)
    .maybeSingle();
  if (gErr) return { ok: false, status: 500, error: "No se pudo leer la guía. Intenta de nuevo en unos segundos." };
  const g = guia as { estado: string | null; deleted: boolean | null } | null;
  if (!g || g.deleted) return { ok: false, status: 404, error: "Guía no encontrada" };
  if (guiaYaDespachada(g.estado)) return { ok: false, status: 400, error: "Guía ya despachada, no se puede editar" };

  let etiquetas: EtiquetaFila[];
  try {
    etiquetas = await leerEtiquetas();
  } catch (e) {
    if ((e as ErrorConTabla).tablaAusente) return { ok: false, status: 503, error: AVISO_MIGRACION };
    return { ok: false, status: 500, error: "No se pudieron leer las etiquetas" };
  }
  const pedidas = new Set(ids.map(Number));
  const libres = etiquetas.filter((e) => pedidas.has(e.id) && e.guia_numero === null);
  if (libres.length === 0) return { ok: true, renglones: 0, atadas: 0 };

  // La misma guarda del PUT: se reescribe el estado LEÍDO; si cambió, nada se escribe.
  const base = supabaseServer.from("guia_transporte").update({ estado: g.estado }).eq("id", guiaId);
  const { data: escritas, error: wErr } = await (g.estado == null ? base.is("estado", null) : base.eq("estado", g.estado)).select("id");
  if (wErr) return { ok: false, status: 500, error: "No se pudo guardar. Intenta de nuevo en unos segundos." };
  if (!escritas || escritas.length === 0) {
    return { ok: false, status: 409, error: "La guía cambió mientras la editabas. Vuelve a abrirla." };
  }

  const { data: ultimos } = await supabaseServer
    .from("guia_items")
    .select("orden")
    .eq("guia_id", guiaId)
    .eq("deleted", false)
    .order("orden", { ascending: false })
    .limit(1);
  const desde = Math.max(0, Number((ultimos as Array<{ orden: number }> | null)?.[0]?.orden ?? 0));
  const renglones = agruparEnEnvios(libres).reduce<RenglonConEtiquetas[]>((it, v) => marcarEnvio(it, v, true), []);
  const filas = renglones.map((r, i) => ({
    guia_id: guiaId,
    orden: desde + i + 1,
    cliente: r.cliente || "",
    cliente_codigo: r.cliente_codigo || null,
    direccion: r.direccion || "",
    empresa: r.empresa || "",
    facturas: r.facturas || "",
    bultos: r.bultos || 0,
    numero_guia_transp: "",
  }));
  const { error: iErr } = await supabaseServer.from("guia_items").insert(filas);
  if (iErr) return { ok: false, status: 500, error: "No se pudo agregar a la guía. Intenta de nuevo." };

  const r = await importarEtiquetas(guiaId, libres.map((e) => e.id));
  return { ok: true, renglones: filas.length, atadas: r.ok ? r.atadas : 0 };
}
