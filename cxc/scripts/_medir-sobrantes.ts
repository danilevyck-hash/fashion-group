// Solo LEE (2-dic-2026): «Por cobrar» por empresa, antes (el sobrante suma) →
// después (solo lo que nos deben). Correr: npx tsx --env-file=.env.local scripts/_medir-sobrantes.ts
import { createClient } from "@supabase/supabase-js";
import { reclamoTaxes } from "@/lib/reclamos/tax";
import { esPendiente } from "@/lib/reclamos/pendientes";
import { esSobrante } from "@/lib/reclamos/sobrante";

type It = { cantidad: number; precio_unitario: number; motivo: string | null; deleted: boolean | null };
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
const suma = (xs: It[]) => xs.reduce((a, i) => a + (Number(i.cantidad) || 0) * (Number(i.precio_unitario) || 0), 0);

(async () => {
  const { data, error } = await sb
    .from("reclamos")
    .select("nro_reclamo, empresa, estado, monto_reclamado_snapshot, reclamo_items(cantidad, precio_unitario, motivo, deleted)")
    .eq("deleted", false);
  if (error) throw error;
  const t: Record<string, { n: number; antes: number; despues: number; sobrante: number; soloSobrante: string[] }> = {};
  for (const r of data ?? []) {
    const items = ((r.reclamo_items ?? []) as It[]).filter((i) => !i.deleted);
    const sob = items.filter((i) => esSobrante(i));
    // Con impuestos = lo que sale en la tabla «Sobrante de mercancía — a favor del proveedor».
    if (sob.length) console.log(r.nro_reclamo, r.empresa, r.estado, "snapshot", r.monto_reclamado_snapshot, `${sob.length}/${items.length} sobrantes`, suma(sob).toFixed(2), "con impuestos", reclamoTaxes(r.empresa, suma(sob)).total.toFixed(2));
    if (!esPendiente(r)) continue;
    const e = (t[r.empresa] ??= { n: 0, antes: 0, despues: 0, sobrante: 0, soloSobrante: [] });
    e.n++;
    e.antes += reclamoTaxes(r.empresa, suma(items)).total;
    e.despues += reclamoTaxes(r.empresa, suma(items.filter((i) => !esSobrante(i)))).total;
    if (sob.length) e.sobrante += reclamoTaxes(r.empresa, suma(sob)).total;
    if (items.length && sob.length === items.length) e.soloSobrante.push(r.nro_reclamo);
  }
  for (const [emp, e] of Object.entries(t)) {
    console.log(`${emp}: ${e.n} por cobrar · $${e.antes.toFixed(2)} → $${e.despues.toFixed(2)} · sobrante aparte $${e.sobrante.toFixed(2)}${e.soloSobrante.length ? ` · 100% sobrante: ${e.soloSobrante.join(", ")}` : ""}`);
  }
})();
