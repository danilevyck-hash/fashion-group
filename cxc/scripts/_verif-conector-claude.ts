// Cuadre del conector de Claude contra la pantalla (28-nov-2026). Solo lee.
//   SESSION_SECRET=<cualquiera> npx tsx --env-file=.env.local scripts/_verif-conector-claude.ts
// Corre las herramientas tal como las corre el conector (rutas de la pantalla,
// red cerrada salvo lecturas a la base) e imprime los tres números de control:
//   1. Ventas de noviembre de Active Shoes (Ventas › Resumen)
//   2. Por cobrar de Fashion Group (Cuentas por cobrar, arriba)
//   3. Saldo de D-25 (estado de cuenta)
// Sin argumento, además prueba TODAS las herramientas y dice cuánto pesan.
import { HERRAMIENTAS } from "@/lib/conector-claude/herramientas";
import { llamarRuta } from "@/lib/conector-claude/llamar-ruta";

const usuario = { id: "10948974-05bb-4e58-b708-a450cfd45d6c", name: "daniel", is_owner: true };

async function correr(nombre: string, a: Record<string, unknown>): Promise<unknown> {
  const h = HERRAMIENTAS.find((x) => x.nombre === nombre);
  if (!h) throw new Error(`no existe ${nombre}`);
  const r = await Promise.all(h.llamadas(a).map((l) => llamarRuta(l, usuario, "http://localhost:3000")));
  return h.despues ? h.despues(r, a) : r;
}

const casos: Record<string, Record<string, unknown>> = {
  vendido_por_tipo: { periodo: "mes" }, ventas_resumen: { year: 2026 },
  ventas_por_cliente: { empresa: "active_shoes", buscar: "D-25" },
  ventas_por_producto: { empresa: "active_shoes", year: 2026, mes: 11 },
  ventas_por_articulo: { empresa: "active_shoes", desde: "2026-11-01", hasta: "2026-11-27" },
  buscar_cliente: { q: "D-25" }, ficha_cliente: { codigo: "D-25" }, estado_de_cuenta_cliente: { codigo: "D-25" },
  boston_estado_de_cuenta: { codigo: "C-1" }, consulta_articulos: { q: "camisa" },
  comisiones: { empresa: "active_shoes", year: 2026, mes: 10 }, comisiones_por_cliente: { q: "D-25", year: 2026 },
  asistencia_reporte: { desde: "2026-11-01", hasta: "2026-11-15" },
  planilla_cerrada: { empresa: "fashion_wear", desde: "2026-11-01", hasta: "2026-11-15" },
};

(async () => {
  type Resumen = { empresas: Array<{ empresa: { nombre: string }; ventas2026: Array<number | null> }> };
  const resumen = (await correr("ventas_resumen", { year: 2026 })) as Resumen;
  const as = resumen.empresas.find((e) => e.empresa.nombre === "Active Shoes");
  const cxc = (await correr("cuentas_por_cobrar_resumen", {})) as { totalCxc: number };
  const ec = (await correr("estado_de_cuenta_cliente", { codigo: "D-25" })) as {
    estadoDeCuenta: { total: number; empresas: Array<{ empresa_key: string; subtotal: number }> };
  };
  console.log("1. Ventas nov-2026 Active Shoes:", as?.ventas2026[10]);
  console.log("2. Por cobrar Fashion Group:", cxc.totalCxc);
  console.log("3. Saldo D-25:", ec.estadoDeCuenta.total, ec.estadoDeCuenta.empresas.map((e) => `${e.empresa_key}=${e.subtotal}`).join(" "));

  if (process.argv[2] === "solo-cuadre") process.exit(0);
  for (const h of HERRAMIENTAS) {
    const t0 = Date.now();
    try {
      const txt = JSON.stringify(await correr(h.nombre, casos[h.nombre] ?? {}));
      console.log("OK ", h.nombre, `${txt.length} car.`, `${Date.now() - t0} ms`);
    } catch (e) {
      console.log("ERR", h.nombre, (e as Error).message);
    }
  }
  process.exit(0);
})();
