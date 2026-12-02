"use client";

import { CLASE_CXC_COL_NOMBRE, CLASE_CXC_COL_TOTAL } from "@/lib/ui/revision-110-cxc";
import type { ReactNode } from "react";
import type { Company } from "@/lib/companies";
import type { ConsolidatedClient } from "@/lib/types";
import ClientRow from "./ClientRow";
import EncabezadoOrdenable from "./EncabezadoOrdenable";
import { ACCESIBILIDAD_2026_11 } from "@/lib/ui/accesibilidad-2026-11";
import ContactPanel from "./ContactPanel";
import { AccordionContent } from "@/components/ui";
import { usePersistedState } from "@/lib/hooks/usePersistedState";
import type { SortKey } from "@/lib/cxc-orden";
import { seLeCobra } from "@/lib/cxc/cobrable";

interface Props {
  filtered: ConsolidatedClient[];
  roleCompanies: Company[];
  companyFilter: string;
  toggleSort: (key: SortKey) => void;
  sortArrow: (key: SortKey) => string;
  onCobrar: (client: ConsolidatedClient) => void;
  onOpenEstado: (client: ConsolidatedClient) => void;
  /** Códigos seleccionados para mandar a varios. */
  seleccion: Set<string>;
  onSeleccionar: (client: ConsolidatedClient) => void;
  onSeleccionarTodos: () => void;
  /** El aviso «no paga hace N d» de un cliente, o `null` si no toca mostrarlo. */
  avisoSinPagarDe: (client: ConsolidatedClient) => string | null;
  /** La marca «Le enviaste… hace N días» de un cliente, o `null`. */
  marcaEnvioDe: (client: ConsolidatedClient) => string | null;
  /**
   * 🔴 Lo que se despliega bajo la fila, cuando NO es el panel del grupo
   * (23-sep-2026). La cartera de Boston lo usa: el panel del grupo pide los
   * últimos pagos a la ruta del GRUPO y enlaza a una ficha que Boston no tiene.
   * Sin esto, `ContactPanel` como siempre.
   */
  renderDetalle?: (client: ConsolidatedClient, abierto: boolean) => ReactNode;
  /** Sin casillas de «mandar a varios» (Boston no tiene lote). Por defecto, con casillas. */
  sinSeleccion?: boolean;
  /**
   * n.º 19 (revisión 110): hay filtros puestos además de la búsqueda. La lista
   * vacía lo dice y ofrece quitarlos. Sin esto, «Sin resultados» como siempre.
   */
  onQuitarFiltros?: (() => void) | null;
  /** Debajo de «Sin resultados»: «Ver cliente ›» del directorio (2-dic-2026). */
  vacioExtra?: ReactNode;
}

// ─────────────────────────────────────────────────────────────────────────────
// 🩸 ACÁ VIVÍAN DOS MENÚS Y UNA LÍNEA DE TEXTO QUE SE FUERON (5-sep-2026)
//
//  · El menú "···" de cada fila (`OverflowMenu`) con sus 4 opciones y el menú de
//    CLIC DERECHO (`buildClientContextMenu` + `useContextMenu`). Decían lo
//    mismo en dos lugares, ninguno se veía sin tocar algo, y el clic derecho no
//    existe en el iPad. Las cuatro acciones viven ahora dentro de la hoja
//    «Cobrar», que se abre con un botón VISIBLE en cada fila.
//
//  · «N de M clientes · ordenados por …». El conteo se dice en el chip de Total
//    de la tira de arriba, y el orden lo dice la flecha del encabezado de la
//    columna que está ordenando. Eran dos formas de decir lo mismo, y la de
//    texto tapaba la primera fila.
//
// ⚠️ El comportamiento de orden y filtro NO cambió: sigue saliendo entero de
// `lib/cxc-orden`, que no se tocó.
//
// 🔴 ACÁ VIVIÓ TAMBIÉN UN SEGUNDO JUEGO DE FILTROS QUE NUNCA SE DIBUJABA
// (24-ago-2026): un segundo buscador, un botón «Filtros» y una tira de píldoras
// detrás de `!hideSearchAndRiskFilters`, con el único padre pasándole SIEMPRE
// `hideSearchAndRiskFilters`. El riesgo no era el peso: era arreglar el
// buscador EQUIVOCADO y jurar que la pantalla no cambia.
// ─────────────────────────────────────────────────────────────────────────────
export default function ClientTable({
  filtered,
  roleCompanies,
  companyFilter,
  toggleSort,
  sortArrow,
  onCobrar,
  onOpenEstado,
  seleccion,
  onSeleccionar,
  onSeleccionarTodos,
  avisoSinPagarDe,
  marcaEnvioDe,
  renderDetalle,
  sinSeleccion = false,
  onQuitarFiltros = null,
  vacioExtra = null,
}: Props) {
  const [expanded, setExpanded] = usePersistedState<string | null>("cxc", "expanded", null);

  // Saldo positivo (deuda) en la lista principal; saldo negativo (crédito a
  // favor) en su propia sección al pie, fuera de la lista de cobro.
  const positivos = filtered.filter((c) => c.total >= 0);
  const negativos = filtered.filter((c) => c.total < 0);

  const codigoDe = (c: ConsolidatedClient) =>
    Object.values(c.companies).find((x) => x?.codigo)?.codigo ?? c.nombre_normalized;

  // 🔴 «Seleccionar a todos» selecciona a todos LOS QUE SE COBRAN: mandar a
  // varios es cobrar, y al saldo a favor no se le cobra (`lib/cxc/cobrable.ts`).
  const cobrables = filtered.filter((c) => seLeCobra(c.total));
  const todosSeleccionados = cobrables.length > 0 && cobrables.every((c) => seleccion.has(codigoDe(c)));

  const renderClientRow = (client: ConsolidatedClient) => {
    const isExpanded = expanded === client.nombre_normalized;
    return (
      <div key={client.nombre_normalized}>
        <ClientRow
          client={client}
          isExpanded={isExpanded}
          onToggle={() => setExpanded(isExpanded ? null : client.nombre_normalized)}
          onCobrar={onCobrar}
          seleccionado={seleccion.has(codigoDe(client))}
          onSeleccionar={onSeleccionar}
          avisoSinPagar={avisoSinPagarDe(client)}
          sinSeleccion={sinSeleccion}
        />
        <AccordionContent open={isExpanded}>
          {renderDetalle ? renderDetalle(client, isExpanded) : (
            <ContactPanel
              client={client}
              companyFilter={companyFilter}
              roleCompanies={roleCompanies}
              onOpenEstado={onOpenEstado}
              onCobrar={onCobrar}
              marcaEnvio={marcaEnvioDe(client)}
            />
          )}
        </AccordionContent>
      </div>
    );
  };

  return (
    <>
      {/* Client table */}
      <div className="border border-gray-200 rounded-b-lg sm:rounded-t-none rounded-t-lg overflow-hidden">
        {/* Desktop header — hidden on mobile since mobile uses card layout */}
        {ACCESIBILIDAD_2026_11 ? (
          <EncabezadoOrdenable
            sinSeleccion={sinSeleccion}
            todosSeleccionados={todosSeleccionados}
            onSeleccionarTodos={onSeleccionarTodos}
            toggleSort={toggleSort}
            sortArrow={sortArrow}
          />
        ) : (
        <div className="hidden sm:grid grid-cols-12 gap-2 px-4 py-2.5 bg-gray-50 border-b border-gray-200 text-xs font-medium text-gray-500 uppercase tracking-wide select-none">
          <div className={`${CLASE_CXC_COL_NOMBRE} flex items-center gap-1.5`}>
            {!sinSeleccion && (
              <input
                type="checkbox"
                checked={todosSeleccionados}
                onChange={onSeleccionarTodos}
                aria-label="Seleccionar a todos los de la lista"
                className="shrink-0 h-4 w-4 rounded border-gray-300 accent-black cursor-pointer"
              />
            )}
            <span className="cursor-pointer hover:text-gray-900 transition" onClick={() => toggleSort("name")}>
              Cliente<span aria-hidden className="ml-1 inline-block w-2 text-xs leading-none">{sortArrow("name")}</span>
            </span>
          </div>
          <div className="col-span-2 text-right cursor-pointer hover:text-gray-900 transition" data-tooltip="0-90 días · clic para ordenar la lista sin filtrarla" onClick={() => toggleSort("current")}>
            0-90 d<span aria-hidden className="ml-1 inline-block w-2 text-xs leading-none">{sortArrow("current")}</span>
          </div>
          <div className="col-span-2 text-right cursor-pointer hover:text-gray-900 transition" data-tooltip="91-120 días · clic para ordenar la lista sin filtrarla" onClick={() => toggleSort("watch")}>
            91-120 d<span aria-hidden className="ml-1 inline-block w-2 text-xs leading-none">{sortArrow("watch")}</span>
          </div>
          <div className="col-span-2 text-right cursor-pointer hover:text-gray-900 transition font-semibold text-gray-600" data-tooltip="+120 días · clic para ordenar la lista sin filtrarla" onClick={() => toggleSort("overdue")}>
            +120 d<span aria-hidden className="ml-1 inline-block w-2 text-xs leading-none">{sortArrow("overdue")}</span>
          </div>
          <div className={`${CLASE_CXC_COL_TOTAL} text-right cursor-pointer hover:text-gray-900 transition`} data-tooltip="Saldo total · clic para ordenar la lista sin filtrarla" onClick={() => toggleSort("total")}>
            Total<span aria-hidden className="ml-1 inline-block w-2 text-xs leading-none">{sortArrow("total")}</span>
          </div>
        </div>
        )}

        {filtered.length === 0 && (
          <div className="px-4 py-12 text-center">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5" className="mx-auto mb-3">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            {/* Una sola línea: "prueba con otra búsqueda" no agrega nada a "Sin
                resultados" con el buscador lleno delante. */}
            <p className="text-sm text-gray-400">
              {onQuitarFiltros ? "Sin resultados con los filtros puestos" : "Sin resultados"}
            </p>
            {onQuitarFiltros && (
              <button
                type="button"
                onClick={onQuitarFiltros}
                className="mt-1 min-h-[44px] text-sm font-medium text-blue-600 hover:text-blue-800"
              >
                Quitar filtros
              </button>
            )}
          </div>
        )}
        {filtered.length === 0 && vacioExtra}

        {positivos.map((client) => renderClientRow(client))}
      </div>

      {/* Saldo a favor (crédito): fuera de la lista de cobro principal */}
      {negativos.length > 0 && (
        <div className="mt-6">
          <h3 className="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-2">
            Saldo a favor <span className="text-gray-400 font-normal normal-case">({negativos.length})</span>
          </h3>
          <div className="border border-blue-100 rounded-lg overflow-hidden">
            {negativos.map((client) => renderClientRow(client))}
          </div>
        </div>
      )}
    </>
  );
}
