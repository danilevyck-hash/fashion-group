// Cuadre del desglose del inventario (rubro · subrubro · marca) contra producción (SOLO LEE). Corre el cuerpo
// de inventario_por_tipo_v1 por la API de administración (no necesita la función
// creada) y lo agrupa con el módulo puro. Uso: npx tsx scripts/_medir-inventario-por-tipo.ts
import fs from "node:fs";
import path from "node:path";
import { agruparInventarioPorTipo, type FilaInventarioTipo } from "../src/lib/vista-general/inventario-por-tipo";

const RAIZ = path.resolve(new URL("..", import.meta.url).pathname);
const env = fs.readFileSync(path.join(RAIZ, ".env.local"), "utf8");
const TOKEN = (env.match(/^SUPABASE_ACCESS_TOKEN=(.*)$/m)?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
const SEIS = ["vistana", "fashion_wear", "fashion_shoes", "active_shoes", "active_wear", "joystep"];

async function sql<T>(query: string): Promise<T[]> {
  const r = await fetch("https://api.supabase.com/v1/projects/rspocgqhtpveytgbtler/database/query", {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.json() as Promise<T[]>;
}

const mig = fs.readFileSync(path.join(RAIZ, "supabase/migrations/20270205120000_inventario_por_tipo.sql"), "utf8");
const cuerpo = mig.split("$fn$")[1];

async function main() {
  const cortes = await sql<{ e: string; ini: string }>(
    `select distinct on (empresa_key) empresa_key e, (started_at - interval '10 min') ini from switch_sync_log where sync_type='articulo_info' and status='success' and records_inserted>0 order by empresa_key, started_at desc`,
  );
  const pc = JSON.stringify(Object.fromEntries(cortes.map((c) => [c.e, c.ini])));
  const filas = await sql<FilaInventarioTipo>(cuerpo.replaceAll("p_cortes", `'${pc}'::jsonb`));
  const out: Record<string, unknown> = {};
  for (const [k, emps] of [["active_shoes", ["active_shoes"]], ["grupo", SEIS], ["american_classic", ["american_classic"]], ...SEIS.filter((e) => e !== "active_shoes").map((e) => [e, [e]])] as [string, string[]][]) {
    const t = agruparInventarioPorTipo(filas, emps);
    out[k] = t;
    const tot = t.reduce((a, x) => ({ u: a.u + x.unidades, p: a.p + x.venta, c: a.c + x.costo }), { u: 0, p: 0, c: 0 });
    console.log(`\n== ${k}  total u=${tot.u} venta=${tot.p.toFixed(0)} costo=${tot.c.toFixed(0)}`);
    for (const x of t) console.log(`${x.tipo.padEnd(24)} ${String(x.unidades).padStart(8)} ${x.venta.toFixed(0).padStart(10)} ${x.costo.toFixed(0).padStart(10)}`);
  }
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
}
main().catch((e) => { console.error(e); process.exit(1); });
