"use client";

// ─────────────────────────────────────────────────────────────────────────────
// GUÍAS › ETIQUETAS POR ENVÍO (1-oct-2026).
//
// Daniel, 1-oct-2026: las etiquetas son POR ENVÍO = empresa + cliente +
// destino. Se elige el cliente (y la empresa, si tiene facturas en varias), se
// marcan VARIAS facturas —cada una con sus bultos y una NOTA opcional de 15
// letras, con las 3 notas MÁS USADAS a la mano— y se imprime AL FINAL, cuando
// el envío está completo. Al imprimir el envío queda CERRADO.
//
// 🔴 NUMERACIÓN CORRIDA: factura A 1–10, B 11–20, C 21–30, todas «de 30». Cada
// etiqueta lleva SU factura (y su nota). Los rangos se calculan
// (`rangosDelEnvio`), nunca se guardan.
//
// 🔴 LO IMPRESO NO SE CAMBIA: no hay «Corregir bultos». Si hay un error,
// «Anular envío» (todas sus etiquetas, firmado) y se hace de nuevo — solo si no
// salió en una guía; eso lo decide el SERVIDOR (409). Reimprimir sí: el envío
// completo o un bulto, copia idéntica.
//
// 🔴 EL MISMO SELECTOR DE CLIENTE (`ClientePicker`), la MISMA lista de facturas
// por día y la MISMA regla del destino de siempre que la pantalla de antes.
//
// 🔴 EL INTERRUPTOR: `ETIQUETAS_POR_ENVIO` en `false` devuelve «Una a la vez»
// (`EtiquetasView.tsx`), que no se tocó.
// ─────────────────────────────────────────────────────────────────────────────

import { useReleerAlVolver } from "@/lib/hooks/useReleerAlVolver";
import { BULTOS_EN_EL_PEDIDO, notaBultosDelPedido } from "@/lib/ui/revision-110-61";
import { BUSCADOR_IZQUIERDA_LLENA_2026_11 } from "@/lib/ui/revision-110-2026-11";
import { ThOrden, useOrdenTabla } from "@/components/ui/OrdenTabla";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePublicarAltoBarraFija } from "@/lib/navegacion/useBarraFijaAbajo";
import { ATRIBUTO_BARRA_FIJA } from "@/lib/navegacion/barra-celular";
import ClientePicker from "@/components/ClientePicker";
import OverflowMenu from "@/components/ui/OverflowMenu";
import AgregarAGuia from "./AgregarAGuia";
import { AGREGAR_ETIQUETAS_A_GUIA_2026_11 } from "@/lib/ui/agregar-a-guia-2026-11";
import { ModalOverlay, Toast } from "@/components/ui";
import { CODIGOS_RETIRADOS_DE_GUIAS } from "@/lib/guias/american-classics";
import { facturaParaMostrar } from "@/lib/guias/numero-factura";
import {
  DIAS_CON_FACTURA_VISIBLES,
  DIAS_POR_VER_MAS,
  agruparPorDia,
  alternarDia,
  diaAbierto,
  fechaDeLaFactura,
  separarRecientes,
  resumenDelDia,
  tituloDelDia,
  type FacturaDelCliente as Factura,
} from "@/lib/guias/atajos-facturas";
import LineaDeFrescura from "@/components/shared/LineaDeFrescura";
import {
  botonesDeDestino,
  destinoParaAutollenar,
  type DefinidosPorCliente,
} from "@/lib/guias/destinos-clientes";
import {
  AYUDA_FORMATO,
  etiquetaDeLaFactura,
  facturasParaEtiquetar,
  rotuloEstado,
  rotuloGuia,
  textoEscondidasPorEtiqueta,
  textoEscondidasPorGuia,
  textoImprimir,
  validarCajas,
  type EtiquetaFila,
  type FormatoEtiquetas,
} from "@/lib/guias/etiquetas";
import {
  MAX_NOTA,
  agruparEnEnvios,
  facturaDelBulto,
  facturasAtenuadas,
  filtrarEnvios,
  moverEnElEnvio,
  normalizarNota,
  notasMasUsadas,
  idsSinPedidoLeido,
  rangosDelEnvio,
  textoRango,
  type Envio,
} from "@/lib/guias/etiquetas-por-envio";
import { abrirPdfEnPestana } from "@/lib/guias/pdf-en-pestana";
import { ETIQUETAS_2026_10, ETIQUETAS_BUSCADOR_UNICO_2026_11, ETIQUETAS_BUSCA_PARA_ETIQUETAR_2026_11, ETIQUETAS_FACTURAS_LISTA_2026_11, ETIQUETAS_TRASLADO_2026_10 } from "@/lib/guias/guias-2026-10";
import ResultadosDocumento, { type DocumentoHallado } from "./ResultadosDocumento";
import HallazgosParaEtiquetar from "./HallazgosParaEtiquetar";
import { TEXTO_TRASLADO } from "@/lib/guias/atajos-facturas";
import { B2B_EMPRESA_KEYS, mapEmpresaName } from "@/lib/empresa-mapping";
import { hoyPanama } from "@/lib/fecha-panama";
import {
  BOTON_BLANCO,
  BOTON_NEGRO,
  CHIP,
  ElegirPapel,
  Opcion,
  Paso,
  claveFactura,
  fechaCorta,
  fmtMonto,
  useFormatoEtiquetas,
} from "./etiquetas-ui";
import { Aviso } from "@/components/ui/Aviso";
import { BULTOS_AL_ETIQUETAR_2026_12 } from "@/lib/ui/bultos-al-etiquetar-2026-12";
import { bultosDeLaLista, bultosParaElCampo, conBultosDelRespaldo, llenarUnaVez, type BultosDelPedido } from "@/lib/guias/bultos-del-respaldo";
import { EnLaBarra, useHayBarraCelular } from "@/components/celular/BarraDeControles";
import { GUIAS_LISTA_APPLE_2026_10, resumenDeEnvios } from "@/lib/guias/lista-apple-2026-10";
import { diaPanama } from "@/lib/guias/pendientes-aviso";
import { CampoBuscar } from "@/components/BuscadorDeLista";
import { ETIQUETAS_FILA_LIMPIA } from "@/lib/ui/revision-110-despachos";
import { useAtrasCierra } from "@/lib/hooks/useAtrasCierra";
import { cabe, PANEL_CABE } from "@/lib/ui/modal-cabe-2026-11";

/**
 * 🔴 EL PDF DEL ENVÍO, en pestaña nueva (la MISMA puerta que la pantalla de
 * antes: `abrirPdfEnPestana`, jsPDF por `import()`). `solo` = reimprimir un
 * bulto; sin él, el envío completo.
 */
function pdfDelEnvio(filas: readonly EtiquetaFila[], formato: FormatoEtiquetas, solo?: number | null) {
  return async () => {
    const { construirPdfEtiquetas, paginasDelEnvio } = await import("@/lib/guias/pdf-etiquetas");
    const doc = construirPdfEtiquetas(paginasDelEnvio(filas, solo), formato);
    const primera = String(filas[0]?.secuencial ?? "").replace(/[^\w.-]+/g, "");
    const papel = formato === "4x6" ? "-4x6" : "";
    const nombre = solo != null ? `Etiquetas-${primera}-bulto-${solo}${papel}.pdf` : `Etiquetas-${primera}${papel}.pdf`;
    return {
      url: doc.output("bloburl") as unknown as string,
      descargar: () => doc.save(nombre),
      archivo: new File([doc.output("blob")], nombre, { type: "application/pdf" }),
    };
  };
}

type ColEnvio = "facturas" | "cliente" | "destino" | "bultos" | "estado" | "fecha";
/** 25-nov-2026: el buscador de la lista también trae la factura para etiquetar. */
const BUSCA_PARA_ETIQUETAR = ETIQUETAS_BUSCA_PARA_ETIQUETAR_2026_11;

const COLS_ENVIO: readonly (readonly [ColEnvio, string])[] = [
  ["facturas", "Facturas"], ["cliente", "Cliente"], ["destino", "Destino"], ["bultos", "Bultos"], ["estado", "Estado"], ["fecha", "Fecha"],
];

export default function EtiquetasPorEnvio() {
  const [etiquetas, setEtiquetas] = useState<EtiquetaFila[]>([]);
  const [cargando, setCargando] = useState(true);
  const [sinTabla, setSinTabla] = useState(false);
  const [errorLista, setErrorLista] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<"pendientes" | "todas">("pendientes");
  const [buscar, setBuscar] = useState("");
  const [panel, setPanel] = useState(false);
  /** 25-nov-2026: lo que se tocó en el buscador de la lista (factura o cliente). */
  const [inicial, setInicial] = useState<{ doc?: DocumentoHallado; cliente?: { nombre: string; codigo: string } } | null>(null);
  // «Nuevo envío» suma una entrada: el gesto de volver lo cierra (`useAtrasCierra`).
  const volverDelPanel = useAtrasCierra(panel, () => setPanel(false));
  const [reimprimiendo, setReimprimiendo] = useState<Envio | null>(null);
  const [anulando, setAnulando] = useState<Envio | null>(null);
  /** 🔴 30-nov-2026: envíos sin guía marcados para «Agregar a GT-n» (`AGREGAR_ETIQUETAS_A_GUIA_2026_11`). */
  const [marcados, setMarcados] = useState<ReadonlySet<string>>(new Set());
  const alternarMarcado = (envioId: string) =>
    setMarcados((m) => { const n = new Set(m); if (n.has(envioId)) n.delete(envioId); else n.add(envioId); return n; });

  // `fondo` = al volver a la ventana: sin «Cargando…» y, si falla, se queda lo que hay.
  const cargar = useCallback(async (fondo = false) => {
    if (!fondo) setCargando(true);
    if (!fondo) setErrorLista(null);
    try {
      const r = await fetch("/api/guias/etiquetas", { cache: "no-store" });
      const d = (await r.json()) as { etiquetas?: EtiquetaFila[]; sinTabla?: boolean; error?: string };
      if (!r.ok) throw new Error(d.error || "no ok");
      setEtiquetas(Array.isArray(d.etiquetas) ? d.etiquetas : []);
      setSinTabla(d.sinTabla === true);
    } catch {
      if (fondo) return;
      setEtiquetas([]);
      setErrorLista("No se pudieron cargar las etiquetas. Intenta de nuevo en unos segundos.");
    } finally {
      if (!fondo) setCargando(false);
    }
  }, []);

  useEffect(() => { void cargar(); }, [cargar]);
  // 🔴 Al volver a la ventana se relee la BASE (nunca Switch).
  useReleerAlVolver(() => void cargar(true));

  const envios = useMemo(() => agruparEnEnvios(etiquetas), [etiquetas]);
  const pendientes = envios.filter((v) => v.guia_numero === null).length;
  const visibles = useMemo(() => filtrarEnvios(envios, filtro, buscar), [envios, filtro, buscar]);
  // Computadora: cada encabezado ordena (6-oct-2026); abre en el orden de siempre, lo más reciente arriba.
  const orden = useOrdenTabla<ColEnvio>("guias-etiquetas", { columnas: COLS_ENVIO.map(([c]) => c), textos: ["facturas", "cliente", "destino", "estado"] });
  const ordenados = useMemo(() => orden.ordenar(visibles, (v, c) =>
    c === "facturas" ? v.filas[0]?.secuencial
      : c === "cliente" ? v.cliente_nombre
      : c === "destino" ? v.destino
      : c === "bultos" ? v.total
      : c === "estado" ? rotuloEstado(v)
      : v.creado_en), [orden, visibles]);
  // 🔴 GUIAS_LISTA_APPLE_2026_10 (4-oct-2026, propuesta): «4 envíos hoy · 1
  // pendiente de guía» arriba (los chips dejan de contar) y tarjetas en el celular.
  const apple = GUIAS_LISTA_APPLE_2026_10;
  const resumen = apple && envios.length > 0
    ? resumenDeEnvios(envios, hoyPanama(), (iso) => diaPanama(new Date(iso)))
    : null;
  const barra = useHayBarraCelular();
  /** La MISMA línea que «N guías hoy» de la lista de Guías. */
  const lineaResumen = resumen && (
    <p data-resumen-envios className="mr-auto text-sm font-medium text-gray-900">
      {resumen.hoy}
      {resumen.pendientes && <span className="text-amber-700"> · {resumen.pendientes}</span>}
    </p>
  );

  /** El «···» de un envío: el MISMO en la tabla y en la tarjeta del celular. */
  function menuDelEnvio(v: Envio) {
    const enGuia = v.guia_numero !== null;
    return [
      { label: "Reimprimir", onClick: () => setReimprimiendo(v) },
      {
        label: enGuia ? "Anular envío — bloqueado" : "Anular envío",
        onClick: () => setAnulando(v),
        destructive: true,
        disabled: enGuia,
      },
    ];
  }

  async function anular() {
    if (!anulando) return;
    const r = await fetch(`/api/guias/etiquetas/${anulando.filas[0].id}`, { method: "DELETE" });
    const d = (await r.json().catch(() => ({}))) as { error?: string };
    setAnulando(null);
    if (!r.ok) { setToast(d.error || "No se pudo anular"); return; }
    setToast("Envío anulado");
    await cargar();
  }

  return (
    <div className={apple && !panel ? `max-w-6xl mx-auto px-4 sm:px-6 ${barra ? "pb-6 pt-3" : "py-6"}` : "max-w-5xl mx-auto px-4 sm:px-6 py-6"}>
      {sinTabla && (
        <Aviso className="mb-4" ayuda="Guías sigue funcionando igual.">
          Etiquetas sin activar: falta correr la migración <span className="tabular-nums">20261207120000_guias_etiquetas</span>.
        </Aviso>
      )}
      {errorLista && (
        <Aviso className="mb-4">
          {errorLista}
        </Aviso>
      )}

      {panel ? (
        <PanelEnvio
          etiquetas={etiquetas}
          deshabilitado={sinTabla}
          onCerrar={() => volverDelPanel()}
          onListo={async (mensaje) => { setToast(mensaje); await cargar(); }}
          onRecargar={cargar}
          inicial={inicial}
          onVer={(secuencial) => volverDelPanel(() => { setFiltro("todas"); setBuscar(facturaParaMostrar(secuencial)); })}
        />
      ) : (
        <>
          {apple ? (
            <>
              {/* 🔴 5-oct-2026, Daniel: «poné Nuevo envío al nivel». La MISMA fila
                  que «Nueva guía» (GuiasList): mismo ancho, alto, estilo y texto;
                  en el celular, fijo abajo con la barra, igual que Nueva guía. */}
              {barra ? (
                <>
                  {lineaResumen && <div className="mb-3">{lineaResumen}</div>}
                  <EnLaBarra accion={sinTabla ? null : { rotulo: "Nuevo envío", onClick: () => { setInicial(null); setPanel(true); }, sobreLaBarra: true }} />
                </>
              ) : (
                <div className="flex items-center justify-end mb-6 flex-wrap gap-4">
                  {lineaResumen}
                  <button
                    type="button"
                    onClick={() => { setInicial(null); setPanel(true); }}
                    disabled={sinTabla}
                    className="text-sm bg-black text-white px-6 py-3 rounded-md font-medium hover:bg-gray-800 active:scale-[0.97] transition-all disabled:opacity-40"
                  >
                    Nuevo envío
                  </button>
                </div>
              )}
            </>
          ) : (
          <div className="flex items-center justify-end mb-4 flex-wrap gap-4">
            <button type="button" onClick={() => setPanel(true)} className={BOTON_NEGRO} disabled={sinTabla}>
              ＋ Nuevo envío
            </button>
          </div>
          )}

          <div className="mb-4 flex flex-wrap items-center gap-4">
            {ETIQUETAS_FILA_LIMPIA ? (
              // n.º 70: el buscador de la casa, con lupa, como el de Guías.
              <CampoBuscar
                envoltorio={BUSCADOR_IZQUIERDA_LLENA_2026_11 ? "flex-1 min-w-[150px]" : "flex-1 min-w-[150px] sm:max-w-sm"}
                value={buscar}
                onChange={(ev) => setBuscar(ev.target.value)}
                placeholder={BUSCA_PARA_ETIQUETAR ? "Factura o cliente para etiquetar" : "Buscar factura, cliente o destino"}
                aria-label={BUSCA_PARA_ETIQUETAR ? "Factura o cliente para etiquetar" : "Buscar factura, cliente o destino"}
              />
            ) : (
            <input
              type="text"
              value={buscar}
              onChange={(ev) => setBuscar(ev.target.value)}
              placeholder="Buscar factura, cliente o destino"
              aria-label="Buscar factura, cliente o destino"
              className="flex-1 min-w-[150px] max-w-sm border border-gray-200 rounded-lg px-3 text-base sm:text-sm outline-none focus:border-black transition min-h-[44px]"
            />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={filtro === "pendientes"}
                onClick={() => setFiltro("pendientes")}
                className={`${CHIP} ${filtro === "pendientes" ? "border-gray-900 bg-gray-900 font-medium text-white" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}
              >
                {apple ? "Pendientes de guía" : `Pendientes de guía · ${pendientes}`}
              </button>
              <button
                type="button"
                aria-pressed={filtro === "todas"}
                onClick={() => setFiltro("todas")}
                className={`${CHIP} ${filtro === "todas" ? "border-gray-900 bg-gray-900 font-medium text-white" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}
              >
                {apple ? "Todos" : `Todos · ${envios.length}`}
              </button>
            </div>
          </div>

          {BUSCA_PARA_ETIQUETAR && (
          <HallazgosParaEtiquetar
            consulta={buscar}
            etiquetas={etiquetas}
            onEtiquetar={(d) => { setInicial({ doc: d }); setPanel(true); }}
            onCliente={(c) => { setInicial({ cliente: { nombre: c.nombre, codigo: c.codigo } }); setPanel(true); }}
            onVer={(sec) => { setFiltro("todas"); setBuscar(facturaParaMostrar(sec)); }}
          />
          )}
          {BUSCA_PARA_ETIQUETAR && buscar.trim() && <p className="mb-2 text-sm font-semibold text-gray-900">Envíos ya etiquetados</p>}
          {BUSCA_PARA_ETIQUETAR && buscar.trim() && !cargando && visibles.length === 0 ? (
            <p className="text-sm text-gray-500">Ningún envío etiquetado coincide.</p>
          ) : (
          <>
          {AGREGAR_ETIQUETAS_A_GUIA_2026_11 && marcados.size > 0 && (() => {
            const elegidos = envios.filter((v) => marcados.has(v.envio_id) && v.guia_numero === null);
            return elegidos.length > 0 ? (
              <AgregarAGuia
                ids={elegidos.flatMap((v) => v.filas.map((f) => f.id))}
                envios={elegidos.length}
                onLimpiar={() => setMarcados(new Set())}
                onError={(m) => setToast(m)}
                onListo={async (m) => { setMarcados(new Set()); setToast(m); await cargar(); }}
              />
            ) : null;
          })()}
          <div className="overflow-x-auto border border-gray-200 rounded-lg">
            {apple && (
              <ul data-envios-tarjetas className="md:hidden divide-y divide-gray-100">
                {visibles.map((v) => {
                  const enGuia = v.guia_numero !== null;
                  const nota = v.filas.map((f) => f.nota).filter(Boolean).join(" · ");
                  return (
                    <li key={v.envio_id} data-envio={v.envio_id} className="flex items-start gap-2 py-2.5 pl-3 pr-1">
                      {AGREGAR_ETIQUETAS_A_GUIA_2026_11 && !enGuia && (
                        <input
                          type="checkbox"
                          checked={marcados.has(v.envio_id)}
                          onChange={() => alternarMarcado(v.envio_id)}
                          aria-label={`Marcar el envío de ${v.cliente_nombre}`}
                          className="mt-1 h-4 w-4 shrink-0 accent-black"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="min-w-0 truncate text-sm font-medium">{v.cliente_nombre}</span>
                          <span className="shrink-0 text-sm tabular-nums">{v.total} {v.total === 1 ? "bulto" : "bultos"}</span>
                        </div>
                        {ETIQUETAS_FILA_LIMPIA ? (
                          // n.º 70 (Daniel, 14-nov-2026): sin «Pendiente de guía» —el
                          // filtro ya lo dice—; destino · factura ENTERA en una línea.
                          // Si no cabe se corta el destino, nunca la factura. Lo que va
                          // adentro (la nota) queda en la computadora y al abrir el envío.
                          <>
                            <div data-linea-envio className="mt-0.5 flex min-w-0 text-xs text-gray-500">
                              {enGuia && <span className="shrink-0 whitespace-pre">{rotuloEstado(v)} · </span>}
                              {/* El destino cede primero (encoge 1000 veces más); las
                                  facturas, si son varias, bajan de línea entre comas. */}
                              {v.destino && <span className="min-w-0 truncate [flex-shrink:1000]">{v.destino}</span>}
                              <span className="min-w-0 tabular-nums">
                                {v.destino ? "\u00a0· " : ""}
                                {v.filas.map((f, i) => (
                                  <span key={f.id} className="whitespace-nowrap">{i > 0 ? ", " : ""}{f.secuencial}</span>
                                ))}
                              </span>
                            </div>
                          </>
                        ) : (
                        <div className="mt-0.5 truncate text-xs text-gray-500">
                          <span className={enGuia ? undefined : "text-amber-700"}>{rotuloEstado(v)}</span>
                          {" · "}
                          {[v.destino, v.filas.map((f) => f.secuencial).join(", "), nota].filter(Boolean).join(" · ")}
                        </div>
                        )}
                      </div>
                      <OverflowMenu items={menuDelEnvio(v)} />
                    </li>
                  );
                })}
              </ul>
            )}
            <table className={`w-full text-sm${apple ? " hidden md:table" : ""}`} style={{ minWidth: 720 }}>
              <thead>
                <tr className="border-b border-gray-200">
                  {COLS_ENVIO.map(([c, h]) => (
                    <ThOrden
                      key={c}
                      col={c}
                      api={orden}
                      derecha={c === "bultos"}
                      className={`px-3 py-2.5 text-[12px] uppercase tracking-[0.06em] text-gray-400 font-semibold whitespace-nowrap ${c === "bultos" ? "text-right" : "text-left"}`}
                    >
                      {h}
                    </ThOrden>
                  ))}
                  <th className="px-3 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {ordenados.map((v) => {
                  const enGuia = v.guia_numero !== null;
                  const { rangos } = rangosDelEnvio(v.filas);
                  return (
                    <tr key={v.envio_id} data-envio={v.envio_id} className="border-b border-gray-100 last:border-0 align-top hover:bg-gray-50/60">
                      <td className="px-3 py-2.5">
                        <div className="flex items-start gap-2">
                        {AGREGAR_ETIQUETAS_A_GUIA_2026_11 && !enGuia && (
                          <input
                            type="checkbox"
                            data-testid="marcar-envio"
                            checked={marcados.has(v.envio_id)}
                            onChange={() => alternarMarcado(v.envio_id)}
                            aria-label={`Marcar el envío de ${v.cliente_nombre}`}
                            className="mt-0.5 h-4 w-4 shrink-0 accent-black"
                          />
                        )}
                        <div>
                        {rangos.map((r) => (
                          <div key={r.fila.id} className="whitespace-nowrap">
                            <span className="tabular-nums">{r.fila.secuencial}</span>{" "}
                            <span className="text-gray-400 tabular-nums">· {textoRango(r)}</span>
                            {r.fila.nota && (
                              <span className="ml-2 rounded bg-gray-900 px-1.5 py-0.5 text-[12px] font-semibold text-white">{r.fila.nota}</span>
                            )}
                          </div>
                        ))}
                        </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium">{v.cliente_nombre}</div>
                        <div className="text-gray-500 whitespace-nowrap">{v.empresa}</div>
                      </td>
                      <td className="px-3 py-2.5">{v.destino}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{v.total}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[12px] ${
                            enGuia
                              ? "border-emerald-200 bg-emerald-50 font-medium text-emerald-800"
                              : "border-amber-200 bg-amber-50 text-amber-700"
                          }`}
                        >
                          {rotuloEstado(v)}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-gray-400 whitespace-nowrap">{fechaCorta(v.creado_en)}</td>
                      <td className="px-3 py-2.5 text-right">
                        <OverflowMenu items={menuDelEnvio(v)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!cargando && visibles.length === 0 && (
              <p className="px-4 py-7 text-center text-sm text-gray-400">
                {BUSCA_PARA_ETIQUETAR && buscar.trim()
                  ? "Ningún envío etiquetado coincide."
                  : filtro === "pendientes"
                  ? "Nada pendiente. Todo lo etiquetado ya salió en una guía."
                  : "Todavía no se ha etiquetado ningún envío."}
              </p>
            )}
            {cargando && <p className="px-4 py-7 text-center text-sm text-gray-400">Cargando…</p>}
          </div>
          </>
          )}
        </>
      )}

      {reimprimiendo && <ModalReimprimirEnvio envio={reimprimiendo} onCerrar={() => setReimprimiendo(null)} />}
      {anulando && (
        <ModalOverlay onBackdropClick={() => setAnulando(null)}>
          <div className={`relative w-full max-w-sm rounded-t-2xl border border-gray-200 bg-white p-6 sm:rounded-lg ${cabe(PANEL_CABE, "")}`}>
            <h3 className="mb-1 text-base font-semibold">Anular el envío</h3>
            <p className="mb-1 text-sm text-gray-600">
              Se anulan las {anulando.total} etiquetas de {anulando.filas.length === 1 ? "la factura" : "las facturas"}{" "}
              {anulando.filas.map((f) => f.secuencial).join(", ")}. Después se pueden volver a etiquetar.
            </p>
            <p className="mb-4 text-xs text-gray-400">Queda guardado como historial: nada se borra de verdad.</p>
            <div className="flex gap-3">
              <button type="button" onClick={() => void anular()} className={`${BOTON_NEGRO} flex-1 bg-red-600 hover:bg-red-700`}>
                Anular envío
              </button>
              <button type="button" onClick={() => setAnulando(null)} className={`${BOTON_BLANCO} flex-1`}>
                Cancelar
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}
      <Toast message={toast} />
    </div>
  );
}

// ─── El panel: armar el envío y, al final, imprimir ──────────────────────────

/** Una factura marcada en el envío, con lo que se le escribió. */
interface Marcada {
  clave: string;
  bultos: string;
  nota: string;
}

interface PanelProps {
  etiquetas: readonly EtiquetaFila[];
  deshabilitado: boolean;
  onCerrar: () => void;
  onListo: (mensaje: string) => Promise<void> | void;
  onRecargar: () => Promise<void> | void;
  /** Ver en la lista el envío de una factura ya etiquetada (buscador único). */
  onVer?: (secuencial: string) => void;
  /** 25-nov-2026: abre con esa factura (o ese cliente) ya puesto, desde el buscador de la lista. */
  inicial?: { doc?: DocumentoHallado; cliente?: { nombre: string; codigo: string } } | null;
}

/** Lo que contesta `facturas-cliente?factura=`: una por empresa. */
interface FacturaHallada {
  empresa_key: string;
  empresa: string;
  secuencial: string;
  fecha: string;
  cliente_codigo: string;
  cliente_nombre: string;
}

/**
 * Pide al panel de Switch el pedido de esas facturas (UN login) y lo anota en
 * `hallados`. Solo se recuerda lo que se pudo leer: un error o el tope se
 * vuelven a intentar. Nunca lanza.
 */
async function pedirPedidos(
  hallados: Map<string, string | null>,
  empresa: string,
  ids: readonly number[],
  bultos: Map<string, BultosDelPedido>,
): Promise<void> {
  if (ids.length === 0) return;
  try {
    const r = await fetch(`/api/guias/etiquetas/pedido?empresa=${encodeURIComponent(empresa)}&ids=${ids.join(",")}`, { cache: "no-store" });
    if (!r.ok) return;
    const d = (await r.json().catch(() => null)) as { pedidos?: Record<string, string | null>; bultos?: Record<string, BultosDelPedido>; motivo?: string } | null;
    if (!d?.pedidos) return;
    // 30-nov-2026: con el pedido llegan sus bultos (la factura recién hecha).
    for (const [id, b] of Object.entries(d.bultos ?? {})) bultos.set(`${empresa}|${id}`, b);
    if (!d.motivo) for (const id of ids) hallados.set(`${empresa}|${id}`, d.pedidos[String(id)] ?? null);
    else for (const [id, p] of Object.entries(d.pedidos)) if (p) hallados.set(`${empresa}|${id}`, p);
  } catch { /* sin conexión: el campo queda para escribirlo */ }
}

function PanelEnvio({ etiquetas, deshabilitado, onCerrar, onListo, onRecargar, onVer, inicial }: PanelProps) {
  const [cliente, setCliente] = useState<{ nombre: string; codigo: string } | null>(null);
  const [facturas, setFacturas] = useState<Factura[] | null>(null);
  const [cargando, setCargando] = useState(false);
  const [sinLista, setSinLista] = useState(false);
  const [actualizando, setActualizando] = useState(false);
  /** Hasta qué hora llegó la lista de facturas, para la línea de frescura. */
  const [hasta, setHasta] = useState<string | null>(null);
  const [diasVisibles, setDiasVisibles] = useState(DIAS_CON_FACTURA_VISIBLES);
  const [diasAlternados, setDiasAlternados] = useState<ReadonlySet<string>>(new Set());
  const [verViejas, setVerViejas] = useState(false);
  const [empresaKey, setEmpresaKey] = useState<string | null>(null);
  // 🔴 EN EL ORDEN EN QUE SE MARCAN: ése es el orden de la numeración corrida.
  const [marcadas, setMarcadas] = useState<Marcada[]>([]);
  const [destino, setDestino] = useState("");
  const [destinoTocado, setDestinoTocado] = useState(false);
  const [buscandoPedido, setBuscandoPedido] = useState(false);
  /** Sube cuando Switch contesta un pedido: vuelve a dibujar el de cada factura. */
  const [, setPedidosVistos] = useState(0);
  /** Lo que Switch ya contestó, por `empresa|switch_factura_id` (null = sin pedido). */
  const pedidosHallados = useRef(new Map<string, string | null>());
  /** Los bultos del pedido que trajo el respaldo, por `empresa|switch_factura_id`. */
  const bultosHallados = useRef(new Map<string, BultosDelPedido>());
  const facturasRef = useRef<Factura[] | null>(null);
  facturasRef.current = facturas;
  /** Las facturas cuyo campo «Bultos» ya se llenó solo: se llenan UNA vez. */
  const yaLlenadas = useRef(new Set<string>());
  /** Lecturas del pedido en el panel que siguen en camino («Buscando bultos del pedido…»). */
  const [pidiendo, setPidiendo] = useState(0);
  const pedir = useCallback(async (empresa: string, ids: readonly number[]) => {
    if (ids.length === 0) return;
    setPidiendo((n) => n + 1);
    try { await pedirPedidos(pedidosHallados.current, empresa, ids, bultosHallados.current); }
    finally { setPidiendo((n) => n - 1); }
  }, []);
  /**
   * Pone los bultos del pedido en el campo vacío de lo marcado (lo escrito no se
   * pisa): los del respaldo y —🔴 4-dic-2026— también los que YA traía la lista.
   */
  const aplicarBultos = useCallback(() => {
    if (!facturasRef.current) return;
    const r = conBultosDelRespaldo(facturasRef.current, bultosHallados.current);
    if (r.nuevas.size > 0) {
      facturasRef.current = r.facturas;
      setFacturas(r.facturas);
    }
    const nuevas = bultosDeLaLista(r.facturas);
    if (nuevas.size > 0) setMarcadas((m) => llenarUnaVez(m, nuevas, yaLlenadas.current));
  }, []);
  const cola = useRef<Promise<void>>(Promise.resolve());
  /** Toda lectura del panel va en fila: dos logins a la vez se botan uno al otro. */
  const enCola = useCallback((tarea: () => Promise<void>): Promise<void> => {
    cola.current = cola.current.then(tarea, tarea);
    return cola.current;
  }, []);
  const [guardando, setGuardando] = useState(false);
  const [formato, setFormato] = useFormatoEtiquetas();
  const [error, setError] = useState<string | null>(null);
  // 🔴 TRASLADO SIN FACTURA (2-oct-2026, `ETIQUETAS_TRASLADO_2026_10`): «Traslado»
  // es un chip más de la fila de EMPRESA (Daniel: «traslado sin factura es como si
  // fuese una empresa»). Va solo o con facturas (mismo camión); solo, la empresa
  // es opcional. El contenido va en la línea de la nota.
  // `traslado` = va en el envío; `verTraslado` = el chip «Traslado» está elegido
  // (se ven sus campos en vez de las facturas, que siguen marcadas).
  const [traslado, setTraslado] = useState(false);
  const [verTraslado, setVerTraslado] = useState(false);
  const [trasladoEmpresa, setTrasladoEmpresa] = useState<string | null>(null);
  const [contenido, setContenido] = useState("");
  const [trasladoBultos, setTrasladoBultos] = useState("");
  const barra = useRef<HTMLDivElement | null>(null);
  usePublicarAltoBarraFija(barra, ETIQUETAS_TRASLADO_2026_10);
  // 🔴 POR N.° DE FACTURA (12-nov-2026): se escribe la factura, el sistema
  // encuentra al cliente y la deja marcada. En dos empresas, se elige.
  const [numeroFactura, setNumeroFactura] = useState("");
  const [coincidencias, setCoincidencias] = useState<FacturaHallada[]>([]);
  const [buscandoNumero, setBuscandoNumero] = useState(false);
  const [preElegida, setPreElegida] = useState<string | null>(null);

  const [historicos, setHistoricos] = useState<Record<string, string[]>>({});
  const [definidos, setDefinidos] = useState<DefinidosPorCliente>({});
  useEffect(() => {
    fetch("/api/guias/frecuencias", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { destinos?: Record<string, string[]>; definidos?: DefinidosPorCliente } | null) => {
        if (!d) return;
        if (d.destinos) setHistoricos(d.destinos);
        if (d.definidos) setDefinidos(d.definidos);
      })
      .catch(() => { /* sin botones de destino; se escribe a mano */ });
  }, []);

  const cargarFacturas = useCallback(async (codigo: string, silencioso = false) => {
    if (!silencioso) setCargando(true);
    setSinLista(false);
    try {
      const r = await fetch(`/api/guias/facturas-cliente?codigo=${encodeURIComponent(codigo)}`, { cache: "no-store" });
      if (!r.ok) throw new Error("no ok");
      const d = (await r.json()) as { facturas?: Factura[]; hasta?: string | null };
      const lista = Array.isArray(d.facturas) ? d.facturas : [];
      // 🔴 EL PEDIDO LLEGA CON LA FACTURA (12-nov-2026): lo guardó el sync, así
      // que marcar la factura lo propone al instante. Lo que nadie leyó todavía
      // (una factura de hace minutos) se pide YA, en segundo plano, un login por
      // empresa — no al marcar.
      for (const f of lista) {
        if (f.pedidoLeido && f.switch_factura_id != null) pedidosHallados.current.set(`${f.empresa_key}|${f.switch_factura_id}`, f.pedido ?? null);
      }
      const sinLeer = [...idsSinPedidoLeido(lista)];
      if (sinLeer.length > 0) {
        enCola(() => Promise.all(sinLeer.map(([emp, ids]) => pedir(emp, ids.filter((id) => !pedidosHallados.current.has(`${emp}|${id}`))))).then(() => undefined))
          .then(aplicarBultos);
      }
      // Lo que el respaldo ya trajo no se pierde al releer la lista.
      const conLoHallado = conBultosDelRespaldo(lista, bultosHallados.current).facturas;
      facturasRef.current = conLoHallado;
      setFacturas(conLoHallado);
      aplicarBultos();
      setHasta(d.hasta ?? null);
    } catch {
      if (!silencioso) { setFacturas(null); setSinLista(true); }
    } finally {
      if (!silencioso) setCargando(false);
    }
  }, [enCola, aplicarBultos, pedir]);

  useEffect(() => {
    if (cliente?.codigo) void cargarFacturas(cliente.codigo);
  }, [cliente?.codigo, cargarFacturas]);

  // 🔴 BUSCADOR ÚNICO (13-nov-2026): al abrir «Nuevo envío» se traen las
  // facturas de HOY en segundo plano —nada se bloquea— y al volver se relee la
  // lista del cliente elegido sin parpadeo. `ronda` vuelve a pedir el N.° de
  // pedido que Switch no contestó mientras corría la actualización («ocupado»).
  const [ronda, setRonda] = useState(0);
  const clienteActual = useRef<string | null>(null);
  clienteActual.current = cliente?.codigo || null;
  const actualizandoRef = useRef(false);
  const refrescar = useCallback(async (silencioso: boolean) => {
    if (actualizandoRef.current) return;
    actualizandoRef.current = true;
    setActualizando(true);
    try {
      // Al abrir (silencioso) con el freno de 10 min del servidor; el toque, en vivo.
      await fetch("/api/guias/facturas-hoy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ automatico: silencioso }),
      }).catch(() => {});
      if (clienteActual.current) await cargarFacturas(clienteActual.current, silencioso);
      setRonda((n) => n + 1);
    } finally {
      actualizandoRef.current = false;
      setActualizando(false);
    }
  }, [cargarFacturas]);
  useEffect(() => {
    if (ETIQUETAS_BUSCADOR_UNICO_2026_11) void refrescar(true);
  }, [refrescar]);

  async function actualizarAhora() {
    if (!cliente?.codigo) return;
    await refrescar(false);
  }

  // Lo ya etiquetado no se ofrece, y se DICE cuánto se escondió. 🔴 1-oct-2026:
  // tampoco lo que ya salió en una guía (la MISMA regla del chip «Ya salió en
  // GT-xxx» de Nueva guía), y también se dice.
  const { visibles, escondidas, yaSalieron } = facturasParaEtiquetar(facturas ?? [], etiquetas);

  // 🔴 EL ENVÍO ES DE UNA EMPRESA: si el cliente tiene facturas en varias, se
  // elige cuál; con una sola, ya viene elegida.
  // 🔴 BUSCADOR ÚNICO: lo ya etiquetado o ya en guía de los últimos días (y la
  // factura buscada) se VE atenuado en su día, nunca se marca.
  const atenuadas = ETIQUETAS_BUSCADOR_UNICO_2026_11 ? facturasAtenuadas(facturas ?? [], visibles, hoyPanama(), preElegida) : [];
  const esAtenuada = new Set(atenuadas);
  const empresas = useMemo(() => {
    const vistas = new Map<string, string>();
    for (const f of [...visibles, ...atenuadas]) if (!vistas.has(f.empresa_key)) vistas.set(f.empresa_key, f.empresa);
    return [...vistas.entries()].map(([key, nombre]) => ({ key, nombre }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibles, atenuadas.length]);
  const empresaElegida = empresas.length === 1 ? empresas[0].key : empresaKey;
  const deLaEmpresa = visibles.filter((f) => f.empresa_key === empresaElegida);
  const atenuadasDeLaEmpresa = atenuadas.filter((f) => f.empresa_key === empresaElegida);
  // 🔴 FACTURAS EN UNA LISTA (`ETIQUETAS_FACTURAS_LISTA_2026_11`): un solo
  // «día» sin encabezado con TODAS, la más reciente arriba; sin «Ver más días».
  const hoy = hoyPanama();
  // 🔴 Daniel 14-nov-2026: lo de más de 30 días empieza plegado en «Ver más (N)».
  const plana = separarRecientes(agruparPorDia([...deLaEmpresa, ...atenuadasDeLaEmpresa], Infinity).grupos.flatMap((g) => g.facturas), hoy);
  const viejasPlegadas = ETIQUETAS_FACTURAS_LISTA_2026_11 && !verViejas ? plana.viejas.length : 0;
  const { grupos, diasOcultos } = ETIQUETAS_FACTURAS_LISTA_2026_11
    ? { grupos: [{ dia: "", facturas: verViejas ? [...plana.recientes, ...plana.viejas] : plana.recientes }], diasOcultos: 0 }
    : agruparPorDia([...deLaEmpresa, ...atenuadasDeLaEmpresa], diasVisibles);
  // El pie cuenta solo lo de ESTA empresa que no se ve (antes contaba las de todas).
  const escondidasPie = ETIQUETAS_BUSCADOR_UNICO_2026_11
    ? (facturas ?? []).filter((f) => f.empresa_key === empresaElegida && !esAtenuada.has(f) && f.switch_factura_id != null && etiquetaDeLaFactura(etiquetas, f.empresa_key, f.switch_factura_id) !== null).length
    : escondidas;
  const yaSalieronPie = ETIQUETAS_BUSCADOR_UNICO_2026_11
    ? (facturas ?? []).filter((f) => f.empresa_key === empresaElegida && !esAtenuada.has(f) && !visibles.includes(f)).length - escondidasPie
    : yaSalieron;
  const diaMasReciente = grupos[0]?.dia ?? null;
  /** «Factura 3370 · 12 nov» con la lista plana; el número de Switch tal cual sin ella. */
  const numeroConFecha = (f: Factura) =>
    ETIQUETAS_FACTURAS_LISTA_2026_11 ? (
      <>
        Factura {facturaParaMostrar(f.secuencial)}
        <span className="text-gray-500">{` · ${fechaDeLaFactura(f.fecha, hoy)}`}</span>
      </>
    ) : f.secuencial;

  const porClave = new Map(deLaEmpresa.map((f) => [claveFactura(f), f]));
  const enElEnvio = marcadas.filter((m) => porClave.has(m.clave));
  const atajos = useMemo(() => notasMasUsadas(etiquetas), [etiquetas]);

  // 🔴 EL N.° DE PEDIDO ES EL DE CADA FACTURA (13-nov-2026): se ve, en solo
  // lectura, al lado de cada una y cada etiqueta imprime el suyo (lo pone el
  // SERVIDOR). No se escribe a mano (Daniel: «no tiene sentido»). Lo que no
  // vino con la lista se busca en el panel; lo ya buscado no se repite.
  const idsDelEnvio = enElEnvio
    .map((m) => (porClave.get(m.clave) as Factura).switch_factura_id)
    .filter((id): id is number => id != null);
  const llaveIds = `${empresaElegida ?? ""}|${idsDelEnvio.join(",")}`;
  useEffect(() => {
    if (!empresaElegida) return;
    const faltan = () => idsDelEnvio.filter((id) => !pedidosHallados.current.has(`${empresaElegida}|${id}`));
    if (faltan().length === 0) return;
    let vigente = true;
    // Respaldo: lo que no vino con la lista. Primero se espera lo que ya se está
    // pidiendo en segundo plano —dos logins seguidos se botan uno al otro—.
    const t = setTimeout(async () => {
      setBuscandoPedido(true);
      await enCola(() => pedir(empresaElegida, faltan()));
      aplicarBultos();
      if (vigente) { setBuscandoPedido(false); setPedidosVistos((n) => n + 1); }
    }, 700);
    return () => { vigente = false; clearTimeout(t); setBuscandoPedido(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [llaveIds, ronda]);
  /** El pedido que imprime esa factura (el de Switch), o `null`. */
  const pedidoDeLaFactura = (f: Factura): string | null =>
    f.switch_factura_id == null ? null : pedidosHallados.current.get(`${empresaElegida}|${f.switch_factura_id}`) ?? null;

  // La vista previa de los rangos: lo mismo que va a salir en el papel.
  const previa = useMemo(() => {
    const filas = enElEnvio.map((m, i) => ({
      id: i + 1,
      orden_en_envio: i + 1,
      cajas: validarCajas(m.bultos).ok ? Number(m.bultos) : 0,
      clave: m.clave,
      nota: normalizarNota(m.nota),
    }));
    // El traslado va AL FINAL del envío: factura A 1–10, traslado 11–13.
    if (traslado) {
      const n = filas.length + 1;
      const cajas = validarCajas(trasladoBultos).ok ? Number(trasladoBultos) : 0;
      filas.push({ id: n, orden_en_envio: n, cajas, clave: TEXTO_TRASLADO, nota: normalizarNota(contenido) });
    }
    return rangosDelEnvio(filas);
  }, [enElEnvio, traslado, trasladoBultos, contenido]);

  const botones = cliente?.codigo ? botonesDeDestino(cliente.codigo, historicos[cliente.codigo] ?? [], definidos) : [];

  function elegirCliente(nombre: string, codigo: string) {
    setPreElegida(null);
    // Con el traslado se acepta un cliente fuera del directorio («Ingresar manualmente»).
    const aMano = ETIQUETAS_TRASLADO_2026_10 && nombre.trim() !== "";
    setCliente(codigo || aMano ? { nombre: nombre.trim(), codigo } : null);
    setTraslado(false);
    setVerTraslado(false);
    setFacturas(null);
    setMarcadas([]);
    setEmpresaKey(null);
    setError(null);
    setDiasVisibles(DIAS_CON_FACTURA_VISIBLES);
    setDiasAlternados(new Set());
    setVerViejas(false);
    setDestinoTocado(false);
    setDestino(codigo ? (destinoParaAutollenar(codigo, historicos[codigo] ?? [], definidos) ?? "") : "");
  }

  async function buscarFactura() {
    const n = numeroFactura.trim();
    if (!n || buscandoNumero) return;
    setBuscandoNumero(true);
    setCoincidencias([]);
    setError(null);
    try {
      const r = await fetch(`/api/guias/facturas-cliente?factura=${encodeURIComponent(n)}`, { cache: "no-store" });
      const d = (await r.json().catch(() => null)) as { coincidencias?: FacturaHallada[]; error?: string } | null;
      if (!r.ok) { setError(d?.error ?? "No se pudo buscar la factura"); return; }
      const hs = d?.coincidencias ?? [];
      if (hs.length === 0) setError(`No se encontró la factura ${n} en el último año`);
      else if (hs.length === 1) elegirFacturaHallada(hs[0]);
      else setCoincidencias(hs);
    } catch {
      setError("Sin conexión. Revisa el internet y vuelve a intentar.");
    } finally {
      setBuscandoNumero(false);
    }
  }

  /** Elige el cliente de la factura y la deja marcada en su empresa. */
  function elegirFacturaHallada(h: FacturaHallada | DocumentoHallado) {
    // Buscador único: el pedido viene con la factura y se ve al instante.
    if ("pedidoLeido" in h && h.pedidoLeido && h.switch_factura_id != null) {
      pedidosHallados.current.set(`${h.empresa_key}|${h.switch_factura_id}`, h.pedido);
    }
    elegirCliente(h.cliente_nombre, h.cliente_codigo);
    // Mismo cliente: el efecto no vuelve a correr y la lista quedaría vacía.
    if (h.cliente_codigo === cliente?.codigo) void cargarFacturas(h.cliente_codigo);
    const clave = claveFactura(h);
    setEmpresaKey(h.empresa_key);
    // 🔴 13-nov-2026 (propuesta): los bultos del pedido Preparado vienen puestos.
    setMarcadas([{ clave, bultos: "pedidoBultos" in h ? bultosParaElCampo(h) : "", nota: "" }]);
    setPreElegida(clave);
    setCoincidencias([]);
    setNumeroFactura("");
  }

  // 25-nov-2026: llega desde el buscador de la lista con la factura ya elegida.
  const yaInicial = useRef(false);
  useEffect(() => {
    if (yaInicial.current || !inicial) return;
    yaInicial.current = true;
    if (inicial.doc) elegirFacturaHallada(inicial.doc);
    else if (inicial.cliente) elegirCliente(inicial.cliente.nombre, inicial.cliente.codigo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function elegirEmpresa(key: string) {
    // Volver a la MISMA empresa (desde «Traslado») no borra lo marcado.
    if (key !== empresaElegida) setMarcadas([]); // un envío es de UNA empresa: lo marcado de otra no viaja
    setEmpresaKey(key);
    setVerTraslado(false);
    setError(null);
  }

  /** El chip «Traslado»: lo agrega al envío SIN borrar las facturas marcadas. */
  function elegirTraslado() {
    setTraslado(true);
    setVerTraslado(true);
    setError(null);
  }

  function alternarFactura(clave: string) {
    setError(null);
    setMarcadas((m) => (m.some((x) => x.clave === clave) ? m.filter((x) => x.clave !== clave) : [...m, { clave, bultos: bultosParaElCampo(porClave.get(clave)), nota: "" }]));
  }

  /**
   * 🔴 EL ORDEN DE LOS BULTOS SE CAMBIA CON ↑ ↓ (1-oct-2026). El orden de la
   * lista ES el `orden_en_envio` que se guarda y la numeración que se imprime.
   */
  function mover(clave: string, paso: -1 | 1) {
    setError(null);
    setMarcadas((m) => {
      // Se mueve entre las del envío (las de la empresa elegida), no entre las ocultas.
      const delEnvio = m.filter((x) => porClave.has(x.clave));
      const otras = m.filter((x) => !porClave.has(x.clave));
      return [...moverEnElEnvio(delEnvio, delEnvio.findIndex((x) => x.clave === clave), paso), ...otras];
    });
  }

  function cambiar(clave: string, campo: "bultos" | "nota", valor: string) {
    setError(null);
    setMarcadas((m) => m.map((x) => (x.clave === clave ? { ...x, [campo]: valor } : x)));
  }

  /** Lo que falta para imprimir, o `null`. Las validaciones son SINCRÓNICAS a propósito. */
  function faltaAlgo(): string | null {
    if (!cliente) return "Selecciona el cliente";
    if (traslado) {
      const n = normalizarNota(contenido);
      if (!n.ok) return `Contenido: ${n.error}`;
      if (!n.valor) return "Escribe el contenido del traslado";
      const v = validarCajas(trasladoBultos);
      if (!v.ok) return `Traslado: ${v.error}`;
    }
    if (enElEnvio.length === 0 && !traslado) {
      return ETIQUETAS_TRASLADO_2026_10 ? "Marca una factura o agrega un traslado" : "Marca al menos una factura";
    }
    for (const m of enElEnvio) {
      const f = porClave.get(m.clave) as Factura;
      const v = validarCajas(m.bultos);
      if (!v.ok) return `${f.secuencial}: ${v.error}`;
      const n = normalizarNota(m.nota);
      if (!n.ok) return `${f.secuencial}: ${n.error}`;
      if (f.switch_factura_id == null) return `${f.secuencial} todavía no tiene su número interno. Toca «Actualizar».`;
    }
    if (!destino.trim()) return "Escribe el destino del envío";
    return null;
  }

  async function imprimirEnvio() {
    if (guardando) return;
    const falta = faltaAlgo();
    if (falta || !cliente) { setError(falta ?? "Selecciona el cliente"); return; }
    setGuardando(true);
    setError(null);
    const cuerpo = {
      // Solo traslado: la empresa es opcional (Daniel, 2-oct-2026) y vacía viaja "".
      // Con facturas, el traslado va con la empresa del envío.
      empresa_key: enElEnvio.length > 0 ? empresaElegida : (trasladoEmpresa ?? ""),
      cliente_codigo: cliente.codigo,
      cliente_nombre: cliente.nombre,
      destino: destino.trim(),
      facturas: [...enElEnvio.map((m) => {
        const f = porClave.get(m.clave) as Factura;
        return {
          switch_factura_id: f.switch_factura_id,
          secuencial: f.secuencial,
          fecha_factura: String(f.fecha ?? "").slice(0, 10),
          cajas: Number(m.bultos),
          nota: (normalizarNota(m.nota) as { ok: true; valor: string | null }).valor,
        };
      }),
      // 🔴 El traslado es UNA fila sin factura, AL FINAL: «Traslado», hoy y el contenido.
      ...(traslado ? [{
        switch_factura_id: null,
        secuencial: TEXTO_TRASLADO,
        fecha_factura: hoyPanama(),
        cajas: Number(trasladoBultos),
        nota: (normalizarNota(contenido) as { ok: true; valor: string | null }).valor,
      }] : [])],
    };
    // 🔴 LA PESTAÑA DEL PDF NACE DENTRO DEL CLIC, ANTES DEL POST (Safari bloquea
    // una ventana que nace después de un `await`). Si el servidor dice que no,
    // la pestaña vacía se cierra sola.
    let creadas: EtiquetaFila[] | null = null;
    let recibidos: string[] = [];
    try {
      const abierto = await abrirPdfEnPestana(async () => {
        const r = await fetch("/api/guias/etiquetas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cuerpo),
        });
        const d = (await r.json().catch(() => ({}))) as { etiquetas?: EtiquetaFila[]; error?: string; pedidosRecibidos?: string[] };
        if (!r.ok || !Array.isArray(d.etiquetas) || d.etiquetas.length === 0) {
          setError(d.error || "No se pudo guardar");
          // 🔴 409: otra persona etiquetó alguna de estas facturas. Se relee la
          // lista para que salga escondida y se DICE cuál fue.
          if (r.status === 409) void onRecargar();
          return null;
        }
        creadas = d.etiquetas;
        recibidos = d.pedidosRecibidos ?? [];
        return pdfDelEnvio(d.etiquetas, formato)();
      });
      const guardadas = creadas as EtiquetaFila[] | null;
      if (guardadas) {
        const total = guardadas.reduce((s, e) => s + e.cajas, 0);
        // 🔴 13-nov-2026: se DICE qué pedido quedó Recibido.
        const conPedido = recibidos.length > 0 ? ` · pedido ${recibidos.join(", ")} recibido` : "";
        await onListo(`Listo · ${total} etiquetas — ${abierto === "pestana" ? "se abrieron en otra pestaña" : "listas para imprimir"}${conPedido}`);
        onCerrar();
      }
    } catch {
      setError("Sin conexión. No se guardó nada — revisa el internet y vuelve a intentar.");
    } finally {
      setGuardando(false);
    }
  }

  // ── Las piezas, una sola vez: las dibujan las dos pantallas (la de hoy y la
  // ordenada de `ETIQUETAS_TRASLADO_2026_10`). ──
  const clientePicker = (
        <div className="max-w-sm">
          <ClientePicker
            id="etiquetas-cliente"
            value={cliente?.nombre ?? ""}
            codigo={cliente?.codigo ?? ""}
            codigosOcultos={CODIGOS_RETIRADOS_DE_GUIAS}
            permitirOtro={ETIQUETAS_TRASLADO_2026_10}
            onChange={elegirCliente}
            {...(ETIQUETAS_BUSCADOR_UNICO_2026_11 ? {
              placeholder: "Cliente, N.° de factura o de pedido",
              inputClassName: "w-full min-h-[44px] rounded-md border border-gray-200 px-3 text-base outline-none transition focus:border-black sm:text-sm",
              arriba: (consulta: string, cerrar: () => void) => (
                <ResultadosDocumento consulta={consulta} onElegir={(d) => { cerrar(); elegirFacturaHallada(d); }} />
              ),
            } : {})}
          />
          {!ETIQUETAS_BUSCADOR_UNICO_2026_11 && <><form
            className="mt-2 flex items-center gap-2"
            onSubmit={(e) => { e.preventDefault(); void buscarFactura(); }}
          >
            <input
              type="text"
              inputMode="numeric"
              value={numeroFactura}
              onChange={(e) => setNumeroFactura(e.target.value)}
              placeholder="o N.° de factura"
              aria-label="Buscar por número de factura"
              className="min-h-[44px] w-40 rounded-md border border-gray-300 px-3 text-base outline-none transition focus:border-black sm:text-sm"
            />
            <button type="submit" disabled={!numeroFactura.trim() || buscandoNumero} className={BOTON_BLANCO}>
              {buscandoNumero ? "Buscando…" : "Buscar factura"}
            </button>
          </form>
          {coincidencias.length > 1 && (
            <div className="mt-2" role="group" aria-label="La factura está en varias empresas">
              <p className="mb-1 text-xs text-gray-500">Esa factura está en {coincidencias.length} empresas. Selecciona cuál:</p>
              <div className="flex flex-wrap gap-1.5">
                {coincidencias.map((h) => (
                  <button
                    key={claveFactura(h)}
                    type="button"
                    onClick={() => elegirFacturaHallada(h)}
                    className={`${CHIP} border-gray-200 text-gray-700 hover:bg-gray-50`}
                  >
                    {h.empresa} · {facturaParaMostrar(h.secuencial)} · {h.cliente_nombre}
                  </button>
                ))}
              </div>
            </div>
          )}
          {preElegida && facturas && !porClave.has(preElegida) && (
            <p className="mt-2 text-xs text-amber-700">Esa factura ya está etiquetada o ya salió en una guía.</p>
          )}</>}
        </div>
  );
  const bloqueTraslado = cliente && traslado && (
          <div className="space-y-4" data-testid="traslado-form">
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-[180px] flex-1">
                <label htmlFor="traslado-contenido" className="mb-1 block text-xs text-gray-500">Contenido</label>
                <input
                  id="traslado-contenido"
                  type="text"
                  maxLength={MAX_NOTA}
                  value={contenido}
                  autoCapitalize="characters"
                  onChange={(e) => { setContenido(e.target.value.toUpperCase()); setError(null); }}
                  className="w-full max-w-[240px] rounded-md border border-gray-300 px-3 text-base uppercase sm:text-sm outline-none transition focus:border-black min-h-[44px]"
                />
              </div>
              <div>
                <label htmlFor="traslado-bultos" className="mb-1 block text-xs text-gray-500">Bultos</label>
                <input
                  id="traslado-bultos"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={trasladoBultos}
                  onChange={(e) => { setTrasladoBultos(e.target.value); setError(null); }}
                  className="w-[96px] rounded-md border border-gray-300 px-3 text-center tabular-nums text-lg font-semibold outline-none transition focus:border-black min-h-[44px]"
                />
              </div>
              {/* 🔴 Daniel, 2-oct-2026: la empresa del traslado es el caso raro —
                  un desplegable CHICO, opcional, que nace en «Ninguna» (el papel
                  dice FASHION GROUP arriba). Con facturas marcadas, el traslado
                  va con la empresa del envío y no se pregunta. */}
              {enElEnvio.length === 0 && (
                <select
                  aria-label="Empresa del traslado"
                  value={trasladoEmpresa ?? ""}
                  onChange={(e) => { setTrasladoEmpresa(e.target.value || null); setError(null); }}
                  className="min-h-[44px] rounded-md border border-gray-300 bg-white px-2 text-sm text-gray-700 outline-none transition focus:border-black"
                >
                  <option value="">Empresa: Ninguna</option>
                  {B2B_EMPRESA_KEYS.map((k) => (
                    <option key={k} value={k}>{`Empresa: ${mapEmpresaName(k)}`}</option>
                  ))}
                </select>
              )}
            </div>
          </div>
        );
  // Sin facturas que mostrar (Daniel, 2-oct-2026): la lista lo dice y «+ Traslado» sigue a la vista.
  const sinPendientes = ETIQUETAS_TRASLADO_2026_10 && cliente && !cargando && !sinLista &&
    (!cliente.codigo || (facturas !== null && visibles.length === 0));
  const bloqueFacturas = cliente && (ETIQUETAS_TRASLADO_2026_10 || !traslado) && (
          <div className={ETIQUETAS_TRASLADO_2026_10 ? "" : "mt-4"}>
            {/* 🔴 4-oct-2026: la línea de frescura de todo el sistema, arriba de
                las facturas del cliente (era el aviso «¿No aparece la factura
                de hoy?» con «Actualizar ahora» en azul, al pie). */}
            {cliente.codigo && !cargando && <div className="mb-2"><LineaDeFrescura actualizado={hasta} onActualizar={actualizarAhora} actualizando={actualizando} /></div>}
            {sinPendientes && <p className="text-sm text-gray-500">Sin facturas pendientes</p>}
            {cargando && <p className="text-sm text-gray-400">Buscando facturas…</p>}
            {!cargando && sinLista && (
              <p className="text-sm text-amber-700">No se pudieron cargar las facturas. Intenta de nuevo en unos segundos.</p>
            )}
            {!ETIQUETAS_TRASLADO_2026_10 && !cargando && facturas && facturas.length === 0 && (
              <p className="text-sm text-gray-500">Este cliente no tiene facturas registradas.</p>
            )}
            {!ETIQUETAS_TRASLADO_2026_10 && !cargando && facturas && facturas.length > 0 && visibles.length === 0 && (
              <p className="text-sm text-gray-500">
                {yaSalieron > 0
                  ? "Este cliente no tiene facturas por etiquetar."
                  : "Todas las facturas de este cliente ya están etiquetadas — míralas en la lista."}
              </p>
            )}

            {!ETIQUETAS_TRASLADO_2026_10 && !cargando && empresas.length > 1 && (
              <div className="mb-3">
                <div className="mb-1.5 text-xs uppercase tracking-[0.05em] text-gray-400">Empresa</div>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Empresa del envío">
                  {empresas.map((e) => (
                    <button
                      key={e.key}
                      type="button"
                      aria-pressed={empresaElegida === e.key}
                      onClick={() => elegirEmpresa(e.key)}
                      className={`${CHIP} ${empresaElegida === e.key ? "border-gray-900 bg-gray-900 font-medium text-white" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                    >
                      {e.nombre}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!cargando && deLaEmpresa.length + atenuadasDeLaEmpresa.length > 0 && (
              <div className="space-y-4">
                {grupos.map(({ dia, facturas: fs }) => {
                  const abierto = ETIQUETAS_FACTURAS_LISTA_2026_11 || diaAbierto(dia, diaMasReciente, diasAlternados);
                  return (
                    <div key={dia || "lista"}>
                      {!ETIQUETAS_FACTURAS_LISTA_2026_11 && <button
                        type="button"
                        data-dia={dia}
                        aria-expanded={abierto}
                        onClick={() => setDiasAlternados((a) => alternarDia(a, dia))}
                        className="mb-1 flex w-full min-h-[44px] items-center gap-2 text-left lg:[@media(pointer:fine)]:min-h-0 lg:[@media(pointer:fine)]:py-1"
                      >
                        <svg className={`h-2.5 w-2.5 shrink-0 text-gray-400 transition-transform ${abierto ? "rotate-90" : ""}`} fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                          <path d="M6 4l8 6-8 6V4z" />
                        </svg>
                        <span className="text-xs uppercase tracking-[0.05em] text-gray-400">{tituloDelDia(dia)}</span>
                        <span className="text-xs tabular-nums text-gray-400">{`· ${resumenDelDia(fs.length, 0, true)}`}</span>
                      </button>}
                      {abierto && (
                        <ul>
                          {fs.map((f) => {
                            const clave = claveFactura(f);
                            if (esAtenuada.has(f)) {
                              const et = f.switch_factura_id != null ? etiquetaDeLaFactura(etiquetas, f.empresa_key, f.switch_factura_id) : null;
                              return (
                                <li key={clave} data-atenuada={clave} className="flex min-h-[44px] flex-wrap items-center gap-3 border-t border-gray-100 py-1.5 text-sm text-gray-400 first:border-t-0">
                                  <input type="checkbox" disabled aria-label={`${f.secuencial} no se puede marcar`} className="h-4 w-4 shrink-0" />
                                  <span data-factura={f.secuencial} className="shrink-0 tabular-nums">{numeroConFecha(f)}</span>
                                  <span className="ml-auto text-xs">
                                    {et ? (
                                      <>
                                        Ya etiquetada el {fechaCorta(et.creado_en)}
                                        {onVer && (
                                          <>
                                            {" · "}
                                            <button type="button" onClick={() => onVer(f.secuencial)} className="text-gray-600 underline-offset-2 hover:text-black hover:underline">
                                              Ver
                                            </button>
                                          </>
                                        )}
                                      </>
                                    ) : (
                                      <>Ya está en la guía {f.yaSalioEn != null ? rotuloGuia(f.yaSalioEn) : ""}</>
                                    )}
                                  </span>
                                </li>
                              );
                            }
                            const m = marcadas.find((x) => x.clave === clave);
                            const rango = previa.rangos.find((r) => r.fila.clave === clave);
                            // 🔴 1-oct-2026: el NÚMERO DE ORDEN de la factura (1, 2, 3…), que es el orden de los bultos.
                            const orden = enElEnvio.findIndex((x) => x.clave === clave) + 1;
                            return (
                              <li key={clave} className="border-t border-gray-100 first:border-t-0">
                                <label className="flex min-h-[44px] cursor-pointer flex-wrap items-center gap-3 py-1.5 text-sm">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(m)}
                                    onChange={() => alternarFactura(clave)}
                                    className="h-4 w-4 shrink-0 accent-black"
                                  />
                                  {ETIQUETAS_2026_10 && orden > 0 && (
                                    <span
                                      data-orden={orden}
                                      aria-label={`Orden ${orden}`}
                                      className="inline-flex h-6 min-w-[24px] shrink-0 items-center justify-center rounded-full bg-gray-900 px-1.5 text-xs font-semibold tabular-nums text-white"
                                    >
                                      {orden}
                                    </span>
                                  )}
                                  <span data-factura={f.secuencial} className="shrink-0 tabular-nums">{numeroConFecha(f)}</span>
                                  {f.yaSalioPendiente && f.yaSalioEn != null && (
                                    <span data-guia-pendiente className="text-xs text-gray-500">En la guía {rotuloGuia(f.yaSalioEn)} · pendiente</span>
                                  )}
                                  {/* 🔴 BODEGA NO VE PLATA (7-oct-2026): `facturas-cliente`
                                      manda `total: null` a quien no puede ver precio. */}
                                  {f.total != null && (
                                    <span className="ml-auto shrink-0 tabular-nums text-gray-600">{fmtMonto(f.total)}</span>
                                  )}
                                </label>
                                {m && (
                                  <div className="mb-3 ml-7 flex flex-wrap items-start gap-3">
                                    <div>
                                      <label htmlFor={`envio-bultos-${clave}`} className="mb-1 block text-xs text-gray-500">Bultos</label>
                                      <input
                                        id={`envio-bultos-${clave}`}
                                        type="number"
                                        inputMode="numeric"
                                        min={1}
                                        value={m.bultos}
                                        onChange={(e) => cambiar(clave, "bultos", e.target.value)}
                                        className="w-[96px] rounded-md border border-gray-200 px-3 text-center tabular-nums text-lg font-semibold outline-none transition focus:border-black min-h-[44px]"
                                      />
                                      {rango && rango.hasta >= rango.desde && (
                                        <div className="mt-1 text-xs tabular-nums text-gray-500">Bultos {textoRango(rango)}</div>
                                      )}
                                      {/* 🔴 4-dic-2026: mientras se lee el pedido en Switch, el campo no queda mudo. */}
                                      {m.bultos === "" && f.pedidoBultos == null && f.switch_factura_id != null && (
                                        !pedidosHallados.current.has(`${f.empresa_key}|${f.switch_factura_id}`) ? (
                                          (pidiendo > 0 || buscandoPedido) && (
                                            <div data-buscando-bultos aria-live="polite" className="mt-1 max-w-[220px] text-xs text-gray-400">Buscando bultos del pedido…</div>
                                          )
                                        ) : pedidoDeLaFactura(f) ? (
                                          <div data-pedido-sin-bultos className="mt-1 max-w-[220px] text-xs text-gray-500">{BULTOS_AL_ETIQUETAR_2026_12 ? "El pedido no tiene bultos: escríbelos y quedan en el pedido" : "Bodega no anotó bultos en el pedido"}</div>
                                        ) : null
                                      )}
                                      {f.pedidoBultos != null && f.bultosDeEtiqueta ? (
                                        <div data-bultos-del-pedido className="mt-1 max-w-[220px] text-xs text-gray-500">
                                          Etiquetada · {f.pedidoBultos} {f.pedidoBultos === 1 ? "bulto" : "bultos"}
                                        </div>
                                      ) : f.pedidoBultos != null && BULTOS_EN_EL_PEDIDO && f.pedido ? (
                                        <div data-bultos-del-pedido className="mt-1 max-w-[220px] text-xs text-gray-500">
                                          {notaBultosDelPedido(f.pedido, f.pedidoBultos, f.pedidoFacturas ?? 1).nota}
                                        </div>
                                      ) : f.pedidoBultos != null && (
                                        <div data-bultos-del-pedido className="mt-1 max-w-[220px] text-xs text-gray-500">
                                          Preparado por {(f.pedidoPreparadoPor ?? "bodega").replace(/^./, (c) => c.toUpperCase())} · {f.pedidoBultos} {f.pedidoBultos === 1 ? "bulto" : "bultos"}
                                        </div>
                                      )}
                                    </div>
                                    <div className="min-w-[180px] flex-1">
                                      <label htmlFor={`envio-nota-${clave}`} className="mb-1 block text-xs text-gray-500">
                                        Nota <span className="text-gray-400">(opcional)</span>
                                      </label>
                                      <input
                                        id={`envio-nota-${clave}`}
                                        type="text"
                                        maxLength={MAX_NOTA}
                                        value={m.nota}
                                        autoCapitalize="characters"
                                        onChange={(e) => cambiar(clave, "nota", e.target.value.toUpperCase())}
                                        className="w-full max-w-[240px] rounded-md border border-gray-200 px-3 text-base uppercase sm:text-sm outline-none transition focus:border-black min-h-[44px]"
                                      />
                                      {atajos.length > 0 && (
                                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                                          {atajos.map((n) => (
                                            <button
                                              key={n}
                                              type="button"
                                              aria-pressed={m.nota === n}
                                              onClick={() => cambiar(clave, "nota", m.nota === n ? "" : n)}
                                              className={`inline-flex min-h-[44px] items-center rounded-md border px-2.5 text-xs transition md:[@media(pointer:fine)]:min-h-0 md:[@media(pointer:fine)]:py-1 ${
                                                m.nota === n
                                                  ? "border-gray-900 bg-gray-900 font-medium text-white"
                                                  : "border-gray-200 text-gray-500 hover:border-gray-300 hover:text-black"
                                              }`}
                                            >
                                              {n}
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })}
                {viejasPlegadas > 0 && (
                  <button
                    type="button"
                    data-ver-mas-viejas
                    onClick={() => setVerViejas(true)}
                    className="inline-flex min-h-[44px] items-center text-sm text-gray-500 transition hover:text-black md:[@media(pointer:fine)]:min-h-0"
                  >
                    {`Ver más (${viejasPlegadas})`}
                  </button>
                )}
                {diasOcultos > 0 && (
                  <button
                    type="button"
                    onClick={() => setDiasVisibles((v) => v + DIAS_POR_VER_MAS)}
                    className="inline-flex min-h-[44px] items-center text-xs text-gray-400 transition hover:text-black md:[@media(pointer:fine)]:min-h-0"
                  >
                    Ver más días
                  </button>
                )}
              </div>
            )}

            {!cargando && escondidasPie > 0 && (
              <p className="mt-2 text-xs text-gray-500">{textoEscondidasPorEtiqueta(escondidasPie)}</p>
            )}
            {!cargando && yaSalieronPie > 0 && (
              <p className="mt-1 text-xs text-gray-500">{textoEscondidasPorGuia(yaSalieronPie)}</p>
            )}

          </div>
        );
  // 🔴 14-nov-2026: en 135 envíos nadie cambió el destino que puso el sistema.
  // Autollenado se VE, no se escribe; «Cambiar» abre el campo de siempre.
  const campoDestino = destino && !destinoTocado ? (
    <div className="flex max-w-sm min-h-[44px] items-center justify-between gap-3">
      <span className="text-base font-medium sm:text-sm">{destino}</span>
      <button type="button" onClick={() => setDestinoTocado(true)} className="min-h-[44px] rounded-md px-2 text-sm text-gray-500 transition hover:text-black active:scale-[0.97]">
        Cambiar
      </button>
    </div>
  ) : (
    <>
        <input
          type="text"
          value={destino}
          onChange={(e) => { setDestino(e.target.value); setDestinoTocado(true); }}
          id="envio-destino"
          placeholder="A dónde va el envío"
          aria-label="Destino del envío"
          className="w-full max-w-sm rounded-md border border-gray-200 px-3 text-base sm:text-sm outline-none transition focus:border-black min-h-[44px]"
        />
        {botones.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-x-1.5 gap-y-1">
            {botones.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={destino === d}
                onClick={() => { setDestino(d); setDestinoTocado(true); }}
                className={`inline-flex min-h-[44px] items-center rounded-md border px-2.5 text-xs transition md:[@media(pointer:fine)]:min-h-0 md:[@media(pointer:fine)]:py-1 ${
                  destino === d
                    ? "border-gray-900 bg-gray-900 font-medium text-white"
                    : "border-gray-200 text-gray-500 hover:border-gray-300 hover:text-black"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        )}
        {!ETIQUETAS_TRASLADO_2026_10 && !destinoTocado && destino && (
          <p className="mt-1.5 text-xs text-gray-500">Se llenó solo con el destino de siempre de este cliente.</p>
        )}
    </>
  );
  const resumenEnvio = enElEnvio.length + (traslado ? 1 : 0) > 0 && (
          <ul data-testid="resumen-envio" className="mb-3 text-sm">
            {buscandoPedido && <li className="text-xs text-gray-400" aria-live="polite">Buscando pedido…</li>}
            {previa.rangos.map((r, i) => {
              const esElTraslado = traslado && r.fila.clave === TEXTO_TRASLADO;
              const f = (porClave.get(r.fila.clave) ?? { secuencial: TEXTO_TRASLADO }) as Factura;
              const nota = r.fila.nota;
              return (
                <li key={r.fila.clave} className="flex flex-wrap items-center gap-2 py-0.5">
                  {ETIQUETAS_2026_10 && esElTraslado && (
                    <span className="w-5 shrink-0 text-right text-xs font-semibold tabular-nums text-gray-500">{i + 1}</span>
                  )}
                  {ETIQUETAS_2026_10 && !esElTraslado && (
                    <>
                      <span className="w-5 shrink-0 text-right text-xs font-semibold tabular-nums text-gray-500">{i + 1}</span>
                      <button
                        type="button"
                        aria-label={`Subir ${f.secuencial}`}
                        disabled={i === 0}
                        onClick={() => mover(r.fila.clave, -1)}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-gray-200 text-gray-600 transition hover:text-black disabled:opacity-30 md:[@media(pointer:fine)]:min-h-[32px] md:[@media(pointer:fine)]:min-w-[32px]"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        aria-label={`Bajar ${f.secuencial}`}
                        disabled={i === enElEnvio.length - 1}
                        onClick={() => mover(r.fila.clave, 1)}
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-gray-200 text-gray-600 transition hover:text-black disabled:opacity-30 md:[@media(pointer:fine)]:min-h-[32px] md:[@media(pointer:fine)]:min-w-[32px]"
                      >
                        ↓
                      </button>
                    </>
                  )}
                  <span className="tabular-nums">{f.secuencial}</span>
                  {!esElTraslado && pedidoDeLaFactura(f) && (
                    <span className="tabular-nums text-xs text-gray-500">Pedido {pedidoDeLaFactura(f)}</span>
                  )}
                  <span className="tabular-nums text-gray-500">
                    {r.fila.cajas > 0 ? `bultos ${textoRango(r)} de ${previa.total}` : "faltan los bultos"}
                  </span>
                  {nota.ok && nota.valor && (
                    <span className="rounded bg-gray-900 px-1.5 py-0.5 text-[12px] font-semibold text-white">{nota.valor}</span>
                  )}
                </li>
              );
            })}
          </ul>
        );

  // 🔴 2-oct-2026 — «NUEVO ENVÍO» EN EL ORDEN DEL TRABAJO (Daniel: *«¿por qué
  // "Facturas | Traslado" está abajo del cliente? … mejóralo ya»*). Primero QUÉ
  // se manda (define el resto), después A QUIÉN (cliente y destino en una
  // fila), después el CONTENIDO según la opción, y abajo UNA acción fija.
  // Fuera: los pasos numerados con su ayuda, «Cancelar» (ya está «Volver a la
  // lista»), el texto del papel y «Se llenó solo…». Solo con el interruptor.
  if (ETIQUETAS_TRASLADO_2026_10) {
    return (
      <div className="pb-32 md:pb-0">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Nuevo envío</h2>
          <button type="button" onClick={onCerrar} className="text-sm text-gray-500 transition hover:text-black min-h-[44px]">
            Volver a la lista
          </button>
        </div>

        <section className="rounded-lg border border-gray-200 p-4" aria-label="Cliente y destino">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="etiquetas-cliente" className="mb-1 block text-xs text-gray-500">Cliente</label>
              {clientePicker}
            </div>
            <div>
              <label htmlFor="envio-destino" className="mb-1 block text-xs text-gray-500">Destino</label>
              {campoDestino}
            </div>
          </div>
        </section>

        {/* 🔴 Daniel, 2-oct-2026: «traslado sin factura es como si fuese una
            empresa». UNA fila de EMPRESA: las empresas del cliente y, al final,
            el chip «Traslado». Empresa → sus facturas; Traslado → contenido,
            bultos y la empresa opcional. Tocar «Traslado» con facturas marcadas
            lo AGREGA al mismo envío y no borra nada. */}
        {cliente && (
          <section className="mt-3 rounded-lg border border-gray-200 p-4" aria-label="Facturas">
            <div className="mb-3">
              <div className="mb-1.5 text-xs uppercase tracking-[0.05em] text-gray-400">Empresa</div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Empresa del envío">
                {!cargando && empresas.map((e) => {
                  const elegida = !verTraslado && empresaElegida === e.key;
                  return (
                    <button
                      key={e.key}
                      type="button"
                      aria-pressed={elegida}
                      onClick={() => elegirEmpresa(e.key)}
                      className={`${CHIP} ${elegida ? "border-gray-900 bg-gray-900 font-medium text-white" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                    >
                      {e.nombre}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={verTraslado}
                  onClick={elegirTraslado}
                  className={`${CHIP} ${verTraslado ? "border-gray-900 bg-gray-900 font-medium text-white" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                >
                  Traslado
                </button>
              </div>
            </div>
            {verTraslado ? (
              <div>
                {bloqueTraslado}
                <button
                  type="button"
                  onClick={() => { setTraslado(false); setVerTraslado(false); setError(null); }}
                  className="mt-2 min-h-[44px] text-sm text-gray-500 transition hover:text-black"
                >
                  Quitar traslado
                </button>
              </div>
            ) : bloqueFacturas}
          </section>
        )}

        {(traslado || enElEnvio.length > 0) && (
          <section className="mt-3 rounded-lg border border-gray-200 p-4" aria-label="Etiquetas">
            <ElegirPapel formato={formato} onElegir={setFormato} />
            {resumenEnvio}
          </section>
        )}

        {/* 🔴 UNA acción principal, fija abajo, con el resultado en vivo. */}
        <div
          ref={barra}
          {...{ [ATRIBUTO_BARRA_FIJA]: "" }}
          className="fixed inset-x-0 bottom-0 z-20 mt-6 border-t border-gray-200 bg-white px-4 pt-3 md:sticky md:px-0"
          style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
        >
          {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
          <div className="flex items-center gap-3">
            <p aria-live="polite" className="min-w-0 flex-1 text-sm text-gray-500">
              <span className="text-base font-semibold tabular-nums text-black">{previa.total}</span>{" "}
              {previa.total === 1 ? "bulto" : "bultos"}
            </p>
            <button
              type="button"
              onClick={() => void imprimirEnvio()}
              disabled={guardando || deshabilitado}
              className={BOTON_NEGRO}
            >
              {guardando ? "Generando…" : "Generar etiquetas"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Nuevo envío</h2>
        <button type="button" onClick={onCerrar} className="text-sm text-gray-500 transition hover:text-black min-h-[44px]">
          Volver a la lista
        </button>
      </div>

      {/* ── 1 · Cliente y facturas ── */}
      <div className="rounded-lg border border-gray-200 p-4">
        <Paso
          n={1}
          titulo="Cliente y facturas"
          ayuda="Marca las facturas que van juntas en este envío y escribe los bultos de cada una."
        />
        {clientePicker}

        {bloqueTraslado}
        {bloqueFacturas}
      </div>

      {/* ── 2 · Destino: UNO por envío ── */}
      <div className="mt-3 rounded-lg border border-gray-200 p-4">
        <Paso n={2} titulo="Destino" ayuda="Uno para todo el envío." />
        {campoDestino}
      </div>

      {/* ── 3 · Imprimir: al final, con el envío completo ── */}
      <div className="mt-3 rounded-lg border border-gray-200 p-4">
        <Paso n={3} titulo="Imprimir" ayuda={`${AYUDA_FORMATO[formato]} Al imprimir, el envío queda cerrado.`} />
        <ElegirPapel formato={formato} onElegir={setFormato} />
        {resumenEnvio}
        {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void imprimirEnvio()}
            disabled={guardando || deshabilitado || (traslado ? !cliente : enElEnvio.length === 0)}
            className={BOTON_NEGRO}
          >
            {guardando ? "Guardando…" : previa.total > 0 ? textoImprimir(previa.total, formato) : "Imprimir"}
          </button>
          <button type="button" onClick={onCerrar} className={BOTON_BLANCO}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

// ─── Reimprimir: el envío completo o un bulto (copia idéntica) ───────────────

function ModalReimprimirEnvio({ envio, onCerrar }: { envio: Envio; onCerrar: () => void }) {
  const [modo, setModo] = useState<"envio" | "uno">("envio");
  const [bulto, setBulto] = useState("1");
  const [formato, setFormato] = useFormatoEtiquetas();

  const n = Number(bulto);
  const valido = Number.isInteger(n) && n >= 1 && n <= envio.total;
  const deQuien = valido ? facturaDelBulto(envio.filas, n) : null;

  async function dale() {
    if (modo === "envio") await abrirPdfEnPestana(pdfDelEnvio(envio.filas, formato));
    else if (valido) await abrirPdfEnPestana(pdfDelEnvio(envio.filas, formato, n));
    onCerrar();
  }

  return (
    <ModalOverlay onBackdropClick={onCerrar}>
      <div className={`relative w-full max-w-sm rounded-t-2xl border border-gray-200 bg-white p-6 sm:rounded-lg ${cabe(PANEL_CABE, "")}`}>
        <h3 className="mb-1 text-base font-semibold">Reimprimir el envío</h3>
        <p className="mb-4 text-sm text-gray-600">
          {envio.cliente_nombre} · {envio.empresa} · {envio.destino} · {envio.total} bultos
          {envio.guia_numero !== null ? ` · en ${rotuloGuia(envio.guia_numero)}` : ""}
        </p>
        <Opcion
          elegida={modo === "envio"}
          onElegir={() => setModo("envio")}
          titulo="Envío completo"
          detalle={`Las ${envio.total} etiquetas, iguales a las impresas.`}
        />
        <Opcion
          elegida={modo === "uno"}
          onElegir={() => setModo("uno")}
          titulo="Un solo bulto"
          detalle={formato === "4x6" ? "Una sola etiqueta de 4×6." : "Una hoja, la etiqueta arriba a la izquierda y el resto en blanco."}
        >
          <div className="mt-2 flex items-center gap-2.5">
            <span className="text-sm text-gray-600">Bulto</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={envio.total}
              value={bulto}
              onChange={(e) => setBulto(e.target.value)}
              aria-label="Bulto"
              onClick={(e) => e.stopPropagation()}
              className="w-[86px] rounded-md border border-gray-200 px-2 text-center tabular-nums outline-none transition focus:border-black min-h-[44px]"
            />
            <span className="text-sm text-gray-600">de {envio.total}</span>
          </div>
          {deQuien && <p className="mt-1 text-xs text-gray-500">Es de la factura {deQuien.secuencial}.</p>}
        </Opcion>
        <div className="mt-3">
          <ElegirPapel formato={formato} onElegir={setFormato} />
          <p className="text-[12.5px] text-gray-600">{AYUDA_FORMATO[formato]}</p>
        </div>
        <div className="mt-4 flex gap-3">
          <button type="button" onClick={() => void dale()} disabled={modo === "uno" && !valido} className={`${BOTON_NEGRO} flex-1`}>
            Imprimir
          </button>
          <button type="button" onClick={onCerrar} className={`${BOTON_BLANCO} flex-1`}>Cancelar</button>
        </div>
      </div>
    </ModalOverlay>
  );
}
