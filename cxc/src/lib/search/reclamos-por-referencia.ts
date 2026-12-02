import { supabaseServer } from "@/lib/supabase-server";
import { referenciaPlana } from "@/app/reclamos/components/search";

/**
 * ⌘K › Reclamos por REFERENCIA del renglón (2-dic-2026,
 * `RECLAMOS_BUSCAR_REFERENCIA_2026_12`). La referencia se guarda pegada
 * («AM0AM14280AEP») y Daniel copia la etiqueta con espacio («AM0AM14155 BDS»):
 * se compara sin espacios, guiones ni mayúsculas, el MISMO criterio que
 * `matchReclamo` en la pantalla. En la base va como regex (`imatch`): cada
 * carácter de la búsqueda, con espacios o guiones opcionales entre ellos.
 */
export function regexDeReferencia(q: string): string | null {
  const plana = referenciaPlana(q);
  if (plana.length < 2) return null;
  return [...plana].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[\\s-]*");
}

export type ReclamoEncontrado = {
  id: string; nro_reclamo: string; nro_factura: string; empresa: string; estado: string; fecha_reclamo: string;
};

/** Hasta `limite` reclamos vivos con un renglón vivo cuya referencia coincide. Falla ABIERTA a []. */
export async function buscarReclamosPorReferencia(q: string, limite = 5): Promise<ReclamoEncontrado[]> {
  const re = regexDeReferencia(q);
  if (!re) return [];
  try {
    return await leer(re, limite);
  } catch (e) {
    console.error("[search] reclamos por referencia:", e instanceof Error ? e.message : e);
    return [];
  }
}

async function leer(re: string, limite: number): Promise<ReclamoEncontrado[]> {
  // ponytail: tope explícito de 200 renglones (muy por debajo del corte de 1.000);
  // solo se necesitan 5 reclamos distintos.
  const items = await supabaseServer
    .from("reclamo_items")
    .select("reclamo_id")
    .filter("referencia", "imatch", re)
    .or("deleted.is.null,deleted.eq.false")
    .limit(200);
  const ids = [...new Set((items.data ?? []).map((i: { reclamo_id: string }) => i.reclamo_id))];
  if (!ids.length) return [];
  const recs = await supabaseServer
    .from("reclamos")
    .select("id, nro_reclamo, nro_factura, empresa, estado, fecha_reclamo")
    .in("id", ids)
    .eq("deleted", false)
    .order("created_at", { ascending: false })
    .limit(limite);
  return (recs.data ?? []) as ReclamoEncontrado[];
}
