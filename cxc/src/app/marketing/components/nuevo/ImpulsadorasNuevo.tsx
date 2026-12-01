"use client";

// ============================================================================
// Marketing nuevo › IMPULSADORAS (8-oct-2026).
//
// Pregunta: ¿qué meses tienen comprobante y cuáles faltan?
//
// Una tarjeta por persona con la fila de meses: Cobrado (entró a un cierre) ·
// Comprobante (registrado, por cobrar) · Falta comprobante. «Subir comprobante»
// registra el pago del mes con su comprobante (el mismo registro de siempre).
// Un mes sin comprobante no tiene gasto, así que no entra al cobro.
//
// 🔴 30-nov-2026 (`MKT_IMPULSADORAS_2026_11`): los viáticos se pagan aparte y
// el pago ya no pide comprobante. Los meses dicen Cobrado · ✓ Pagado · Pago
// pendiente; el botón es «Registrar pago · <mes>»; cada pago trae su
// «Comprobante de pago» (CP-0001…) para verlo o descargarlo con `verPdf`; y
// arriba, «Nueva impulsadora», con «Editar» y «Desactivar» en el «···».
// ============================================================================

import { fraseDelCobroImpulsadoras } from "@/lib/ui/marketing-2026-12";
import { useReleerAlVolver } from "@/lib/hooks/useReleerAlVolver";
import { useEffect, useState } from "react";
import { fechaCortaRelativa, fechaPanamaDe, hoyPanama } from "@/lib/fecha-panama";
import { etiquetaMes } from "@/lib/marketing/meses";
import { formatearMonto } from "@/lib/marketing/normalizar";
import type { ImpulsadoraConEstado } from "@/lib/marketing/types";
import type { GastoDeLaLista, MarketingDelCobro } from "@/lib/marketing/zip-marca";
import RegistrarPagoModal from "../RegistrarPagoModal";
import { BOTON_SECUNDARIO } from "./PorCobrarNuevo";
import { MKT_IMPULSADORAS_UNA_LINEA_2026_11 } from "@/lib/ui/revision-110-marketing";
import { MKT_IMPULSADORAS_2026_11 } from "@/lib/ui/mkt-impulsadoras-2026-11";
import {
  buildComprobantePagoPdf,
  nombreArchivoComprobantePago,
  numeroComprobantePago,
  type DatosComprobantePago,
} from "@/lib/marketing/comprobante-pago";
import { verPdf } from "@/lib/compartir-archivo";
import { etiquetaPeriodoCorta } from "@/lib/marketing/periodo";
import OverflowMenu from "@/components/ui/OverflowMenu";
import { ConfirmModal } from "@/components/ui";
import { useToast } from "@/components/ToastSystem";
import FichaImpulsadora from "./FichaImpulsadora";
import { MKT_IMPULSADORAS_EMPIEZA_EN_2026_11 } from "@/lib/ui/mkt-impulsadoras-empieza-en-2026-11";
import { mesesDesde } from "@/lib/marketing/empieza-en";
import { MKT_IMPULSADORAS_COBRADO_FECHA_2026_11 } from "@/lib/ui/mkt-impulsadoras-cobrado-fecha-2026-11";
import type { ResumenDelCobro } from "@/lib/marketing/zip-marca";

const MESES_A_LA_VISTA = 4;
const COMPROBANTES_A_LA_VISTA = 4;

export type EstadoDelMes = "cobrado" | "comprobante" | "falta";

/** Los últimos `n` meses hasta el de hoy, «YYYY-MM», el más viejo primero. */
export function mesesALaVista(hoy: string, n: number = MESES_A_LA_VISTA): string[] {
  const [y, m] = hoy.slice(0, 7).split("-").map(Number);
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    out.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

/**
 * Los meses de la tarjeta (30-nov-2026, `MKT_IMPULSADORAS_EMPIEZA_EN_2026_11`):
 * con `empieza_en`, TODOS desde ese mes hasta el de hoy; sin él (NULL), los
 * últimos 4, como antes.
 */
export function mesesDeLaTarjeta(hoy: string, empiezaEn: string | null | undefined): string[] {
  if (MKT_IMPULSADORAS_EMPIEZA_EN_2026_11 && empiezaEn && /^\d{4}-\d{2}/.test(empiezaEn)) {
    return mesesDesde(empiezaEn.slice(0, 7), hoy);
  }
  return mesesALaVista(hoy);
}

/**
 * Cuántos meses del PRINCIPIO se pliegan en «N meses pagados»: solo cuando la
 * fila pasa de 4 meses, solo los ya pagados o cobrados seguidos desde el más
 * viejo, y solo si son 2 o más. El orden no cambia: lo plegado va primero.
 */
export function mesesPlegados(estados: ReadonlyArray<{ estado: EstadoDelMes }>): number {
  if (!MKT_IMPULSADORAS_EMPIEZA_EN_2026_11 || estados.length <= MESES_A_LA_VISTA) return 0;
  let n = 0;
  while (n < estados.length && estados[n].estado !== "falta") n++;
  return n >= 2 ? n : 0;
}

/** El estado de un mes de una impulsadora, según los gastos (que son los del ZIP). */
export function estadoDelMes(gastos: ReadonlyArray<GastoDeLaLista>, impulsadoraId: string, mes: string): EstadoDelMes {
  const delMes = gastos.filter((g) => g.impulsadoraId === impulsadoraId && g.impulsadoraMes === mes);
  if (delMes.some((g) => g.estado === "cobrado")) return "cobrado";
  if (delMes.length > 0) return "comprobante";
  return "falta";
}

const ROTULO_MES: Record<EstadoDelMes, string> = MKT_IMPULSADORAS_2026_11
  ? { cobrado: "Cobrado", comprobante: "✓ Pagado", falta: "Pago pendiente" }
  : { cobrado: "Cobrado", comprobante: "✓ Comprobante", falta: "Falta comprobante" };
/**
 * «Cobrado · 15 dic» (30-nov-2026, `MKT_IMPULSADORAS_COBRADO_FECHA_2026_11`):
 * la fecha en que se cerró el período del gasto cobrado de ese mes, en hora de
 * Panamá y con la fecha corta del sistema. Se cruza el `periodoId` del gasto
 * con `cerrados[]` (ya vienen en los datos del cobro). Sin fecha = null.
 */
export function fechaDelCobro(
  gastos: ReadonlyArray<GastoDeLaLista>,
  cerrados: ReadonlyArray<Pick<ResumenDelCobro, "periodoId" | "cerradoEn">>,
  impulsadoraId: string,
  mes: string,
  hoy: string,
): string | null {
  if (!MKT_IMPULSADORAS_COBRADO_FECHA_2026_11) return null;
  for (const g of gastos) {
    if (g.impulsadoraId !== impulsadoraId || g.impulsadoraMes !== mes || g.estado !== "cobrado" || !g.periodoId) continue;
    const cerradoEn = cerrados.find((c) => c.periodoId === g.periodoId && c.cerradoEn)?.cerradoEn;
    if (cerradoEn) return fechaCortaRelativa(fechaPanamaDe(cerradoEn), hoy);
  }
  return null;
}

/** El rótulo del mes: «Cobrado · 15 dic» si se sabe la fecha; si no, el de siempre. */
export function rotuloDelMes(estado: EstadoDelMes, fechaCobro: string | null): string {
  return estado === "cobrado" && fechaCobro ? `${ROTULO_MES.cobrado} · ${fechaCobro}` : ROTULO_MES[estado];
}

const CLASE_MES: Record<EstadoDelMes, string> = {
  cobrado: "bg-gray-100 text-gray-600",
  comprobante: "bg-emerald-50 text-emerald-700",
  falta: "bg-amber-50 text-amber-700",
};

/** El chip de arriba de la tarjeta: «2 pagos pendientes» o «Al día». */
export function chipDePendientes(n: number): string {
  if (n === 0) return "Al día";
  if (!MKT_IMPULSADORAS_2026_11) return `Falta ${n}`;
  return n === 1 ? "1 pago pendiente" : `${n} pagos pendientes`;
}

/** El botón de la tarjeta para el mes que falta. */
export function rotuloBotonDelMes(mesEtiqueta: string): string {
  return MKT_IMPULSADORAS_2026_11 ? `Registrar pago · ${mesEtiqueta}` : `Subir comprobante · ${mesEtiqueta}`;
}

/**
 * Abre el «Comprobante de pago» por la ÚNICA puerta de PDF (`verPdf`). El
 * archivo se arma ANTES de cualquier `await`: en el iPhone la hoja de
 * compartir solo abre si el archivo está listo en el mismo toque.
 */
function verComprobante(c: DatosComprobantePago): void {
  const nombre = nombreArchivoComprobantePago(c);
  const archivo = new File([buildComprobantePagoPdf(c) as BlobPart], nombre, { type: "application/pdf" });
  void verPdf(archivo, { title: nombre.replace(/\.pdf$/i, "") });
}

export default function ImpulsadorasNuevo({
  datos,
  escribe,
  onCambio,
}: {
  datos: MarketingDelCobro | null;
  escribe: boolean;
  onCambio: () => void;
}) {
  const [lista, setLista] = useState<ImpulsadoraConEstado[] | null>(null);
  const [subiendo, setSubiendo] = useState<{ imp: ImpulsadoraConEstado; mes: string } | null>(null);
  const [refresh, setRefresh] = useState(0);
  useReleerAlVolver(() => setRefresh((k) => k + 1));
  const { toast } = useToast();
  /** `null` = cerrada; `"nueva"` = Nueva impulsadora; si no, la que se edita. */
  const [ficha, setFicha] = useState<ImpulsadoraConEstado | "nueva" | null>(null);
  const [desactivando, setDesactivando] = useState<ImpulsadoraConEstado | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [todos, setTodos] = useState<ReadonlySet<string>>(new Set());
  const [desplegadas, setDesplegadas] = useState<ReadonlySet<string>>(new Set());
  const administra = MKT_IMPULSADORAS_2026_11 && escribe;

  useEffect(() => {
    let cancelado = false;
    fetch("/api/marketing/impulsadoras", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => {
        if (!cancelado) setLista(Array.isArray(d) ? d : []);
      })
      .catch(() => {
        if (!cancelado) setLista([]);
      });
    return () => {
      cancelado = true;
    };
  }, [refresh]);

  const recargar = () => {
    setRefresh((k) => k + 1);
    onCambio();
  };

  const desactivar = async (imp: ImpulsadoraConEstado) => {
    setOcupado(true);
    try {
      const r = await fetch(`/api/marketing/impulsadoras/${imp.id}`, { method: "DELETE" });
      if (!r.ok) {
        const e = await r.json().catch(() => null);
        throw new Error(e?.error ?? "No se pudo desactivar la impulsadora. Intenta de nuevo.");
      }
      toast(`${imp.nombre} quedó desactivada. Sus pagos se conservan.`, "success");
      setDesactivando(null);
      recargar();
    } catch (err) {
      toast(err instanceof Error ? err.message : "No se pudo desactivar la impulsadora", "error");
    } finally {
      setOcupado(false);
    }
  };

  const modales = (
    <>
      {ficha && (
        <FichaImpulsadora
          impulsadora={ficha === "nueva" ? null : ficha}
          onClose={() => setFicha(null)}
          onSaved={() => {
            setFicha(null);
            recargar();
          }}
        />
      )}
      <ConfirmModal
        open={!!desactivando}
        onClose={() => setDesactivando(null)}
        onConfirm={() => {
          if (desactivando) void desactivar(desactivando);
        }}
        title={desactivando ? `Desactivar a ${desactivando.nombre}` : "Desactivar impulsadora"}
        message="Ya no pedirá pagos. Sus pagos y comprobantes se conservan."
        confirmLabel="Desactivar impulsadora"
        loading={ocupado}
      />
    </>
  );
  const barraNueva = administra ? (
    <div className="mb-3 flex justify-end">
      <button type="button" onClick={() => setFicha("nueva")} className={BOTON_SECUNDARIO} data-testid="nueva-impulsadora">
        Nueva impulsadora
      </button>
    </div>
  ) : null;

  if (!datos || !lista) return <div className="text-sm text-gray-500 py-8 text-center">Cargando…</div>;
  if (lista.length === 0) {
    return (
      <>
        {barraNueva}
        <div className="rounded-lg border border-gray-200 bg-white p-6 text-sm text-gray-500 text-center">Sin impulsadoras</div>
        {modales}
      </>
    );
  }

  const hoy = hoyPanama();

  return (
    <>
    {barraNueva}
    {MKT_IMPULSADORAS_UNA_LINEA_2026_11 && (
      <p className="mb-2 text-sm text-gray-500">{fraseDelCobroImpulsadoras()}</p>
    )}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
      {lista.map((imp) => {
        const estados = mesesDeLaTarjeta(hoy, imp.empieza_en).map((mes) => {
          const estado = estadoDelMes(datos.gastos, imp.id, mes);
          const fecha = estado === "cobrado" ? fechaDelCobro(datos.gastos, datos.cerrados ?? [], imp.id, mes, hoy) : null;
          return { mes, estado, rotulo: rotuloDelMes(estado, fecha) };
        });
        const plegados = desplegadas.has(imp.id) ? 0 : mesesPlegados(estados);
        const tocaElMes = MKT_IMPULSADORAS_EMPIEZA_EN_2026_11 && escribe;
        const faltan = estados.filter((e) => e.estado === "falta");
        const marca = imp.marcas[0]?.marca?.nombre ?? "";
        const suyos = datos.gastos.filter((g) => g.impulsadoraId === imp.id && g.estado !== "no_recuperable" && g.monto > 0);
        const pct = suyos.length > 0 ? Math.round((suyos[0].aCobrar / suyos[0].monto) * 100) : null;
        const proximo = faltan[0]?.mes ?? null;
        const comprobantes = MKT_IMPULSADORAS_2026_11 ? imp.comprobantes ?? [] : [];
        const verTodos = todos.has(imp.id);
        const vistos = verTodos ? comprobantes : comprobantes.slice(0, COMPROBANTES_A_LA_VISTA);
        return (
          <section key={imp.id} className="rounded-lg border border-gray-200 bg-white p-4 space-y-3" data-testid={`impulsadora-${imp.nombre}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium text-gray-900">{imp.nombre}</div>
                {MKT_IMPULSADORAS_UNA_LINEA_2026_11 ? (
                  // n.º 90: UNA línea; si no cabe se corta la marca, nunca el monto.
                  // El 100 % ya se dijo arriba de la lista: solo se repite si es otro.
                  <div className="flex min-w-0 text-xs text-gray-500" data-linea-impulsadora>
                    {marca && <span className="min-w-0 truncate">{marca}</span>}
                    <span className="shrink-0 whitespace-pre">
                      {lineaDelMonto(marca, formatearMonto(imp.monto_mensual), pct)}
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-gray-500">
                    {[marca, `${formatearMonto(imp.monto_mensual)} al mes`, pct !== null ? `se cobra ${pct} %` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs whitespace-nowrap ${
                    faltan.length > 0 ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {chipDePendientes(faltan.length)}
                </span>
                {administra && (
                  <OverflowMenu
                    ariaLabel={`Más opciones de ${imp.nombre}`}
                    items={[
                      { label: "Editar", onClick: () => setFicha(imp) },
                      { label: "Desactivar", onClick: () => setDesactivando(imp), destructive: true },
                    ]}
                  />
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {plegados > 0 && (
                <button
                  type="button"
                  onClick={() => setDesplegadas((d) => new Set(d).add(imp.id))}
                  className="rounded-md bg-gray-100 px-2 py-2 text-left text-xs text-gray-600 active:bg-gray-200"
                  data-testid="meses-plegados"
                >
                  <div className="font-medium">{plegados} meses pagados</div>
                  <div className="text-blue-600">Ver ›</div>
                </button>
              )}
              {estados.slice(plegados).map((e) =>
                tocaElMes && e.estado === "falta" ? (
                  // 30-nov-2026: tocar un mes pendiente registra el pago de ESE mes.
                  <button
                    key={e.mes}
                    type="button"
                    onClick={() => setSubiendo({ imp, mes: e.mes })}
                    className={`rounded-md px-2 py-2 text-left text-xs active:opacity-70 ${CLASE_MES[e.estado]}`}
                    data-testid="mes-impulsadora"
                    data-estado={e.estado}
                    aria-label={`Registrar pago de ${etiquetaMes(`${e.mes}-01`).toLowerCase()}`}
                  >
                    <div className="font-medium">{etiquetaMes(`${e.mes}-01`)}</div>
                    <div>{ROTULO_MES[e.estado]} ›</div>
                  </button>
                ) : (
                  <div key={e.mes} className={`rounded-md px-2 py-2 text-xs ${CLASE_MES[e.estado]}`} data-testid="mes-impulsadora" data-estado={e.estado}>
                    <div className="font-medium">{etiquetaMes(`${e.mes}-01`)}</div>
                    <div>{e.rotulo}</div>
                  </div>
                ),
              )}
            </div>
            {comprobantes.length > 0 && (
              <div data-testid="comprobantes-impulsadora">
                <div className="mb-1 text-xs font-medium text-gray-500">Comprobantes de pago</div>
                <ul className="divide-y divide-gray-100 rounded-md border border-gray-200">
                  {vistos.map((c) => (
                    <li key={c.facturaId}>
                      <button
                        type="button"
                        onClick={() => verComprobante(c)}
                        className="flex min-h-[44px] w-full items-center justify-between gap-3 px-3 text-left text-sm active:bg-gray-50"
                        data-testid="ver-comprobante"
                      >
                        <span className="min-w-0 truncate">
                          <span className="tabular-nums text-gray-900">{numeroComprobantePago(c.numero)}</span>
                          <span className="text-gray-500"> · {etiquetaPeriodoCorta({ desde: c.desde, hasta: c.hasta })}</span>
                        </span>
                        <span className="shrink-0 tabular-nums text-gray-900">
                          {formatearMonto(c.monto)} <span className="ml-1 text-blue-600">Ver ›</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {comprobantes.length > COMPROBANTES_A_LA_VISTA && (
                  <button
                    type="button"
                    onClick={() =>
                      setTodos((t) => {
                        const n = new Set(t);
                        if (verTodos) n.delete(imp.id);
                        else n.add(imp.id);
                        return n;
                      })
                    }
                    className="mt-1 min-h-[44px] text-sm text-blue-600"
                  >
                    {verTodos ? "Ver menos" : `Ver todos (${comprobantes.length})`}
                  </button>
                )}
              </div>
            )}
            {escribe && proximo && (
              <button type="button" onClick={() => setSubiendo({ imp, mes: proximo })} className={BOTON_SECUNDARIO}>
                {rotuloBotonDelMes(etiquetaMes(`${proximo}-01`).toLowerCase())}
              </button>
            )}
          </section>
        );
      })}

      {subiendo && (
        <RegistrarPagoModal
          impulsadora={subiendo.imp}
          mesInicial={`${subiendo.mes}-01`}
          onClose={() => setSubiendo(null)}
          onSaved={() => {
            setSubiendo(null);
            recargar();
          }}
        />
      )}
    </div>
    {modales}
    </>
  );
}

/**
 * n.º 90 · La parte de la línea que NUNCA se corta: « · $800.00 al mes», y el
 * porcentaje solo cuando no es el 100 % que ya dice la frase de arriba.
 */
export function lineaDelMonto(marca: string, monto: string, pct: number | null): string {
  const partes = [`${monto} al mes`];
  if (pct !== null && pct !== 100) partes.push(`se cobra ${pct} %`);
  return `${marca ? " · " : ""}${partes.join(" · ")}`;
}
