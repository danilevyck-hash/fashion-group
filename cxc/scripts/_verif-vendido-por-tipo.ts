// ¿«Vendido por tipo» suma TODA la venta y TODAS las piezas del período? SOLO LEE.
//
//   npx tsx scripts/_verif-vendido-por-tipo.ts [anio|a2025|a2024|mes|12m]
//
// Por empresa (y Fashion Group = las seis): el total de la tarjeta
// (`leerVendidoPorTipo` + `agruparPorTipo`) contra la suma cruda de la fuente,
// leída aparte y SIN agrupar (renglones de factura para las seis, venta diaria
// por artículo para Multifashion; facturas suman, notas de crédito restan). Y
// que las filas den el total. Sale con código 1 si una pieza o un centavo no cuadra.
import fs from "fs";

for (const l of fs.readFileSync(".env.local", "utf8").split("\n")) {
  if (!l.includes("=") || l.trim().startsWith("#")) continue;
  const i = l.indexOf("=");
  process.env[l.slice(0, i).trim()] ??= l.slice(i + 1).trim().replace(/^["']|["']$/g, "");
}

(async () => {
  const { supabaseServer } = await import("../src/lib/supabase-server");
  const { leerTodoPaginado } = await import("../src/lib/supabase-paginado");
  const { hoyPanama } = await import("../src/lib/fecha-panama");
  const { B2B_EMPRESA_KEYS } = await import("../src/lib/empresa-mapping");
  const { agruparPorTipo, periodoTipoValido, rangoPeriodoTipo, margenTexto } = await import("../src/lib/vista-general/vendido-por-tipo");
  const { leerVendidoPorTipo } = await import("../src/lib/vista-general/vendido-por-tipo-server");

  const periodo = periodoTipoValido(process.argv[2], hoyPanama());
  const { desde, hasta } = rangoPeriodoTipo(periodo, hoyPanama());
  const siguiente = new Date(`${hasta}T00:00:00Z`);
  siguiente.setUTCDate(siguiente.getUTCDate() + 1);
  const finExcl = `${siguiente.toISOString().slice(0, 10)}T00:00:00-05:00`;

  async function crudo(empresa: string): Promise<{ piezas: number; venta: number }> {
    if (empresa === "american_classic") {
      const f = await leerTodoPaginado<{ tipo: string; cantidad_total: number; venta_total: number }>("diario", (c, d, h) =>
        supabaseServer.from("switch_articulo_diario").select("tipo, cantidad_total, venta_total", c ? { count: "exact" } : {})
          .eq("empresa_key", empresa).gte("fecha", desde).lte("fecha", hasta).order("id").range(d, h), undefined, 6);
      const s = (r: { tipo: string }) => (r.tipo === "NC" ? -1 : 1);
      return { piezas: f.reduce((a, r) => a + s(r) * Number(r.cantidad_total), 0), venta: f.reduce((a, r) => a + s(r) * Number(r.venta_total), 0) };
    }
    const f = await leerTodoPaginado<{ tipo_comprobante: string; cantidad: number; subtotal_con_descuento: number }>("lineas", (c, d, h) =>
      supabaseServer.from("switch_factura_lineas").select("tipo_comprobante, cantidad, subtotal_con_descuento", c ? { count: "exact" } : {})
        .eq("empresa_key", empresa).gte("fecha", `${desde}T00:00:00-05:00`).lt("fecha", finExcl).order("id").range(d, h), undefined, 6);
    const s = (r: { tipo_comprobante: string }) => (r.tipo_comprobante === "Nota de Crédito" ? -1 : 1);
    return { piezas: f.reduce((a, r) => a + s(r) * Number(r.cantidad), 0), venta: f.reduce((a, r) => a + s(r) * Number(r.subtotal_con_descuento), 0) };
  }

  console.log(`Vendido por tipo · ${periodo} · ${desde} → ${hasta}`);
  let malas = 0;
  const casos: [string, readonly string[]][] = [
    ...[...B2B_EMPRESA_KEYS, "american_classic"].map((e) => [e, [e]] as [string, readonly string[]]),
    ["Fashion Group", B2B_EMPRESA_KEYS],
  ];
  for (const [nombre, empresas] of casos) {
    const r = agruparPorTipo(await leerVendidoPorTipo(empresas, desde, hasta));
    const fuente = { piezas: 0, venta: 0 };
    for (const e of empresas) {
      const c = await crudo(e);
      fuente.piezas += c.piezas;
      fuente.venta += c.venta;
    }
    const filasP = r.filas.reduce((s, f) => s + f.piezas, 0);
    const filasV = r.filas.reduce((s, f) => s + f.venta, 0);
    const ok =
      Math.abs(r.total.piezas - fuente.piezas) < 0.001 && Math.abs(r.total.venta - fuente.venta) < 0.01 &&
      Math.abs(filasP - r.total.piezas) < 0.001 && Math.abs(filasV - r.total.venta) < 0.01;
    if (!ok) malas += 1;
    console.log(
      `${ok ? "✓" : "✗"} ${nombre.padEnd(18)} piezas ${r.total.piezas.toFixed(0)} (fuente ${fuente.piezas.toFixed(0)}) · venta ${r.total.venta.toFixed(2)} (fuente ${fuente.venta.toFixed(2)}) · utilidad ${(r.total.utilidad ?? 0).toFixed(0)} ${margenTexto(r.total.margen)}`,
    );
    for (const f of r.filas) console.log(`     ${f.tipo.padEnd(28)} ${f.venta.toFixed(0).padStart(9)} · ${f.piezas.toFixed(0).padStart(7)} pzs · ${(f.utilidad ?? 0).toFixed(0).padStart(8)} ${margenTexto(f.margen)}`);
  }
  process.exit(malas ? 1 : 0);
})();
