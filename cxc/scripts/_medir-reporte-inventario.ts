// READ-ONLY (4-dic-2026): ¿el reporte web de inventario (Stock › Reporte de
// inventario, 2.000 filas por página, filtro de marcas) trae la MISMA
// disponibilidad que `/stock`, y cuánto tarda?
//   npx tsx scripts/_medir-reporte-inventario.ts calvin:8,69 reebok:290,288,287
import fs from "node:fs";
for (const l of fs.readFileSync(".env.local", "utf8").split("\n")) {
  if (!l.includes("=") || l.trim().startsWith("#")) continue;
  const i = l.indexOf("=");
  const k = l.slice(0, i).trim();
  if (!process.env[k]) process.env[k] = l.slice(i + 1).trim().replace(/^"(.*)"$/, "$1");
}
for (const k of Object.keys(process.env)) {
  const m = k.match(/^SWITCH_(.+)_WEB_(USER|PASSWORD)$/);
  if (m && !process.env[`SWITCH_${m[1]}_API_${m[2]}`]) process.env[`SWITCH_${m[1]}_API_${m[2]}`] = process.env[k];
}
const num = (s: unknown) => {
  const n = parseFloat(String(s ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

async function main() {
  const { MARCAS_CONFIG } = await import("../src/lib/catalogo/marcas");
  const { supabaseServer } = await import("../src/lib/supabase-server");
  const { createSwitchClient, logoutSwitchSessions } = await import("../src/lib/switch-api/client");
  const { loginSwitchWeb, fetchExistenciaInventario, cerrarSesionWeb } = await import("../src/lib/switch-api/web-client");
  const { enParalelo } = await import("../src/lib/switch-api/en-paralelo");
  for (const arg of process.argv.slice(2)) {
    const [marca, ids] = arg.split(":") as [keyof typeof MARCAS_CONFIG, string];
    const cfg = MARCAS_CONFIG[marca];
    const db = await cfg.db();
    const { data: prods } = await db.from(cfg.productsTable).select("sku").eq("active", true).limit(1000);
    const skus = (prods ?? []).map((p: any) => String(p.sku).trim());

    let t = Date.now();
    const s = await loginSwitchWeb(cfg.empresaKey);
    const tLogin = Date.now() - t;
    t = Date.now();
    const filtrado = await fetchExistenciaInventario(s, { marcas: ids.split(",") });
    const tFiltro = Date.now() - t;
    t = Date.now();
    const entero = await fetchExistenciaInventario(s);
    const tEntero = Date.now() - t;
    await cerrarSesionWeb(s);

    // /stock (todas las sucursales) de los activos, como hoy.
    const idPor = new Map<string, number>();
    for (let i = 0; i < skus.length; i += 200) {
      const { data } = await supabaseServer.from("switch_articulo_info").select("codigo, articulo_id")
        .eq("empresa_key", cfg.empresaKey).in("codigo", skus.slice(i, i + 200));
      for (const r of (data ?? []) as any[]) if (r.articulo_id != null) idPor.set(String(r.codigo), Number(r.articulo_id));
    }
    const client = createSwitchClient(cfg.empresaKey);
    const conId = skus.filter((x) => idPor.has(x));
    const stock = await enParalelo(conId, 8, async (x) => (await client.getStock(idPor.get(x)!))?.stock ?? []);
    await logoutSwitchSessions([cfg.empresaKey]).catch(() => {});

    const rep = new Map(filtrado.map((f) => [f.codigo, f.disponible]));
    const repEntero = new Map(entero.map((f) => [f.codigo, f.disponible]));
    let igual = 0, faltan = 0;
    const dif: string[] = [];
    let sucursales = 0;
    conId.forEach((x, i) => {
      const rows = stock[i] as any[];
      if (rows.filter((r) => num(r.saldo) !== 0 || num(r.disponible) !== 0).length > 1) sucursales++;
      const d = Math.trunc(rows.reduce((a, r) => a + num(r.disponible), 0));
      if (!rep.has(x)) { faltan++; if (dif.length < 5) dif.push(`${x}: no está en el filtrado (entero ${repEntero.get(x)}) /stock ${d}`); return; }
      if (Math.trunc(rep.get(x) ?? 0) === d) igual++;
      else if (dif.length < 5) dif.push(`${x}: reporte ${rep.get(x)} /stock ${d}`);
    });
    console.log(`== ${marca}: login web ${tLogin} ms · reporte filtrado ${filtrado.length} filas en ${tFiltro} ms · entero ${entero.length} filas en ${tEntero} ms`);
    console.log(`   activos ${conId.length}: iguales ${igual} · faltan en filtrado ${faltan} · con >1 sucursal ${sucursales}`);
    for (const d of dif) console.log("   ", d);
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
