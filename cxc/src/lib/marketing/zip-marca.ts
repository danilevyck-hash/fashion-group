// ============================================================================
// Marketing — el ZIP de UNA MARCA, para su encargado.
//
// 🔑 EL MODELO, en palabras de Daniel: *"ellos facturan a mi bajo compañia
// diferentes. una por marca. cada marca tiene su encargado"*. Al cerrar el
// período de una marca sale UN archivo con SOLO esa marca, y ese archivo se le
// manda a esa persona. Por eso no hay un ZIP "del grupo" que el encargado tenga
// que filtrar: filtrar el archivo de otro es exactamente lo que no puede pasar.
//
// La ESTRUCTURA es la que Daniel ya recibe (ver `zip-export.ts`) y no se
// reinventa:
//
//   00 · Resumen de gastos · <Marca>.xlsx   hoja "Resumen" + una hoja por cliente (va PRIMERO)
//   <Cliente>/facturas/          los comprobantes   (1-dic-2026, `MKT_ZIP_PLANO_2026_12`:
//                                comprobantes Y fotos sueltos en <Cliente>/)
//   <Cliente>/fotos/             las fotos de instalación
//   Impulsadoras/…               ← pago mensual de quien cubre TODA la marca
//   Mobiliario y exhibición/…    ← la entrega de mobiliario sin tienda todavía
//   General/facturas/            ← el resto sin cliente (eventos, catálogos):
//   General/fotos/                 comprobantes Y fotos
//
// Lo único que cambia respecto del ZIP global: el contenido va filtrado a UNA
// marca y UN período, el nombre de cada comprobante lleva la marca, y el
// gasto SIN cliente va a la carpeta de su TIPO de documento (el pago de
// impulsadora, la entrega de mobiliario) antes de caer a **General**. Nunca
// se adivina por el texto del concepto (Daniel, 9-oct-2026). La meta es que
// General quede vacía — se queda como última red, no como destino.
//
// ────────────────────────────────────────────────────────────────────────────
// 🔴 LA PLATA SE CONGELA, LOS PAPELES NO.
//
// Decisión de Daniel, textual: *"la foto sí, la plata no"*. Es el corazón del
// diseño y no es un detalle de implementación:
//
//   - Los MONTOS de un período CERRADO salen del reporte congelado en
//     `mk_periodos.reporte`. No se recalculan NUNCA. El papel que el encargado
//     ya tiene en la mano no puede cambiar solo porque alguien corrigió un
//     porcentaje tres semanas después.
//   - Los PDFs y las FOTOS se leen EN VIVO de Storage al armar el ZIP. Por eso
//     volver a bajar el mismo ZIP la semana que viene trae los MISMOS números y
//     MÁS fotos: la foto de la instalación llega días después de la factura, y
//     obligarlo a re-cerrar el período para que entre sería absurdo.
//
// El candado que cuida esto vive en `marketing-zip-marca.test.ts`: agregar una
// foto a un período cerrado no puede mover ni un centavo.
//
// ⚠️ El período ABIERTO también se puede bajar cuando uno quiera, sin cerrar
// nada. Ahí NO hay reporte congelado todavía, así que los montos se calculan EN
// VIVO con la misma aritmética con la que se van a congelar (total × porción de
// la marca). El resultado dice cuál de los dos caminos se usó
// (`fuenteMontos`), para que nadie tenga que adivinarlo.
//
// 🩸 Y un período CERRADO puede tener el reporte en NULL — medido en producción
// el 11-ago-2026: "mid 2026" está cerrado y su `reporte` es null. Ahí también
// se calcula en vivo: negarse a armar el ZIP dejaría a Daniel sin el archivo de
// un período que ya cerró, que es peor que armarlo diciendo de dónde salió cada
// número.
// ============================================================================

import JSZip from "jszip";
import XLSX from "xlsx-js-style";
import { supabaseServer } from "@/lib/supabase-server";
import { workbookBuffer } from "@/lib/excel-export";
import { ROTULO_SIN_TIENDA } from "@/lib/ui/marketing-gastos-2026-11";
import {
  CODIGOS_DE_MARCA,
  MARCAS_BLOQUE,
  MULTIFASHION_KEY,
  clavesDeSello,
  esMarcaCodigo,
  nombreDeBloque,
  nombreZipDeMarca,
  type MarcaCodigo,
} from "./bloques";
import { esMultifashion, MULTIFASHION_LABEL } from "./multifashion";
import { MARKETING_TIENDAS_Y_MARCAS, esTiendaMultifashion, gastoEsDeMultifashion } from "./tiendas-y-marcas";
import { formatearFecha } from "./normalizar";
import { etiquetaPeriodoCorta, periodoEfectivo } from "./periodo";
import { marcasDeEntrega, porcionEntregaParaMarca } from "./resumen-inicio";
import { cargarComprobantes } from "./entrega-comprobante";
import { signComprobantePagoToken, signEntregaToken } from "./gallery-token";
import {
  buildComprobanteEntregaPdf,
  nombreArchivoComprobante,
  numeroComprobante,
} from "./pdf-entrega-mueble";
import { seReportaDe, TIENDA_GENERAL } from "./gasto";
import { MARKETING_FOTOS_CON_PERIODO } from "./fotos-periodo";
import type { ResultadoPg } from "./columnas-opcionales";
import { ZIP_E_IMPULSADORAS_NUEVO } from "./zip-e-impulsadoras";
import { MKT_IMPULSADORAS_2026_11 } from "@/lib/ui/mkt-impulsadoras-2026-11";
import {
  MKT_COLUMNA_CON_NOMBRE_DE_EMPRESA_2026_12,
  MKT_ENLACES_COMO_EL_ZIP_2026_12,
  aCobrarConProveedor,
  rutaComprobanteZip,
  rutaFotoZip,
} from "@/lib/ui/marketing-2026-12";
import { buildComprobantePagoPdf, nombreArchivoComprobantePago, numeroComprobantePago, type DatosComprobantePago } from "./comprobante-pago";
import { cargarComprobantesPago } from "./comprobante-pago-server";
import {
  motivoNoRecuperable,
  type MotivoNoRecuperable,
} from "./solo-cobrable-2026-10";
import { baseSinItbms, cobroFacturaSinItbms, pctSinItbms, repartirCentavos } from "./cobro-sin-itbms";
import {
  aCargoDeLaEmpresa,
  MKT_PROVEEDORES_2026_10,
  montoDeLaMarca,
} from "./proveedores-2026-10";
import {
  encabezadoDeLaEmpresa,
  grafiasUnicasDeProveedor,
  limpiarTextoParaLaMarca,
  porcionDeLaFactura,
  proveedorParaLaMarca,
  subtituloParaLaMarca,
} from "./papel-de-la-marca";
import {
  CONCURRENCY,
  buildResumenGastosWorkbook,
  comprimirFoto,
  descargar,
  firmarLote,
  mapLimit,
  sanitizeName,
  truncar,
  unico,
  type ClienteResumenXlsx,
  type FotoXlsx,
  type GastoXlsx,
} from "./zip-export";

/**
 * Carpeta (y pestaña) de los gastos SIN cliente.
 *
 * Reemplaza a la vieja "Impulsadoras". Decisión de Daniel: el lugar no es de un
 * tipo de gasto, es de los gastos que no tienen a quién atribuirle una tienda.
 */
export const CARPETA_GENERAL = "General";

/**
 * Encabezado de la columna de dinero del ZIP por marca.
 *
 * ⚠️ Es el TOTAL, no el subtotal — a diferencia del ZIP global. La cifra que se
 * le reporta a la marca es la que quedó congelada en el reporte del período, y
 * esa es `mk_facturas.total`. Medido contra producción: el período cerrado "mid
 * 2026" da $62.381,57 por total y $58.025,57 por subtotal; el número que Daniel
 * ya reportó es el primero.
 */
export const COL_TOTAL_MARCA = "Total";

/**
 * `Content-Disposition` con el nombre real del archivo.
 *
 * El nombre lleva acentos y el separador `·`, que no son ASCII: `filename=`
 * a secas los rompe. Se manda `filename*=UTF-8''…` (RFC 5987) para los
 * navegadores de verdad y un `filename=` sin adornos como respaldo.
 */
export function contentDisposition(nombre: string): string {
  const ascii = nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7e]/g, "-")
    .replace(/["\\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return `attachment; filename="${ascii || "reporte.zip"}"; filename*=UTF-8''${encodeURIComponent(nombre)}`;
}


const BUCKET = "marketing";
// 🩸 Acá vivía un `LINK_TTL_SECONDS = 1 año` que NADIE leía: los links de este
// módulo los firma `firmarLote` (zip-export.ts), y desde el 22-sep-2026 duran
// 30 días (`zip-e-impulsadoras.ts`). Dejarlo habría hecho creer que el TTL se
// cambia acá.
const GALERIA_BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.fashiongr.com";

/** Textos de "no hay cliente" que el reporte congelado usa como centinela. */
const RE_SIN_CLIENTE = /^(impulsadoras y gastos sueltos|sin cliente|sin proyecto|)$/i;

// ----------------------------------------------------------------------------
// Errores con código, para que la ruta conteste en español simple
// ----------------------------------------------------------------------------

export type CodigoErrorZipMarca =
  | "MARCA_DESCONOCIDA"
  | "SIN_TABLAS_DE_PERIODO"
  | "PERIODO_NO_ENCONTRADO"
  | "PERIODO_DE_OTRA_MARCA"
  | "SIN_PERIODO_ABIERTO"
  | "MARCA_SIN_GASTO";

export class ErrorZipMarca extends Error {
  readonly codigo: CodigoErrorZipMarca;
  constructor(codigo: CodigoErrorZipMarca, mensaje: string) {
    super(mensaje);
    this.name = "ErrorZipMarca";
    this.codigo = codigo;
  }
}

// ----------------------------------------------------------------------------
// Formas de las filas que se leen
// ----------------------------------------------------------------------------

interface FacturaFila {
  id: string;
  proyecto_id: string | null;
  numero_factura: string | null;
  fecha_factura: string | null;
  proveedor: string | null;
  concepto: string | null;
  subtotal: number | null;
  /** ITBMS de la factura (1-dic-2026: el Excel de PVH lo muestra aparte). */
  itbms?: number | null;
  total: number | null;
  impulsadora_id: string | null;
  impulsadora_mes?: string | null;
  periodo_desde?: string | null;
  periodo_hasta?: string | null;
  anulado_en: string | null;
  /**
   * 🔴 PROVEEDORES (6-oct-2026). Cuánto se le cobra a la marca: 100 · 50 · 0.
   * Ausente o `null` = factura de antes, entera para su marca (falla ABIERTO).
   */
  pct_a_la_marca?: number | null;
  /** 🔴 Columna del rediseño. Ausente = se reporta (falla ABIERTO). */
  se_reporta?: boolean | null;
  /** La tienda del GASTO (23-sep-2026). Ausente = la del proyecto. */
  tienda_codigo?: string | null;
  /** Observaciones (opcionales). Solo para mostrarlas en Gastos. */
  nota?: string | null;
}
interface EntregaFila {
  id: string;
  proyecto_id: string | null;
  total: number | null;
  /** 🔴 Columna del rediseño. Ausente = se reporta (falla ABIERTO). */
  se_reporta?: boolean | null;
  /** La tienda del GASTO (23-sep-2026). Ausente = la del proyecto. */
  tienda_codigo?: string | null;
  total_por_marca: Record<string, number> | null;
  total_por_empresa_interna: Record<string, number> | null;
  notas: string | null;
  created_at: string | null;
}
interface ProyectoFila {
  id: string;
  nombre: string | null;
  tienda: string | null;
  tienda_codigo: string | null;
  anulado_en: string | null;
}
interface MarcaFila {
  id: string;
  nombre: string | null;
  codigo: string | null;
  empresa_codigo: string | null;
}
export interface AdjuntoFila {
  id: string;
  tipo: string;
  factura_id: string | null;
  proyecto_id: string | null;
  url: string;
  nombre_original: string | null;
  /** 🔴 24-sep-2026: la foto de la TIENDA, con su sello de período. */
  tienda_codigo?: string | null;
  periodo_id?: string | null;
}
export interface PeriodoDeMarca {
  id: string;
  proveedor_key: string;
  nombre: string;
  estado: string;
  abierto_en?: string | null;
  cerrado_en?: string | null;
  reporte?: unknown;
}
interface SelloFila {
  periodo_id: string;
  proveedor_key: string;
  tipo: string;
  documento_id: string;
}

/**
 * Línea del reporte CONGELADO, leída de forma estructural.
 *
 * ⚠️ A propósito NO se importa el tipo de `periodos-reporte.ts` en runtime: ese
 * módulo es de otro dueño y lo que llega acá es un jsonb guardado hace semanas,
 * que puede tener una forma vieja. Se lee lo que hace falta y lo que no esté se
 * trata como vacío — un reporte que no se puede leer entero no puede impedir
 * que salga el archivo.
 */
interface LineaCongelada {
  fecha: string;
  numero: string;
  proveedor: string;
  concepto: string;
  cliente: string;
  clienteCodigo: string | null;
  marca: string;
  notas: string | null;
  monto: number;
  tipo: "factura" | "entrega";
}

// ----------------------------------------------------------------------------
// Utilidades chicas
// ----------------------------------------------------------------------------

function num(x: unknown): number {
  const n = Number(x ?? 0);
  return Number.isFinite(n) ? n : 0;
}
function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}
function txt(x: unknown): string {
  return String(x ?? "").trim();
}
/** Normaliza un texto para comparar (sin acentos, sin dobles espacios). */
function norm(s: unknown): string {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
/** Extensión de un archivo de Storage, con punto. `.pdf` por defecto. */
function extensionDe(url: string, nombreOriginal: string | null): string {
  const base = String(nombreOriginal || url || "");
  const m = base.match(/\.([a-z0-9]{2,5})(?:\?|$)/i);
  return m ? `.${m[1].toLowerCase()}` : ".pdf";
}

// ----------------------------------------------------------------------------
// Lectura del reporte congelado
// ----------------------------------------------------------------------------

/** ¿El jsonb guardado tiene forma de reporte de período? */
export function tieneReporteCongelado(x: unknown): boolean {
  if (!x || typeof x !== "object") return false;
  const r = x as Record<string, unknown>;
  return Array.isArray(r.facturas) || Array.isArray(r.entregas);
}

/**
 * Aplana el reporte congelado a líneas comparables.
 *
 * Facturas y entregas se leen igual porque acá se las trata igual: las dos son
 * "un papel con un monto atribuido a una marca".
 */
export function lineasDelReporte(reporte: unknown): LineaCongelada[] {
  if (!tieneReporteCongelado(reporte)) return [];
  const r = reporte as Record<string, unknown>;
  const out: LineaCongelada[] = [];
  const leer = (arr: unknown, tipo: "factura" | "entrega") => {
    if (!Array.isArray(arr)) return;
    for (const raw of arr) {
      if (!raw || typeof raw !== "object") continue;
      const l = raw as Record<string, unknown>;
      out.push({
        fecha: txt(l.fecha).slice(0, 10),
        numero: txt(l.numero),
        proveedor: txt(l.proveedor),
        concepto: txt(l.concepto),
        cliente: txt(l.cliente),
        clienteCodigo: txt(l.clienteCodigo) || null,
        marca: txt(l.marca),
        notas: l.notas == null ? null : txt(l.notas),
        monto: round2(num(l.monto)),
        tipo,
      });
    }
  };
  leer(r.facturas, "factura");
  leer(r.entregas, "entrega");
  return out;
}

/**
 * ¿A qué código de marca corresponde el texto `marca` de una línea congelada?
 *
 * 🔴 EL NOMBRE ES LO ÚNICO QUE LA LÍNEA GUARDA, y el nombre se edita: `French
 * Connection` se renombró a `Karl Lagerfeld` el 11-ago-2026. Por eso se
 * consulta el catálogo VIVO primero (que es donde vive la verdad de hoy) y
 * después los nombres de respaldo de `bloques.ts`. Una línea que no se pueda
 * reconocer NO se le adjudica a nadie: se cuenta aparte (`lineasSinMarca`) para
 * que la verificación lo vea en cero, porque meterla en la marca equivocada
 * mandaría plata ajena en el reporte de alguien.
 */
export function codigoDeNombreDeMarca(
  nombre: string,
  marcas: ReadonlyArray<{ codigo?: string | null; nombre?: string | null }>,
): string | null {
  const n = norm(nombre);
  if (!n) return null;
  for (const m of marcas) {
    const cod = txt(m.codigo).toUpperCase();
    if (!cod) continue;
    if (norm(m.nombre) === n) return cod;
    if (norm(cod) === n) return cod; // la línea guardó el código pelado
  }
  // Respaldo: los nombres constantes de bloques.ts (catálogo no disponible).
  for (const m of MARCAS_BLOQUE) {
    if (norm(m.nombreFallback) === n || (m.nombreAnterior && norm(m.nombreAnterior) === n)) return m.key;
  }
  return null;
}

// ----------------------------------------------------------------------------
// Las dos lecturas que piden `se_reporta` — y siguen andando si no existe
// ----------------------------------------------------------------------------
//
// 🔴 QUÉ ENTRA AL ZIP: solo lo que se reporta a la marca (Daniel, 22-sep-2026:
// *«hay gastos o muebles que son para tienda pero no quiero reportar como
// gastos pero saber que existen»*). La columna la agrega la migración
// `20261216120000`.

const COLUMNAS_FACTURA =
  "id, proyecto_id, numero_factura, fecha_factura, proveedor, concepto, subtotal, itbms, total, impulsadora_id, impulsadora_mes, periodo_desde, periodo_hasta, anulado_en";
const COLUMNAS_ENTREGA =
  "id, proyecto_id, total, total_por_marca, total_por_empresa_interna, notas, created_at";

async function leerFacturasConSeReporta(): Promise<ResultadoPg<FacturaFila[]>> {
  return (await supabaseServer
    .from("mk_facturas")
    .select(`${COLUMNAS_FACTURA}, se_reporta, tienda_codigo, nota, pct_a_la_marca`)) as unknown as ResultadoPg<
    FacturaFila[]
  >;
}

async function leerEntregasConSeReporta(): Promise<ResultadoPg<EntregaFila[]>> {
  return (await supabaseServer
    .from("mk_entregas_muebles")
    .select(`${COLUMNAS_ENTREGA}, se_reporta, tienda_codigo`)) as unknown as ResultadoPg<EntregaFila[]>;
}

/**
 * ¿Este gasto va en el papel de la marca? Con el interruptor apagado, todos
 * (como hoy). Con él prendido, solo los que se reportan — y un `se_reporta`
 * que no vino se lee como que SÍ (`seReportaDe`).
 *
 * 🔴 LO QUE QUEDA A CARGO DE LA EMPRESA NO SE LE PRESENTA A LA MARCA
 * (6-oct-2026, `MKT_PROVEEDORES_2026_10`). Daniel: «si es nada, no se debería
 * poder descargar para presentar los gastos a la marca». `pct_a_la_marca = 0`
 * es exactamente eso, y se corta ACÁ —la única puerta que usan los cuatro
 * lugares que arman el papel— y no en cada uno.
 *
 * 🔑 Hoy una factura así tampoco tiene fila en `mk_factura_marcas`, así que ya
 * quedaba fuera por no tener marca. Este guard es la red explícita: si alguna
 * vez una factura conservara su marca y se pasara a «A cargo de la empresa»,
 * igual no sale en el ZIP.
 */
function vaEnElPapel(fila: {
  se_reporta?: boolean | null;
  pct_a_la_marca?: number | null;
}): boolean {
  if (MKT_PROVEEDORES_2026_10 && aCargoDeLaEmpresa(fila.pct_a_la_marca)) return false;
  if (!ZIP_E_IMPULSADORAS_NUEVO) return true;
  return seReportaDe(fila.se_reporta);
}

// ----------------------------------------------------------------------------
// Entrada / salida públicas
// ----------------------------------------------------------------------------

export interface ZipMarcaOpciones {
  marcaCodigo: string;
  /** `null`/ausente = el período ABIERTO de esa marca. */
  periodoId?: string | null;
}

export type FuenteMontos = "congelado" | "en_vivo";

export interface ZipMarcaResult {
  buffer: Buffer;
  /** `<Marca> · <Período>.zip` (`Multifashion · <fecha>.zip` sin período). */
  filename: string;
  /** Código de marca, o `multifashion` (tienda propia, sin período). */
  marcaCodigo: MarcaCodigo | typeof MULTIFASHION_KEY;
  marcaNombre: string;
  /** Vacíos para Multifashion: no tiene períodos y `periodoEstado` lo dice. */
  periodoId: string;
  periodoNombre: string;
  periodoEstado: string;
  /** De dónde salió cada monto. Ver el encabezado del módulo. */
  fuenteMontos: FuenteMontos;
  /** Suma de la hoja Resumen. */
  total: number;
  gastos: number;
  facturas: number;
  entregas: number;
  fotosIncluidas: number;
  fotosOmitidas: number;
  pdfsIncluidos: number;
  pdfsOmitidos: number;
  /** Carpetas de primer nivel dentro del ZIP, ordenadas. */
  carpetas: string[];
  /** Líneas congeladas cuya marca no se reconoció. Tiene que ser 0. */
  lineasSinMarca: number;
}

// ----------------------------------------------------------------------------
// Gasto interno (lo que alimenta el Excel y las carpetas)
// ----------------------------------------------------------------------------

interface GastoDeMarca {
  tipo: "factura" | "entrega";
  /** Id del documento vivo, o `null` si la línea congelada no tiene par. */
  documentoId: string | null;
  fecha: string;
  numero: string;
  concepto: string;
  proveedor: string;
  /** Período trabajado (quincenas de impulsadora). "" si no aplica. */
  periodoTrabajado: string;
  carpeta: string;
  /** Código D-XXX del cliente, o null (General / sin código). */
  clienteCodigo: string | null;
  monto: number;
  /**
   * Formato C2 (8-oct-2026): lo que dice la factura (la parte de ESTA marca,
   * antes de restar lo que pone la empresa). `monto` sigue siendo lo que se le
   * cobra a la marca; la empresa pone `montoFactura − monto`.
   */
  montoFactura: number;
  /** Cobro sin ITBMS (1-dic-2026): subtotal e ITBMS de la factura, para el Excel. */
  subtotalFactura?: number;
  itbms?: number;
}

/**
 * 🔴 EL PAPEL QUE SALE DE LA CASA, LIMPIO (22-sep-2026).
 *
 * Se aplica al FINAL de la preparación, sobre los gastos ya armados, para que
 * lo limpio llegue a TODO lo que el encargado ve: las celdas del Excel y
 * también el NOMBRE de cada comprobante dentro del ZIP (que lleva el concepto).
 *
 *   · el concepto, sin el nombre de las empresas del grupo;
 *   · el proveedor, en UNA sola grafía (la más usada del propio archivo).
 *
 * Devuelve gastos NUEVOS: ni la base ni los montos se tocan.
 */
function limpiarParaLaMarca(gastos: ReadonlyArray<GastoDeMarca>): GastoDeMarca[] {
  if (!ZIP_E_IMPULSADORAS_NUEVO) return [...gastos];
  const grafias = grafiasUnicasDeProveedor(gastos.map((g) => g.proveedor));
  return gastos.map((g) => ({
    ...g,
    concepto: limpiarTextoParaLaMarca(g.concepto),
    proveedor: proveedorParaLaMarca(g.proveedor, grafias),
  }));
}

/**
 * 🔴 LA TIENDA DE UN GASTO: LA DEL GASTO, DESPUÉS LA DEL PROYECTO (6-oct-2026,
 * vuelto el 7-oct-2026 tras revisar gasto por gasto).
 *
 * El gasto nace con su `tienda_codigo` y muchos nacen SIN proyecto: la
 * factura de la tienda nueva, el letrero, el panel del outlet. El ZIP leía
 * solo la tienda del PROYECTO, así que todos esos caían en «General» aunque
 * la factura dijera a qué tienda eran.
 *
 * La precedencia es la MISMA que ya usa el reporte por tienda
 * (`reportes.ts`: `fila.tienda_codigo ?? p?.tienda_codigo`).
 */
export function codigoDeTiendaDelGasto(
  fila: { tienda_codigo?: string | null },
  p: ProyectoFila | undefined,
): string | null {
  return txt(fila.tienda_codigo) || txt(p?.tienda_codigo) || null;
}

/** Carpeta de un gasto: el cliente del directorio, su texto, o General. */
function carpetaDeCliente(
  codigo: string | null,
  texto: string | null,
  nombrePorCodigo: ReadonlyMap<string, string>,
): string {
  const cod = txt(codigo);
  if (cod) {
    const nombre = nombrePorCodigo.get(cod);
    if (nombre) return sanitizeName(nombre, CARPETA_GENERAL);
  }
  const t = txt(texto);
  if (!t || RE_SIN_CLIENTE.test(t)) return CARPETA_GENERAL;
  return sanitizeName(t, CARPETA_GENERAL);
}

/**
 * 🔴 LA CARPETA SALE DE LA TIENDA DEL GASTO, SIN ADIVINAR (Daniel, 9-oct-2026:
 * cada factura va a una tienda). Para el gasto SIN tienda solo cuenta lo que
 * el documento ES, nunca lo que dice su concepto:
 *
 *   · Impulsadoras (`impulsadora_id`): el pago mensual de la persona que
 *     cubre TODA la marca — nunca tiene una tienda que mirar.
 *   · Mobiliario y exhibición (`tipo === "entrega"`): la entrega de mobiliario
 *     que todavía no tiene tienda. Es su tipo de documento, no una conjetura.
 *   · General: toda otra factura sin tienda. Último recurso — la meta es que
 *     quede vacía (medido en producción el 9-oct-2026, solo lectura: 0).
 *
 * 🩸 Hasta el 9-oct-2026 una factura sin tienda caía en «Mobiliario y
 * exhibición» si su concepto decía «mueble», «tazas» o «barras planas», y
 * antes de eso por una lista de 4 ids. Las dos reglas se fueron.
 */
export const CARPETA_IMPULSADORAS = "Impulsadoras";
export const CARPETA_MOBILIARIO_Y_EXHIBICION = "Mobiliario y exhibición";

interface DocumentoSinTienda {
  tipo: "factura" | "entrega";
  impulsadoraId?: string | null;
}

function carpetaSinTienda(doc: DocumentoSinTienda): string {
  if (doc.tipo === "entrega") return CARPETA_MOBILIARIO_Y_EXHIBICION;
  if (txt(doc.impulsadoraId)) return CARPETA_IMPULSADORAS;
  return CARPETA_GENERAL;
}

/**
 * Carpeta de un gasto DE MARCA (en vivo o congelado): la de su tienda; sin
 * tienda, la de su tipo de documento. Multifashion no la necesita: ahí todo
 * gasto YA tiene tienda.
 */
function carpetaDeGasto(
  codigo: string | null,
  texto: string | null,
  nombrePorCodigo: ReadonlyMap<string, string>,
  doc: DocumentoSinTienda,
): string {
  const base = carpetaDeCliente(codigo, texto, nombrePorCodigo);
  return base === CARPETA_GENERAL ? carpetaSinTienda(doc) : base;
}

// ----------------------------------------------------------------------------
// Construcción
// ----------------------------------------------------------------------------

/**
 * El ZIP de una descarga: una MARCA (con su período) o Multifashion (tienda
 * propia, sin período — Daniel, textual: *"descargas por marca te basta y
 * multifashion es una marca"*).
 */
export async function buildZipDeMarca(op: ZipMarcaOpciones): Promise<ZipMarcaResult> {
  return armarZipDescarga(await prepararDescarga(op));
}

/** El ZIP de Multifashion: todos sus gastos, sin concepto de período. */
export async function buildZipMultifashion(): Promise<ZipMarcaResult> {
  return armarZipDescarga(await prepararDescargaMultifashion());
}

export interface ExcelDescargaResult {
  buffer: Buffer;
  marcaNombre: string;
  periodoId: string;
  periodoNombre: string;
  periodoEstado: string;
  fuenteMontos: FuenteMontos;
  total: number;
  gastos: number;
  lineasSinMarca: number;
}

/**
 * El EXCEL de un período (el botón "Excel" del inicio), SIN armar el ZIP.
 *
 * 🔴 Es el MISMO `resumen_gastos.xlsx` que va dentro del ZIP — misma
 * preparación, mismo workbook, mismos links firmados. Si el botón Excel y el
 * ZIP dijeran números distintos sobre el mismo período, Daniel no sabría a
 * cuál creerle. Lo único que se saltea acá es bajar los archivos.
 */
export async function buildExcelDeMarca(op: ZipMarcaOpciones): Promise<ExcelDescargaResult> {
  const prep = await prepararDescarga(op);
  return {
    buffer: armarWorkbookDescarga(prep),
    marcaNombre: prep.marcaNombre,
    periodoId: prep.periodo ? String(prep.periodo.id) : "",
    periodoNombre: prep.periodo ? txt(prep.periodo.nombre) : "",
    periodoEstado: prep.periodo ? txt(prep.periodo.estado) : "sin_periodo",
    fuenteMontos: prep.usarCongelado ? "congelado" : "en_vivo",
    total: prep.total,
    gastos: prep.gastos.length,
    lineasSinMarca: prep.lineasSinMarca,
  };
}

// ----------------------------------------------------------------------------
// Preparación compartida (ZIP y Excel dicen SIEMPRE el mismo número)
// ----------------------------------------------------------------------------

/**
 * Todo lo que una descarga necesita tener resuelto: el período, los gastos con
 * su monto (congelado o en vivo), los links firmados y las fotos por carpeta.
 */
interface PrepDescarga {
  codigo: MarcaCodigo | typeof MULTIFASHION_KEY;
  marcaNombre: string;
  /**
   * Encabezado de la columna de la empresa (Excel C2), de
   * `mk_marcas.empresa_codigo`. `undefined` = Multifashion: una sola columna.
   */
  empresaNombre?: string;
  /** `mk_marcas.empresa_codigo`: de aquí sale el proveedor al que se cobra. */
  empresaCodigo?: string;
  /** `null` = Multifashion: tienda propia, sin períodos. */
  periodo: PeriodoDeMarca | null;
  usarCongelado: boolean;
  lineasSinMarca: number;
  gastos: GastoDeMarca[];
  total: number;
  /** El cobro va sin ITBMS (`cobro-sin-itbms.ts`): el Excel suma Subtotal e ITBMS. */
  sinItbms?: boolean;
  comprobantesPorFactura: Map<string, AdjuntoFila[]>;
  fotosPorCarpeta: Map<string, AdjuntoFila[]>;
  urlFirmada: Map<string, string>;
  comprobantesEntrega: Awaited<ReturnType<typeof cargarComprobantes>>;
  /** 30-nov-2026: el «Comprobante de pago» de cada pago de impulsadora, por factura. */
  comprobantesPago: Map<string, DatosComprobantePago>;
  linkPorGasto: Map<string, string>;
}

async function prepararDescarga(op: ZipMarcaOpciones): Promise<PrepDescarga> {
  if (txt(op.marcaCodigo).toLowerCase() === MULTIFASHION_KEY) {
    return prepararDescargaMultifashion();
  }
  return prepararDescargaDeMarca(op);
}

/**
 * Los adjuntos que el ZIP necesita. Pide las columnas de la foto de TIENDA
 * (`tienda_codigo`, `periodo_id`).
 */
async function leerAdjuntosDelZip(): Promise<{ data: AdjuntoFila[] | null; error: { message?: string | null; code?: string | null } | null }> {
  const tipos = ["pdf_factura", "foto_factura", "foto_proyecto", "foto_instalacion"];
  // `foto_instalacion` la habilita la migración 20260811180000. Pedirla antes
  // no rompe nada: si todavía no existe ninguna, no viene ninguna.
  return (await supabaseServer
    .from("mk_adjuntos")
    .select("id, tipo, factura_id, proyecto_id, url, nombre_original, tienda_codigo, periodo_id")
    .in("tipo", tipos)) as unknown as { data: AdjuntoFila[] | null; error: { message?: string | null; code?: string | null } | null };
}

/**
 * 🔴 LA ÚNICA TANDA DE LECTURAS DEL ZIP (8-oct-2026). Sale a una función para
 * que la pantalla nueva (`resumenesDeCobro`) lea UNA vez para todas las marcas
 * en lugar de una tanda por marca. El ZIP la sigue llamando igual.
 */
function leerTablasDelZip() {
  return Promise.all([
      supabaseServer
        .from("mk_periodos")
        .select("id, proveedor_key, nombre, estado, abierto_en, cerrado_en, reporte"),
      supabaseServer
        .from("mk_periodo_documentos")
        .select("periodo_id, proveedor_key, tipo, documento_id"),
      leerFacturasConSeReporta(),
      supabaseServer.from("mk_factura_marcas").select("factura_id, marca_id, porcentaje"),
      supabaseServer
        .from("mk_proyectos")
        .select("id, nombre, tienda, tienda_codigo, anulado_en"),
      supabaseServer.from("mk_marcas").select("id, nombre, codigo, empresa_codigo"),
      leerEntregasConSeReporta(),
      leerAdjuntosDelZip(),
    ]);
}

type TablasDelZip = Awaited<ReturnType<typeof leerTablasDelZip>>;

interface CtxPreparacion {
  /** Las lecturas ya hechas (pantalla nueva: una tanda para todas las marcas). */
  tablas?: TablasDelZip;
  /** Solo los montos y las carpetas: sin firmar links ni armar comprobantes. */
  soloMontos?: boolean;
  /** Nombres del directorio ya leídos (se comparten entre marcas). */
  nombres?: Map<string, string>;
}

async function prepararDescargaDeMarca(op: ZipMarcaOpciones, ctx: CtxPreparacion = {}): Promise<PrepDescarga> {
  const marcaCodigo = txt(op.marcaCodigo).toUpperCase();
  if (!esMarcaCodigo(marcaCodigo)) {
    throw new ErrorZipMarca(
      "MARCA_DESCONOCIDA",
      `Esa marca no existe. Las marcas con reporte son ${MARCAS_BLOQUE.map((m) => m.nombreFallback).join(", ")}.`,
    );
  }
  const marca = marcaCodigo as MarcaCodigo;
  const claves = clavesDeSello(marca);
  const periodoIdPedido = txt(op.periodoId) || null;

  // 1. UNA sola tanda de lecturas. La base de Daniel se satura fácil: nada de
  //    una consulta por documento ni de barridos en bucle.
  const [perRes, selloRes, factRes, fmRes, proyRes, marcasRes, entRes, adjRes] =
    ctx.tablas ?? (await leerTablasDelZip());

  if (perRes.error || selloRes.error) {
    throw new ErrorZipMarca(
      "SIN_TABLAS_DE_PERIODO",
      "Todavía no están creados los períodos de marketing. Hay que correr la migración antes de descargar el reporte.",
    );
  }
  if (factRes.error) throw new Error(`facturas: ${factRes.error.message}`);
  if (fmRes.error) throw new Error(`factura_marcas: ${fmRes.error.message}`);
  if (proyRes.error) throw new Error(`proyectos: ${proyRes.error.message}`);
  if (marcasRes.error) throw new Error(`marcas: ${marcasRes.error.message}`);
  if (entRes.error) throw new Error(`entregas: ${entRes.error.message}`);
  if (adjRes.error) throw new Error(`adjuntos: ${adjRes.error.message}`);

  const periodos = (perRes.data ?? []) as PeriodoDeMarca[];
  const sellos = (selloRes.data ?? []) as SelloFila[];
  const facturas = (factRes.data ?? []) as FacturaFila[];
  const facturaMarcas = (fmRes.data ?? []) as Array<{
    factura_id: string;
    marca_id: string;
    porcentaje: number | null;
  }>;
  const proyectos = (proyRes.data ?? []) as ProyectoFila[];
  const marcas = (marcasRes.data ?? []) as MarcaFila[];
  const entregas = (entRes.data ?? []) as EntregaFila[];
  const adjuntos = (adjRes.data ?? []) as AdjuntoFila[];

  const marcaNombre = nombreDeBloque(marca, marcas);

  // 2. El período. Con id → ese; sin id → el ABIERTO de la marca.
  const periodo = elegirPeriodo(periodos, claves, periodoIdPedido, marcaNombre);

  // 3. Qué documentos son de ESTA marca (dato vivo, no un monto).
  const marcaFila = marcas.find(
    (m) => txt(m.codigo).toUpperCase() === marca,
  );
  const marcaId = marcaFila ? String(marcaFila.id) : null;

  const proyectoById = new Map(proyectos.map((p) => [String(p.id), p]));
  const esProyectoMultifashion = (pid: string | null): boolean => {
    if (!pid) return false;
    const p = proyectoById.get(String(pid));
    return !!p && esMultifashion(p);
  };
  // 🔴 LA MISMA REGLA QUE LA PORTADA DE MARCAS (23-sep-2026): Multifashion
  // también por la TIENDA del gasto (D-108), no solo por su proyecto. Un
  // gasto de la puerta nueva nace sin proyecto; sin esto entraría al ZIP de
  // Tommy o de Calvin. Con el interruptor apagado, solo por proyecto.
  const esGastoMultifashion = (pid: string | null, tienda: string | null | undefined): boolean =>
    esProyectoMultifashion(pid) ||
    (MARKETING_TIENDAS_Y_MARCAS && esTiendaMultifashion(tienda));
  const proyectoVivo = (pid: string | null): boolean => {
    if (!pid) return false;
    const p = proyectoById.get(String(pid));
    return !!p && !p.anulado_en;
  };

  // 4. Sello efectivo de un documento para ESTA marca: primero por código de
  //    marca, después por la clave vieja del proveedor. Sin esto, con la DDL
  //    sin correr no se encontraría ningún sello y el ZIP saldría VACÍO.
  const selloPorClave = new Map<string, string>();
  for (const s of sellos) {
    selloPorClave.set(
      `${txt(s.tipo)}::${String(s.documento_id)}::${txt(s.proveedor_key)}`,
      String(s.periodo_id),
    );
  }
  const periodoSellado = (tipo: string, docId: string): string | null => {
    for (const k of claves) {
      const pid = selloPorClave.get(`${tipo}::${docId}::${k}`);
      if (pid) return pid;
    }
    return null;
  };
  const estadoPeriodo = new Map(periodos.map((p) => [String(p.id), txt(p.estado)]));

  /**
   * ¿Este documento entra en el período que se está bajando?
   *
   * Cerrado: SOLO lo que quedó sellado a él. Abierto: lo suyo, lo que no tiene
   * sello (sin sello = período actual, el mismo default de la pantalla) y lo
   * que está sellado a otro período que TAMPOCO se cerró — que es lo que hace
   * que la marca vea sus gastos aunque sus sellos sigan bajo la clave vieja.
   */
  const entraEnElPeriodo = (tipo: "factura" | "entrega", docId: string): boolean => {
    const pid = periodoSellado(tipo, docId);
    if (txt(periodo.estado) === "cerrado") return pid === periodo.id;
    if (!pid) return true;
    if (pid === periodo.id) return true;
    return estadoPeriodo.get(pid) !== "cerrado";
  };

  // 4b. Facturas de la marca, con su porción. Misma aritmética que el reporte:
  //     total × (porcentaje / suma de porcentajes de esa factura).
  const rowsPorFactura = new Map<string, Array<{ marcaId: string; pct: number }>>();
  const facturaById = new Map(facturas.map((f) => [String(f.id), f]));
  for (const r of facturaMarcas) {
    const fid = String(r.factura_id);
    if (!facturaById.has(fid)) continue;
    const arr = rowsPorFactura.get(fid) ?? [];
    arr.push({ marcaId: String(r.marca_id), pct: num(r.porcentaje) });
    rowsPorFactura.set(fid, arr);
  }

  // 🔴 Los nombres se piden por los códigos de los GASTOS, no solo de los
  // proyectos: una factura con una tienda que ningún proyecto usa igual tiene
  // que salir con el nombre del directorio, no en «General».
  const nombrePorCodigo =
    ctx.nombres ??
    (await leerNombresDeCliente([
      ...proyectos.map((p) => p.tienda_codigo),
      ...facturas.map((f) => f.tienda_codigo),
      ...entregas.map((e) => e.tienda_codigo),
    ]));
  if (ctx.nombres === undefined && ctx.soloMontos) ctx.nombres = nombrePorCodigo;

  // 🔴 PVH COBRA SIN ITBMS (1-dic-2026, `cobro-sin-itbms.ts`). `null` = la regla de antes.
  const pctPvh = pctSinItbms(marca, periodo);
  const facturasDeMarca: Array<{ f: FacturaFila; monto: number; completo: number }> = [];
  /** La parte de la factura de ESTA marca, sin redondear (una marca = 1). */
  const fraccionDeLaMarca = (rows: ReadonlyArray<{ marcaId: string; pct: number }>): number => {
    const mia = rows.find((r) => r.marcaId === marcaId);
    if (!mia) return 0;
    if (rows.length === 1) return 1;
    return mia.pct / (rows.reduce((s, r) => s + r.pct, 0) || 1);
  };
  if (marcaId) {
    for (const f of facturas) {
      if (f.anulado_en) continue;
      const pid = f.proyecto_id ? String(f.proyecto_id) : null;
      // 🔴 Multifashion NUNCA entra: es tienda propia, no se le reporta a nadie.
      if (esGastoMultifashion(pid, f.tienda_codigo)) continue;
      if (pid && !proyectoVivo(pid)) continue;
      if (!vaEnElPapel(f)) continue;
      const rows = rowsPorFactura.get(String(f.id)) ?? [];
      if (!rows.some((r) => r.marcaId === marcaId)) continue;
      if (!entraEnElPeriodo("factura", String(f.id))) continue;
      // 🔴 UNA MARCA = 100 % (`papel-de-la-marca.ts › porcionDeLaFactura`), y
      // con «Mitad» va la MITAD: `montoDeLaMarca` recorta el total ANTES de
      // repartir, así que el papel y el Excel dicen lo que se le cobra.
      facturasDeMarca.push({
        f,
        monto:
          pctPvh !== null && !f.impulsadora_id
            ? cobroFacturaSinItbms(f, pctPvh, fraccionDeLaMarca(rows))
            : porcionDeLaFactura(
                MKT_PROVEEDORES_2026_10 ? montoDeLaMarca(num(f.total), f.pct_a_la_marca) : num(f.total),
                rows,
                marcaId,
              ),
        // Lo que dice la factura (columna «Monto» del Excel C2).
        completo: porcionDeLaFactura(num(f.total), rows, marcaId),
      });
    }
  }

  const empresaPorMarca = new Map(
    marcas.map((m) => [String(m.id), m.empresa_codigo ?? null]),
  );
  const entregasDeMarca: Array<{ e: EntregaFila; monto: number; completo: number }> = [];
  if (marcaId) {
    for (const e of entregas) {
      if (!vaEnElPapel(e)) continue;
      const pid = e.proyecto_id ? String(e.proyecto_id) : null;
      // Un mueble SIN proyecto (la puerta nueva) entra con el interruptor
      // (23-sep-2026); uno de un proyecto que ya no vive, nunca.
      if (pid ? !proyectoVivo(pid) : !MARKETING_TIENDAS_Y_MARCAS) continue;
      if (esGastoMultifashion(pid, e.tienda_codigo)) continue;
      if (!marcasDeEntrega(e).includes(marcaId)) continue;
      if (!entraEnElPeriodo("entrega", String(e.id))) continue;
      const monto = porcionEntregaParaMarca(e, marcaId, empresaPorMarca.get(marcaId));
      if (monto <= 0) continue;
      entregasDeMarca.push({
        e,
        monto: pctPvh !== null ? (monto * pctPvh) / 100 : round2(monto),
        completo: round2(monto),
      });
    }
  }

  // 5. LOS MONTOS. Congelados si el período cerrado los tiene; en vivo si no.
  const congeladas = lineasDelReporte(periodo.reporte).filter(
    (l) => codigoDeNombreDeMarca(l.marca, marcas) === marca,
  );
  const lineasSinMarca = lineasDelReporte(periodo.reporte).filter(
    (l) => codigoDeNombreDeMarca(l.marca, marcas) === null,
  ).length;
  const usarCongelado =
    txt(periodo.estado) === "cerrado" && tieneReporteCongelado(periodo.reporte);

  let gastos: GastoDeMarca[];
  if (usarCongelado) {
    gastos = congelarEnFilas(congeladas, {
      facturasDeMarca,
      entregasDeMarca,
      proyectoById,
      nombrePorCodigo,
      periodoTrabajadoDe,
    });
  } else {
    gastos = [
      ...facturasDeMarca.map(({ f, monto, completo }) => {
        const p = f.proyecto_id ? proyectoById.get(String(f.proyecto_id)) : undefined;
        const cod = codigoDeTiendaDelGasto(f, p);
        return {
          tipo: "factura" as const,
          documentoId: String(f.id),
          fecha: txt(f.fecha_factura).slice(0, 10),
          numero: txt(f.numero_factura),
          concepto: txt(f.concepto),
          proveedor: txt(f.proveedor),
          periodoTrabajado: periodoTrabajadoDe(f),
          carpeta: carpetaDeGasto(cod, p?.tienda ?? null, nombrePorCodigo, {
            tipo: "factura",
            impulsadoraId: f.impulsadora_id,
          }),
          clienteCodigo: cod,
          monto,
          montoFactura: completo,
          ...(pctPvh !== null
            ? { subtotalFactura: baseSinItbms(f), itbms: num(f.itbms) }
            : {}),
        };
      }),
      ...entregasDeMarca.map(({ e, monto, completo }) => {
        const p = e.proyecto_id ? proyectoById.get(String(e.proyecto_id)) : undefined;
        const cod = codigoDeTiendaDelGasto(e, p);
        return {
          tipo: "entrega" as const,
          documentoId: String(e.id),
          fecha: txt(e.created_at).slice(0, 10),
          numero: "",
          concepto: txt(e.notas) || "Entrega de muebles",
          proveedor: "Mobiliario",
          periodoTrabajado: "",
          carpeta: carpetaDeGasto(cod, p?.tienda ?? null, nombrePorCodigo, {
            tipo: "entrega",
          }),
          clienteCodigo: cod,
          monto,
          // El mobiliario lo paga entero la marca: la empresa no pone nada
          // (con PVH sin ITBMS, la marca paga su % y la empresa el resto).
          montoFactura: completo,
          ...(pctPvh !== null ? { subtotalFactura: completo, itbms: 0 } : {}),
        };
      }),
    ];
  }
  gastos.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
  gastos = limpiarParaLaMarca(gastos);
  // Redondeo como PVH: UNA vez sobre el total; los centavos se reparten.
  const sinItbms = pctPvh !== null && !usarCongelado;
  if (sinItbms) {
    const centavos = repartirCentavos(gastos.map((g) => g.monto));
    gastos = gastos.map((g, i) => ({ ...g, monto: centavos[i] }));
  }

  const total = round2(gastos.reduce((s, g) => s + g.monto, 0));

  // 6. Una marca sin gasto NO genera ZIP (decisión de Daniel). Mandarle un
  //    archivo vacío a un encargado es peor que no mandarle nada.
  if (gastos.length === 0 || total === 0) {
    throw new ErrorZipMarca(
      "MARCA_SIN_GASTO",
      `${marcaNombre} no tiene gastos en "${periodo.nombre}", así que no hay reporte que mandar.`,
    );
  }

  // 7. Los PAPELES, en vivo desde Storage: links firmados y fotos por carpeta.
  const comprobantesPorFactura = armarComprobantesPorFactura(adjuntos);
  const fotosPorCarpeta = armarFotosPorCarpeta(gastos, adjuntos, {
    proyectoDeFactura: (fid) => {
      const f = facturaById.get(fid);
      return f?.proyecto_id ? String(f.proyecto_id) : null;
    },
    proyectoDeEntrega: (eid) => {
      const e = entregas.find((x) => String(x.id) === eid);
      return e?.proyecto_id ? String(e.proyecto_id) : null;
    },
    periodoId: periodo.id,
  });
  if (ctx.soloMontos) {
    // La pantalla nueva solo necesita la plata y las carpetas: nada de Storage.
    return {
      codigo: marca,
      marcaNombre,
      empresaNombre: encabezadoDeLaEmpresa(marcaFila?.empresa_codigo),
      empresaCodigo: marcaFila?.empresa_codigo ?? undefined,
      periodo,
      usarCongelado,
      lineasSinMarca: usarCongelado ? lineasSinMarca : 0,
      gastos,
      total,
      sinItbms,
      comprobantesPorFactura,
      fotosPorCarpeta,
      urlFirmada: new Map(),
      comprobantesEntrega: new Map(),
      comprobantesPago: new Map(),
      linkPorGasto: new Map(),
    };
  }
  const comprobantesPago = await comprobantesPagoDelZip(gastos, facturaById, comprobantesPorFactura);
  const urlFirmada = await firmarLote(
    pathsParaFirmar(gastos, comprobantesPorFactura, fotosPorCarpeta),
  );
  const comprobantesEntrega = await cargarComprobantes(
    gastos.filter((g) => g.tipo === "entrega" && g.documentoId).map((g) => g.documentoId!),
  );
  const linkPorGasto = asignarLinksYNumeros(gastos, {
    comprobantesPorFactura,
    comprobantesEntrega,
    comprobantesPago,
    urlFirmada,
  });

  return {
    codigo: marca,
    marcaNombre,
    empresaNombre: encabezadoDeLaEmpresa(marcaFila?.empresa_codigo),
    empresaCodigo: marcaFila?.empresa_codigo ?? undefined,
    periodo,
    usarCongelado,
    lineasSinMarca: usarCongelado ? lineasSinMarca : 0,
    gastos,
    total,
    sinItbms,
    comprobantesPorFactura,
    fotosPorCarpeta,
    urlFirmada,
    comprobantesEntrega,
    comprobantesPago,
    linkPorGasto,
  };
}

/**
 * Multifashion: tienda PROPIA. Todos los gastos de sus proyectos, sin concepto
 * de período (no se le reporta a nadie) y con el TOTAL COMPLETO de cada
 * documento — su gasto no se reparte con ninguna contraparte, que es el mismo
 * número que suma su tarjeta en el inicio (`resumen-bloques` suma `f.total`
 * entero). La regla de pertenencia es la de `lib/marketing/multifashion.ts`.
 */
async function prepararDescargaMultifashion(): Promise<PrepDescarga> {
  const [factRes, proyRes, entRes, adjRes] = await Promise.all([
    leerFacturasConSeReporta(),
    supabaseServer
      .from("mk_proyectos")
      .select("id, nombre, tienda, tienda_codigo, anulado_en"),
    leerEntregasConSeReporta(),
    leerAdjuntosDelZip(),
  ]);
  if (factRes.error) throw new Error(`facturas: ${factRes.error.message}`);
  if (proyRes.error) throw new Error(`proyectos: ${proyRes.error.message}`);
  if (entRes.error) throw new Error(`entregas: ${entRes.error.message}`);
  if (adjRes.error) throw new Error(`adjuntos: ${adjRes.error.message}`);

  const facturas = (factRes.data ?? []) as FacturaFila[];
  const proyectos = (proyRes.data ?? []) as ProyectoFila[];
  const entregas = (entRes.data ?? []) as EntregaFila[];
  const adjuntos = (adjRes.data ?? []) as AdjuntoFila[];

  // SOLO los proyectos Multifashion vivos. Un gasto sin proyecto (los pagos de
  // impulsadora) nunca es Multifashion: sin proyecto no hay tienda que mirar.
  const proyectosMf = proyectos.filter((p) => !p.anulado_en && esMultifashion(p));
  const proyectoById = new Map(proyectosMf.map((p) => [String(p.id), p]));
  const facturaById = new Map(facturas.map((f) => [String(f.id), f]));
  const nombrePorCodigo = await leerNombresDeCliente([
    ...proyectosMf.map((p) => p.tienda_codigo),
    ...facturas.map((f) => f.tienda_codigo),
    ...entregas.map((e) => e.tienda_codigo),
  ]);

  const crudos: GastoDeMarca[] = [];
  for (const f of facturas) {
    if (f.anulado_en) continue;
    if (!vaEnElPapel(f)) continue;
    const pid = f.proyecto_id ? String(f.proyecto_id) : null;
    const p = pid ? proyectoById.get(pid) : undefined;
    if (!p) continue; // no es Multifashion (o su proyecto está en papelera)
    const cod = codigoDeTiendaDelGasto(f, p);
    crudos.push({
      tipo: "factura",
      documentoId: String(f.id),
      fecha: txt(f.fecha_factura).slice(0, 10),
      numero: txt(f.numero_factura),
      concepto: txt(f.concepto),
      proveedor: txt(f.proveedor),
      periodoTrabajado: periodoTrabajadoDe(f),
      carpeta: carpetaDeCliente(cod, p.tienda ?? null, nombrePorCodigo),
      clienteCodigo: cod,
      monto: round2(num(f.total)),
      montoFactura: round2(num(f.total)),
    });
  }
  for (const e of entregas) {
    if (!vaEnElPapel(e)) continue;
    const pid = e.proyecto_id ? String(e.proyecto_id) : null;
    const p = pid ? proyectoById.get(pid) : undefined;
    if (!p) continue;
    const cod = codigoDeTiendaDelGasto(e, p);
    crudos.push({
      tipo: "entrega",
      documentoId: String(e.id),
      fecha: txt(e.created_at).slice(0, 10),
      numero: "",
      concepto: txt(e.notas) || "Entrega de muebles",
      proveedor: "Mobiliario",
      periodoTrabajado: "",
      carpeta: carpetaDeCliente(cod, p.tienda ?? null, nombrePorCodigo),
      clienteCodigo: cod,
      monto: round2(num(e.total)),
      montoFactura: round2(num(e.total)),
    });
  }
  crudos.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
  const gastos = limpiarParaLaMarca(crudos);
  const total = round2(gastos.reduce((s, g) => s + g.monto, 0));

  if (gastos.length === 0 || total === 0) {
    throw new ErrorZipMarca(
      "MARCA_SIN_GASTO",
      "Multifashion no tiene gastos registrados, así que no hay archivo que descargar.",
    );
  }

  const comprobantesPorFactura = armarComprobantesPorFactura(adjuntos);
  const fotosPorCarpeta = armarFotosPorCarpeta(gastos, adjuntos, {
    proyectoDeFactura: (fid) => {
      const f = facturaById.get(fid);
      return f?.proyecto_id ? String(f.proyecto_id) : null;
    },
    proyectoDeEntrega: (eid) => {
      const e = entregas.find((x) => String(x.id) === eid);
      return e?.proyecto_id ? String(e.proyecto_id) : null;
    },
  });
  const comprobantesPago = await comprobantesPagoDelZip(gastos, facturaById, comprobantesPorFactura);
  const urlFirmada = await firmarLote(
    pathsParaFirmar(gastos, comprobantesPorFactura, fotosPorCarpeta),
  );
  const comprobantesEntrega = await cargarComprobantes(
    gastos.filter((g) => g.tipo === "entrega" && g.documentoId).map((g) => g.documentoId!),
  );
  const linkPorGasto = asignarLinksYNumeros(gastos, {
    comprobantesPorFactura,
    comprobantesEntrega,
    comprobantesPago,
    urlFirmada,
  });

  return {
    codigo: MULTIFASHION_KEY,
    marcaNombre: MULTIFASHION_LABEL,
    periodo: null,
    usarCongelado: false,
    lineasSinMarca: 0,
    gastos,
    total,
    comprobantesPorFactura,
    fotosPorCarpeta,
    urlFirmada,
    comprobantesEntrega,
    comprobantesPago,
    linkPorGasto,
  };
}

// ----------------------------------------------------------------------------
// Piezas compartidas de la preparación
// ----------------------------------------------------------------------------

/** Período trabajado (quincenas de impulsadora). "" si no aplica. */
function periodoTrabajadoDe(f: FacturaFila | undefined): string {
  if (!f) return "";
  const per = periodoEfectivo(f);
  return per ? etiquetaPeriodoCorta(per) : "";
}

/** Hoy en día-calendario de Panamá (UTC-5 fijo, sin horario de verano). */
function hoyPanamaISO(): string {
  return new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);
}

/**
 * Comprobante = pdf_factura o foto_factura. Lo lleva TODO gasto, impulsadoras
 * incluidas: *"pero impulsadora tambien necesita comprobante, pero no foto.
 * aunq el comprobante sea una foto."*
 */
function armarComprobantesPorFactura(
  adjuntos: ReadonlyArray<AdjuntoFila>,
): Map<string, AdjuntoFila[]> {
  const out = new Map<string, AdjuntoFila[]>();
  for (const a of adjuntos) {
    if ((a.tipo === "pdf_factura" || a.tipo === "foto_factura") && a.factura_id) {
      const arr = out.get(String(a.factura_id)) ?? [];
      arr.push(a);
      out.set(String(a.factura_id), arr);
    }
  }
  return out;
}

/**
 * 🔴 EL PAGO DE IMPULSADORA VA CON SU «COMPROBANTE DE EGRESO» (30-nov-2026,
 * `MKT_IMPULSADORAS_2026_11`). La planilla de viáticos que se subía como
 * comprobante se ESCONDE (no se borra): sale de `comprobantesPorFactura`, así
 * que ni entra al ZIP ni da el enlace del Excel. En su lugar va el PDF que
 * genera el sistema (`comprobante-pago.ts`). Falla ABIERTA: si no se pudo
 * leer, la fila va sin enlace y el ZIP sale igual.
 */
async function comprobantesPagoDelZip(
  gastos: ReadonlyArray<GastoDeMarca>,
  facturaById: ReadonlyMap<string, { impulsadora_id: string | null }>,
  comprobantesPorFactura: Map<string, AdjuntoFila[]>,
): Promise<Map<string, DatosComprobantePago>> {
  if (!MKT_IMPULSADORAS_2026_11) return new Map();
  const ids = gastos
    .filter((g) => g.tipo === "factura" && g.documentoId && txt(facturaById.get(g.documentoId)?.impulsadora_id))
    .map((g) => g.documentoId!);
  for (const id of ids) comprobantesPorFactura.delete(id);
  if (ids.length === 0) return new Map();
  try {
    return await cargarComprobantesPago({ facturaIds: ids });
  } catch (e) {
    console.error("[zip-marca] comprobantes de pago:", e instanceof Error ? e.message : String(e));
    return new Map();
  }
}

/**
 * Fotos por carpeta: las de INSTALACIÓN del gasto (`foto_instalacion`, cuelga
 * de la factura — un evento sin cliente tiene fotos igual y salen en
 * General/fotos/) + las del proyecto (`foto_proyecto`). Dedup por id — dos
 * gastos del mismo proyecto comparten fotos.
 *
 * 🔴 Y LAS DE LA TIENDA (24-sep-2026): una foto pegada a la TIENDA (sin
 * proyecto) entra a la carpeta de esa tienda cuando su sello es el período que
 * se está bajando (`periodoId`). Sin `periodoId` —Multifashion, que no tiene
 * período— no se suma ninguna, y el dedup por `carpeta::id` impide que una
 * foto que ya entró por su proyecto salga dos veces.
 */
export function armarFotosPorCarpeta(
  gastos: ReadonlyArray<GastoDeMarca>,
  adjuntos: ReadonlyArray<AdjuntoFila>,
  ctx: {
    proyectoDeFactura: (facturaId: string) => string | null;
    proyectoDeEntrega: (entregaId: string) => string | null;
    periodoId?: string | null;
  },
): Map<string, AdjuntoFila[]> {
  const fotosPorFactura = new Map<string, AdjuntoFila[]>();
  const fotosPorProyecto = new Map<string, AdjuntoFila[]>();
  const fotosPorTienda = new Map<string, AdjuntoFila[]>();
  const periodoDelZip = txt(ctx.periodoId);
  for (const a of adjuntos) {
    if (a.tipo === "foto_instalacion" && a.factura_id) {
      const arr = fotosPorFactura.get(String(a.factura_id)) ?? [];
      arr.push(a);
      fotosPorFactura.set(String(a.factura_id), arr);
    } else if (a.tipo === "foto_proyecto" && a.proyecto_id) {
      const arr = fotosPorProyecto.get(String(a.proyecto_id)) ?? [];
      arr.push(a);
      fotosPorProyecto.set(String(a.proyecto_id), arr);
    }
    if (
      MARKETING_FOTOS_CON_PERIODO &&
      a.tipo === "foto_proyecto" &&
      periodoDelZip &&
      txt(a.periodo_id) === periodoDelZip &&
      txt(a.tienda_codigo)
    ) {
      const k = txt(a.tienda_codigo).toUpperCase();
      const arr = fotosPorTienda.get(k) ?? [];
      arr.push(a);
      fotosPorTienda.set(k, arr);
    }
  }

  const out = new Map<string, AdjuntoFila[]>();
  const vistas = new Set<string>();
  const anotarFoto = (carpeta: string, a: AdjuntoFila) => {
    const k = `${carpeta}::${a.id}`;
    if (vistas.has(k)) return;
    vistas.add(k);
    const arr = out.get(carpeta) ?? [];
    arr.push(a);
    out.set(carpeta, arr);
  };
  for (const g of gastos) {
    if (!g.documentoId) continue;
    if (g.tipo === "factura") {
      for (const a of fotosPorFactura.get(g.documentoId) ?? []) anotarFoto(g.carpeta, a);
      const pid = ctx.proyectoDeFactura(g.documentoId);
      if (pid) for (const a of fotosPorProyecto.get(pid) ?? []) anotarFoto(g.carpeta, a);
    } else {
      const pid = ctx.proyectoDeEntrega(g.documentoId);
      if (pid) for (const a of fotosPorProyecto.get(pid) ?? []) anotarFoto(g.carpeta, a);
    }
    // Las de la TIENDA del gasto, selladas al período que se baja. El gasto
    // sin cliente vive en «General», y ahí guarda sus fotos con ese código.
    const tienda = (txt(g.clienteCodigo) || TIENDA_GENERAL).toUpperCase();
    for (const a of fotosPorTienda.get(tienda) ?? []) anotarFoto(g.carpeta, a);
  }
  return out;
}

/** Todo lo que va con link en el Excel, para firmarlo en UNA llamada. */
function pathsParaFirmar(
  gastos: ReadonlyArray<GastoDeMarca>,
  comprobantesPorFactura: ReadonlyMap<string, AdjuntoFila[]>,
  fotosPorCarpeta: ReadonlyMap<string, AdjuntoFila[]>,
): string[] {
  const paths: string[] = [];
  for (const g of gastos) {
    if (g.tipo !== "factura" || !g.documentoId) continue;
    for (const c of comprobantesPorFactura.get(g.documentoId) ?? []) paths.push(c.url);
  }
  for (const arr of fotosPorCarpeta.values()) for (const a of arr) paths.push(a.url);
  return Array.from(new Set(paths));
}

/**
 * Links y números de comprobante de cada gasto — SIN bajar un solo archivo.
 * Por eso el Excel del botón y el del ZIP llevan los MISMOS links: los dos
 * salen de acá. A las entregas les pone su número (`ME-0007`) — antes lo hacía
 * el armado del ZIP y el Excel suelto habría salido sin número.
 */
function asignarLinksYNumeros(
  gastos: GastoDeMarca[],
  ctx: {
    comprobantesPorFactura: ReadonlyMap<string, AdjuntoFila[]>;
    comprobantesEntrega: PrepDescarga["comprobantesEntrega"];
    comprobantesPago: PrepDescarga["comprobantesPago"];
    urlFirmada: ReadonlyMap<string, string>;
  },
): Map<string, string> {
  const out = new Map<string, string>();
  for (const g of gastos) {
    if (!g.documentoId) continue; // línea congelada sin papel vivo: sin link
    const cpago = g.tipo === "factura" ? ctx.comprobantesPago.get(g.documentoId) : undefined;
    if (cpago) {
      // 30-nov-2026: el N.° es el del comprobante de pago y el enlace, su PDF.
      g.numero = numeroComprobantePago(cpago.numero);
      try {
        out.set(
          claveGasto(g),
          `${GALERIA_BASE}/api/marketing/comprobante-pago/${encodeURIComponent(g.documentoId)}?t=${signComprobantePagoToken(g.documentoId)}`,
        );
      } catch {
        // Sin SESSION_SECRET no se firma: la fila queda sin link, con su PDF en el ZIP.
      }
      continue;
    }
    if (g.tipo === "factura") {
      const primero = (ctx.comprobantesPorFactura.get(g.documentoId) ?? [])[0];
      const firmado = primero ? ctx.urlFirmada.get(primero.url) : undefined;
      if (firmado) out.set(claveGasto(g), firmado);
    } else {
      const datos = ctx.comprobantesEntrega.get(g.documentoId);
      if (!datos) continue;
      // El "N° de factura" de una entrega es el del comprobante que generamos.
      g.numero = numeroComprobante(datos);
      try {
        out.set(
          claveGasto(g),
          `${GALERIA_BASE}/api/marketing/entregas-pdf/${encodeURIComponent(g.documentoId)}?t=${signEntregaToken(g.documentoId)}`,
        );
      } catch {
        // Sin SESSION_SECRET no se firma: la fila queda sin link, con su PDF.
      }
    }
  }
  return out;
}

// ----------------------------------------------------------------------------
// El Excel y el ZIP, desde la MISMA preparación
// ----------------------------------------------------------------------------

/**
 * Subtítulo del Excel: de qué período es y de dónde salieron los montos.
 * El camino "cerrado sin reporte congelado" LO DECLARA — no se le miente a
 * quien lee el archivo.
 */
function subtituloDescarga(prep: PrepDescarga): string {
  const hoy = formatearFecha(hoyPanamaISO());
  if (ZIP_E_IMPULSADORAS_NUEVO) {
    // 🔴 SIN LA NOTA INTERNA (22-sep-2026). El archivo real que recibió Tommy
    //    abría con «mid 2026 · calculado el 20 sept 2026 (este período se cerró
    //    sin reporte guardado)»: eso le habla al sistema, no al encargado. De
    //    dónde salió cada monto sigue viajando en `fuenteMontos` y en la
    //    cabecera `X-Fuente-Montos`, que son para adentro.
    return subtituloParaLaMarca({
      nombrePeriodo: prep.periodo ? txt(prep.periodo.nombre) : "",
      estado: prep.periodo ? txt(prep.periodo.estado) : "",
      cerradoEn: prep.periodo?.cerrado_en ?? null,
      hoyFormateado: hoy,
      formatearFecha,
    });
  }
  if (!prep.periodo) return `Gastos al ${hoy}`; // Multifashion, sin período
  const nombre = txt(prep.periodo.nombre);
  if (txt(prep.periodo.estado) !== "cerrado") {
    return `${nombre} · período abierto — gastos al ${hoy}`;
  }
  if (prep.usarCongelado) {
    const f = prep.periodo.cerrado_en ? formatearFecha(prep.periodo.cerrado_en) : "";
    return f ? `${nombre} · cerrado el ${f}` : `${nombre} · cerrado`;
  }
  return `${nombre} · calculado el ${hoy} (este período se cerró sin reporte guardado)`;
}

/**
 * Los encabezados de dinero del Excel C2. 🔴 Desde que la unidad se llama como
 * la empresa (1-dic-2026), «Fashion Wear · Fashion Wear» no dice nada: si los
 * dos nombres coinciden van «<empresa>» · «A cobrar» (2-dic-2026, Daniel: la
 * columna dice SIEMPRE quién paga; con el interruptor apagado, «No recuperable»).
 */
export function encabezadosC2(
  empresaNombre: string | undefined,
  marcaNombre: string,
  empresaCodigo?: string,
): { columnaEmpresa: string | undefined; etiquetaMonto: string } {
  if (!empresaNombre) return { columnaEmpresa: undefined, etiquetaMonto: COL_TOTAL_MARCA };
  if (norm(empresaNombre) === norm(marcaNombre)) {
    return {
      columnaEmpresa: MKT_COLUMNA_CON_NOMBRE_DE_EMPRESA_2026_12 ? empresaNombre : "No recuperable",
      etiquetaMonto: aCobrarConProveedor(empresaCodigo),
    };
  }
  return { columnaEmpresa: empresaNombre, etiquetaMonto: marcaNombre };
}

/**
 * 🔴 2-dic-2026 (`MKT_ENLACES_COMO_EL_ZIP_2026_12`): la marca y el período que
 * viajan en «Ver todas las fotos» y «Ver todas las facturas», para que la
 * página abra lo MISMO que trae el ZIP. `undefined` = el enlace de antes.
 */
function queryDelCobro(prep: PrepDescarga): string | undefined {
  if (!MKT_ENLACES_COMO_EL_ZIP_2026_12) return undefined;
  const m = `m=${encodeURIComponent(prep.codigo)}`;
  return prep.periodo ? `${m}&p=${encodeURIComponent(String(prep.periodo.id))}` : m;
}

/** Lo de UN cliente dentro de un cobro: sus fotos y sus facturas, como en el ZIP. */
export interface PapelesDelCliente {
  fotos: AdjuntoFila[];
  /** Facturas del cliente en el orden del Excel (por fecha). */
  facturaIds: string[];
}

/**
 * PURA: de la preparación del ZIP, lo que es de `codigo` — las MISMAS fotos de
 * su carpeta y las MISMAS facturas de su hoja.
 */
export function papelesDeLaPreparacion(
  gastos: ReadonlyArray<Pick<GastoDeMarca, "tipo" | "documentoId" | "carpeta" | "clienteCodigo">>,
  fotosPorCarpeta: ReadonlyMap<string, ReadonlyArray<AdjuntoFila>>,
  codigo: string,
): PapelesDelCliente {
  const cod = txt(codigo).toUpperCase();
  const mios = gastos.filter((g) => txt(g.clienteCodigo).toUpperCase() === cod);
  const fotos: AdjuntoFila[] = [];
  const vistas = new Set<string>();
  for (const carpeta of new Set(mios.map((g) => g.carpeta))) {
    for (const a of fotosPorCarpeta.get(carpeta) ?? []) {
      if (vistas.has(a.id)) continue;
      vistas.add(a.id);
      fotos.push(a);
    }
  }
  const facturaIds = mios.filter((g) => g.tipo === "factura" && g.documentoId).map((g) => g.documentoId!);
  return { fotos, facturaIds };
}

/**
 * Lo que el ZIP de ESE cobro trae del cliente, leído con la MISMA preparación.
 * `null` = no se pudo preparar (marca sin gasto, período que no existe…): quien
 * llama cae a lo de siempre.
 */
export async function papelesDelClienteEnElCobro(
  op: ZipMarcaOpciones,
  codigo: string,
): Promise<PapelesDelCliente | null> {
  try {
    const prep = await prepararDescarga(op);
    return papelesDeLaPreparacion(prep.gastos, prep.fotosPorCarpeta, codigo);
  } catch (e) {
    console.error("[zip-marca] papeles del cliente:", e instanceof Error ? e.message : String(e));
    return null;
  }
}

/**
 * El `resumen_gastos.xlsx` de la descarga — MISMO constructor que el ZIP
 * global, SIN columnas de marca (cada archivo ya es de UNA sola) y con el
 * título/subtítulo del período. No hay un segundo Excel.
 */
function armarWorkbookDescarga(prep: PrepDescarga): Buffer {
  const clientes = armarClientes(prep.gastos, {
    linkPorGasto: prep.linkPorGasto,
    comprobantesPago: prep.comprobantesPago,
    fotosPorCarpeta: prep.fotosPorCarpeta,
    urlFirmada: prep.urlFirmada,
    marcaCodigo: prep.codigo,
    marcaNombre: prep.marcaNombre,
  });
  const { columnaEmpresa, etiquetaMonto } = encabezadosC2(prep.empresaNombre, prep.marcaNombre, prep.empresaCodigo);
  const wb = buildResumenGastosWorkbook(clientes, {
    // 🔴 Formato C2 (Daniel, 8-oct-2026): Monto · <empresa> · <marca>.
    etiquetaMonto,
    columnaEmpresa,
    conItbms: prep.sinItbms === true,
    sinColumnasDeMarca: true,
    galeriaQuery: queryDelCobro(prep),
    titulo: `FASHION GROUP — ${prep.marcaNombre}`,
    subtitulo: subtituloDescarga(prep),
  });
  // 🔴 Por el camino común (`workbookBuffer`), como todo export.
  return workbookBuffer(wb);
}

/**
 * 🔴 EL EXCEL VA PRIMERO (1-dic-2026, Daniel: «En los ZIP quiero que el Excel
 * siempre esté de primero, arriba»). El «00» lo ordena antes que cualquier
 * carpeta de tienda en el Finder (orden por nombre, también las que empiezan
 * con número), y se escribe primero dentro del ZIP.
 */
export function nombreExcelDelZip(marcaNombre: string): string {
  return `00 · Resumen de gastos · ${sanitizeName(marcaNombre, "Marketing")}.xlsx`;
}

async function armarZipDescarga(prep: PrepDescarga): Promise<ZipMarcaResult> {
  const {
    gastos,
    marcaNombre,
    comprobantesPorFactura,
    comprobantesEntrega,
    comprobantesPago,
    fotosPorCarpeta,
  } = prep;

  // 8. Armado del ZIP. El Excel, lo PRIMERO (el MISMO workbook del botón "Excel").
  const zip = new JSZip();
  const nombreExcel = nombreExcelDelZip(marcaNombre);
  zip.file(nombreExcel, armarWorkbookDescarga(prep));
  let fotosIncluidas = 0;
  let fotosOmitidas = 0;
  let pdfsIncluidos = 0;
  let pdfsOmitidos = 0;
  const usadosPorCarpeta = new Map<string, Set<string>>();
  const setDe = (m: Map<string, Set<string>>, k: string): Set<string> => {
    let s = m.get(k);
    if (!s) {
      s = new Set<string>();
      m.set(k, s);
    }
    return s;
  };

  // 8a. Comprobantes de factura. El nombre lleva LA MARCA, que es lo que hace
  //     que dos ZIP distintos abiertos en la misma carpeta no se pisen.
  //     (Los links del Excel ya vienen resueltos en la preparación.)
  await mapLimit(
    gastos.filter((g) => g.tipo === "factura" && g.documentoId),
    CONCURRENCY,
    async (g) => {
      const comps = comprobantesPorFactura.get(g.documentoId!) ?? [];
      if (comps.length === 0) return;
      const usados = setDe(usadosPorCarpeta, rutaComprobanteZip(g.carpeta, ""));
      const base = sanitizeName(
        `${g.fecha} · ${marcaNombre} · ${truncar(g.concepto, 50)}`,
        `${marcaNombre} · ${g.numero || "comprobante"}`,
      );
      let idx = 0;
      for (const c of comps) {
        const buf = await descargar(c.url);
        if (!buf) {
          pdfsOmitidos++;
          continue;
        }
        const etiqueta = comps.length > 1 ? `${base} (${++idx})` : base;
        zip.file(
          rutaComprobanteZip(g.carpeta, `${unico(etiqueta, usados)}${extensionDe(c.url, c.nombre_original)}`),
          buf,
        );
        pdfsIncluidos++;
      }
    },
  );

  // 8a-bis (30-nov-2026). El «Comprobante de pago» de cada pago de
  //     impulsadora, generado al vuelo — en lugar de la planilla de viáticos.
  for (const g of gastos) {
    const datos = g.tipo === "factura" && g.documentoId ? comprobantesPago.get(g.documentoId) : undefined;
    if (!datos) continue;
    const usados = setDe(usadosPorCarpeta, rutaComprobanteZip(g.carpeta, ""));
    try {
      const nombre = unico(
        sanitizeName(nombreArchivoComprobantePago(datos).replace(/\.pdf$/i, ""), `${marcaNombre} · Comprobante de pago`),
        usados,
      );
      zip.file(rutaComprobanteZip(g.carpeta, `${nombre}.pdf`), buildComprobantePagoPdf(datos));
      pdfsIncluidos++;
    } catch {
      pdfsOmitidos++; // un comprobante que falle no tumba el ZIP entero
    }
  }

  // 8b. Comprobante de cada entrega de mobiliario: se GENERA al vuelo (no
  //     existe como adjunto), igual que en el ZIP global.
  for (const g of gastos) {
    if (g.tipo !== "entrega" || !g.documentoId) continue;
    const datos = comprobantesEntrega.get(g.documentoId);
    if (!datos) {
      pdfsOmitidos++;
      continue;
    }
    const usados = setDe(usadosPorCarpeta, rutaComprobanteZip(g.carpeta, ""));
    try {
      // SIN bultos: este papel va a la MARCA, no viaja con la mercancía.
      // Daniel: *"lo de los bultos no es para el comprobante que le mando a la
      // marca, sino para el envio del producto al cliente"*.
      const buf = buildComprobanteEntregaPdf(datos, { incluirBultos: false });
      const nombre = unico(
        sanitizeName(
          `${nombreArchivoComprobante(datos)} · ${marcaNombre}`,
          `${marcaNombre} · Entrega de mobiliario`,
        ),
        usados,
      );
      zip.file(rutaComprobanteZip(g.carpeta, `${nombre}.pdf`), buf);
      pdfsIncluidos++;
      // El link del Excel y el número del comprobante ya vienen puestos por la
      // preparación (`asignarLinksYNumeros`) — el mismo par que usa el botón
      // Excel, para que ZIP y Excel no puedan decir cosas distintas.
    } catch {
      pdfsOmitidos++; // un comprobante que falle no tumba el ZIP entero
    }
  }

  // 8c. Fotos (comprimidas), por carpeta. General incluida.
  for (const [carpeta, arr] of fotosPorCarpeta) {
    const usados = setDe(usadosPorCarpeta, rutaFotoZip(carpeta, ""));
    await mapLimit(arr, CONCURRENCY, async (foto, i) => {
      const raw = await descargar(foto.url);
      const out = raw ? await comprimirFoto(raw) : null;
      if (!out) {
        fotosOmitidas++;
        return;
      }
      const base = sanitizeName(
        foto.nombre_original?.replace(/\.[^.]+$/, ""),
        `foto_${i + 1}`,
      );
      zip.file(rutaFotoZip(carpeta, `${unico(base, usados)}.jpg`), out);
      fotosIncluidas++;
    });
  }

  const buffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  const carpetas = Array.from(
    new Set(
      Object.keys(zip.files)
        .map((n) => n.split("/")[0])
        .filter((n) => n && n !== nombreExcel),
    ),
  ).sort((a, b) => a.localeCompare(b, "es"));

  return {
    buffer,
    filename: nombreZipDeMarca(
      marcaNombre,
      // Sin período (Multifashion) el archivo se fecha: "Multifashion · 12 ago 2026.zip".
      prep.periodo ? prep.periodo.nombre : formatearFecha(hoyPanamaISO()),
    ),
    marcaCodigo: prep.codigo,
    marcaNombre,
    periodoId: prep.periodo ? String(prep.periodo.id) : "",
    periodoNombre: prep.periodo ? txt(prep.periodo.nombre) : "",
    periodoEstado: prep.periodo ? txt(prep.periodo.estado) : "sin_periodo",
    fuenteMontos: prep.usarCongelado ? "congelado" : "en_vivo",
    total: prep.total,
    gastos: gastos.length,
    facturas: gastos.filter((g) => g.tipo === "factura").length,
    entregas: gastos.filter((g) => g.tipo === "entrega").length,
    fotosIncluidas,
    fotosOmitidas,
    pdfsIncluidos,
    pdfsOmitidos,
    carpetas,
    lineasSinMarca: prep.lineasSinMarca,
  };
}

// ----------------------------------------------------------------------------
// Piezas
// ----------------------------------------------------------------------------

function claveGasto(g: GastoDeMarca): string {
  return `${g.tipo}::${g.documentoId ?? `${g.fecha}|${g.numero}|${g.concepto}`}`;
}

/** El período que se va a bajar. */
export function elegirPeriodo(
  periodos: ReadonlyArray<PeriodoDeMarca>,
  claves: ReadonlyArray<string>,
  periodoIdPedido: string | null,
  marcaNombre: string,
): PeriodoDeMarca {
  if (periodoIdPedido) {
    const p = periodos.find((x) => String(x.id) === periodoIdPedido);
    if (!p) {
      throw new ErrorZipMarca(
        "PERIODO_NO_ENCONTRADO",
        "Ese período no existe. Puede que lo hayan borrado o que el enlace sea viejo.",
      );
    }
    if (!claves.includes(txt(p.proveedor_key))) {
      throw new ErrorZipMarca(
        "PERIODO_DE_OTRA_MARCA",
        `Ese período no es de ${marcaNombre}.`,
      );
    }
    return p;
  }
  // Sin id: el ABIERTO de la marca. Primero por código; si la migración
  // todavía no corrió, por la clave vieja del proveedor.
  for (const k of claves) {
    const p = periodos.find(
      (x) => txt(x.proveedor_key) === k && txt(x.estado) === "abierto",
    );
    if (p) return p;
  }
  throw new ErrorZipMarca(
    "SIN_PERIODO_ABIERTO",
    `${marcaNombre} no tiene un período abierto. Hay que abrir uno antes de descargar el reporte.`,
  );
}

/** Nombre de cliente del directorio por código D-XXX. */
async function leerNombresDeCliente(
  codigosCrudos: ReadonlyArray<string | null | undefined>,
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const codigos = Array.from(
    new Set(codigosCrudos.map((c) => txt(c)).filter((c) => c.length > 0)),
  );
  if (codigos.length === 0) return out;
  const { data } = await supabaseServer
    .from("clientes_master")
    .select("codigo, nombre")
    .in("codigo", codigos);
  for (const c of (data ?? []) as Array<{ codigo: string; nombre: string }>) {
    out.set(String(c.codigo), String(c.nombre ?? ""));
  }
  return out;
}

/**
 * Convierte las líneas CONGELADAS en filas del Excel.
 *
 * 🔴 TODA línea congelada produce una fila. Ninguna se descarta por no
 * encontrar su documento vivo: si el papel se borró, la plata igual se reportó
 * y tiene que seguir apareciendo. Lo que se busca en los documentos vivos es
 * SOLO el link y el id — cosas cosméticas al lado del monto.
 */
function congelarEnFilas(
  lineas: ReadonlyArray<LineaCongelada>,
  ctx: {
    facturasDeMarca: ReadonlyArray<{ f: FacturaFila; monto: number; completo: number }>;
    entregasDeMarca: ReadonlyArray<{ e: EntregaFila; monto: number }>;
    proyectoById: ReadonlyMap<string, ProyectoFila>;
    nombrePorCodigo: ReadonlyMap<string, string>;
    periodoTrabajadoDe: (f: FacturaFila | undefined) => string;
  },
): GastoDeMarca[] {
  // Índices "consumibles": una línea congelada se aparea con UN documento vivo.
  const porFactura = new Map<string, FacturaFila[]>();
  const vivoDe = new Map<FacturaFila, { monto: number; completo: number }>();
  for (const { f, monto, completo } of ctx.facturasDeMarca) {
    vivoDe.set(f, { monto, completo });
    const k = claveFacturaCongelada(
      txt(f.fecha_factura).slice(0, 10),
      txt(f.numero_factura),
      txt(f.concepto),
      txt(f.proveedor),
    );
    const arr = porFactura.get(k) ?? [];
    arr.push(f);
    porFactura.set(k, arr);
  }
  const porEntrega = new Map<string, EntregaFila[]>();
  for (const { e } of ctx.entregasDeMarca) {
    const k = claveEntregaCongelada(txt(e.created_at).slice(0, 10), e.notas);
    const arr = porEntrega.get(k) ?? [];
    arr.push(e);
    porEntrega.set(k, arr);
  }

  return lineas.map((l) => {
    let documentoId: string | null = null;
    let periodoTrabajado = "";
    // Solo las FACTURAS tienen impulsadora; se lee del documento vivo
    // apareado — una línea sin par no se inventa el dato, cae a General.
    let impulsadoraId: string | null = null;
    // Lo que dice la factura (Excel C2). Sin par vivo, o si lo congelado ya no
    // es lo que hoy se le cobra, la línea sale entera a la marca (empresa $0).
    let montoFactura = l.monto;
    if (l.tipo === "factura") {
      const arr = porFactura.get(
        claveFacturaCongelada(l.fecha, l.numero, l.concepto, l.proveedor),
      );
      const f = arr?.shift();
      documentoId = f ? String(f.id) : null;
      periodoTrabajado = ctx.periodoTrabajadoDe(f);
      impulsadoraId = f?.impulsadora_id ?? null;
      const vivo = f ? vivoDe.get(f) : undefined;
      if (vivo && vivo.monto === l.monto) montoFactura = vivo.completo;
    } else {
      const arr = porEntrega.get(claveEntregaCongelada(l.fecha, l.notas));
      const e = arr?.shift();
      documentoId = e ? String(e.id) : null;
    }
    return {
      tipo: l.tipo,
      documentoId,
      fecha: l.fecha,
      numero: l.numero,
      concepto:
        l.tipo === "entrega" ? l.notas?.trim() || "Entrega de muebles" : l.concepto,
      proveedor: l.tipo === "entrega" ? "Mobiliario" : l.proveedor,
      periodoTrabajado,
      carpeta: carpetaDeGasto(l.clienteCodigo, l.cliente, ctx.nombrePorCodigo, {
        tipo: l.tipo,
        impulsadoraId,
      }),
      clienteCodigo: l.clienteCodigo,
      // 🔴 EL MONTO SALE TAL CUAL DEL REPORTE. No se recalcula, no se redondea
      //    de vuelta, no se compara contra el documento vivo.
      monto: l.monto,
      montoFactura,
    };
  });
}

function claveFacturaCongelada(
  fecha: string,
  numero: string,
  concepto: string,
  proveedor: string,
): string {
  return [fecha, norm(numero), norm(concepto), norm(proveedor)].join("|");
}
function claveEntregaCongelada(fecha: string, notas: string | null): string {
  return [fecha, norm(notas ?? "")].join("|");
}

/**
 * Agrupa los gastos por carpeta y los deja con la forma que pide
 * `buildResumenGastosWorkbook`. General va SIEMPRE al final.
 */
function armarClientes(
  gastos: ReadonlyArray<GastoDeMarca>,
  ctx: {
    linkPorGasto: ReadonlyMap<string, string>;
    comprobantesPago?: ReadonlyMap<string, DatosComprobantePago>;
    fotosPorCarpeta: ReadonlyMap<string, AdjuntoFila[]>;
    urlFirmada: ReadonlyMap<string, string>;
    marcaCodigo: MarcaCodigo | typeof MULTIFASHION_KEY;
    marcaNombre: string;
  },
): ClienteResumenXlsx[] {
  const buckets = new Map<
    string,
    { gastos: GastoXlsx[]; codigo: string | null; total: number }
  >();
  const bucket = (nombre: string) => {
    let b = buckets.get(nombre);
    if (!b) {
      b = { gastos: [], codigo: null, total: 0 };
      buckets.set(nombre, b);
    }
    return b;
  };

  for (const g of gastos) {
    const b = bucket(g.carpeta);
    if (!b.codigo && g.clienteCodigo) b.codigo = g.clienteCodigo;
    b.total += g.monto;
    b.gastos.push({
      fecha: g.fecha,
      periodo: g.periodoTrabajado,
      concepto: g.concepto,
      proveedor: g.proveedor,
      marca: ctx.marcaNombre,
      numero: g.numero,
      // La única columna de dinero: el monto reportado a la marca. `subtotal` y
      // `total` van iguales a propósito — el constructor usa el primero para
      // las columnas y el segundo para ordenar, y dos cifras distintas harían
      // que el orden de la hoja no correspondiera con lo que la hoja muestra.
      subtotal: g.monto,
      total: g.monto,
      monto: g.montoFactura,
      ...(g.subtotalFactura !== undefined
        ? { subtotalFactura: g.subtotalFactura, itbms: g.itbms ?? 0 }
        : {}),
      partes: [{ codigo: ctx.marcaCodigo, monto: g.monto }],
      signed: ctx.linkPorGasto.get(claveGasto(g)),
      etiquetaLink:
        g.tipo === "entrega" || (g.documentoId && ctx.comprobantesPago?.has(g.documentoId))
          ? "Ver comprobante"
          : "Ver factura",
    });
  }

  // Las carpetas que solo tienen fotos también existen como pestaña.
  for (const carpeta of ctx.fotosPorCarpeta.keys()) bucket(carpeta);

  const fotosDe = (carpeta: string): FotoXlsx[] =>
    (ctx.fotosPorCarpeta.get(carpeta) ?? []).map((a) => ({
      archivo: a.nombre_original || "foto",
      signed: ctx.urlFirmada.get(a.url),
    }));

  const nombres = Array.from(buckets.keys()).sort((a, b) => {
    if (a === CARPETA_GENERAL) return 1;
    if (b === CARPETA_GENERAL) return -1;
    return buckets.get(b)!.total - buckets.get(a)!.total;
  });

  return nombres.map((nombre) => {
    const b = buckets.get(nombre)!;
    return {
      nombre,
      codigo: b.codigo,
      marcas: ctx.marcaCodigo,
      gastos: b.gastos,
      fotos: fotosDe(nombre),
    };
  });
}

// ============================================================================
// 🔴 EL NÚMERO DE LA PANTALLA NUEVA ES EL DEL ZIP (8-oct-2026).
//
// Daniel: hoy «cuatro pantallas dan cuatro totales distintos». En el Marketing
// nuevo, Por cobrar, el detalle del cobro, el cierre y el ZIP leen ESTE
// cálculo: la misma preparación que arma el Excel (`prepararDescargaDeMarca`),
// sin bajar archivos. Si el ZIP cambiara una regla, la pantalla cambia con él.
// Solo lee: una tanda de lecturas para todas las marcas.
// ============================================================================

const MARCAS_DEL_COBRO: readonly MarcaCodigo[] = CODIGOS_DE_MARCA;

export interface LineaDelCobro {
  tipo: "factura" | "entrega";
  documentoId: string | null;
  fecha: string;
  concepto: string;
  proveedor: string;
  /** La carpeta del ZIP: la tienda, «Impulsadoras», «General»… */
  carpeta: string;
  clienteCodigo: string | null;
  /** Lo que se le cobra a la marca: la celda «Total» del Excel. */
  monto: number;
}

export interface ResumenDelCobro {
  marcaCodigo: MarcaCodigo;
  marcaNombre: string;
  periodoId: string;
  periodoNombre: string;
  estado: "abierto" | "cerrado";
  abiertoEn: string | null;
  cerradoEn: string | null;
  /** El total de la hoja Resumen del ZIP, al centavo. */
  total: number;
  lineas: LineaDelCobro[];
  /** Fotos por carpeta (la columna «# Fotos» del Excel). */
  fotosPorCarpeta: Record<string, number>;
  /** Tiendas (carpetas con código) que van sin ninguna foto. */
  tiendasSinFoto: string[];
}

function resumenDe(prep: PrepDescarga, marca: MarcaCodigo): ResumenDelCobro {
  const fotos: Record<string, number> = {};
  for (const g of prep.gastos) fotos[g.carpeta] = prep.fotosPorCarpeta.get(g.carpeta)?.length ?? 0;
  const tiendas = new Set(prep.gastos.filter((g) => g.clienteCodigo).map((g) => g.carpeta));
  return {
    marcaCodigo: marca,
    marcaNombre: prep.marcaNombre,
    periodoId: prep.periodo ? String(prep.periodo.id) : "",
    periodoNombre: prep.periodo ? txt(prep.periodo.nombre) : "",
    estado: prep.periodo && txt(prep.periodo.estado) === "cerrado" ? "cerrado" : "abierto",
    abiertoEn: prep.periodo?.abierto_en ?? null,
    cerradoEn: prep.periodo?.cerrado_en ?? null,
    total: prep.total,
    lineas: prep.gastos.map((g) => ({
      tipo: g.tipo,
      documentoId: g.documentoId,
      fecha: g.fecha,
      concepto: g.concepto,
      proveedor: g.proveedor,
      carpeta: g.carpeta,
      clienteCodigo: g.clienteCodigo,
      monto: g.monto,
    })),
    fotosPorCarpeta: fotos,
    tiendasSinFoto: Array.from(tiendas).filter((c) => (fotos[c] ?? 0) === 0).sort(),
  };
}

export type EstadoDelGasto = "por_cobrar" | "cobrado" | "no_recuperable";

/** Un renglón de la pestaña Gastos: cualquier gasto, con lo que dice el ZIP. */
export interface GastoDeLaLista {
  id: string;
  tipo: "factura" | "mobiliario" | "impulsadora";
  fecha: string;
  numero: string;
  proveedor: string;
  concepto: string;
  marcaCodigo: string | null;
  marcaNombre: string | null;
  tiendaCodigo: string | null;
  tiendaNombre: string;
  /** El monto completo del documento. */
  monto: number;
  /** Lo que se le cobra a la marca, del ZIP (abierto o cerrado). 0 = no recuperable. */
  aCobrar: number;
  estado: EstadoDelGasto;
  motivo: MotivoNoRecuperable | null;
  /** Las observaciones del gasto, si las hay. Solo se muestran. */
  nota?: string | null;
  impulsadoraId: string | null;
  impulsadoraMes: string | null;
  periodoId: string | null;
  /** Cuántas fotos del gasto (`foto_instalacion`) tiene la factura (1-dic-2026). */
  fotos?: number;
}

export interface MarketingDelCobro {
  abiertos: ResumenDelCobro[];
  cerrados: ResumenDelCobro[];
  gastos: GastoDeLaLista[];
}

/** El resumen de UN cobro (abierto o cerrado). Lanza `ErrorZipMarca` como el ZIP. */
export async function resumenDeUnCobro(op: ZipMarcaOpciones): Promise<ResumenDelCobro> {
  const marca = txt(op.marcaCodigo).toUpperCase();
  const prep = await prepararDescargaDeMarca(op, { soloMontos: true });
  return resumenDe(prep, marca as MarcaCodigo);
}

/** Lo abierto (por cobrar) y lo cerrado (cobros anteriores) de cada marca. */
export async function resumenesDeCobro(): Promise<MarketingDelCobro> {
  const ctx: CtxPreparacion = { tablas: await leerTablasDelZip(), soloMontos: true };
  const periodos = (ctx.tablas![0].data ?? []) as PeriodoDeMarca[];
  const abiertos: ResumenDelCobro[] = [];
  const cerrados: ResumenDelCobro[] = [];
  const intentar = async (marca: MarcaCodigo, periodoId: string | null): Promise<ResumenDelCobro | null> => {
    try {
      return resumenDe(await prepararDescargaDeMarca({ marcaCodigo: marca, periodoId }, ctx), marca);
    } catch (err) {
      // Sin gasto o sin período abierto: esa marca no tiene nada que cobrar.
      if (err instanceof ErrorZipMarca) return null;
      throw err;
    }
  };
  // En serie a propósito: la base ya se leyó; esto es solo cálculo.
  for (const marca of MARCAS_DEL_COBRO) {
    const abierto = await intentar(marca, null);
    if (abierto) abiertos.push(abierto);
    const claves = clavesDeSello(marca);
    for (const p of periodos) {
      if (txt(p.estado) !== "cerrado" || !claves.includes(txt(p.proveedor_key))) continue;
      const c = await intentar(marca, String(p.id));
      if (c) cerrados.push(c);
    }
  }
  cerrados.sort((a, b) => txt(b.cerradoEn).localeCompare(txt(a.cerradoEn)) || a.marcaNombre.localeCompare(b.marcaNombre));
  return { abiertos, cerrados, gastos: await listaDeGastos(ctx, abiertos, cerrados) };
}

/**
 * La pestaña Gastos: TODO lo registrado, con el estado y el «A cobrar» que
 * salen de los mismos resúmenes del ZIP. Por cobrar = está en el ZIP abierto
 * de su marca; Cobrado = en el de un período cerrado; lo demás no se le cobra
 * a nadie.
 */
async function listaDeGastos(
  ctx: CtxPreparacion,
  abiertos: ReadonlyArray<ResumenDelCobro>,
  cerrados: ReadonlyArray<ResumenDelCobro>,
): Promise<GastoDeLaLista[]> {
  const [, , factRes, fmRes, proyRes, marcasRes, entRes, adjRes] = ctx.tablas!;
  const fotosPorFactura = new Map<string, number>();
  for (const a of (adjRes.data ?? []) as AdjuntoFila[]) {
    if (a.tipo === "foto_instalacion" && a.factura_id) {
      fotosPorFactura.set(String(a.factura_id), (fotosPorFactura.get(String(a.factura_id)) ?? 0) + 1);
    }
  }
  const facturas = (factRes.data ?? []) as FacturaFila[];
  const fm = (fmRes.data ?? []) as Array<{ factura_id: string; marca_id: string }>;
  const proyectos = new Map(((proyRes.data ?? []) as ProyectoFila[]).map((p) => [String(p.id), p]));
  const marcas = (marcasRes.data ?? []) as MarcaFila[];
  const entregas = (entRes.data ?? []) as EntregaFila[];
  const marcaPorId = new Map(marcas.map((m) => [String(m.id), m]));
  const nombres =
    ctx.nombres ??
    (await leerNombresDeCliente([...facturas.map((f) => f.tienda_codigo), ...entregas.map((e) => e.tienda_codigo)]));

  type EnElZip = { estado: EstadoDelGasto; aCobrar: number; carpeta: string; marcas: string[]; periodoId: string };
  const enElZip = new Map<string, EnElZip>();
  const anotar = (r: ResumenDelCobro, estado: EstadoDelGasto) => {
    for (const l of r.lineas) {
      if (!l.documentoId) continue;
      const k = `${l.tipo}:${l.documentoId}`;
      const ya = enElZip.get(k);
      if (ya && ya.estado !== estado) continue; // lo abierto manda sobre lo cerrado
      if (ya) {
        ya.aCobrar = round2(ya.aCobrar + l.monto);
        if (!ya.marcas.includes(r.marcaCodigo)) ya.marcas.push(r.marcaCodigo);
      } else {
        enElZip.set(k, { estado, aCobrar: l.monto, carpeta: l.carpeta, marcas: [r.marcaCodigo], periodoId: r.periodoId });
      }
    }
  };
  abiertos.forEach((r) => anotar(r, "por_cobrar"));
  cerrados.forEach((r) => anotar(r, "cobrado"));

  const marcaDe = (codigos: string[], ids: string[]): { codigo: string | null; nombre: string | null } => {
    if (codigos.length > 0) {
      const m = marcas.find((x) => txt(x.codigo).toUpperCase() === codigos[0]);
      return { codigo: codigos[0], nombre: m ? txt(m.nombre) : codigos[0] };
    }
    const m = ids.map((id) => marcaPorId.get(id)).find(Boolean);
    return m ? { codigo: txt(m.codigo).toUpperCase() || null, nombre: txt(m.nombre) } : { codigo: null, nombre: null };
  };
  const tiendaDe = (codigo: string | null | undefined, z: EnElZip | undefined) => {
    const c = txt(codigo).toUpperCase() || null;
    return { tiendaCodigo: c, tiendaNombre: z?.carpeta ?? (c ? nombres.get(c) || c : ROTULO_SIN_TIENDA) };
  };

  const out: GastoDeLaLista[] = [];
  for (const f of facturas) {
    if (f.anulado_en) continue;
    const z = enElZip.get(`factura:${f.id}`);
    const p = f.proyecto_id ? proyectos.get(String(f.proyecto_id)) : undefined;
    const m = marcaDe(z?.marcas ?? [], fm.filter((r) => String(r.factura_id) === String(f.id)).map((r) => String(r.marca_id)));
    out.push({
      id: String(f.id),
      tipo: f.impulsadora_id ? "impulsadora" : "factura",
      fecha: txt(f.fecha_factura).slice(0, 10),
      numero: txt(f.numero_factura),
      proveedor: txt(f.proveedor),
      concepto: txt(f.concepto),
      marcaCodigo: m.codigo,
      marcaNombre: m.nombre,
      ...tiendaDe(f.tienda_codigo ?? p?.tienda_codigo, z),
      monto: num(f.total),
      aCobrar: z?.aCobrar ?? 0,
      estado: z?.estado ?? "no_recuperable",
      motivo: z
        ? null
        : motivoNoRecuperable({
            esTiendaPropia: gastoEsDeMultifashion({ tiendaCodigo: f.tienda_codigo, proyecto: p ?? null }),
            pctALaMarca: f.pct_a_la_marca,
            seReporta: f.se_reporta,
          }),
      nota: txt(f.nota) || null,
      impulsadoraId: f.impulsadora_id ? String(f.impulsadora_id) : null,
      impulsadoraMes: f.impulsadora_mes ? txt(f.impulsadora_mes).slice(0, 7) : null,
      periodoId: z?.periodoId ?? null,
      fotos: f.impulsadora_id ? 0 : (fotosPorFactura.get(String(f.id)) ?? 0),
    });
  }
  for (const e of entregas) {
    const z = enElZip.get(`entrega:${e.id}`);
    const p = e.proyecto_id ? proyectos.get(String(e.proyecto_id)) : undefined;
    const m = marcaDe(z?.marcas ?? [], marcasDeEntrega(e));
    out.push({
      id: String(e.id),
      tipo: "mobiliario",
      fecha: txt(e.created_at).slice(0, 10),
      numero: "",
      proveedor: "Mobiliario",
      concepto: txt(e.notas) || "Entrega de mobiliario",
      marcaCodigo: m.codigo,
      marcaNombre: m.nombre,
      ...tiendaDe(e.tienda_codigo ?? p?.tienda_codigo, z),
      monto: num(e.total),
      aCobrar: z?.aCobrar ?? 0,
      estado: z?.estado ?? "no_recuperable",
      motivo: z
        ? null
        : motivoNoRecuperable({
            esTiendaPropia: gastoEsDeMultifashion({ tiendaCodigo: e.tienda_codigo, proyecto: p ?? null }),
            seReporta: e.se_reporta,
          }),
      impulsadoraId: null,
      impulsadoraMes: null,
      periodoId: z?.periodoId ?? null,
    });
  }
  out.sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
  return out;
}
