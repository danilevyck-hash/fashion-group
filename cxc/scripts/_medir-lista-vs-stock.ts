// READ-ONLY (3-dic-2026): ¿el `disponible` de /apiarticulos/lista cuadra con el
// de /apiarticulos/stock para los productos ACTIVOS de cada catálogo?
//   npx tsx scripts/_medir-lista-vs-stock.ts [marca...]
import fs from "node:fs";
for (const l of fs.readFileSync(".env.local", "utf8").split("\n")) {
  if (!l.includes("=") || l.trim().startsWith("#")) continue;
  const i = l.indexOf("=");
  const k = l.slice(0, i).trim();
  if (!process.env[k]) process.env[k] = l.slice(i + 1).trim().replace(/^"(.*)"$/, "$1");
}
// El usuario del API es el mismo del panel (medido en Fashion Wear, la única con las dos en .env.local).
for (const k of Object.keys(process.env)) {
  const m = k.match(/^SWITCH_(.+)_WEB_(USER|PASSWORD)$/);
  if (m && !process.env[`SWITCH_${m[1]}_API_${m[2]}`]) process.env[`SWITCH_${m[1]}_API_${m[2]}`] = process.env[k];
}
const num = (s: unknown) => {
  const n = parseFloat(String(s ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const OUT = process.env.OUT_DIR ?? ".";

async function main() {
  const { MARCAS_CONFIG } = await import("../src/lib/catalogo/marcas");
  const { supabaseServer } = await import("../src/lib/supabase-server");
  const { createSwitchClient, logoutSwitchSessions } = await import("../src/lib/switch-api/client");
  const { barrerPaginasArticulos } = await import("../src/lib/switch-api/sync-catalogo");
  const { enParalelo } = await import("../src/lib/switch-api/en-paralelo");
  const { leerPausaSwitch } = await import("../src/lib/switch-api/pausa-io");
  if (await leerPausaSwitch()) {
    console.log("Switch en pausa: no se mide.");
    return;
  }
  const args = process.argv.slice(2);
  const marcas = (args.length ? args : ["joybees", "tommy", "reebok", "calvin"]) as (keyof typeof MARCAS_CONFIG)[];
  for (const marca of marcas) {
    const cfg = MARCAS_CONFIG[marca];
    const { data: run } = await supabaseServer
      .from("switch_sync_log")
      .select("sync_type, started_at")
      .eq("empresa_key", cfg.empresaKey)
      .eq("status", "running")
      .gte("started_at", new Date(Date.now() - 30 * 60e3).toISOString());
    if (run?.length) console.log(`  (aviso) corrida en curso en ${cfg.empresaKey}:`, run);
    const db = await cfg.db();
    const { data: prods } = await db.from(cfg.productsTable).select("id, sku, disponibilidad").eq("active", true).limit(1000);
    const skus = [...new Set((prods ?? []).map((p: any) => String(p.sku ?? "").trim()).filter(Boolean))];
    const idPor = new Map<string, number>();
    for (let i = 0; i < skus.length; i += 200) {
      const { data } = await supabaseServer
        .from("switch_articulo_info")
        .select("codigo, articulo_id")
        .eq("empresa_key", cfg.empresaKey)
        .in("codigo", skus.slice(i, i + 200));
      for (const r of (data ?? []) as any[]) if (r.articulo_id != null) idPor.set(String(r.codigo), Number(r.articulo_id));
    }
    const client = createSwitchClient(cfg.empresaKey);
    const ids = skus.filter((s) => idPor.has(s));

    let t = Date.now();
    const lista = await barrerPaginasArticulos(
      async (p) => (await client.getArticulos({ porPagina: 50, paginaActual: p }))?.articulos ?? [],
      { empresaKey: cfg.empresaKey },
    );
    const tLista = (Date.now() - t) / 1000;
    t = Date.now();
    const stock = await enParalelo(ids, 8, async (s) => (await client.getStock(idPor.get(s)!))?.stock ?? []);
    const tStock = (Date.now() - t) / 1000;

    const listaPorId = new Map(lista.map((a) => [Number(a.id), a]));
    let igual = 0;
    let sinLista = 0;
    const dif: any[] = [];
    ids.forEach((s, i) => {
      const a = listaPorId.get(idPor.get(s)!);
      if (!a) {
        sinLista++;
        return;
      }
      const rows = stock[i] as any[];
      const disp = Math.trunc(rows.reduce((x, r) => x + num(r.disponible), 0));
      const saldo = Math.trunc(rows.reduce((x, r) => x + num(r.saldo), 0));
      const l = Math.trunc(num(a.disponible));
      if (l === disp) igual++;
      else
        dif.push({
          sku: s,
          id: Number(a.id),
          lista: l,
          stockDisp: disp,
          stockSaldo: saldo,
          porSucursal: rows.map((r) => `${r.sucursalId ?? r.sucursal}:${num(r.saldo)}/${num(r.disponible)}`).join(" "),
        });
    });
    // Segunda mirada de las diferencias: /lista por filtro=SKU y /stock otra vez, seguidas.
    for (const d of dif.slice(0, 30)) {
      const r = (await client.getArticulos({ porPagina: 50, paginaActual: 1, filtro: d.sku }))?.articulos ?? [];
      d.lista2 = Math.trunc(num(r.find((x) => Number(x.id) === d.id)?.disponible));
      const s2 = ((await client.getStock(d.id))?.stock ?? []) as any[];
      d.stock2 = Math.trunc(s2.reduce((x: number, r: any) => x + num(r.disponible), 0));
    }
    const igualSaldo = dif.filter((d) => d.lista === d.stockSaldo).length;
    console.log(
      `\n== ${marca} (${cfg.empresaKey}) activos=${prods?.length} conId=${ids.length} | /lista ${lista.length} art. ${Math.ceil(lista.length / 50)} pág. en ${tLista.toFixed(1)} s | /stock ${ids.length} en ${tStock.toFixed(1)} s`,
    );
    console.log(`   coinciden ${igual}/${ids.length - sinLista} · difieren ${dif.length} (lista = saldo: ${igualSaldo}) · no en lista ${sinLista}`);
    for (const d of dif.slice(0, 8)) console.log("   ", JSON.stringify(d));
    fs.writeFileSync(`${OUT}/dif-${marca}.json`, JSON.stringify(dif, null, 1));
    await logoutSwitchSessions([cfg.empresaKey]).catch(() => {});
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
