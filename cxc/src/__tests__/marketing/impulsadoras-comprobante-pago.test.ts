// 🔴 Marketing › Impulsadoras (30-nov-2026, `MKT_IMPULSADORAS_2026_11`, «sí» de Daniel).
//
//  1. La FECHA del «Comprobante de pago» es el ÚLTIMO DÍA DEL PERÍODO del pago
//     (`periodo_hasta`; sin él, el último día de `impulsadora_mes`), nunca el
//     día en que se registró.
//  2. El N.º es correlativo POR EMPRESA (CP-0001…), uno por pago, y no se repite.
//  3. Una marca puede tener MÁS DE UNA impulsadora.
//  4. El pago ya no pide comprobante: ni el modal ni el servidor.
//  (El ZIP con el comprobante generado y sin la planilla: `marketing-zip-marca.test.ts`.)
import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";

const RAIZ = path.resolve(__dirname, "../../..");
const leer = (p: string) => fs.readFileSync(path.join(RAIZ, p), "utf8");

type Fila = Record<string, unknown>;
const tablas: Record<string, Fila[]> = {};
const insertados: Record<string, Fila[]> = {};

class Consulta implements PromiseLike<{ data: unknown; error: unknown }> {
  private filtros: Array<(f: Fila) => boolean> = [];
  private filasAInsertar: Fila[] | null = null;
  private unica = false;
  constructor(private tabla: string) {}
  select() { return this; }
  eq(c: string, v: unknown) { this.filtros.push((f) => f[c] === v); return this; }
  in(c: string, vs: unknown[]) { const s = new Set(vs); this.filtros.push((f) => s.has(f[c])); return this; }
  is(c: string, v: unknown) { this.filtros.push((f) => (v === null ? f[c] == null : f[c] === v)); return this; }
  not(c: string, op: string, v: unknown) { if (op === "is" && v === null) this.filtros.push((f) => f[c] != null); return this; }
  single() { this.unica = true; return this; }
  insert(filas: Fila | Fila[]) {
    const arr = (Array.isArray(filas) ? filas : [filas]).map((f, i) => ({ id: `${this.tabla}-${(insertados[this.tabla]?.length ?? 0) + i + 1}`, ...f }));
    (insertados[this.tabla] ??= []).push(...arr);
    this.filasAInsertar = arr;
    return this;
  }
  then<A, B>(ok?: (v: { data: unknown; error: unknown }) => A | PromiseLike<A>, bad?: (r: unknown) => B | PromiseLike<B>): PromiseLike<A | B> {
    if (this.filasAInsertar) {
      const data = this.unica ? this.filasAInsertar[0] : this.filasAInsertar;
      return Promise.resolve({ data, error: null }).then(ok, bad);
    }
    const filas = tablas[this.tabla];
    if (!filas) return Promise.resolve({ data: null, error: { code: "PGRST205", message: `no existe ${this.tabla}` } }).then(ok, bad);
    return Promise.resolve({ data: filas.filter((f) => this.filtros.every((p) => p(f))), error: null }).then(ok, bad);
  }
}

vi.mock("@/lib/supabase-server", () => ({
  supabaseServer: {
    from: (t: string) => new Consulta(t),
    rpc: async () => ({ data: null, error: { message: "sin función en la prueba" } }),
  },
}));

beforeEach(() => {
  for (const k of Object.keys(tablas)) delete tablas[k];
  for (const k of Object.keys(insertados)) delete insertados[k];
});

describe("🔴 1 · la fecha del comprobante es el último día del período", () => {
  it("quincena: la fecha es `periodo_hasta`, no el día del registro", async () => {
    const { periodoDelPago } = await import("@/lib/marketing/comprobante-pago");
    expect(periodoDelPago({ periodo_desde: "2026-11-01", periodo_hasta: "2026-11-15", impulsadora_mes: "2026-11-01" }))
      .toEqual({ desde: "2026-11-01", hasta: "2026-11-15", fecha: "2026-11-15" });
  });

  it("pago viejo sin período: el último día de su mes (febrero bisiesto incluido)", async () => {
    const { periodoDelPago } = await import("@/lib/marketing/comprobante-pago");
    expect(periodoDelPago({ impulsadora_mes: "2026-06-01" })?.fecha).toBe("2026-06-30");
    expect(periodoDelPago({ impulsadora_mes: "2028-02-01" })?.fecha).toBe("2028-02-29");
    expect(periodoDelPago({})).toBeNull();
  });

  it("el servidor la usa: un pago de junio registrado el 30-nov sale con fecha 30-jun", async () => {
    tablas.mk_facturas = [
      { id: "f1", impulsadora_id: "i1", proveedor: "Ana Trejos", periodo_desde: "2026-06-01", periodo_hasta: null, impulsadora_mes: "2026-06-01", total: 800, anulado_en: null, fecha_factura: "2026-11-30", created_at: "2026-11-30T17:45:00Z" },
      { id: "f2", impulsadora_id: "i1", proveedor: "Ana Trejos", periodo_desde: "2026-11-01", periodo_hasta: "2026-11-15", impulsadora_mes: "2026-11-01", total: 400, anulado_en: null, fecha_factura: "2026-11-30", created_at: "2026-11-30T17:47:00Z" },
    ];
    tablas.mk_factura_marcas = [
      { factura_id: "f1", marca_id: "m-th", empresa_pagadora_codigo: null },
      { factura_id: "f2", marca_id: "m-th", empresa_pagadora_codigo: null },
    ];
    tablas.mk_comprobantes_pago = [
      { factura_id: "f1", numero: 1 },
      { factura_id: "f2", numero: 2 },
    ];
    tablas.mk_marcas = [{ id: "m-th", nombre: "Tommy Hilfiger", empresa_codigo: "fashion_wear" }];
    const { cargarComprobantesPago } = await import("@/lib/marketing/comprobante-pago-server");
    const m = await cargarComprobantesPago({ impulsadoraIds: ["i1"] });
    expect(m.get("f1")).toMatchObject({ fecha: "2026-06-30", hasta: "2026-06-30", numero: 1, empresaKey: "fashion_wear" });
    expect(m.get("f2")).toMatchObject({ fecha: "2026-11-15", numero: 2 });
  });

  it("el PDF imprime esa fecha", async () => {
    const { buildComprobantePagoPdf } = await import("@/lib/marketing/comprobante-pago");
    const pdf = Buffer.from(buildComprobantePagoPdf({
      facturaId: "f1", impulsadoraId: "i1", numero: 7, empresaKey: "fashion_wear", fecha: "2026-06-30",
      impulsadora: "Ana Trejos", marca: "Tommy Hilfiger", desde: "2026-06-01", hasta: "2026-06-30", monto: 800, mes: "2026-06",
    })).toString("latin1");
    expect(pdf).toContain("30 jun 2026");
    expect(pdf).toContain("CP-0007");
    expect(pdf).toContain("Comprobante de pago");
  });
});

describe("🔴 2 · el N.º es por empresa y no se repite", () => {
  const sql = leer("supabase/migrations/20270209120000_mk_comprobantes_pago.sql");

  it("único por (empresa, número) y uno por pago", () => {
    expect(sql).toMatch(/UNIQUE \(empresa_codigo, numero\)/);
    expect(sql).toMatch(/factura_id\s+uuid NOT NULL UNIQUE/);
  });

  it("SIN llave foránea: borrar una factura vieja no libera su número", () => {
    expect(sql).not.toMatch(/REFERENCES/i);
  });

  it("una sola puerta con candado por empresa; el máximo se busca DENTRO de la empresa", () => {
    expect(sql).toMatch(/pg_advisory_xact_lock\(hashtext\('mk_comprobantes_pago:' \|\| v_empresa\)\)/);
    expect(sql).toMatch(/MAX\(numero\), 0\) \+ 1 INTO v_numero\s+FROM mk_comprobantes_pago WHERE empresa_codigo = v_empresa/);
    // Si ya tiene número, devuelve el mismo: nunca cambia.
    expect(sql).toMatch(/SELECT numero INTO v_numero FROM mk_comprobantes_pago WHERE factura_id = p_factura_id;\s+IF FOUND THEN RETURN v_numero;/);
  });

  it("los pagos de hoy se numeran por empresa, en orden de fecha", () => {
    expect(sql).toMatch(/ROW_NUMBER\(\) OVER \(PARTITION BY empresa_codigo ORDER BY fecha, created_at, factura_id\)/);
  });

  it("el número se escribe CP-0001", async () => {
    const { numeroComprobantePago } = await import("@/lib/marketing/comprobante-pago");
    expect(numeroComprobantePago(1)).toBe("CP-0001");
    expect(numeroComprobantePago(12345)).toBe("CP-12345");
    expect(numeroComprobantePago(null)).toBe("CP pendiente");
  });
});

describe("🔴 3 · una marca puede tener más de una impulsadora", () => {
  it("dos impulsadoras de Tommy se crean las dos", async () => {
    tablas.mk_impulsadoras = [];
    const { createImpulsadora } = await import("@/lib/marketing/impulsadoras");
    const a = await createImpulsadora({ nombre: "Ana Trejos", montoMensual: 800, marcas: [{ marcaId: "m-th", porcentaje: 100 }] });
    const b = await createImpulsadora({ nombre: "Otra Persona", montoMensual: 600, marcas: [{ marcaId: "m-th", porcentaje: 100 }] });
    expect(a.id).not.toBe(b.id);
    expect((insertados.mk_impulsadora_marcas ?? []).filter((f) => f.marca_id === "m-th")).toHaveLength(2);
  });

  it("ninguna migración pone un único sobre la marca sola", () => {
    const dir = path.join(RAIZ, "supabase/migrations");
    for (const f of fs.readdirSync(dir)) {
      const t = fs.readFileSync(path.join(dir, f), "utf8");
      expect(t, f).not.toMatch(/UNIQUE[^;]*mk_impulsadora_marcas\s*\(\s*marca_id\s*\)/i);
      expect(t, f).not.toMatch(/UNIQUE\s*\(\s*marca_id\s*\)/i);
    }
  });
});

describe("🔴 4 · el pago no pide comprobante, en los dos caminos", () => {
  it("el servidor: el 400 «El comprobante es obligatorio» solo vive con el interruptor apagado", () => {
    const ruta = leer("src/app/api/marketing/impulsadoras/[id]/pagos/route.ts");
    expect(ruta).toMatch(/!MKT_IMPULSADORAS_2026_11[\s\S]{0,200}El comprobante es obligatorio/);
    const lib = leer("src/lib/marketing/impulsadoras.ts");
    expect(lib).toContain("const comprobante = MKT_IMPULSADORAS_2026_11 ? null : input.comprobante ?? null;");
  });

  it("el modal (tarjeta y «＋ Gasto» › «Pago de impulsadora» abren el MISMO) no lo exige ni lo dibuja", () => {
    const modal = leer("src/app/marketing/components/RegistrarPagoModal.tsx");
    expect(modal).toContain("const SIN_COMPROBANTE = MKT_IMPULSADORAS_2026_11;");
    expect(modal).toContain("hayComprobante: SIN_COMPROBANTE || !!comprobante");
    expect(modal).toContain("{!SIN_COMPROBANTE && (");
    expect(leer("src/app/marketing/components/PuertaGasto.tsx")).toContain("<RegistrarPagoModal");
    expect(leer("src/app/marketing/components/nuevo/ImpulsadorasNuevo.tsx")).toContain("<RegistrarPagoModal");
  });

  it("la tarjeta ya no dice «Falta comprobante» ni «Subir comprobante»", async () => {
    const t = await import("@/app/marketing/components/nuevo/ImpulsadorasNuevo");
    expect(t.rotuloBotonDelMes("noviembre")).toBe("Registrar pago · noviembre");
    expect(t.chipDePendientes(1)).toBe("1 pago pendiente");
    expect(t.chipDePendientes(0)).toBe("Al día");
    expect(leer("src/app/marketing/components/nuevo/ImpulsadorasNuevo.tsx")).toContain("verPdf(archivo");
  });
});
