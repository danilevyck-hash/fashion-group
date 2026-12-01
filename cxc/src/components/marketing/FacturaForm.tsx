"use client";

// Las marcas se asignan A NIVEL FACTURA. Registro de gastos (jun 2026): una
// factura lleva 1 o VARIAS marcas con % entre ellas (suma 100; 1 marca = 100%).
// Se retiró el reparto 50/50 marca↔empresa pagadora.
// Al guardar, el caller recibe marcasSeleccionadas: [{marcaId, porcentaje}] y
// debe invocar setMarcasDeFactura(facturaId, marcas) después de crear/editar
// la fila en mk_facturas.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type {
  EstadoPagoFactura,
  MarcaPorcentajeInput,
  MkFactura,
  MkMarca,
  ProyectoConMarcas,
} from "@/lib/marketing/types";
import { useToast } from "@/components/ToastSystem";
import { PasoInstruccion } from "./PasoInstruccion";
import { PdfUploader, UploadResult } from "./PdfUploader";
import { ProveedorInput } from "./ProveedorInput";
import BloqueDatosDelGasto from "@/app/marketing/components/BloqueDatosDelGasto";
import BloqueDestinoDelGasto, {
  type DestinoDelGasto,
} from "@/app/marketing/components/BloqueDestinoDelGasto";
import { MARKETING_PUERTA_GASTO, type DatosDelGasto } from "@/lib/marketing/puerta-gasto";
import { cuerpoDeLaEdicion, datosDeLaFila, soloLoQueCambio } from "@/lib/marketing/editar-gasto";
import { MAX_PDF_MB, faltaLaFactura } from "@/lib/marketing/pdf-en-la-puerta";
import { useEscapeClose } from "@/lib/hooks/useModalDismiss";
import { formatearMonto } from "@/lib/marketing/normalizar";
import {
  PORCENTAJE_IMPORTACION_ZONA_LIBRE,
  calcularImportacion,
  calcularItbms,
  calcularTotalFactura,
} from "@/lib/marketing-calc";
import { MARKETING_APPLE_2026_10 } from "@/lib/marketing/marketing-2026-10";
import {
  CUANTO_POR_OMISION,
  MKT_PROVEEDORES_2026_10,
  pctQueSeGuarda,
} from "@/lib/marketing/proveedores-2026-10";
import { Aviso } from "@/components/ui/Aviso";
import CampoFecha from "@/components/ui/CampoFecha";
import { ENLACE } from "@/lib/marketing/marketing-2026-10";
import {
  FICHA_GASTO_2026_10,
  camposDeImpuesto,
  opcionDeImpuesto,
  type OpcionDeImpuesto,
} from "@/lib/marketing/ficha-gasto-2026-10";
import { unirEnHumano } from "@/lib/guias/falta-para-despachar";
import { useSoloCobrable } from "@/lib/marketing/solo-cobrable-contexto";
import { SeCobraAlEditar } from "@/app/marketing/components/RegistroDelCargo";
import { TECLADO_DECIMAL } from "@/lib/ui/iphone-2026-11";
import { COL_DERECHA_ABAJO_BAJO, COL_DERECHA_BAJO, COL_IZQUIERDA_BAJO, GRID_BAJO, PANEL_CABE, cabe, enPantallaBaja } from "@/lib/ui/modal-cabe-2026-11";

export interface FacturaFormValues {
  numeroFactura: string;
  fechaFactura: string;
  proveedor: string;
  concepto: string;
  subtotal: number;
  itbms: number;
  tieneImportacion: boolean;
  estadoPago: EstadoPagoFactura;
  marcasSeleccionadas: MarcaPorcentajeInput[];
  // El usuario confirmó que aunque haya duplicado quiere guardar igual.
  // Se loguea en activity_logs para auditoría.
  permitirDuplicado?: boolean;
  /**
   * 🔴 LAS TRES DEL REDISEÑO, SOLO CUANDO LA PANTALLA LAS PREGUNTÓ
   * (22-sep-2026, los remates). Ausente = el caller no manda nada y la fila
   * guardada conserva su tienda, su «se reporta» y su nota.
   */
  gasto?: Partial<{ tiendaCodigo: string | null; seReporta: boolean; nota: string | null }>;
  /**
   * 🔴 PROVEEDORES (6-oct-2026, `MKT_PROVEEDORES_2026_10`). Solo cuando el
   * paso 3 es «Se cobra a / Se cobra» (sin `marcaFija`): qué porcentaje se le
   * cobra a la marca elegida — 100, 50 o 0 («A cargo de la empresa»).
   * Ausente = la pantalla vieja de varias marcas, nada cambia.
   */
  pctALaMarca?: number | null;
}

// Orden fijo del dropdown de marca (registro de gastos): por código conocido,
// las demás (si las hubiera) al final por nombre.
const ORDEN_MARCAS = ["TH", "FS", "CK", "RBK", "J", "FC", "OTR"];

function ordenarMarcas(marcas: MkMarca[]): MkMarca[] {
  return [...marcas].sort((a, b) => {
    const ia = ORDEN_MARCAS.indexOf(a.codigo);
    const ib = ORDEN_MARCAS.indexOf(b.codigo);
    const ra = ia === -1 ? ORDEN_MARCAS.length : ia;
    const rb = ib === -1 ? ORDEN_MARCAS.length : ib;
    if (ra !== rb) return ra - rb;
    return a.nombre.localeCompare(b.nombre, "es");
  });
}

// ── Marcas con % a nivel factura (1 marca = 100%; varias = % entre ellas) ──
interface MarcaSelFactura {
  marcaId: string;
  porcentajeStr: string;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// Reparte 100% parejo (la última absorbe el resto).
function repartirParejo(ids: ReadonlyArray<string>): MarcaSelFactura[] {
  const n = ids.length;
  if (n === 0) return [];
  const base = Math.floor((100 / n) * 100) / 100;
  return ids.map((id, i) => ({
    marcaId: id,
    porcentajeStr: String(i === n - 1 ? round2(100 - base * (n - 1)) : base),
  }));
}

// Normaliza filas {marcaId, porcentaje} a % que suman 100 (para edición de
// facturas viejas, cuyos % podían sumar !=100 bajo la regla 50/50 anterior).
function normalizarPorcentajes(
  rows: ReadonlyArray<{ marcaId: string; porcentaje: number }>,
): MarcaSelFactura[] {
  const uniq: Array<{ marcaId: string; porcentaje: number }> = [];
  const seen = new Set<string>();
  for (const r of rows) {
    if (!r.marcaId || seen.has(r.marcaId)) continue;
    seen.add(r.marcaId);
    uniq.push(r);
  }
  if (uniq.length === 0) return [];
  if (uniq.length === 1) {
    return [{ marcaId: uniq[0].marcaId, porcentajeStr: "100" }];
  }
  const sum = uniq.reduce((s, r) => s + (Number(r.porcentaje) || 0), 0) || 1;
  let acum = 0;
  return uniq.map((r, i) => {
    const pct =
      i === uniq.length - 1
        ? round2(100 - acum)
        : round2(((Number(r.porcentaje) || 0) / sum) * 100);
    acum = round2(acum + pct);
    return { marcaId: r.marcaId, porcentajeStr: String(pct) };
  });
}

interface FacturaFormProps {
  /**
   * Solo se usan `id` (para el chequeo de duplicados) y `marcas` (para la marca
   * inicial). El tipo es un `Pick` a propósito: desde "Registrar gasto" un
   * gasto puede no tener proyecto —Daniel sacó ese paso— y ahí se pasa
   * `{ id: "", marcas: [] }`. Los callers viejos siguen pasando el proyecto
   * entero y encajan igual.
   */
  proyecto: Pick<ProyectoConMarcas, "id" | "marcas">;
  marcasCatalogo: MkMarca[];
  initial?: Partial<MkFactura>;
  initialMarcas?: MarcaPorcentajeInput[];
  /**
   * La marca ya la eligió la puerta de "Registrar gasto": UNA por gasto, nada
   * de repartos. Con esto puesto el selector de marcas no se dibuja — enseñar
   * un control que no cambia nada es peor que no enseñarlo.
   */
  marcaFija?: MkMarca | null;
  onSubmit: (data: FacturaFormValues, pdfFile?: File) => Promise<void>;
  onCancel?: () => void;
  onUploadPdfForIA?: (file: File) => Promise<string | null>;
  /**
   * 🔴 EL PDF QUE YA ENTRÓ POR LA PUERTA (10-sep-2026). Daniel: *«es una
   * factura en PDF que con AI lee los campos y lo rellena solo»*.
   *
   * Con esto puesto el paso 1 NO vuelve a pedir el archivo —pedirlo dos veces
   * es pedirlo dos veces— y el mismo PDF pasa por el MISMO camino de siempre
   * (`handlePdfUpload` → `onUploadPdfForIA` → `/api/marketing/ia/leer-factura`),
   * así que los campos llegan rellenados y listos para revisar.
   */
  pdfInicial?: File;
  /**
   * 🔴 LA FACTURA EN PDF ES OBLIGATORIA para este gasto (10-sep-2026). Daniel:
   * *«cada gasto con su prueba, según el camino — Compra → factura obligatoria;
   * Impulsadora → comprobante obligatorio»*.
   *
   * Lo enciende la puerta de «Registrar gasto» en los caminos de COMPRA
   * (Factura y «Otro gasto»), y solo con `MARKETING_PDF_EN_LA_PUERTA`
   * encendido. ⚠️ Sin esta prop nada cambia: la pantalla del proyecto y la
   * EDICIÓN de una factura vieja siguen guardando sin PDF, como siempre.
   */
  pdfObligatorio?: boolean;
  /**
   * 🔴 LOS PROVEEDORES YA USADOS, para sugerirlos mientras se escribe
   * (22-sep-2026, pieza A). Con esto puesto el campo «Proveedor» es
   * `ProveedorInput`: texto libre + lista de ayuda, nunca una lista cerrada.
   * Sin la prop, el campo es el de siempre.
   */
  historicoProveedores?: readonly string[];
  /**
   * 🔴 EDITAR UN GASTO CONSERVA (Y DEJA CAMBIAR) SU TIENDA, SU «se reporta» Y
   * SU NOTA (22-sep-2026, los remates). Con esto puesto el formulario dibuja
   * esos tres campos con el valor que la fila tiene hoy y los manda en el
   * MISMO guardado (`FacturaFormValues.gasto`). Sin la prop, nada cambia: no
   * se dibujan y no viajan, así que la fila no se pisa.
   */
  editarDatosDelGasto?: boolean;
  /**
   * 🔴 EL MODAL CABE (27-nov-2026, `MODAL_CABE_2026_11`): «Cancelar · Guardar
   * factura» pegado abajo del panel que desliza, siempre a la vista. Lo pide
   * quien lo pone en un panel con cuerpo de `px-5`.
   */
  pieFijo?: boolean;
  /**
   * 🔴 FICHA DE EDICIÓN, SOLO EL COMPROBANTE (7-oct-2026, `FICHA_GASTO_2026_10`).
   * El PDF que la factura YA tiene (nombre + su URL firmada). Con esto puesto
   * el paso 1 no pide un archivo: dice cuál es el que ya existe, con un
   * enlace para verlo y «Reemplazar» aparte. `null` = la factura no tiene PDF
   * todavía y el paso pide uno, igual que siempre. Sin la prop (el resto de
   * las pantallas), nada cambia.
   */
  adjuntoPdfExistente?: { nombre: string; url: string } | null;
  /**
   * 🔴 SOLO LO COBRABLE (7-oct-2026, `MKT_SOLO_COBRABLE_2026_10`, apagado).
   * El registro de UNA pantalla: el comprobante lo pide la puerta (arriba),
   * acá van los datos de la factura y, debajo, `destino` (Marca · Tienda ·
   * Se cobra). Sin asteriscos, sin el paso de marcas y sin «A cargo de la
   * empresa»: lo que falta se dice TODO junto al tocar Guardar. Sin la prop,
   * el formulario es el de siempre.
   */
  cargo?: {
    /** El comprobante de la puerta: arriba; en pantalla baja, a la derecha. */
    comprobante?: ReactNode;
    destino: ReactNode;
    /** Lo que falta del destino, en palabras («la marca», «la tienda»). */
    faltaDestino: readonly string[];
    /** Ya hay un PDF o una foto de la factura. */
    hayComprobante: boolean;
    /** `MKT_FOTOS_OBLIGATORIAS_2026_12`: faltan las fotos del gasto. */
    faltanFotos?: boolean;
  };
  /**
   * 🔴 LAS FOTOS DEL GASTO (1-dic-2026, `MKT_FOTOS_DEL_GASTO_2026_12`): el
   * campo «Fotos», debajo del comprobante en la ficha de edición.
   */
  fotos?: ReactNode;
}

type ItbmsOption = "0" | "7";

interface DuplicadoItem {
  id: string;
  numero_factura: string;
  proveedor: string;
  total: number;
  proyecto_id: string;
  proyecto_nombre: string;
  created_at: string | null;
  fecha_factura: string | null;
  es_mismo_proyecto: boolean;
}

function fmtFechaCorta(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return "";
  const dia = String(d.getDate()).padStart(2, "0");
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  return `${dia}/${mes}/${d.getFullYear()}`;
}


function isoHoy(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

interface RespuestaIA {
  numero_factura: string | null;
  fecha_factura: string | null;
  proveedor: string | null;
  concepto: string | null;
  subtotal: number | null;
  itbms_pct: 0 | 7 | null;
}

export function FacturaForm({
  proyecto,
  marcasCatalogo,
  initial,
  initialMarcas,
  marcaFija,
  onSubmit,
  onCancel,
  onUploadPdfForIA,
  pdfInicial,
  pdfObligatorio = false,
  historicoProveedores,
  editarDatosDelGasto = false,
  pieFijo = false,
  adjuntoPdfExistente = null,
  cargo,
  fotos,
}: FacturaFormProps) {
  const MKT_SOLO_COBRABLE_2026_10 = useSoloCobrable();
  // PANTALLA BAJA (modal-cabe-2026-11.ts): solo la factura de «＋ Gasto»
  // (`cargo`) se acomoda en dos columnas; el resto sale byte por byte igual.
  const bajo = (base: string, extra: string): string => {
    const e = cargo ? enPantallaBaja(extra) : "";
    return e ? (base ? `${base} ${e}` : e) : base;
  };
  const { toast } = useToast();

  const [numeroFactura, setNumeroFactura] = useState<string>(
    initial?.numero_factura ?? "",
  );
  const [fechaFactura, setFechaFactura] = useState<string>(
    initial?.fecha_factura ?? isoHoy(),
  );
  const [proveedor, setProveedor] = useState<string>(initial?.proveedor ?? "");
  const [concepto, setConcepto] = useState<string>(initial?.concepto ?? "");
  const [subtotalStr, setSubtotalStr] = useState<string>(
    initial?.subtotal != null ? String(initial.subtotal) : "",
  );
  const [itbmsOption, setItbmsOption] = useState<ItbmsOption>(() => {
    if (initial?.subtotal && initial?.itbms) {
      const pct = (Number(initial.itbms) / Number(initial.subtotal)) * 100;
      if (pct > 3.5) return "7";
    }
    return "0";
  });
  const [tieneImportacion, setTieneImportacion] = useState<boolean>(
    Boolean(initial?.tiene_importacion),
  );
  // El toggle Creado|Pagado se ELIMINÓ del formulario (Daniel, 12-ago-2026:
  // "si quitalo"). El valor se conserva en el payload para no romper a los
  // llamadores: una factura nueva nace "creado" (el default de la columna) y
  // al EDITAR se respeta lo que la fila ya tiene — sin esto, editar un pago
  // de impulsadora (que nace "pagado") lo devolvería a "creado" en silencio.
  const estadoPago: EstadoPagoFactura =
    initial?.estado_pago === "pagado" ? "pagado" : "creado";
  // Tienda · «se reporta» · nota, con el valor que la fila tiene hoy.
  const [datosGasto, setDatosGasto] = useState<DatosDelGasto>(() =>
    datosDeLaFila(initial ?? null),
  );
  const pideDatosDelGasto = editarDatosDelGasto && MARKETING_PUERTA_GASTO;
  // 🔴 FICHA DE EDICIÓN (7-oct-2026): editar deja de ser un asistente. Ver
  // docs/diseno.md y lib/marketing/ficha-gasto-2026-10.ts.
  const modoEdicionApple = FICHA_GASTO_2026_10 && editarDatosDelGasto;
  const [pdfFile, setPdfFile] = useState<File | undefined>(undefined);
  // El PDF que ya existe no se vuelve a pedir — se dice cuál es, y
  // «Reemplazar» recién ahí abre el uploader.
  const [mostrarReemplazoPdf, setMostrarReemplazoPdf] = useState(false);
  const [pdfSubido, setPdfSubido] = useState(false);
  const [leyendoIA, setLeyendoIA] = useState(false);
  const [enviando, setEnviando] = useState(false);

  // ── Detección de duplicados ──
  const [duplicados, setDuplicados] = useState<DuplicadoItem[]>([]);
  const [checkingDup, setCheckingDup] = useState(false);
  const [showConfirmDup, setShowConfirmDup] = useState(false);
  // Escape cierra el aviso de duplicado igual que el clic fuera: equivale a
  // Cancelar (nunca confirma el guardado).
  const cerrarConfirmDup = useCallback(() => setShowConfirmDup(false), []);
  useEscapeClose(showConfirmDup, cerrarConfirmDup, !enviando);
  // ID de la factura que estamos editando — se excluye del match para no
  // auto-reportarse como duplicado de sí misma.
  const editandoId = initial?.id ?? null;

  // ── Marcas (1 o varias con % entre ellas; suma 100) ──
  const marcasOrdenadas = useMemo(
    () => ordenarMarcas(marcasCatalogo),
    [marcasCatalogo],
  );
  const marcasIniciales: MarcaSelFactura[] = useMemo(() => {
    // La marca fija manda sobre todo lo demás: la eligió la puerta.
    if (marcaFija) return [{ marcaId: marcaFija.id, porcentajeStr: "100" }];
    if (initialMarcas && initialMarcas.length > 0) {
      return normalizarPorcentajes(
        initialMarcas.map((m) => ({
          marcaId: m.marcaId,
          porcentaje: m.porcentaje,
        })),
      );
    }
    if (proyecto.marcas && proyecto.marcas.length > 0) {
      return [{ marcaId: proyecto.marcas[0].marca.id, porcentajeStr: "100" }];
    }
    return [];
  }, [marcaFija, initialMarcas, proyecto.marcas]);

  const [marcasSel, setMarcasSel] = useState<MarcaSelFactura[]>(
    () => marcasIniciales,
  );
  const marcaById = useMemo(
    () => new Map(marcasCatalogo.map((m) => [m.id, m])),
    [marcasCatalogo],
  );

  // ── PROVEEDORES (6-oct-2026): «Se cobra a / Se cobra», EDITANDO ──────────
  // 🔴 Con `marcaFija` la marca ya la eligió la puerta («Registrar gasto») y
  // este paso 3 no se dibuja (ver más abajo); el destino de ESE caso vive en
  // la pantalla que llama. Acá solo aplica cuando el paso 3 SÍ se dibuja —
  // editar o crear sin puerta—, que es donde vivía el selector viejo de
  // varias marcas con %.
  const usaDestino = MKT_PROVEEDORES_2026_10 && !marcaFija;
  const [destino, setDestino] = useState<DestinoDelGasto>(() => {
    const pct = initial?.pct_a_la_marca;
    if (pct === 0) return { aCargoDeLaEmpresa: true, cuanto: CUANTO_POR_OMISION };
    return { aCargoDeLaEmpresa: false, cuanto: pct === 50 ? "mitad" : CUANTO_POR_OMISION };
  });
  const [marcaIdDestino, setMarcaIdDestino] = useState<string>(
    () => marcasIniciales[0]?.marcaId ?? "",
  );

  // 🩸 EDITAR NUNCA CAMBIA LO QUE NO SE TOCÓ (27-nov-2026). Tienda, nota,
  // «se reporta» y el % se mandan SOLO si cambiaron contra lo que la ficha
  // abrió: si la lectura vuelve a perder un campo, la base no se entera.
  const armarGasto = (d: DatosDelGasto, dest: DestinoDelGasto) =>
    MKT_SOLO_COBRABLE_2026_10 && usaDestino
      ? { ...cuerpoDeLaEdicion(d), seReporta: !dest.aCargoDeLaEmpresa }
      : cuerpoDeLaEdicion(d);
  const [gastoAlAbrir] = useState(() =>
    initial?.id ? { gasto: armarGasto(datosGasto, destino), pct: pctQueSeGuarda(destino) } : null,
  );

  const subtotal = Number(subtotalStr) || 0;
  // Zona libre y ITBMS son mutuamente excluyentes (helper compartido single/bulk).
  const itbmsPct = itbmsOption === "7" ? 7 : 0;
  const itbms = useMemo(
    () => calcularItbms(subtotal, itbmsPct, tieneImportacion),
    [subtotal, itbmsPct, tieneImportacion],
  );
  const importacion = useMemo(
    () => calcularImportacion(subtotal, tieneImportacion),
    [subtotal, tieneImportacion],
  );
  const total = useMemo(
    () => calcularTotalFactura(subtotal, itbmsPct, tieneImportacion),
    [subtotal, itbmsPct, tieneImportacion],
  );
  // 🔴 FICHA DE EDICIÓN: un control único «Impuesto» en vez de ITBMS +
  // casilla de zona libre por separado (ver lib/marketing/ficha-gasto-2026-10.ts).
  const opcionImpuesto: OpcionDeImpuesto = opcionDeImpuesto(itbmsOption, tieneImportacion);
  const elegirImpuesto = (o: OpcionDeImpuesto) => {
    const campos = camposDeImpuesto(o);
    setItbmsOption(campos.itbmsOption);
    setTieneImportacion(campos.tieneImportacion);
  };

  // Payload final: marcas con su % real (1 marca = 100%; varias = % entre ellas).
  const sumPctMarcas = marcasSel.reduce(
    (s, m) => s + (Number(m.porcentajeStr) || 0),
    0,
  );
  const marcasPayload: MarcaPorcentajeInput[] = useMemo(
    () =>
      marcasSel.map((m) => ({
        marcaId: m.marcaId,
        porcentaje: Number(m.porcentajeStr) || 0,
      })),
    [marcasSel],
  );
  const marcasValidas =
    marcasSel.length >= 1 &&
    marcasSel.every((m) => (Number(m.porcentajeStr) || 0) > 0) &&
    Math.abs(sumPctMarcas - 100) < 0.01;

  // 🔴 Con «Se cobra a / Se cobra» (6-oct-2026): válido con «A cargo de la
  // empresa» o con UNA marca elegida — nunca varias, nunca porcentajes libres.
  const marcasValidasDestino = destino.aCargoDeLaEmpresa || marcaIdDestino !== "";
  const marcasValidasFinal = cargo ? true : usaDestino ? marcasValidasDestino : marcasValidas;
  // `[]` cuando queda «a cargo de la empresa»: el caller NO llama al PUT de
  // marcas con la lista vacía (la deja intacta — ver `zip-marca.ts ›
  // vaEnElPapel`, que ya corta por `pct_a_la_marca = 0` sin mirar la marca).
  const marcasPayloadFinal: MarcaPorcentajeInput[] = usaDestino
    ? destino.aCargoDeLaEmpresa || marcaIdDestino === ""
      ? []
      : [{ marcaId: marcaIdDestino, porcentaje: 100 }]
    : marcasPayload;

  const multiMarca = marcasSel.length > 1;
  const toggleMarca = (id: string) => {
    setMarcasSel((prev) => {
      const exists = prev.some((m) => m.marcaId === id);
      const nextIds = exists
        ? prev.filter((m) => m.marcaId !== id).map((m) => m.marcaId)
        : [...prev.map((m) => m.marcaId), id];
      return repartirParejo(nextIds);
    });
  };
  const setMarcaPct = (id: string, value: string) => {
    const clean = value.replace(/[^0-9.]/g, "");
    setMarcasSel((prev) =>
      prev.map((m) => (m.marcaId === id ? { ...m, porcentajeStr: clean } : m)),
    );
  };

  const pasoDatos =
    numeroFactura.trim().length > 0 &&
    fechaFactura.trim().length > 0 &&
    proveedor.trim().length > 0 &&
    concepto.trim().length > 0 &&
    subtotal > 0;

  // 🔴 Sin factura no se guarda el gasto — pero solo donde SE PIDE (compras),
  // y la pantalla dice QUÉ falta en vez de apagar el botón sin explicación.
  const falta = faltaLaFactura(Boolean(pdfFile), pdfObligatorio);
  const puedeGuardar = cargo
    ? !enviando
    : pasoDatos && marcasValidasFinal && !enviando && falta === null;
  // 🔴 SOLO LO COBRABLE: lo que falta se dice al tocar Guardar, todo junto.
  const [intentoGuardar, setIntentoGuardar] = useState(false);
  const faltaDelCargo: string[] = cargo
    ? [
        ...(cargo.hayComprobante ? [] : ["el comprobante"]),
        ...(cargo.faltanFotos ? ["la foto"] : []),
        ...(numeroFactura.trim() ? [] : ["el N.º de factura"]),
        ...(proveedor.trim() ? [] : ["el proveedor"]),
        ...(concepto.trim() ? [] : ["el concepto"]),
        ...(subtotal > 0 ? [] : ["el subtotal"]),
        ...cargo.faltaDestino,
      ]
    : [];

  // Check de duplicados con debounce 500ms. Se activa cuando cambian
  // numero_factura o proveedor. Excluye la factura en edición actual.
  useEffect(() => {
    const num = numeroFactura.trim();
    const prov = proveedor.trim();
    if (!num || !prov) {
      setDuplicados([]);
      return;
    }
    const timer = setTimeout(async () => {
      setCheckingDup(true);
      try {
        const qs = new URLSearchParams({
          numero_factura: num,
          proveedor: prov,
          proyecto_id_actual: proyecto.id,
        });
        const res = await fetch(`/api/marketing/facturas/check-duplicate?${qs.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          setDuplicados([]);
          return;
        }
        const data = (await res.json()) as {
          existe: boolean;
          facturas: DuplicadoItem[];
        };
        const lista = (data.facturas ?? []).filter((f) => f.id !== editandoId);
        setDuplicados(lista);
      } catch {
        setDuplicados([]);
      } finally {
        setCheckingDup(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [numeroFactura, proveedor, proyecto.id, editandoId]);

  const aplicarRespuestaIA = useCallback((data: RespuestaIA) => {
    if (data.numero_factura) setNumeroFactura(data.numero_factura);
    if (data.fecha_factura) setFechaFactura(data.fecha_factura);
    if (data.proveedor) setProveedor(data.proveedor);
    if (data.concepto) setConcepto(data.concepto);
    if (data.subtotal !== null && Number.isFinite(data.subtotal)) {
      setSubtotalStr(String(data.subtotal));
    }
    if (data.itbms_pct === 7) setItbmsOption("7");
    else if (data.itbms_pct === 0) setItbmsOption("0");
  }, []);

  const handlePdfUpload = useCallback(async (file: File): Promise<UploadResult> => {
    setPdfFile(file);
    setPdfSubido(true);

    if (onUploadPdfForIA) {
      setLeyendoIA(true);
      try {
        const path = await onUploadPdfForIA(file);
        if (path) {
          const res = await fetch("/api/marketing/ia/leer-factura", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path }),
          });
          if (res.ok) {
            const data = (await res.json()) as RespuestaIA;
            aplicarRespuestaIA(data);
            toast("Datos pre-llenados con IA. Revísalos.", "success");
          } else {
            toast(
              "No se pudo leer la factura con IA. Llena los campos a mano.",
              "warning",
            );
          }
        }
      } catch {
        toast("Error leyendo con IA. Llena los campos a mano.", "warning");
      } finally {
        setLeyendoIA(false);
      }
    }

    return {
      url: "",
      nombreOriginal: file.name,
      sizeBytes: file.size,
    };
  }, [onUploadPdfForIA, aplicarRespuestaIA, toast]);

  /**
   * 🔴 EL PDF DE LA PUERTA ENTRA SOLO, UNA SOLA VEZ. Es el MISMO camino que
   * si lo soltaran acá: no hay una segunda lectura, ni una segunda subida.
   * El `ref` es el freno — sin él, cualquier re-render volvería a llamar a la
   * IA (y a gastar la llamada) por el mismo archivo.
   */
  const pdfDeLaPuertaLeido = useRef(false);
  useEffect(() => {
    if (!pdfInicial || pdfDeLaPuertaLeido.current) return;
    pdfDeLaPuertaLeido.current = true;
    void handlePdfUpload(pdfInicial);
  }, [pdfInicial, handlePdfUpload]);

  const ejecutarGuardar = async (permitirDuplicado = false) => {
    try {
      setEnviando(true);
      await onSubmit(
        {
          numeroFactura,
          fechaFactura,
          proveedor,
          concepto,
          subtotal,
          itbms,
          tieneImportacion,
          estadoPago,
          marcasSeleccionadas: marcasPayloadFinal,
          permitirDuplicado,
          ...(pideDatosDelGasto
            ? {
                // 🔴 SOLO LO COBRABLE: «No recuperable» también apaga «se
                // reporta», así sale de TODA suma de la marca.
                gasto: soloLoQueCambio(armarGasto(datosGasto, destino), gastoAlAbrir?.gasto ?? null),
              }
            : {}),
          ...(usaDestino && pctQueSeGuarda(destino) !== gastoAlAbrir?.pct
            ? { pctALaMarca: pctQueSeGuarda(destino) }
            : {}),
        },
        pdfFile,
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "No se pudo guardar la factura. Intenta de nuevo.";
      toast(message, "error");
    } finally {
      setEnviando(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!puedeGuardar) return;
    if (cargo && faltaDelCargo.length > 0) {
      setIntentoGuardar(true);
      return;
    }
    if (duplicados.length > 0) {
      setShowConfirmDup(true);
      return;
    }
    await ejecutarGuardar();
  };

  // 🔴 N° factura · Fecha · Proveedor · Concepto: IDÉNTICO en la pantalla de
  // hoy y en la ficha de edición — solo cambia lo de abajo (el control de
  // impuesto y el envoltorio de pasos).
  // 🔴 SOLO LO COBRABLE: sin asteriscos (diseno.md, regla 8). Sin la prop, el de siempre.
  const asterisco =
    cargo || (MKT_SOLO_COBRABLE_2026_10 && modoEdicionApple) ? null : <span className="text-red-500 ml-0.5">*</span>;
  const datosComunesDeLaFactura = (
    <>
      <div className={bajo("grid grid-cols-1 sm:grid-cols-2 gap-3", "bajo:col-span-2")}>
        <div>
          <label htmlFor="factura-numero" className="block text-sm text-gray-600 mb-1">
            Nº factura{asterisco}
          </label>
          <input
            id="factura-numero"
            type="text"
            value={numeroFactura}
            onChange={(e) => setNumeroFactura(e.target.value)}
            required
            className="w-full rounded-md border border-gray-300 px-3 py-2 min-h-[44px] text-base sm:text-sm focus:border-black focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="factura-fecha" className="block text-sm text-gray-600 mb-1">
            Fecha{asterisco}
          </label>
          <CampoFecha
            id="factura-fecha"
            value={fechaFactura}
            onChange={(e) => setFechaFactura(e.target.value)}
            required
            className="w-full rounded-md border border-gray-300 px-3 py-2 min-h-[44px] text-base sm:text-sm focus:border-black focus:outline-none"
          />
        </div>
      </div>

      <div className={bajo("", "bajo:col-span-2") || undefined}>
        <label htmlFor="factura-proveedor" className="block text-sm text-gray-600 mb-1">
          Proveedor{asterisco}
        </label>
        {historicoProveedores ? (
          <ProveedorInput
            id="factura-proveedor"
            value={proveedor}
            onChange={setProveedor}
            historico={historicoProveedores}
            required
            className="w-full rounded-md border border-gray-300 px-3 py-2 min-h-[44px] text-base sm:text-sm focus:border-black focus:outline-none"
          />
        ) : (
          <input
            id="factura-proveedor"
            type="text"
            value={proveedor}
            onChange={(e) => setProveedor(e.target.value)}
            required
            className="w-full rounded-md border border-gray-300 px-3 py-2 min-h-[44px] text-base sm:text-sm focus:border-black focus:outline-none"
          />
        )}
      </div>

      <div>
        <label htmlFor="factura-concepto" className="block text-sm text-gray-600 mb-1">
          Concepto{asterisco}
        </label>
        <input
          id="factura-concepto"
          type="text"
          value={concepto}
          onChange={(e) => setConcepto(e.target.value)}
          required
          className="w-full rounded-md border border-gray-300 px-3 py-2 min-h-[44px] text-base sm:text-sm focus:border-black focus:outline-none"
        />
      </div>

      <div>
        <label htmlFor="factura-subtotal" className="block text-sm text-gray-600 mb-1">
          Subtotal{asterisco}
        </label>
        <input {...TECLADO_DECIMAL}
          id="factura-subtotal"
          type="number"
          min={0}
          step="0.01"
          value={subtotalStr}
          onChange={(e) => setSubtotalStr(e.target.value)}
          required
          className={bajo("w-full max-w-[12rem] rounded-md border border-gray-300 px-3 py-2 min-h-[44px] text-base sm:text-sm tabular-nums focus:border-black focus:outline-none", "bajo:max-w-none")}
        />
      </div>
    </>
  );

  const iconoLeyendoIA = (
    <svg
      className="animate-spin"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );

  return (
    <form
      onSubmit={handleSubmit}
      noValidate={cargo ? true : undefined}
      className={bajo("space-y-4", GRID_BAJO)}
    >
      {cargo?.comprobante && <div className={bajo("", COL_DERECHA_BAJO) || undefined}>{cargo.comprobante}</div>}
      {cargo ? (
        // 🔴 SOLO LO COBRABLE: el comprobante ya lo pidió la puerta, arriba.
        leyendoIA ? (
          <div className={bajo("flex items-center gap-2 text-sm text-gray-600", "bajo:col-span-2")}>
            {iconoLeyendoIA}
            Leyendo factura con IA...
          </div>
        ) : null
      ) : modoEdicionApple ? (
        // 🔴 FICHA DE EDICIÓN (7-oct-2026): ni «Paso 1» ni el título repetido
        // del uploader. Si ya hay un PDF, se dice cuál es, con un enlace para
        // verlo; «Reemplazar» recién ahí abre el campo de subir otro.
        <div className="rounded-lg border border-gray-200 bg-white p-4" data-testid="comprobante-al-editar">
          <div className="text-sm font-medium text-gray-700 mb-1">Comprobante</div>
          {adjuntoPdfExistente && !mostrarReemplazoPdf ? (
            <div className="flex items-center justify-between gap-3 rounded-md border border-gray-200 bg-gray-50 px-3 min-h-[44px] py-2">
              <a
                href={adjuntoPdfExistente.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`text-sm truncate ${ENLACE}`}
                data-testid="comprobante-existente"
              >
                {adjuntoPdfExistente.nombre}
              </a>
              <button
                type="button"
                onClick={() => setMostrarReemplazoPdf(true)}
                className={`shrink-0 text-sm transition min-h-[44px] -my-2 inline-flex items-center ${ENLACE}`}
              >
                Reemplazar
              </button>
            </div>
          ) : (
            <PdfUploader
              onUpload={handlePdfUpload}
              label="Adjuntar comprobante"
              accept="application/pdf"
              maxSizeMb={MAX_PDF_MB}
            />
          )}
          {leyendoIA && (
            <div className="mt-3 flex items-center gap-2 text-sm text-gray-600">
              {iconoLeyendoIA}
              Leyendo factura con IA...
            </div>
          )}
          {fotos}
        </div>
      ) : (
      <PasoInstruccion
        numero={1}
        titulo={pdfInicial ? "La factura ya está" : "Sube el PDF de la factura"}
        descripcion={leyendoIA ? "Leyendo factura con IA..." : undefined}
        completado={pdfSubido}
      >
        {/* 🔴 EL PDF QUE VINO DE LA PUERTA NO SE VUELVE A PEDIR: se dice cuál
            es y se sigue. Pedir dos veces el mismo archivo es lo que este
            cambio vino a sacar. */}
        {pdfInicial ? (
          <p className="text-sm text-gray-600 truncate" data-testid="pdf-de-la-puerta">
            {pdfInicial.name}
          </p>
        ) : (
        <PdfUploader
          onUpload={handlePdfUpload}
          label="Sube el PDF de la factura"
          accept="application/pdf"
          maxSizeMb={MAX_PDF_MB}
        />
        )}
        {leyendoIA && (
          <div className="mt-3 flex items-center gap-2 text-sm text-gray-600">
            {iconoLeyendoIA}
            Leyendo factura con IA...
          </div>
        )}
      </PasoInstruccion>
      )}

      {modoEdicionApple || cargo ? (
        // 🔴 FICHA DE EDICIÓN: sin «Paso 2» ni visto, y un control único
        // «Impuesto» (0 % · 7 % · Zona libre 15 %) en vez de dos controles
        // que se leían como si el 15 % fuera un tercer tramo de ITBMS.
        <div className={bajo("rounded-lg border border-gray-200 bg-white p-4", COL_IZQUIERDA_BAJO)}>
          <div className="text-sm font-medium text-gray-700 mb-3">Datos de la factura</div>
          <div className={bajo("space-y-3", "bajo:grid bajo:grid-cols-2 bajo:gap-3 bajo:space-y-0")}>
            {datosComunesDeLaFactura}
            <div className={bajo("grid grid-cols-1 sm:grid-cols-2 gap-3", "bajo:col-span-2 bajo:grid-cols-[3fr_2fr]")}>
              <div>
                <span id="factura-impuesto-label" className="block text-sm text-gray-600 mb-1">
                  Impuesto
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="factura-impuesto-label"
                  className="flex flex-wrap rounded-md border border-gray-300"
                >
                  {(["0", "7", "zona-libre"] as const).map((o, i) => (
                    <button
                      key={o}
                      type="button"
                      role="radio"
                      aria-checked={opcionImpuesto === o}
                      onClick={() => elegirImpuesto(o)}
                      className={`${bajo("flex-1 px-3", "bajo:px-2 bajo:whitespace-nowrap")} min-h-[44px] text-sm transition ${
                        i > 0 ? "border-l border-gray-300" : ""
                      } ${
                        opcionImpuesto === o
                          ? "bg-black text-white"
                          : "bg-white text-gray-700 hover:bg-gray-50"
                      }`}
                    >
                      {o === "zona-libre" ? `Zona libre ${PORCENTAJE_IMPORTACION_ZONA_LIBRE}%` : `${o}%`}
                    </button>
                  ))}
                </div>
                {!tieneImportacion && (
                  <div className="text-xs text-gray-500 mt-1 tabular-nums">{formatearMonto(itbms)}</div>
                )}
              </div>
              <div>
                <label htmlFor="factura-total-apple" className="block text-sm text-gray-600 mb-1">
                  Total
                </label>
                <input
                  id="factura-total-apple"
                  type="text"
                  value={formatearMonto(total)}
                  readOnly
                  tabIndex={-1}
                  className="w-full rounded-md border border-gray-200 bg-gray-50 px-3 py-2 min-h-[44px] text-base sm:text-sm tabular-nums text-gray-700"
                />
                <div className="text-xs text-gray-400 mt-1">
                  {tieneImportacion
                    ? `Subtotal + ${PORCENTAJE_IMPORTACION_ZONA_LIBRE}% de importación — la zona libre reemplaza el ITBMS`
                    : "Subtotal + ITBMS"}
                </div>
              </div>
            </div>
            {tieneImportacion && subtotal > 0 && (
              <dl className={bajo("rounded-md border border-gray-200 bg-gray-50/60 px-3 py-2 space-y-0.5 text-xs tabular-nums", "bajo:col-span-2")}>
                <div className="flex justify-between text-gray-600">
                  <dt>Subtotal</dt>
                  <dd>{formatearMonto(subtotal)}</dd>
                </div>
                <div className="flex justify-between text-gray-600">
                  <dt>Importación {PORCENTAJE_IMPORTACION_ZONA_LIBRE}%</dt>
                  <dd>+{formatearMonto(importacion)}</dd>
                </div>
                <div className="flex justify-between text-gray-900 font-semibold pt-0.5 border-t border-gray-200 mt-1">
                  <dt>Costo total</dt>
                  <dd>{formatearMonto(total)}</dd>
                </div>
              </dl>
            )}
          </div>
        </div>
      ) : (
      <PasoInstruccion
        numero={2}
        titulo="Revisa o llena los datos de la factura"
        completado={pasoDatos}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="factura-numero"
                className="block text-sm text-gray-600 mb-1"
              >
                Nº factura<span className="text-red-500 ml-0.5">*</span>
              </label>
              <input
                id="factura-numero"
                type="text"
                value={numeroFactura}
                onChange={(e) => setNumeroFactura(e.target.value)}
                required
                className="w-full rounded-md border border-gray-300 px-3 py-2 min-h-[44px] text-base sm:text-sm focus:border-black focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="factura-fecha"
                className="block text-sm text-gray-600 mb-1"
              >
                Fecha<span className="text-red-500 ml-0.5">*</span>
              </label>
              <CampoFecha
                id="factura-fecha"
                value={fechaFactura}
                onChange={(e) => setFechaFactura(e.target.value)}
                required
                className="w-full rounded-md border border-gray-300 px-3 py-2 min-h-[44px] text-base sm:text-sm focus:border-black focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="factura-proveedor" className="block text-sm text-gray-600 mb-1">
              Proveedor<span className="text-red-500 ml-0.5">*</span>
            </label>
            {historicoProveedores ? (
              <ProveedorInput
                id="factura-proveedor"
                value={proveedor}
                onChange={setProveedor}
                historico={historicoProveedores}
                required
                className="w-full rounded-md border border-gray-300 px-3 py-2 min-h-[44px] text-base sm:text-sm focus:border-black focus:outline-none"
              />
            ) : (
            <input
              id="factura-proveedor"
              type="text"
              value={proveedor}
              onChange={(e) => setProveedor(e.target.value)}
              required
              className="w-full rounded-md border border-gray-300 px-3 py-2 min-h-[44px] text-base sm:text-sm focus:border-black focus:outline-none"
            />
            )}
          </div>

          <div>
            <label htmlFor="factura-concepto" className="block text-sm text-gray-600 mb-1">
              Concepto<span className="text-red-500 ml-0.5">*</span>
            </label>
            <input
              id="factura-concepto"
              type="text"
              value={concepto}
              onChange={(e) => setConcepto(e.target.value)}
              required
              className="w-full rounded-md border border-gray-300 px-3 py-2 min-h-[44px] text-base sm:text-sm focus:border-black focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="factura-subtotal"
                className="block text-sm text-gray-600 mb-1"
              >
                Subtotal<span className="text-red-500 ml-0.5">*</span>
              </label>
              <input {...TECLADO_DECIMAL}
                id="factura-subtotal"
                type="number"
                min={0}
                step="0.01"
                value={subtotalStr}
                onChange={(e) => setSubtotalStr(e.target.value)}
                required
                className="w-full rounded-md border border-gray-300 px-3 py-2 min-h-[44px] text-base sm:text-sm tabular-nums focus:border-black focus:outline-none"
              />
            </div>
            <div>
              <span
                id="factura-itbms-label"
                className="block text-sm text-gray-600 mb-1"
              >
                ITBMS
              </span>
              <div
                role="radiogroup"
                aria-labelledby="factura-itbms-label"
                aria-disabled={tieneImportacion}
                className={`flex flex-wrap rounded-md border border-gray-300 ${
                  tieneImportacion ? "opacity-50" : ""
                }`}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={itbmsOption === "0"}
                  disabled={tieneImportacion}
                  onClick={() => setItbmsOption("0")}
                  className={`flex-1 px-3 min-h-[44px] text-sm transition ${
                    itbmsOption === "0"
                      ? "bg-black text-white"
                      : "bg-white text-gray-700 hover:bg-gray-50"
                  } disabled:cursor-not-allowed`}
                >
                  0%
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={itbmsOption === "7"}
                  disabled={tieneImportacion}
                  onClick={() => setItbmsOption("7")}
                  className={`flex-1 px-3 min-h-[44px] text-sm transition border-l border-gray-300 ${
                    itbmsOption === "7"
                      ? "bg-black text-white"
                      : "bg-white text-gray-700 hover:bg-gray-50"
                  } disabled:cursor-not-allowed`}
                >
                  7%
                </button>
              </div>
              <div className="text-xs text-gray-500 mt-1 tabular-nums">
                {tieneImportacion
                  ? "ITBMS no aplica en zona libre"
                  : formatearMonto(itbms)}
              </div>
            </div>
            <div>
              <label
                htmlFor="factura-total"
                className="block text-sm text-gray-600 mb-1"
              >
                Total
              </label>
              <input
                id="factura-total"
                type="text"
                value={formatearMonto(total)}
                readOnly
                tabIndex={-1}
                className="w-full rounded-md border border-gray-200 bg-gray-50 px-3 py-2 min-h-[44px] text-base sm:text-sm tabular-nums text-gray-700"
              />
              <div className="text-xs text-gray-400 mt-1">
                {tieneImportacion
                  ? `Subtotal + ${PORCENTAJE_IMPORTACION_ZONA_LIBRE}% importación`
                  : "Subtotal + ITBMS"}
              </div>
            </div>
          </div>

          {/* Zona libre */}
          <div className="rounded-md border border-gray-200 bg-gray-50/60 px-3 py-2">
            <label className="flex items-center gap-2 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={tieneImportacion}
                onChange={(e) => setTieneImportacion(e.target.checked)}
                /* El cuadradito se ve de 16 px pero el blanco táctil son los
                   44 px de alto de la etiqueta: `h-11` con `w-4` da el área sin
                   dibujar un cuadrado gigante. */
                className="accent-black w-4 h-11"
              />
              <span className="text-sm text-gray-800">
                Compra en zona libre ({PORCENTAJE_IMPORTACION_ZONA_LIBRE}%)
              </span>
            </label>
            {tieneImportacion && subtotal > 0 && (
              <dl className="mt-2 space-y-0.5 text-xs tabular-nums">
                <div className="flex justify-between text-gray-600">
                  <dt>Subtotal</dt>
                  <dd>{formatearMonto(subtotal)}</dd>
                </div>
                <div className="flex justify-between text-gray-600">
                  <dt>Importación {PORCENTAJE_IMPORTACION_ZONA_LIBRE}%</dt>
                  <dd>+{formatearMonto(importacion)}</dd>
                </div>
                <div className="flex justify-between text-gray-900 font-semibold pt-0.5 border-t border-gray-200 mt-1">
                  <dt>Costo total</dt>
                  <dd>{formatearMonto(total)}</dd>
                </div>
              </dl>
            )}
            {tieneImportacion && subtotal === 0 && (
              <div className="mt-1 text-xs text-gray-500">
                El {PORCENTAJE_IMPORTACION_ZONA_LIBRE}% se calcula al ingresar el subtotal.
              </div>
            )}
          </div>
        </div>
      </PasoInstruccion>
      )}

      {duplicados.length > 0 && (
        <Aviso
          tono="aviso"
          className={bajo("", "bajo:col-span-2")}
        >
          <span className="font-medium">Factura ya registrada:</span> {numeroFactura} de «{proveedor}». Puedes guardar igual.
          <ul className="mt-1 space-y-1">
            {duplicados.map((d) => (
              <li key={d.id} className="flex items-center gap-2 text-xs">
                <span>
                  Proyecto «{d.proyecto_nombre}»{d.es_mismo_proyecto ? " (este mismo proyecto)" : ""}
                </span>
                <a href={`/marketing?proyecto=${d.proyecto_id}`} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-600 hover:text-blue-800">
                  Ver
                </a>
              </li>
            ))}
          </ul>
        </Aviso>
      )}

      {/* Con `marcaFija` el paso 3 DESAPARECE ENTERO: la marca ya la eligió la
          puerta de "Registrar gasto" (y el resumen de arriba la enseña), y el
          toggle Creado|Pagado se ELIMINÓ del formulario — Daniel, 12-ago-2026,
          textual: "si quitalo". El estado viaja igual en el payload (ver
          `estadoPago` arriba). */}
      {/* Sin `descripcion`: el título ya dice "Marca del gasto" y abajo está el
          campo "Marca(s) *" con los botones a la vista. */}
      {!marcaFija && !cargo && (() => {
        const contenido = usaDestino && MKT_SOLO_COBRABLE_2026_10 ? (
          // 🔴 SOLO LO COBRABLE: Marca y Se cobra 100 % · 50 % · No recuperable.
          <SeCobraAlEditar
            marcas={marcasOrdenadas}
            marcaId={marcaIdDestino}
            onMarcaId={setMarcaIdDestino}
            valor={destino.aCargoDeLaEmpresa ? "no-recuperable" : destino.cuanto === "mitad" ? 50 : 100}
            onChange={(v) =>
              setDestino({ aCargoDeLaEmpresa: v === "no-recuperable", cuanto: v === 50 ? "mitad" : "completo" })
            }
          />
        ) : usaDestino ? (
          <BloqueDestinoDelGasto
            valor={destino}
            onChange={setDestino}
            marcaId={marcaIdDestino}
            onMarcaId={setMarcaIdDestino}
            marcas={marcasOrdenadas}
            proveedor={proveedor}
          />
        ) : (
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              Marca(s)<span className="text-red-500 ml-0.5">*</span>
            </label>
            {marcasCatalogo.length === 0 ? (
              <p className="text-xs text-gray-500">
                No hay marcas configuradas en el catálogo.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {marcasOrdenadas.map((m) => {
                    const sel = marcasSel.some((s) => s.marcaId === m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleMarca(m.id)}
                        className={`text-left rounded-md border-2 px-3 py-2 min-h-[44px] text-sm transition ${
                          sel
                            ? "border-black bg-gray-50 font-medium"
                            : "border-gray-200 hover:border-gray-400"
                        }`}
                      >
                        <span className="flex items-center justify-between gap-1">
                          <span className="truncate">{m.nombre}</span>
                          {sel && <span className="text-black text-xs">✓</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {multiMarca && (
                  <div className="mt-2 rounded-md border border-gray-200 bg-gray-50/60 p-3 space-y-2">
                    <div className="text-xs uppercase tracking-wide text-gray-500">
                      % por marca (debe sumar 100%)
                    </div>
                    {marcasSel.map((m) => (
                      <div
                        key={m.marcaId}
                        className="flex items-center justify-between gap-3"
                      >
                        <span className="text-sm text-gray-700">
                          {marcaById.get(m.marcaId)?.nombre ?? "Marca"}
                        </span>
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={m.porcentajeStr}
                            onChange={(e) => setMarcaPct(m.marcaId, e.target.value)}
                            className="w-20 rounded-md border border-gray-300 px-2 py-1.5 min-h-[44px] text-base sm:text-sm text-right tabular-nums focus:border-black focus:outline-none"
                          />
                          <span className="text-sm text-gray-500">%</span>
                        </div>
                      </div>
                    ))}
                    <div
                      className={`text-xs text-right tabular-nums ${
                        Math.abs(sumPctMarcas - 100) < 0.01
                          ? "text-gray-500"
                          : "text-red-600 font-medium"
                      }`}
                    >
                      Suma: {round2(sumPctMarcas)}%
                    </div>
                  </div>
                )}
                {marcasSel.length === 0 && (
                  <p className="text-xs text-red-600 mt-1" aria-live="polite">
                    Selecciona al menos una marca.
                  </p>
                )}
              </>
            )}
          </div>
        );
        // 🔴 FICHA DE EDICIÓN: sin «Paso 3» ni visto — «Se cobra a» ya se
        // nombra sola (`BloqueDestinoDelGasto`), así que acá no hace falta
        // ni un título envolvente.
        if (modoEdicionApple) {
          return <div className="rounded-lg border border-gray-200 bg-white p-4">{contenido}</div>;
        }
        return (
          <PasoInstruccion
            numero={3}
            titulo={usaDestino ? "Se cobra a" : "Marca del gasto"}
            completado={marcasValidasFinal}
          >
            {contenido}
          </PasoInstruccion>
        );
      })()}

      {/* 🔴 LOS TRES DEL REDISEÑO, AL EDITAR. Sin el renglón de la marca: la
          marca ya tiene su propio paso arriba. Sin título envolvente (7-oct-
          2026, arreglo de nombres): decía «Tienda, nota y reporte a la
          marca» — tres cosas en un solo rótulo, y de más, porque cada campo
          de `BloqueDatosDelGasto` ya se nombra solo («Tienda», el enlace «+
          Agregar observaciones», la casilla «Se reporta a la marca»):
          docs/diseno.md regla 8, «sin un título por cada bloque si el bloque
          se entiende solo». */}
      {pideDatosDelGasto && (
        <div
          className="rounded-lg border border-gray-200 bg-white p-4"
          data-testid="datos-del-gasto-al-editar"
        >
          <BloqueDatosDelGasto
            datos={datosGasto}
            onChange={setDatosGasto}
            marcas={[]}
            sinMarca
            tiendaComoBuscador={modoEdicionApple}
            {...(MKT_SOLO_COBRABLE_2026_10 ? { sinSeReporta: true } : {})}
          />
        </div>
      )}

      {cargo?.destino && <div className={bajo("", COL_DERECHA_ABAJO_BAJO) || undefined}>{cargo.destino}</div>}

      <div className={`${bajo("flex items-center gap-2 justify-end", "bajo:col-span-2")}${pieFijo ? " sticky bottom-0 z-10 bg-white border-t border-gray-100 -mx-5 px-5 py-3" : ""}`}>
        {cargo && intentoGuardar && faltaDelCargo.length > 0 && (
          <span className="text-xs text-amber-700 mr-auto" data-testid="falta-para-guardar">
            Falta: {unirEnHumano(faltaDelCargo)}
          </span>
        )}
        {checkingDup && (
          <span className="text-xs text-gray-400 mr-auto">
            Verificando duplicados…
          </span>
        )}
        {!cargo && !checkingDup && falta && (
          <span className="text-xs text-amber-700 mr-auto" data-testid="falta-para-guardar">
            {falta}
          </span>
        )}
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={enviando}
            className="rounded-md border border-gray-300 bg-white text-gray-700 px-3 min-h-[44px] inline-flex items-center justify-center text-sm hover:bg-gray-50 disabled:opacity-50"
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          disabled={!puedeGuardar}
          className="rounded-md bg-black text-white px-3 min-h-[44px] inline-flex items-center justify-center text-sm active:scale-[0.97] transition disabled:opacity-50"
        >
          {enviando ? "Guardando…" : "Guardar factura"}
        </button>
      </div>

      {showConfirmDup && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center"
          onClick={() => !enviando && setShowConfirmDup(false)}
        >
          <div className="absolute inset-0 bg-black/40" />
          <div
            className={`relative bg-white sm:rounded-lg rounded-t-2xl p-6 max-w-md w-full mx-0 sm:mx-4 border border-gray-200 ${cabe(PANEL_CABE, "")}`}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold mb-2 text-gray-900">
              ¿Guardar factura duplicada?
            </h3>
            <p className="text-sm text-gray-600 mb-3">
              Ya existe una factura con número{" "}
              <strong>{numeroFactura}</strong> del proveedor{" "}
              <strong>&ldquo;{proveedor}&rdquo;</strong>:
            </p>
            <ul className="space-y-1.5 mb-4 text-sm">
              {duplicados.map((d) => {
                const fecha = fmtFechaCorta(d.created_at);
                return (
                  <li
                    key={d.id}
                    className="rounded-md border border-amber-200 bg-amber-50/60 px-3 py-2 text-amber-900"
                  >
                    Proyecto &ldquo;{d.proyecto_nombre}&rdquo;
                    {d.es_mismo_proyecto && (
                      <span className="font-semibold"> (este mismo)</span>
                    )}
                    {fecha && (
                      <span className="text-amber-700">
                        {" "}
                        — creada el {fecha}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="text-xs text-gray-500 mb-4">
              Esta acción quedará registrada en el log de actividad.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmDup(false)}
                disabled={enviando}
                className="flex-1 border border-gray-200 text-gray-600 px-4 py-2.5 rounded-md text-sm hover:bg-gray-50 transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowConfirmDup(false);
                  await ejecutarGuardar(true);
                }}
                disabled={enviando}
                className="flex-1 px-4 py-2.5 rounded-md text-sm font-medium bg-amber-600 text-white hover:bg-amber-700 active:scale-[0.97] disabled:opacity-50 transition"
              >
                {enviando ? "Guardando…" : "Continuar de todos modos"}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

export default FacturaForm;
