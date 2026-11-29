import { supabaseServer } from "@/lib/supabase-server";
import { LLAMADAS_POR_MINUTO } from "./config";

/** Llamadas (consultas y gestiones) del último minuto. Si no se puede contar, se frena. */
export async function excedeLimite(): Promise<boolean> {
  const desde = new Date(Date.now() - 60_000).toISOString();
  const { count, error } = await supabaseServer.from("activity_logs")
    .select("id", { count: "exact", head: true })
    .eq("entity_type", "conector_claude").in("action", ["conector_claude_consulta", "conector_claude_gestion"]).gte("created_at", desde);
  if (error) return true; // ante la duda, no
  return (count ?? 0) >= LLAMADAS_POR_MINUTO;
}
