// Despachos más rápido (4-dic-2026, `DESPACHOS_RAPIDO_2026_12`): captura la
// respuesta de las rutas de Despachos y mide cuánto tarda cada una. SOLO LEE la
// base (nunca Switch): llama EN ESTE PROCESO a las MISMAS rutas GET de la
// pantalla con una sesión firmada aquí, sin tocar `user_sessions`.
//
//   npx tsx scripts/_verif-despachos-rapido.ts <salida.json>
//   DESPACHOS_RAPIDO_APAGADO=1 npx tsx scripts/_verif-despachos-rapido.ts <salida.json>   (lo de antes)
//   npx tsx scripts/_verif-despachos-rapido.ts --comparar <a.json> <b.json>
//
// `--comparar` sale con código 1 si una sola ruta no da EXACTAMENTE lo mismo.
import fs from "fs";
import { NextRequest } from "next/server";

for (const l of fs.readFileSync(".env.local", "utf8").split("\n")) {
  if (!l.includes("=") || l.trim().startsWith("#")) continue;
  const i = l.indexOf("=");
  process.env[l.slice(0, i).trim()] ??= l.slice(i + 1).trim().replace(/^["']|["']$/g, "");
}
process.env.SESSION_SECRET ??= "verif-local-" + Date.now();

type Ruta = { nombre: string; url: string; mod: () => Promise<{ GET: (r: NextRequest) => Promise<Response> }> };
const RUTAS: Ruta[] = [
  { nombre: "pedidos", url: "/api/guias/pedidos", mod: () => import("../src/app/api/guias/pedidos/route") },
  { nombre: "facturados", url: "/api/guias/pedidos/facturados", mod: () => import("../src/app/api/guias/pedidos/facturados/route") },
  { nombre: "etiquetas", url: "/api/guias/etiquetas", mod: () => import("../src/app/api/guias/etiquetas/route") },
  { nombre: "etiquetas-para-guia", url: "/api/guias/etiquetas?paraGuia=1", mod: () => import("../src/app/api/guias/etiquetas/route") },
  { nombre: "guias", url: "/api/guias", mod: () => import("../src/app/api/guias/route") },
];
const VECES = 5;

async function capturar(salida: string) {
  const { signSession } = await import("../src/lib/session-cookie");
  // `daniel`: el único que recibe montos, así la comparación cubre también la plata.
  const cookie = signSession({ role: "admin", userId: "verif", userName: "daniel", sessionToken: "verif-local" });
  const out: Record<string, { cuerpo: unknown; ms: number[] }> = {};
  for (const r of RUTAS) {
    const mod = await r.mod();
    const ms: number[] = [];
    let cuerpo: unknown = null;
    for (let i = 0; i < VECES; i++) {
      const req = new NextRequest(new URL(r.url, "http://localhost"), { headers: { cookie: `cxc_session=${cookie}` } });
      const t0 = performance.now();
      const res = await mod.GET(req);
      const json = await res.json();
      ms.push(Math.round(performance.now() - t0));
      if (!res.ok) throw new Error(`${r.url}: ${res.status} ${JSON.stringify(json).slice(0, 200)}`);
      cuerpo = json;
    }
    out[r.nombre] = { cuerpo, ms };
    const orden = [...ms].sort((a, b) => a - b);
    console.log(`${r.nombre.padEnd(22)} mediana ${String(orden[Math.floor(orden.length / 2)]).padStart(5)} ms   (${ms.join(", ")})`);
  }
  fs.writeFileSync(salida, JSON.stringify(out));
}

/** «Actualizado hace…» depende del reloj del sync, no de esta lectura: se compara igual. */
function comparar(a: string, b: string) {
  const A = JSON.parse(fs.readFileSync(a, "utf8"));
  const B = JSON.parse(fs.readFileSync(b, "utf8"));
  let malos = 0;
  for (const r of RUTAS) {
    const ia = JSON.stringify(A[r.nombre]?.cuerpo);
    const ib = JSON.stringify(B[r.nombre]?.cuerpo);
    const ok = ia === ib;
    if (!ok) malos++;
    console.log(`${ok ? "IGUAL    " : "DISTINTO "} ${r.nombre}`);
  }
  process.exit(malos ? 1 : 0);
}

const [, , a1, a2, a3] = process.argv;
if (a1 === "--comparar") comparar(a2, a3);
else capturar(a1 ?? "despachos.json").then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
