import fs from "fs";
import { createClient } from "@supabase/supabase-js";
import { parseSalidasCsv, anulaciones, documentosAnulados } from "../src/lib/switch-api/ingresos-anulaciones";
import { parseDetalleCsv } from "../src/lib/switch-api/ingresos-mercancia";
const s = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
// Uso: npx tsx --env-file=.env.local scripts/_medir-anulaciones-ingresos.ts <carpeta con <empresa>-stockajusteinventariodetalle.csv y fw-ing.csv>
const D = process.argv[2];
const EMPS = ["vistana", "fashion_wear", "fashion_shoes", "active_shoes", "active_wear", "joystep"];
(async () => {
  const det: any[] = [];
  for (const e of EMPS) {
    const sal = parseSalidasCsv(fs.readFileSync(`${D}/${e}-stockajusteinventariodetalle.csv`, "utf8"));
    const desde = sal.map((x) => x.fecha).sort()[0];
    let ing: any[] = [];
    for (let f = 0; ; f += 1000) {
      const { data, error } = await s.from("switch_ingresos_mercancia")
        .select("fecha,n_interno,linea,codigo_articulo,cantidad,costo_cif,costo_sin_desglosar")
        .eq("empresa_key", e).gte("fecha", desde).order("n_interno").order("linea").range(f, f + 999);
      if (error) throw error;
      ing.push(...data!);
      if (data!.length < 1000) break;
    }
    ing = ing.map((r) => ({ ...r, cantidad: Number(r.cantidad) }));
    if (e === "fashion_wear") {
      const d = parseDetalleCsv(e, fs.readFileSync(`${D}/fw-ing.csv`, "utf8")).filas;
      const have = new Set(ing.map((r) => r.n_interno));
      ing.push(...d.filter((r) => !have.has(r.n_interno)));
    }
    const a = anulaciones(ing, sal);
    const byK = new Map(ing.map((r) => [r.n_interno + "#" + r.linea, r]));
    const docs = documentosAnulados(ing, a);
    const normal = a.filter((x) => x.cantidad < 999999999);
    const u = normal.reduce((t, x) => t + x.cantidad, 0);
    const c = normal.reduce((t, x) => {
      const r: any = byK.get(x.n_interno + "#" + x.linea);
      return t + x.cantidad * Number(r.costo_cif ?? r.costo_sin_desglosar ?? 0);
    }, 0);
    console.log(e.padEnd(14), "desde", desde, "renglones", ing.length, "salidas", sal.length, "anulados", a.length, "(imposibles", a.length - normal.length + ")", "u", u, "costo", c.toFixed(2), "docs enteros", [...docs].join(","));
    for (const x of a) if (/DM0DM229811A5|FM0FM04474|XW09183MSH/.test(x.codigo)) console.log("   ", JSON.stringify(x));
    det.push(...a.map((x) => ({ e, ...x })));
  }
  fs.writeFileSync(D + "/anulaciones.json", JSON.stringify(det, null, 1));
})();
