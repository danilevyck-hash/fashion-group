// READ-ONLY (3-dic-2026): ¿/apiarticulos/lista de Vistana acepta un filtro que
// deje solo lo de Calvin (marca, proveedor, rubro, texto)? Mide páginas y segundos.
//   npx tsx scripts/_medir-lista-filtros-calvin.ts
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

// Parámetros extra que se cuelan en la URL de /apiarticulos/lista.
let extra = "";
const fetchOrig = globalThis.fetch;
globalThis.fetch = ((input: any, init?: any) => {
  const u = String(typeof input === "string" ? input : input?.url ?? input);
  if (extra && u.includes("/apiarticulos/lista?")) return fetchOrig(u + "&" + extra, init);
  return fetchOrig(input, init);
}) as typeof fetch;

async function main() {
  const { MARCAS_CONFIG } = await import("../src/lib/catalogo/marcas");
  const { createSwitchClient, logoutSwitchSessions } = await import("../src/lib/switch-api/client");
  const { barrerPaginasArticulos } = await import("../src/lib/switch-api/sync-catalogo");
  const db = await MARCAS_CONFIG.calvin.db();
  const { data: prods } = await db.from("calvin_products").select("sku").eq("active", true).limit(1000);
  const activos = new Set((prods ?? []).map((p: any) => String(p.sku).trim()));
  const client = createSwitchClient("vistana");

  // Marcas y proveedores de lo activo (de una página completa ya sabemos los ids).
  const todo = await barrerPaginasArticulos(
    async (p) => (await client.getArticulos({ porPagina: 50, paginaActual: p }))?.articulos ?? [],
    { empresaKey: "vistana" },
  );
  const act = todo.filter((a) => activos.has(String(a.codigo).trim()));
  const cuenta = (f: (a: any) => unknown) => {
    const m = new Map<string, number>();
    for (const a of act) m.set(String(f(a)), (m.get(String(f(a))) ?? 0) + 1);
    return [...m.entries()];
  };
  console.log(`vistana ${todo.length} art.; activos Calvin en lista ${act.length}/${activos.size}`);
  console.log("marcaId de los activos:", cuenta((a) => a.marcaId));
  console.log("proveedorId/proveedor:", cuenta((a) => `${a.proveedorId}|${a.proveedor}`).slice(0, 10));

  const prov = new Map<string, number>();
  for (const a of todo as any[]) prov.set(String(a.proveedorId), (prov.get(String(a.proveedorId)) ?? 0) + 1);
  console.log("proveedorId en TODA vistana:", [...prov.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5));
  const pref = new Map<string, number>();
  for (const a of act) pref.set(String(a.codigo).slice(0, 2), (pref.get(String(a.codigo).slice(0, 2)) ?? 0) + 1);
  console.log("prefijos de código activos:", [...pref.entries()]);
  console.log("ejemplos:", act.slice(0, 5).map((a) => `${a.codigo} | ${a.descripcion}`));
  const info = await client.getArticuloInfo(String(act[0].codigoBarra));
  const ficha = (info as any)?.articulo ?? info;
  console.log("ficha 1er activo (rubro):", JSON.stringify({ rubroId: ficha?.rubroId, rubro: ficha?.rubro, subrubroId: ficha?.subrubroId, marca: ficha?.marca }));
  if (process.env.SOLO_INFO) return;

  const marcaIds = [...new Set(act.map((a) => a.marcaId))];
  const provIds = [...new Set(act.map((a: any) => a.proveedorId))].filter((x) => x != null);
  const pruebas = process.env.PRUEBAS ? process.env.PRUEBAS.split(",") : [
    ...marcaIds.map((m) => `marcaId=${m}`),
    ...marcaIds.map((m) => `marca=${m}`),
    ...provIds.map((p) => `proveedorId=${p}`),
    `filtro=${encodeURIComponent("CK FOOTWEAR")}`,
  ];
  for (const q of pruebas) {
    extra = q;
    const t = Date.now();
    let arr: any[] = [];
    let err = "";
    try {
      arr = await barrerPaginasArticulos(
        async (p) => (await client.getArticulos({ porPagina: 50, paginaActual: p }))?.articulos ?? [],
        { empresaKey: "vistana" },
      );
    } catch (e) {
      err = e instanceof Error ? e.message : String(e);
    }
    const s = (Date.now() - t) / 1000;
    const cubre = arr.filter((a) => activos.has(String(a.codigo).trim())).length;
    console.log(`${q}: ${arr.length} art. (${Math.ceil(arr.length / 50)} pág.) en ${s.toFixed(1)} s · activos cubiertos ${cubre}/${activos.size} ${err}`);
  }
  extra = "";
  await logoutSwitchSessions(["vistana"]).catch(() => {});
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
