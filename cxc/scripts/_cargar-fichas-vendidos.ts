/* ─────────────────────────────────────────────────────────────────────────────
 * CARGA ÚNICA — la ficha (rubro / subrubro / marca) de TODO lo vendido desde
 * oct-2022, también lo agotado (29-nov-2026, Daniel: opción b).
 *
 * Corre la MISMA función del cron (`syncArticuloInfo`, con su candado por empresa
 * en switch_sync_log y su freno de «Pausar Switch» en el cliente), una empresa a
 * la vez, con los frenos de la fase de fichas abiertos. Escribe solo lo que
 * escribe el cron: UPSERT del catálogo y de rubro/subrubro/marca/ficha_at. Nunca
 * DELETE.
 *
 * Lo vendido que Switch YA NO LISTA (sin fila en el catálogo) no se pide: la
 * ficha por código vuelve vacía (probado el 29-nov-2026) y la noche solo pide
 * lo que está en la lista.
 *
 *   DOTENV_CONFIG_PATH=.env.local npx tsx -r dotenv/config \
 *     scripts/_cargar-fichas-vendidos.ts [empresa ...]
 * ────────────────────────────────────────────────────────────────────────── */
import { syncArticuloInfo, EMPRESAS_CON_FICHA } from "@/lib/switch-api/sync-articulo-info";
import { supabaseServer } from "@/lib/supabase-server";

async function corriendo(empresa: string): Promise<string[]> {
  const { data } = await supabaseServer
    .from("switch_sync_log")
    .select("sync_type")
    .eq("empresa_key", empresa)
    .eq("status", "running");
  return (data ?? []).map((r) => String(r.sync_type));
}

async function main() {
  const empresas = process.argv.slice(2).length ? process.argv.slice(2) : [...EMPRESAS_CON_FICHA];
  for (const e of empresas) {
    // Una sesión por empresa a la vez: si un cron de ESA empresa está vivo, se espera.
    for (let i = 0; i < 40; i++) {
      const vivos = await corriendo(e);
      if (!vivos.length) break;
      console.log(`${e}: espero, corre ${vivos.join(",")}`);
      await new Promise((r) => setTimeout(r, 30_000));
    }
    const t0 = Date.now();
    const r = await syncArticuloInfo(e, "manual", { tope: Number.POSITIVE_INFINITY, presupuestoMs: 90 * 60_000 });
    console.log(`${e}: ${Math.round((Date.now() - t0) / 1000)} s · catálogo ${r.articulosUnicos} · fichas ${JSON.stringify(r.fichas)}`);

  }
}

main().catch((e) => { console.error(e); process.exit(1); });
