// ============================================================================
// CANDADO — el ZIP de UNA MARCA, y la regla que lo sostiene:
//
//   🔴 LA PLATA SE CONGELA, LOS PAPELES NO.
//
// El test que más importa de todo el archivo es `agregar una foto a un período
// CERRADO no mueve ni un centavo`. Es la decisión de Daniel (*"la foto sí, la
// plata no"*) y es la que hace que volver a bajar el mismo reporte la semana
// que viene traiga los MISMOS números y MÁS fotos. Si algún día alguien cablea
// los montos a un recálculo, ese test se pone rojo antes de que un encargado
// reciba dos papeles distintos por el mismo período.
//
// Los demás candados, en orden de lo que costaría equivocarse:
//   · Multifashion NUNCA entra en el ZIP de una marca (tienda propia).
//   · Los sellos VIEJOS ('pvh'/'reebok'/'joybees') se siguen encontrando —
//     sin eso, con la DDL sin correr el ZIP saldría VACÍO.
//   · Los gastos SIN cliente van a General/: el comprobante a General/
//     y —esto es lo que se corrigió sobre la marcha— sus fotos de instalación a
//     General/. Un evento sin cliente tiene fotos igual que una tienda.
//   · Una marca sin gasto NO genera ZIP.
//   · El reporte congelado se PARTE por el campo `marca` de cada línea, y las
//     partes suman exactamente el total del período.
//
// Corre contra un doble EN MEMORIA de PostgREST + Storage: `zip-marca.ts` se
// ejecuta de verdad, arma el ZIP de verdad y el test lo ABRE y lo mira. Probar
// la aritmética aparte no habría probado nada — el riesgo vive en qué archivo
// termina en qué carpeta.
// ============================================================================
import { describe, it, expect, beforeEach, vi } from "vitest";
import JSZip from "jszip";
import XLSX from "xlsx-js-style";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL ||= "https://test.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= "test-anon-key";
  process.env.SESSION_SECRET ||= "test-secret";
});

// ── Doble de PostgREST (solo lectura: es todo lo que este módulo hace) ───────
type Fila = Record<string, unknown>;
const tablas: Record<string, Fila[]> = {};

class Consulta implements PromiseLike<{ data: unknown; error: unknown }> {
  private filtros: Array<(f: Fila) => boolean> = [];
  constructor(private tabla: string) {}
  select() {
    return this;
  }
  eq(col: string, val: unknown) {
    this.filtros.push((f) => f[col] === val);
    return this;
  }
  in(col: string, vals: unknown[]) {
    const set = new Set(vals);
    this.filtros.push((f) => set.has(f[col]));
    return this;
  }
  is(col: string, val: unknown) {
    this.filtros.push((f) => (val === null ? f[col] == null : f[col] === val));
    return this;
  }
  not(col: string, op: string, val: unknown) {
    if (op === "is" && val === null) this.filtros.push((f) => f[col] != null);
    return this;
  }
  then<A, B>(
    ok?: (v: { data: unknown; error: unknown }) => A | PromiseLike<A>,
    bad?: (r: unknown) => B | PromiseLike<B>,
  ): PromiseLike<A | B> {
    const filas = tablas[this.tabla];
    if (!filas) {
      return Promise.resolve({
        data: null,
        error: { code: "PGRST205", message: `no existe ${this.tabla}` },
      }).then(ok, bad);
    }
    const data = filas.filter((f) => this.filtros.every((p) => p(f)));
    return Promise.resolve({ data: data.map((f) => ({ ...f })), error: null }).then(ok, bad);
  }
}

/** Objetos de Storage: path → contenido. */
const storage: Record<string, Buffer> = {};

vi.mock("@/lib/supabase-server", () => ({
  supabaseServer: {
    from: (t: string) => new Consulta(t),
    storage: {
      from: () => ({
        download: async (path: string) =>
          storage[path]
            ? { data: { arrayBuffer: async () => storage[path] }, error: null }
            : { data: null, error: { message: "no existe" } },
        createSignedUrls: async (paths: string[]) => ({
          data: paths.map((p) => ({ path: p, signedUrl: `https://firmado/${p}` })),
          error: null,
        }),
        createSignedUrl: async (path: string) => ({
          data: { signedUrl: `https://firmado/${path}` },
          error: null,
        }),
      }),
    },
  },
}));

// sharp comprime de verdad en producción; acá solo tiene que devolver bytes.
// Este archivo cuida la ESTRUCTURA del ZIP con la regla de antes (total con
// ITBMS). El cobro sin ITBMS de PVH (1-dic-2026) tiene su candado propio:
// `marketing-cobro-sin-itbms.test.ts`.
vi.mock("@/lib/marketing/cobro-sin-itbms", async (orig) => ({
  ...(await orig<typeof import("@/lib/marketing/cobro-sin-itbms")>()),
  pctSinItbms: () => null,
}));

vi.mock("sharp", () => ({
  default: () => ({
    rotate: function () {
      return this;
    },
    resize: function () {
      return this;
    },
    jpeg: function () {
      return this;
    },
    toBuffer: async () => Buffer.from("jpeg-comprimido"),
  }),
}));

// El comprobante de mobiliario se genera al vuelo (jsPDF). Su dibujo ya tiene
// su propio candado; acá solo importa que el archivo caiga donde corresponde.
vi.mock("@/lib/marketing/entrega-comprobante", () => ({
  cargarComprobantes: async (ids: string[]) =>
    new Map(
      ids.map((id) => [
        id,
        { entregaId: id, numero: 7, fecha: "2026-05-02", cliente: "X", items: [] },
      ]),
    ),
}));
vi.mock("@/lib/marketing/pdf-entrega-mueble", () => ({
  buildComprobanteEntregaPdf: () => Buffer.from("%PDF-comprobante"),
  nombreArchivoComprobante: (d: { fecha: string }) =>
    `${d.fecha} · Entrega de mobiliario ME-0007`,
  numeroComprobante: () => "ME-0007",
}));

import {
  buildExcelDeMarca,
  buildZipDeMarca,
  buildZipMultifashion,
  contentDisposition,
  ErrorZipMarca,
} from "@/lib/marketing/zip-marca";

// ── Datos ───────────────────────────────────────────────────────────────────
const M_TH = "m-th";
const M_CK = "m-ck";
const M_KL = "m-kl";
const P_CERRADO = "per-cerrado";
const P_ABIERTO = "per-abierto";

function sembrar(): void {
  for (const k of Object.keys(tablas)) delete tablas[k];
  for (const k of Object.keys(storage)) delete storage[k];

  tablas.mk_marcas = [
    { id: M_TH, nombre: "Tommy Hilfiger", codigo: "TH", empresa_codigo: "fashion_wear" },
    { id: M_CK, nombre: "Calvin Klein", codigo: "CK", empresa_codigo: "vistana" },
    { id: M_KL, nombre: "Karl Lagerfeld", codigo: "KL", empresa_codigo: "active_wear" },
    { id: "m-rbk", nombre: "Reebok", codigo: "RBK", empresa_codigo: "active_shoes" },
    { id: "m-j", nombre: "Joybees", codigo: "J", empresa_codigo: "joystep" },
  ];
  tablas.mk_periodos = [
    // 🩸 La clave es la VIEJA ('pvh'): así está en producción con la DDL sin
    //    correr. Si el módulo solo preguntara por 'TH', el ZIP saldría vacío.
    { id: P_CERRADO, proveedor_key: "pvh", nombre: "mid 2026", estado: "cerrado", reporte: null },
    { id: P_ABIERTO, proveedor_key: "pvh", nombre: "Período 2026", estado: "abierto", reporte: null },
    { id: "per-rbk", proveedor_key: "reebok", nombre: "Período 2026", estado: "abierto", reporte: null },
  ];
  tablas.mk_proyectos = [
    { id: "p1", nombre: "Letreros", tienda: "City Mall David", tienda_codigo: "D-24", anulado_en: null },
    { id: "pmf", nombre: "Remodelacion", tienda: "Multifashion Holdings", tienda_codigo: null, anulado_en: null },
  ];
  tablas.clientes_master = [{ codigo: "D-24", nombre: "City Mall David" }];

  tablas.mk_facturas = [
    // Período CERRADO: Tommy 100 + Calvin 50 = 150 (el "62.381,57" del test).
    fact("f1", "p1", "A-1", "2026-03-04", "letrero", 100),
    fact("f2", "p1", "A-2", "2026-03-05", "vitrina", 50),
    // Período ABIERTO: un pago de impulsadora y un evento, los dos SIN cliente.
    fact("f3", null, "IMP-1", "2026-06-01", "pago impulsadora junio", 30, {
      impulsadora_id: "i1",
      impulsadora_mes: "2026-06-01",
    }),
    fact("f4", null, "EV-1", "2026-06-10", "evento apertura", 20),
    // Multifashion: NUNCA entra.
    fact("f5", "pmf", "MF-1", "2026-06-11", "gasto multifashion", 999),
  ];
  tablas.mk_factura_marcas = [
    { factura_id: "f1", marca_id: M_TH, porcentaje: 100 },
    { factura_id: "f2", marca_id: M_CK, porcentaje: 100 },
    { factura_id: "f3", marca_id: M_TH, porcentaje: 100 },
    { factura_id: "f4", marca_id: M_TH, porcentaje: 100 },
    { factura_id: "f5", marca_id: M_TH, porcentaje: 100 },
  ];
  tablas.mk_entregas_muebles = [
    {
      id: "e1",
      proyecto_id: "p1",
      total: 40,
      total_por_marca: { [M_TH]: 40 },
      total_por_empresa_interna: {},
      notas: "muebles apertura",
      created_at: "2026-06-20T10:00:00Z",
    },
  ];
  tablas.mk_periodo_documentos = [
    sello(P_CERRADO, "factura", "f1"),
    sello(P_CERRADO, "factura", "f2"),
    sello(P_ABIERTO, "factura", "f3"),
    sello(P_ABIERTO, "factura", "f4"),
    sello(P_ABIERTO, "factura", "f5"),
    sello(P_ABIERTO, "entrega", "e1"),
  ];

  tablas.mk_adjuntos = [
    adj("a1", "pdf_factura", "f1", null, "fact/f1.pdf", "factura-1.pdf"),
    adj("a2", "pdf_factura", "f2", null, "fact/f2.pdf", "factura-2.pdf"),
    // El comprobante de la impulsadora es una FOTO, y va igual a facturas/.
    adj("a3", "foto_factura", "f3", null, "fact/f3.jpg", "recibo-impulsadora.jpg"),
    adj("a4", "pdf_factura", "f4", null, "fact/f4.pdf", "factura-evento.pdf"),
    adj("a5", "pdf_factura", "f5", null, "fact/f5.pdf", "factura-mf.pdf"),
    // Foto de instalación de un gasto SIN cliente → General/.
    adj("a6", "foto_instalacion", "f4", null, "fotos/evento.jpg", "evento.jpg"),
    // Foto del proyecto de un cliente → <Cliente>/.
    adj("a7", "foto_proyecto", null, "p1", "fotos/p1-a.jpg", "letrero-puesto.jpg"),
  ];
  for (const a of tablas.mk_adjuntos) storage[String(a.url)] = Buffer.from("bytes");
}

function fact(
  id: string,
  proyecto_id: string | null,
  numero: string,
  fecha: string,
  concepto: string,
  total: number,
  extra: Fila = {},
): Fila {
  return {
    id,
    proyecto_id,
    numero_factura: numero,
    fecha_factura: fecha,
    proveedor: "Proveedor SA",
    concepto,
    subtotal: total,
    total,
    impulsadora_id: null,
    impulsadora_mes: null,
    periodo_desde: null,
    periodo_hasta: null,
    anulado_en: null,
    ...extra,
  };
}
function sello(periodo_id: string, tipo: string, documento_id: string): Fila {
  // Todos bajo la clave VIEJA, como en producción hoy.
  return { periodo_id, proveedor_key: "pvh", tipo, documento_id };
}
function adj(
  id: string,
  tipo: string,
  factura_id: string | null,
  proyecto_id: string | null,
  url: string,
  nombre: string,
): Fila {
  return { id, tipo, factura_id, proyecto_id, url, nombre_original: nombre };
}

async function rutas(buffer: Buffer): Promise<string[]> {
  const z = await JSZip.loadAsync(buffer);
  return Object.keys(z.files)
    .filter((n) => !z.files[n].dir)
    .sort();
}
async function xlsxDelZip(buffer: Buffer): Promise<Buffer> {
  const z = await JSZip.loadAsync(buffer);
  return z.file(/^00 · Resumen de gastos · .*\.xlsx$/)[0]!.async("nodebuffer");
}
function hojaResumenDeXlsx(xlsx: Buffer): string[][] {
  const wb = XLSX.read(xlsx, { type: "buffer" });
  return XLSX.utils.sheet_to_json<string[]>(wb.Sheets.Resumen, { header: 1, raw: true });
}
async function hojaResumen(buffer: Buffer): Promise<string[][]> {
  return hojaResumenDeXlsx(await xlsxDelZip(buffer));
}
/** La fila del encabezado de la tabla (el título y el subtítulo van arriba). */
function encabezado(filas: string[][]): string[] {
  return filas.find((f) => String(f[0] ?? "") === "Cliente")!;
}

beforeEach(sembrar);

// ────────────────────────────────────────────────────────────────────────────
describe("ZIP por marca — el archivo", () => {
  // 🔴 1-dic-2026, Daniel: «En los ZIP quiero que el Excel siempre esté de primero, arriba».
  it("el Excel va PRIMERO: primera entrada del ZIP y primero por nombre (Finder)", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const z = await JSZip.loadAsync(r.buffer);
    const entradas = Object.keys(z.files);
    expect(entradas[0]).toBe("00 · Resumen de gastos · Tommy Hilfiger.xlsx");
    const porNombre = [...entradas, "0 Tienda/", "1 Tienda/", "3R Marketing/"].sort((a, b) =>
      a.localeCompare(b, "es", { numeric: true }),
    );
    expect(porNombre[0]).toBe(entradas[0]);
  });

  it("se llama <Marca> · <Período>.zip", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    expect(r.filename).toBe("Tommy Hilfiger · mid 2026.zip");
  });

  it("trae la MISMA estructura que el ZIP global: resumen + <Cliente>/facturas + fotos", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    const paths = await rutas(r.buffer);
    expect(paths).toContain("00 · Resumen de gastos · Tommy Hilfiger.xlsx");
    expect(paths.some((p) => p.startsWith("City Mall David/"))).toBe(true);
    expect(paths.some((p) => p.startsWith("City Mall David/"))).toBe(true);
    expect(r.carpetas).toEqual(["City Mall David"]);
  });

  it("el nombre de cada comprobante lleva la MARCA", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    const paths = await rutas(r.buffer);
    expect(paths).toContain("City Mall David/2026-03-04 · Tommy Hilfiger · letrero.pdf");
  });

  it("el Content-Disposition sobrevive al `·` y a los acentos", () => {
    const cd = contentDisposition("Tommy Hilfiger · mid 2026.zip");
    expect(cd).toContain("filename*=UTF-8''");
    expect(cd).toContain(encodeURIComponent("Tommy Hilfiger · mid 2026.zip"));
    // El respaldo ASCII no puede llevar el `·` crudo ni comillas.
    const ascii = /filename="([^"]*)"/.exec(cd)![1];
    expect(ascii).toBe("Tommy Hilfiger - mid 2026.zip");
  });
});

describe("ZIP por marca — el corte por marca y por período", () => {
  it("encuentra los sellos VIEJOS ('pvh'): sin eso el ZIP saldría vacío", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    expect(r.gastos).toBe(1);
    expect(r.total).toBe(100);
  });

  it("Tommy + Calvin del período cerrado suman EXACTAMENTE el total del período", async () => {
    const th = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    const ck = await buildZipDeMarca({ marcaCodigo: "CK", periodoId: P_CERRADO });
    expect(th.total + ck.total).toBe(150);
  });

  it("el ZIP de Tommy no trae ni un gasto de Calvin", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    const paths = await rutas(r.buffer);
    expect(paths.some((p) => p.includes("vitrina"))).toBe(false);
  });

  it("un período cerrado NO arrastra los gastos del abierto (ni al revés)", async () => {
    const cerrado = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    const abierto = await buildZipDeMarca({ marcaCodigo: "TH" });
    expect(cerrado.total).toBe(100);
    // abierto = impulsadora 30 + evento 20 + muebles 40
    expect(abierto.total).toBe(90);
    expect(abierto.periodoNombre).toBe("Período 2026");
  });

  it("Multifashion NUNCA entra: es tienda propia, no se le reporta a nadie", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const paths = await rutas(r.buffer);
    expect(paths.some((p) => /multifashion/i.test(p))).toBe(false);
    expect(paths.some((p) => p.includes("factura-mf"))).toBe(false);
    // Los $999 de Multifashion no se suman en ningún lado.
    expect(r.total).toBe(90);
  });

  it("una marca SIN gasto no genera ZIP, y lo dice en español simple", async () => {
    await expect(buildZipDeMarca({ marcaCodigo: "KL" })).rejects.toMatchObject({
      codigo: "MARCA_SIN_GASTO",
    });
    const err = await buildZipDeMarca({ marcaCodigo: "RBK" }).catch((e) => e);
    expect(err).toBeInstanceOf(ErrorZipMarca);
    expect(err.message).toContain("Reebok");
    expect(err.message).not.toMatch(/error|null|undefined/i);
  });

  it("un período de otra marca se rechaza en vez de mezclar reportes", async () => {
    await expect(
      buildZipDeMarca({ marcaCodigo: "RBK", periodoId: P_CERRADO }),
    ).rejects.toMatchObject({ codigo: "PERIODO_DE_OTRA_MARCA" });
  });
});

describe("ZIP por marca — General: los gastos SIN cliente", () => {
  // 🔄 1-oct-2026: Daniel aprobó sacar Impulsadoras y Mobiliario y
  // exhibición de General — ver el describe "carpetas por concepto" más
  // abajo. Lo que queda en General es lo que no es ninguno de los dos.
  it("el comprobante de un gasto sin cliente y SIN concepto propio (evento) va a General/", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const paths = await rutas(r.buffer);
    const enGeneral = paths.filter((p) => p.startsWith("General/") && p.endsWith(".pdf"));
    // solo el evento: la impulsadora (f3) ya se fue a Impulsadoras/.
    expect(enGeneral).toHaveLength(1);
    expect(enGeneral.some((p) => p.includes("evento apertura"))).toBe(true);
    expect(enGeneral.some((p) => p.includes("pago impulsadora junio"))).toBe(false);
  });

  it("las FOTOS de un gasto sin cliente van a General/ — un evento tiene fotos igual", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const paths = await rutas(r.buffer);
    expect(paths).toContain("General/evento.jpg");
  });

  it("la hoja Resumen tiene una fila General, con Impulsadoras aparte, y General va al final", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const filas = await hojaResumen(r.buffer);
    const etiquetas = filas.map((f) => String(f[0] ?? ""));
    expect(etiquetas).toContain("General");
    expect(etiquetas).toContain("Impulsadoras");
    const iGeneral = etiquetas.indexOf("General");
    const iCliente = etiquetas.indexOf("City Mall David");
    const iImpulsadoras = etiquetas.indexOf("Impulsadoras");
    expect(iCliente).toBeGreaterThan(0);
    expect(iImpulsadoras).toBeGreaterThan(0);
    expect(iGeneral).toBeGreaterThan(iCliente);
    expect(iGeneral).toBeGreaterThan(iImpulsadoras);
  });

  it("la columna de dinero dice lo que muestra, y el total es el de ESA marca", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const filas = await hojaResumen(r.buffer);
    const head = encabezado(filas);
    // Formato C2 (8-oct-2026): Monto · empresa · marca; la última es la marca.
    expect(head.slice(-3)).toEqual(["Monto", "Fashion Wear", "Tommy Hilfiger"]);
    // El encabezado del ZIP global no puede filtrarse acá: los montos llevan ITBMS.
    expect(head).not.toContain("Subtotal (sin ITBMS)");
    const total = filas.find((f) => String(f[0] ?? "") === "TOTAL");
    // impulsadora 30 + evento 20 + muebles 40 — el total NO se mueve por la
    // carpeta nueva, solo cambia DÓNDE cae cada gasto.
    expect(Number(total![total!.length - 1])).toBe(90);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // 🔴 CANDADO — LA CARPETA SALE DE LA TIENDA DEL GASTO (6-oct-2026; revertido
  //    el 7-oct para revisar gasto por gasto, y vuelto a poner el 7-oct tras
  //    la revisión).
  //
  // Precedencia: tienda del GASTO → tienda del PROYECTO → carpeta por
  // CONCEPTO (Impulsadoras · Mobiliario y exhibición) → General. Los 10
  // gastos vivos ($6.361,92) que antes caían mal ya se revisaron uno por uno.
  // ──────────────────────────────────────────────────────────────────────────
  it("una factura SIN proyecto pero CON tienda cae en la carpeta de su tienda, no en General", async () => {
    // D-170 no lo usa NINGÚN proyecto: el nombre tiene que salir igual del
    // directorio, o la factura volvería a caer en «General».
    tablas.clientes_master.push({ codigo: "D-170", nombre: "Nova Lux, S.A." });
    tablas.mk_facturas.push(
      fact("f9", null, "0000008124", "2026-08-25", "pintura tienda nueva", 81.32, {
        tienda_codigo: "D-170",
      }),
    );
    tablas.mk_factura_marcas.push({ factura_id: "f9", marca_id: M_TH, porcentaje: 100 });
    tablas.mk_periodo_documentos.push(sello(P_ABIERTO, "factura", "f9"));
    tablas.mk_adjuntos.push(adj("a9", "pdf_factura", "f9", null, "fact/f9.pdf", "pintura.pdf"));
    storage["fact/f9.pdf"] = Buffer.from("bytes");

    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const paths = await rutas(r.buffer);
    expect(paths).toContain(
      "Nova Lux, S.A./2026-08-25 · Tommy Hilfiger · pintura tienda nueva.pdf",
    );
    expect(paths.some((p) => p.includes("pintura tienda nueva") && p.startsWith("General/"))).toBe(
      false,
    );
    expect(r.carpetas).toContain("Nova Lux, S.A.");
    const filas = await hojaResumen(r.buffer);
    expect(filas.map((f) => String(f[0] ?? ""))).toContain("Nova Lux, S.A.");
  });

  it("una ENTREGA sin proyecto pero con tienda va a SU carpeta, no a Mobiliario y exhibición", async () => {
    // D-117 no lo usa ningún proyecto, y SIN la tienda esta entrega caería en
    // el concepto «Mobiliario y exhibición»: la tienda del gasto le gana.
    tablas.clientes_master.push({ codigo: "D-117", nombre: "Outlet Duty Free N2, S.A." });
    tablas.mk_entregas_muebles.push({
      id: "e9",
      proyecto_id: null,
      total: 500,
      total_por_marca: { [M_TH]: 500 },
      total_por_empresa_interna: {},
      notas: "Remodelacion",
      created_at: "2026-09-29T18:34:58Z",
      tienda_codigo: "D-117",
    });
    tablas.mk_periodo_documentos.push(sello(P_ABIERTO, "entrega", "e9"));

    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    expect(r.carpetas).toContain("Outlet Duty Free N2, S.A.");
    expect(r.carpetas).not.toContain("Mobiliario y exhibición");
    const filas = await hojaResumen(r.buffer);
    expect(filas.map((f) => String(f[0] ?? ""))).toContain("Outlet Duty Free N2, S.A.");
  });

  it("la tienda de la factura le GANA a la del proyecto: el gasto es de donde dice la factura", async () => {
    tablas.clientes_master.push({ codigo: "D-170", nombre: "Nova Lux, S.A." });
    // f1 vive en el proyecto "Letreros" (D-24) pero la factura dice D-170.
    tablas.mk_facturas.find((f) => f.id === "f1")!.tienda_codigo = "D-170";

    const r = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    expect(r.carpetas).toContain("Nova Lux, S.A.");
    expect(await rutas(r.buffer)).toContain(
      "Nova Lux, S.A./2026-03-04 · Tommy Hilfiger · letrero.pdf",
    );
    // 🔑 El monto NO se mueve por cambiar de carpeta.
    expect(r.total).toBe(100);
  });

  it("sin tienda en el gasto sigue mandando la del proyecto, y sin ninguna, su concepto o General", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    expect(r.carpetas).toEqual(["City Mall David"]);
    const abierto = await buildZipDeMarca({ marcaCodigo: "TH" });
    expect(abierto.carpetas).toContain("General");
  });
});

// ────────────────────────────────────────────────────────────────────────────
// 🔴 CARPETAS POR CONCEPTO (1-oct-2026). Daniel aprobó separar de «General»
// los 28 gastos sin tienda ($40.337,50 medidos en producción) en dos
// conceptos limpios: Impulsadoras (pago mensual de quien cubre TODA la
// marca) y Mobiliario y exhibición (compra al proveedor antes de repartirse
// entre tiendas). El chequeo vive en los DOS lugares donde nace un
// `GastoDeMarca`: en vivo (`prepararDescargaDeMarca`) y congelado
// (`congelarEnFilas`) — por eso cada candado se prueba en los dos períodos.
// ────────────────────────────────────────────────────────────────────────────
describe("ZIP por marca — carpetas por concepto (Impulsadoras y Mobiliario y exhibición)", () => {
  it("EN VIVO: una factura de impulsadora (`impulsadora_id`) va a Impulsadoras, no a General", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH" }); // período abierto
    const paths = await rutas(r.buffer);
    expect(paths.some((p) => p.startsWith("Impulsadoras/"))).toBe(true);
    expect(r.carpetas).toContain("Impulsadoras");
  });

  // 🔄 30-nov-2026 (`MKT_IMPULSADORAS_2026_11`): hasta hoy el candado de
  // arriba pedía el `.jpg` subido (la planilla de viáticos). Cambia de
  // dirección: la planilla se ESCONDE y va el «Comprobante de pago» generado.
  it("🔴 el ZIP lleva el Comprobante de pago GENERADO y no la planilla subida", async () => {
    tablas.mk_comprobantes_pago = [{ factura_id: "f3", empresa_codigo: "fashion_wear", numero: 7 }];
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const zip = await JSZip.loadAsync(r.buffer);
    const imp = Object.keys(zip.files).filter((p) => p.startsWith("Impulsadoras/") && !zip.files[p].dir);
    expect(imp).toEqual([
      "Impulsadoras/Comprobante de pago CP-0007 · Proveedor SA · jun 2026.pdf",
    ]);
    // Control: la planilla (a3, recibo-impulsadora.jpg) no viaja en ningún lado.
    expect(Object.keys(zip.files).some((p) => /recibo-impulsadora/.test(p))).toBe(false);
    const pdf = await zip.file(imp[0])!.async("string");
    expect(pdf.startsWith("%PDF")).toBe(true);
    // El Excel: la fila dice «Ver comprobante» y apunta al PDF generado.
    const libro = XLSX.read(await zip.file(Object.keys(zip.files).find((p) => p.endsWith(".xlsx"))!)!.async("nodebuffer"));
    const hoja = libro.Sheets["Impulsadoras"];
    const celdas = Object.values(hoja).filter((c): c is XLSX.CellObject => typeof c === "object" && c !== null && "v" in c);
    const link = celdas.find((c) => c.v === "Ver comprobante");
    expect(link?.l?.Target).toMatch(/\/api\/marketing\/comprobante-pago\/f3\?t=/);
  });

  it("EN VIVO: una entrega de mobiliario SIN proyecto (antes de repartirse) va a 'Mobiliario y exhibición'", async () => {
    // Un mueble comprado al proveedor que todavía no se asignó a ninguna
    // tienda — nace sin `proyecto_id`, igual que "la puerta nueva".
    tablas.mk_entregas_muebles.push({
      id: "e2",
      proyecto_id: null,
      total: 15,
      total_por_marca: { [M_TH]: 15 },
      total_por_empresa_interna: {},
      notas: "muebles sin repartir todavía",
      created_at: "2026-06-15T10:00:00Z",
    });
    tablas.mk_periodo_documentos.push(sello(P_ABIERTO, "entrega", "e2"));
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const paths = await rutas(r.buffer);
    expect(paths.some((p) => p.startsWith("Mobiliario y exhibición/"))).toBe(
      true,
    );
    expect(r.carpetas).toContain("Mobiliario y exhibición");
    // El total SIGUE sumando todo: 30 (impulsadora) + 20 (evento) + 40 (e1) + 15 (e2).
    expect(r.total).toBe(105);
  });

  it("EN VIVO: un mueble YA repartido a una tienda entra por SU código — nunca por 'Mobiliario y exhibición'", async () => {
    // e1 (fixture base) tiene proyecto_id "p1" → City Mall David, y su
    // comprobante generado lleva "mobiliario" en el nombre igual (viene del
    // mock de `nombreArchivoComprobante`) — lo que importa es LA CARPETA.
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const paths = await rutas(r.buffer);
    expect(
      paths.some(
        (p) => p.startsWith("City Mall David/") && /mobiliario/i.test(p),
      ),
    ).toBe(true);
    expect(paths.some((p) => p.startsWith("Mobiliario y exhibición/"))).toBe(false);
  });

  it("CONGELADO: la factura de impulsadora del reporte (apareada con el documento vivo) va a Impulsadoras", async () => {
    // f3 nace sellada al período ABIERTO; para este candado se re-sella al
    // CERRADO (es el documento vivo que `congelarEnFilas` usa para leer su
    // `impulsadora_id` — la plata sigue saliendo del reporte, no de f3).
    tablas.mk_periodo_documentos.push(sello(P_CERRADO, "factura", "f3"));
    tablas.mk_periodos.find((p) => p.id === P_CERRADO)!.reporte = {
      version: 1,
      facturas: [
        linea("2026-03-04", "A-1", "letrero", "Tommy Hilfiger", 100, "D-24", "City Mall David"),
        linea("2026-06-01", "IMP-1", "pago impulsadora junio", "Tommy Hilfiger", 999, null, ""),
      ],
      entregas: [],
    };
    const r = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    const paths = await rutas(r.buffer);
    expect(paths.some((p) => p.startsWith("Impulsadoras/"))).toBe(true);
    // 🔑 LA PLATA SE CONGELA: el monto es el del reporte (999), no el de f3 (30).
    expect(r.total).toBe(100 + 999);
  });

  it("CONGELADO: sin un documento vivo apareado, una línea de impulsadora NO se inventa el concepto — cae a General", async () => {
    // f3 se queda sellada al ABIERTO: para el CERRADO no hay par, así que
    // `congelarEnFilas` no tiene de dónde leer `impulsadora_id` y no lo
    // inventa. Sin par tampoco hay comprobante que bajar (es cosmético, la
    // plata ya se reportó igual) — por eso se verifica en la hoja Resumen.
    tablas.mk_periodos.find((p) => p.id === P_CERRADO)!.reporte = {
      version: 1,
      facturas: [
        linea("2026-03-04", "A-1", "letrero", "Tommy Hilfiger", 100, "D-24", "City Mall David"),
        linea("2026-06-01", "IMP-1", "pago impulsadora junio", "Tommy Hilfiger", 999, null, ""),
      ],
      entregas: [],
    };
    const r = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    const paths = await rutas(r.buffer);
    expect(paths.some((p) => p.startsWith("Impulsadoras/"))).toBe(false);
    const etiquetas = (await hojaResumen(r.buffer)).map((f) => String(f[0] ?? ""));
    expect(etiquetas).not.toContain("Impulsadoras");
    expect(etiquetas).toContain("General");
    expect(r.total).toBe(100 + 999);
  });

  it("CONGELADO: una línea de ENTREGA sin cliente va a Mobiliario y exhibición — el tipo ya lo dice el reporte", async () => {
    // Sin necesitar un documento vivo: `tipo === "entrega"` alcanza. Para que
    // el ZIP también lleve el comprobante, se empareja con uno vivo (e2).
    tablas.mk_entregas_muebles.push({
      id: "e2",
      proyecto_id: null,
      total: 500,
      total_por_marca: { [M_TH]: 500 },
      total_por_empresa_interna: {},
      notas: null,
      created_at: "2026-03-10T10:00:00Z",
    });
    tablas.mk_periodo_documentos.push(sello(P_CERRADO, "entrega", "e2"));
    tablas.mk_periodos.find((p) => p.id === P_CERRADO)!.reporte = {
      version: 1,
      facturas: [],
      entregas: [linea("2026-03-10", "", "", "Tommy Hilfiger", 500, null, "")],
    };
    const r = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    const paths = await rutas(r.buffer);
    expect(paths.some((p) => p.startsWith("Mobiliario y exhibición/"))).toBe(
      true,
    );
    expect(r.total).toBe(500);
  });

  it("el nombre de la hoja del Excel y el de la carpeta del ZIP COINCIDEN para las dos carpetas nuevas", async () => {
    tablas.mk_entregas_muebles.push({
      id: "e2",
      proyecto_id: null,
      total: 15,
      total_por_marca: { [M_TH]: 15 },
      total_por_empresa_interna: {},
      notas: "muebles sin repartir todavía",
      created_at: "2026-06-15T10:00:00Z",
    });
    tablas.mk_periodo_documentos.push(sello(P_ABIERTO, "entrega", "e2"));
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const paths = await rutas(r.buffer);
    const xlsx = await xlsxDelZip(r.buffer);
    const wb = XLSX.read(xlsx, { type: "buffer" });
    for (const carpeta of ["Impulsadoras", "Mobiliario y exhibición"]) {
      expect(paths.some((p) => p.startsWith(`${carpeta}/`))).toBe(true);
      expect(Object.keys(wb.Sheets)).toContain(carpeta);
    }
  });

  // 🔴 CANDADO (9-oct-2026, decisión de Daniel): la carpeta sale de la tienda
  // de la factura, SIN ADIVINAR por el texto del concepto. Una factura sin
  // tienda ni impulsadora va a «General» diga lo que diga su concepto.
  // 🩸 Antes «Muebles», «Tazas» y «Barras Planas» la mandaban a «Mobiliario y
  // exhibición».
  it("EN VIVO: una FACTURA sin tienda ni impulsadora NO cae en Mobiliario y exhibición por su concepto — va a General", async () => {
    tablas.mk_facturas.push(
      fact("f6", null, "MOB-1", "2026-06-12", "Muebles", 300),
      fact("f7", null, "MOB-2", "2026-06-13", "Tazas", 50),
      fact("f8", null, "MOB-3", "2026-06-14", "Barras Planas (60 unidades a 8.50 c/u)", 545.7),
    );
    for (const id of ["f6", "f7", "f8"]) {
      tablas.mk_factura_marcas.push({ factura_id: id, marca_id: M_TH, porcentaje: 100 });
      tablas.mk_periodo_documentos.push(sello(P_ABIERTO, "factura", id));
    }
    tablas.mk_adjuntos.push(adj("a8", "pdf_factura", "f6", null, "fact/f6.pdf", "factura-muebles.pdf"));
    storage["fact/f6.pdf"] = Buffer.from("bytes");
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const paths = await rutas(r.buffer);
    expect(paths.some((p) => p.startsWith("Mobiliario y exhibición/"))).toBe(false);
    expect(r.carpetas).not.toContain("Mobiliario y exhibición");
    expect(paths.some((p) => p.startsWith("General/"))).toBe(true);
    const etiquetas = (await hojaResumen(r.buffer)).map((f) => String(f[0] ?? ""));
    expect(etiquetas).not.toContain("Mobiliario y exhibición");
    expect(etiquetas).toContain("General");
  });

  it("EN VIVO: un evento sin tienda ni impulsadora va a General", async () => {
    // f4 (fixture base) es "evento apertura", sin cliente ni impulsadora.
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const etiquetas = (await hojaResumen(r.buffer)).map((f) => String(f[0] ?? ""));
    expect(etiquetas).toContain("General");
  });
});

// ────────────────────────────────────────────────────────────────────────────
// El FORMATO del Excel de la descarga (12-ago-2026). Daniel, textual: *"quiero
// el modo anterior, solo quitando las columnas de las marcas ya que hoy en dia
// se descarga por marca"* — hoja Resumen + una hoja por cliente con
// hyperlinks, SIN las columnas de marca, con el período en el subtítulo.
// ────────────────────────────────────────────────────────────────────────────
describe("el Excel de la descarga — formato viejo, sin columnas de marca", () => {
  it("título y subtítulo dicen la marca y el período; sin columnas de marca", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const filas = await hojaResumen(r.buffer);
    expect(String(filas[0][0])).toBe("FASHION GROUP — Tommy Hilfiger");
    expect(String(filas[1][0])).toContain("Período 2026");
    expect(String(filas[1][0])).toContain("período abierto");
    const head = encabezado(filas);
    // Sin las columnas de marca del ZIP global; formato C2 (Daniel,
    // 8-oct-2026): Monto · la empresa de la marca · la marca.
    expect(head).toEqual(["Cliente", "# Gastos", "# Fotos", "Monto", "Fashion Wear", "Tommy Hilfiger"]);
    expect(head).not.toContain("Marcas");
    expect(head).not.toContain("Calvin Klein");
  });

  it("🔴 el botón Excel baja EL MISMO workbook que va dentro del ZIP", async () => {
    const zip = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    const excel = await buildExcelDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    // Misma hoja Resumen, fila por fila — si difirieran, el mismo período
    // diría dos números según el botón que se toque.
    expect(hojaResumenDeXlsx(excel.buffer)).toEqual(await hojaResumen(zip.buffer));
    expect(excel.total).toBe(zip.total);
    expect(excel.fuenteMontos).toBe(zip.fuenteMontos);
    expect(excel.periodoNombre).toBe("mid 2026");
  });

  it("la hoja del cliente conserva el hyperlink al comprobante", async () => {
    const excel = await buildExcelDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    const wb = XLSX.read(excel.buffer, { type: "buffer" });
    const ws = wb.Sheets["City Mall David"] as Record<
      string,
      { l?: { Target?: string } } | unknown
    >;
    const targets = Object.keys(ws)
      .filter((k) => !k.startsWith("!"))
      .map((k) => (ws[k] as { l?: { Target?: string } }).l?.Target)
      .filter(Boolean);
    expect(targets).toContain("https://firmado/fact/f1.pdf");
  });

  // 🔄 CAMBIÓ DE DIRECCIÓN EL 22-sep-2026 (pieza D del rediseño).
  //
  // Hasta hoy este candado EXIGÍA que el subtítulo dijera «(este período se
  // cerró sin reporte guardado)». Daniel lo vio en el ZIP real que recibió
  // Tommy y lo sacó: *«lo interno no sale»*. De dónde salió cada monto sigue
  // viajando —`fuenteMontos` y la cabecera `X-Fuente-Montos`—, que es para
  // adentro; el papel del encargado ya no lo dice.
  it("cerrado sin reporte congelado: el subtítulo NO le cuenta nada interno", async () => {
    const excel = await buildExcelDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    const filas = hojaResumenDeXlsx(excel.buffer);
    expect(String(filas[1][0])).not.toContain("sin reporte guardado");
    expect(String(filas[1][0])).toContain("cerrado");
    // El dato NO se perdió: sigue del lado de adentro.
    expect(excel.fuenteMontos).toBe("en_vivo");
  });

  it("con reporte CONGELADO el Excel del botón respeta la plata congelada", async () => {
    tablas.mk_periodos.find((p) => p.id === P_CERRADO)!.reporte = {
      version: 1,
      facturas: [
        linea("2026-03-04", "A-1", "letrero", "Tommy Hilfiger", 111, "D-24", "City Mall David"),
      ],
      entregas: [],
    };
    const excel = await buildExcelDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    expect(excel.fuenteMontos).toBe("congelado");
    expect(excel.total).toBe(111);
    const filas = hojaResumenDeXlsx(excel.buffer);
    expect(String(filas[1][0])).toContain("cerrado");
    expect(String(filas[1][0])).not.toContain("sin reporte guardado");
  });
});

// ────────────────────────────────────────────────────────────────────────────
// MULTIFASHION — *"descargas por marca te basta y multifashion es una marca"*.
// Tienda propia: sin período, todos sus gastos, el mismo formato de archivo.
// ────────────────────────────────────────────────────────────────────────────
describe("el ZIP de Multifashion", () => {
  it("baja por la misma puerta (marcaCodigo 'multifashion'), sin período", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "multifashion" });
    expect(r.marcaCodigo).toBe("multifashion");
    expect(r.marcaNombre).toBe("Multifashion");
    expect(r.periodoEstado).toBe("sin_periodo");
    expect(r.periodoId).toBe("");
    expect(r.fuenteMontos).toBe("en_vivo");
    // El archivo se fecha, porque no hay período que lo nombre.
    expect(r.filename.startsWith("Multifashion · ")).toBe(true);
    // Su gasto completo (los $999 que NUNCA pueden entrar en el ZIP de Tommy).
    expect(r.total).toBe(999);
  });

  it("trae SOLO lo de Multifashion, con la estructura de siempre", async () => {
    const r = await buildZipMultifashion();
    const paths = await rutas(r.buffer);
    expect(paths.some((p) => /^00 · Resumen de gastos · .*\.xlsx$/.test(p))).toBe(true);
    expect(paths.some((p) => p.startsWith("Multifashion Holdings/"))).toBe(true);
    // Ni un gasto del grupo de marcas.
    expect(paths.some((p) => /letrero|vitrina|evento|impulsadora/.test(p))).toBe(false);
    const filas = await hojaResumen(r.buffer);
    expect(String(filas[0][0])).toBe("FASHION GROUP — Multifashion");
    expect(encabezado(filas)).toEqual(["Cliente", "# Gastos", "# Fotos", "Total"]);
    const total = filas.find((f) => String(f[0] ?? "") === "TOTAL")!;
    expect(Number(total[total.length - 1])).toBe(999);
  });

  it("sin gastos vivos no genera archivo (misma regla que una marca)", async () => {
    tablas.mk_facturas.find((f) => f.id === "f5")!.anulado_en = "2026-08-01T00:00:00Z";
    await expect(buildZipMultifashion()).rejects.toMatchObject({
      codigo: "MARCA_SIN_GASTO",
    });
  });
});

// ────────────────────────────────────────────────────────────────────────────
// 🔴 EL CANDADO CENTRAL
// ────────────────────────────────────────────────────────────────────────────
describe("LA PLATA SE CONGELA, LOS PAPELES NO", () => {
  it("agregar una FOTO a un período cerrado no mueve ni un centavo — y sí agrega la foto", async () => {
    const antes = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });

    // Llega la foto de la instalación, días después del cierre.
    tablas.mk_adjuntos.push(
      adj("a99", "foto_instalacion", "f1", null, "fotos/tarde.jpg", "instalado.jpg"),
    );
    storage["fotos/tarde.jpg"] = Buffer.from("bytes");

    const despues = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });

    expect(despues.total).toBe(antes.total);
    expect(despues.gastos).toBe(antes.gastos);
    expect(despues.fotosIncluidas).toBe(antes.fotosIncluidas + 1);
    expect(await rutas(despues.buffer)).toContain("City Mall David/instalado.jpg");

    // Y la hoja Resumen sigue diciendo el mismo número.
    const [fa, fd] = await Promise.all([
      hojaResumen(antes.buffer),
      hojaResumen(despues.buffer),
    ]);
    const totalDe = (filas: string[][]) => {
      const f = filas.find((x) => String(x[0] ?? "") === "TOTAL")!;
      return Number(f[f.length - 1]);
    };
    expect(totalDe(fd)).toBe(totalDe(fa));
  });

  it("con reporte CONGELADO los montos salen de ahí, aunque la base diga otra cosa", async () => {
    // El reporte guardado dice 111 para Tommy y 39 para Calvin: 150 en total,
    // repartido distinto de lo que hoy sale de la base (100 / 50).
    tablas.mk_periodos.find((p) => p.id === P_CERRADO)!.reporte = {
      version: 1,
      totales: { total: 150 },
      facturas: [
        linea("2026-03-04", "A-1", "letrero", "Tommy Hilfiger", 111, "D-24", "City Mall David"),
        linea("2026-03-05", "A-2", "vitrina", "Calvin Klein", 39, "D-24", "City Mall David"),
      ],
      entregas: [],
    };

    const th = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    const ck = await buildZipDeMarca({ marcaCodigo: "CK", periodoId: P_CERRADO });

    expect(th.fuenteMontos).toBe("congelado");
    expect(th.total).toBe(111);
    expect(ck.total).toBe(39);
    // Las partes suman EXACTAMENTE el total del período congelado.
    expect(th.total + ck.total).toBe(150);
    // Ninguna línea quedó sin marca reconocida.
    expect(th.lineasSinMarca).toBe(0);
  });

  it("con reporte congelado, TOCAR LA BASE tampoco mueve la plata", async () => {
    tablas.mk_periodos.find((p) => p.id === P_CERRADO)!.reporte = {
      version: 1,
      facturas: [
        linea("2026-03-04", "A-1", "letrero", "Tommy Hilfiger", 111, "D-24", "City Mall David"),
      ],
      entregas: [],
    };
    // Alguien corrige el monto de la factura DESPUÉS de haberla reportado.
    tablas.mk_facturas.find((f) => f.id === "f1")!.total = 5000;

    const r = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    expect(r.total).toBe(111);
    // Pero el papel sigue saliendo, en vivo.
    expect(await rutas(r.buffer)).toContain(
      "City Mall David/2026-03-04 · Tommy Hilfiger · letrero.pdf",
    );
  });

  it("una línea congelada SIN documento vivo igual aparece: la plata ya se reportó", async () => {
    tablas.mk_periodos.find((p) => p.id === P_CERRADO)!.reporte = {
      version: 1,
      facturas: [
        linea("2026-03-04", "A-1", "letrero", "Tommy Hilfiger", 111, "D-24", "City Mall David"),
        linea("2026-01-01", "VIEJA", "algo borrado", "Tommy Hilfiger", 25, null, ""),
      ],
      entregas: [],
    };
    const r = await buildZipDeMarca({ marcaCodigo: "TH", periodoId: P_CERRADO });
    expect(r.total).toBe(136);
    expect(r.gastos).toBe(2);
    // La que no tiene cliente ni papel cae en General, sin inventarle una tienda.
    const filas = await hojaResumen(r.buffer);
    expect(filas.map((f) => String(f[0] ?? ""))).toContain("General");
  });

  it("el período ABIERTO se puede bajar sin cerrar nada, y sus montos son en vivo", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    expect(r.periodoEstado).toBe("abierto");
    expect(r.fuenteMontos).toBe("en_vivo");
    expect(r.total).toBe(90);
  });
});

function linea(
  fecha: string,
  numero: string,
  concepto: string,
  marca: string,
  monto: number,
  clienteCodigo: string | null,
  cliente: string,
): Fila {
  return {
    fecha,
    numero,
    proveedor: "Proveedor SA",
    concepto,
    proyecto: "Letreros",
    cliente,
    clienteCodigo,
    marca,
    monto,
  };
}

// 🔴 CANDADO (1-dic-2026, Daniel: «¿Por qué en el ZIP me haces entrar a dos
// carpetas para llegar a lo que quiero?» y «no dividas fotos y facturas, que
// vaya dentro de la misma», `MKT_ZIP_PLANO_2026_12`): al abrir el ZIP se ven
// las carpetas de tienda + el Excel, y dentro de cada una van comprobantes y
// fotos SUELTOS, sin subcarpetas.
describe("ZIP por marca — plano (1-dic-2026)", () => {
  it("todo archivo vive a un nivel: <Carpeta>/<archivo>, sin «facturas» ni «fotos»", async () => {
    const r = await buildZipDeMarca({ marcaCodigo: "TH" });
    const paths = await rutas(r.buffer);
    if (process.env.MOSTRAR_ARBOL_ZIP) process.stderr.write(`${r.filename}\n  ${paths.join("\n  ")}\n`);
    for (const p of paths) expect(p.split("/").length).toBeLessThanOrEqual(2);
    expect(paths).toContain("00 · Resumen de gastos · Tommy Hilfiger.xlsx");
    expect(paths).toContain("City Mall David/letrero-puesto.jpg");
    expect(paths.some((p) => p.startsWith("City Mall David/") && p.endsWith(".pdf"))).toBe(true);
  });

  it("comprobante y foto con el mismo nombre en la misma carpeta no se pisan: « (2)»", async () => {
    const { rutaComprobanteZip, rutaFotoZip } = await import("@/lib/ui/marketing-2026-12");
    const { unico } = await import("@/lib/marketing/zip-export");
    expect(rutaComprobanteZip("General", "")).toBe(rutaFotoZip("General", ""));
    const usados = new Set<string>();
    expect(unico("evento", usados)).toBe("evento");
    expect(unico("evento", usados)).toBe("evento (2)");
  });
});
