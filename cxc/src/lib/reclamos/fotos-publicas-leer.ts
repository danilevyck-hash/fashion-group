// La lectura de la página pública `/reclamos/fotos/<id>` (2-dic-2026). Aparte
// de `fotos-publicas.ts` para que el Excel no cargue el cliente de la base.

import { supabaseServer } from "@/lib/supabase-server";
import { firmarFotos } from "./fotos-storage";

export interface FotosReclamo {
  nombre: string;
  fotos: { url: string; nombre: string }[];
}

/** null = el reclamo no existe o está borrado (la página da 404). */
export async function getFotosReclamo(reclamoId: string): Promise<FotosReclamo | null> {
  const { data: rec } = await supabaseServer
    .from("reclamos")
    .select("nro_reclamo, empresa, reclamo_fotos(storage_path, created_at)")
    .eq("id", reclamoId)
    .eq("deleted", false)
    .maybeSingle();
  if (!rec) return null;

  const nro = String(rec.nro_reclamo ?? "").trim() || "Reclamo";
  const empresa = String(rec.empresa ?? "").trim();
  const filas = ((rec.reclamo_fotos as { storage_path: string; created_at: string | null }[] | null) ?? [])
    .slice()
    .sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""));
  const firmadas = await firmarFotos(filas);
  return {
    nombre: empresa ? `Reclamo ${nro} · ${empresa}` : `Reclamo ${nro}`,
    fotos: firmadas.filter((f) => !!f.url).map((f, i) => ({ url: f.url, nombre: `Foto ${i + 1}` })),
  };
}
