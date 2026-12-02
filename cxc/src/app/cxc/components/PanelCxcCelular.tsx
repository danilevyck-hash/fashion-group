"use client";

// ─────────────────────────────────────────────────────────────────────────────
// CUENTAS POR COBRAR EN EL CELULAR — «LA LISTA ES LA CARTERA» (24-sep-2026).
//
// Un número, tres chips, un buscador y la lista. Dos renglones por cliente:
// el nombre y lo que urge; el monto EXACTO a la derecha; la rayita de color
// dice dónde está su plata. Tocar la fila abre la hoja «Cobrar» de siempre:
// cobrar son DOS toques.
//
// El porqué —y las mediciones de lo que reemplaza— viven en
// `lib/cxc/celular.ts`; las reglas puras (orden, «lo que urge», la rayita, la
// cartera por empresa), en `lib/cxc/lista-celular.ts`.
//
// 🔴 ACÁ NO SE SUMA NADA NUEVO. Los totales llegan de `roleClients` (los mismos
// `kpiClients` de la computadora) y las filas de `filtered` (la misma lista
// filtrada). Lo único que este archivo decide es el ORDEN de la lista, y lo
// decide con `ordenDelCelular`, que es `ordenParaRiskFilter` — la regla que ya
// rige las píldoras del escritorio desde el 27-jul-2026.
//
// 🔴 La pantalla de antes (`PanelCxcMobile`) NO se tocó: es lo que se dibuja
// con `CXC_CELULAR` en `false`, y conserva todos sus candados.
// ─────────────────────────────────────────────────────────────────────────────

import { ESTADO_CUENTA_EN_EL_CLIENTE_2026_11 } from "@/lib/ui/estado-cuenta-en-el-cliente-2026-11";
import { ACCESIBILIDAD_2026_11 } from "@/lib/ui/accesibilidad-2026-11";
import { ROTULO_TODAS } from "@/lib/ventas/rotulo-empresas";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { ConsolidatedClient } from "@/lib/types";
import type { Company } from "@/lib/companies";
import AvisoRechazosSwitch from "@/components/AvisoRechazosSwitch";
import { formatCompactCurrency } from "@/lib/ventas/format";
import { AGING, AGING_ORDER, type AgingKey } from "@/lib/cxc-aging";
import { MANTENER_PRESIONADO_2026_11 } from "@/lib/ui/mantener-presionado-2026-11";
import {
  guardarOrdenDeLaVisita,
  leerOrdenDeLaVisita,
  ordenAlTocarTitulo,
  ordenarClientes,
  type OrdenOverride,
  type RiskFilter,
  type SortKey,
} from "@/lib/cxc-orden";
import { OrdenarEnLaBarra } from "@/components/ui/OrdenTabla";
import { CXC_ORDENAR_JUNTO_AL_BUSCADOR_2026_11 as JUNTO } from "@/lib/ui/celular-optimizar-2026-11";
import { nombreDeCliente } from "@/lib/cxc/nombre-cliente";
import { seLeCobra } from "@/lib/cxc/cobrable";
import {
  chipCorto,
  loQueUrge,
  montoExacto,
  ordenDelCelular,
  subtituloCompacto,
  subtituloDeLaPortada,
  totalDeLaPortada,
  tramoDominante,
  urgeEnRojo,
} from "@/lib/cxc/lista-celular";
import type { ClaveDescarga } from "@/lib/cxc/descargas";
import type { FormatoDescarga } from "../hooks/useDescargasCartera";
import { ELEGIDA_BOSTON, HojaElegirEmpresa, HojaPorEmpresa, HojaMasOpciones } from "./HojasCxcCelular";
import { CXC_BOSTON_COMO_GRUPO_CELULAR, CXC_EMPRESA_BAJO_EL_TITULO } from "@/lib/ui/revision-110-cxc";
import LineaDeFrescura from "@/components/shared/LineaDeFrescura";
import SyncStatus from "@/components/shared/SyncStatus";
import { CXC_GRUPO_EMPRESA_KEYS, EMPRESA_KEY_TO_NAME } from "@/lib/empresa-mapping";
import { tituloCelular, usaBarraCelular } from "@/lib/navegacion/barra-controles-celular";
import { ChevronDown, MoreHorizontal } from "lucide-react";
import { CampoBuscar } from "@/components/BuscadorDeLista";
import { CLASE_TITULO_BARRA, IconoBarra, TextoQueCabe } from "@/components/celular/BarraDeControles";
import { CLASE_LINEA_TOTAL, CLASE_TOTAL_CELULAR, SegmentadoCelular } from "@/components/celular/CabeceraCompacta";
import { CXC_APPLE_2026_10, opcionesActualizarCxc, partirPorAtencion, saldoMas90 } from "@/lib/cxc/apple-2026-10";
import EstadosPorWhatsApp from "./EstadosPorWhatsApp";
import TarjetaPagosCliente from "./TarjetaPagosCliente";
import { codigoDeCliente } from "@/lib/cxc/descargas";
import { codigoDeClienteBoston } from "@/lib/cxc/boston-como-grupo";
import { TarjetaResumen, useMantenerPresionado } from "@/components/shared/GestosIphone";
import { SwipeableRow } from "@/components/ui";
import { GESTOS_IPHONE_2026_11 } from "@/lib/ui/gestos-iphone-2026-11";

const CLAVE_ORDEN_CELULAR = "fg_orden_cxc_celular";
/** Las mismas columnas de la computadora que tienen sentido en una lista: los tramos ya son los chips. */
const OPCIONES_ORDEN_CELULAR: readonly { col: SortKey; rotulo: string }[] = [
  { col: "total", rotulo: "Total" },
  { col: "sinPagar", rotulo: "Días sin pagar" },
  { col: "name", rotulo: "Cliente" },
];

/** El color de la rayita de la izquierda, por tramo dominante. */
const RAYA: Record<AgingKey, string> = {
  current: "bg-emerald-700",
  watch: "bg-amber-700",
  overdue: "bg-red-600",
};

export interface PanelCxcCelularProps {
  /** La lista YA filtrada por la pantalla (empresa · tramo · búsqueda · +90 d). */
  filtered: ConsolidatedClient[];
  /** El universo accesible con el filtro de empresa puesto: de acá salen los totales. */
  roleClients: ConsolidatedClient[];
  cxcCompanies: Company[];
  search: string;
  setSearch: (v: string) => void;
  riskFilter: RiskFilter;
  setRiskFilter: (v: RiskFilter) => void;
  companyFilter: string;
  setCompanyFilter: (v: string) => void;
  /** Abre la hoja «Cobrar» — la MISMA de la computadora. */
  onCobrar: (client: ConsolidatedClient) => void;
  /** Deslizar a la derecha: la hoja ya abierta en «Enviar estado de cuenta» (no envía). */
  onEnviarEstado?: (client: ConsolidatedClient) => void;
  /** Días desde el último pago real (`null` = nunca pagó). */
  diasSinPagarDe: (client: ConsolidatedClient) => number | null;
  canExport: boolean;
  onDescargar: (clave: ClaveDescarga, formato: FormatoDescarga) => void;
  empresaRestriction: string | null;
  onSyncedNow?: () => void;
  avisoMontos?: string | null;
  /** `null` = este rol no puede ver la cartera de Boston. */
  onBoston: (() => void) | null;
  /** `CXC_APPLE_2026_10` (4-oct-2026). Solo cuenta con la barra v3.3. */
  apple?: boolean;
  /**
   * n.º 13 (revisión 110): la MISMA pantalla sirve la cartera de Boston, con
   * sus datos (que llegan por su propia ruta: nada se suma con el grupo).
   */
  cartera?: "grupo" | "boston";
  /** En Boston: volver al grupo desde el título (con la empresa elegida). `null` = este rol solo ve Boston. */
  onGrupo?: ((empresa: string) => void) | null;
  /** En Boston: las empresas del grupo que ofrece el título para volver. */
  empresasDelGrupo?: Company[];
  /** Las empresas cuya frescura se dice. Por defecto, las 6 del grupo. */
  empresasFrescura?: readonly string[];
  /** Estados de cuenta por WhatsApp de la semana (admin y secretaria, solo el grupo). */
  whatsapp?: boolean;
  /** Debajo de «No hay clientes…»: «Ver cliente ›» del directorio (2-dic-2026). Solo el grupo. */
  vacioExtra?: ReactNode;
}

export default function PanelCxcCelular({
  filtered,
  roleClients,
  cxcCompanies,
  search,
  setSearch,
  riskFilter,
  setRiskFilter,
  companyFilter,
  setCompanyFilter,
  onCobrar,
  onEnviarEstado,
  diasSinPagarDe,
  canExport,
  onDescargar,
  empresaRestriction,
  onSyncedNow,
  avisoMontos,
  onBoston,
  apple: appleProp = CXC_APPLE_2026_10,
  cartera = "grupo",
  onGrupo = null,
  empresasDelGrupo = [],
  empresasFrescura = CXC_GRUPO_EMPRESA_KEYS,
  whatsapp = false,
  vacioExtra = null,
}: PanelCxcCelularProps) {
  const enBoston = cartera === "boston";
  // n.º 13: la cartera se elige en el título; Boston es una opción aparte al final.
  const titulo2026 = CXC_BOSTON_COMO_GRUPO_CELULAR;
  const puedeCambiarCartera = titulo2026 && (enBoston ? !!onGrupo : !!onBoston);
  const [hoja, setHoja] = useState<"empresa" | "porEmpresa" | "mas" | null>(null);
  // v3.2: la cabecera compacta (tres renglones) vive detrás de la barra nueva.
  const compacta = usaBarraCelular(true);
  const apple = compacta && appleProp;
  const puedeElegirEmpresa = (!enBoston && !empresaRestriction && cxcCompanies.length > 1) || puedeCambiarCartera;

  // Los totales de la tira: EXACTAMENTE los mismos que la computadora, sobre el
  // mismo universo (`roleClients` = `kpiClients`). Acá solo se suman.
  const totals = useMemo(() => {
    let total = 0, current = 0, watch = 0, overdue = 0;
    for (const c of roleClients) {
      total += c.total; current += c.current; watch += c.watch; overdue += c.overdue;
    }
    return { total, current, watch, overdue };
  }, [roleClients]);

  // 🔴 EL ORDEN DEL CELULAR: por plata. Sin chip, el que más debe arriba; con un
  // chip tocado, el que más debe EN ESE TRAMO. Una sola regla (`cxc-orden`).
  // 🔴 6-oct-2026: «Ordenar ▾» elige otro orden, ANCLADO al chip con el que
  // se eligió (como el encabezado de la computadora): tocar un chip vuelve a su
  // plata. Se recuerda solo durante la visita; una nueva abre por plata.
  const [ordenElegido, setOrdenElegido] = useState<OrdenOverride | null>(null);
  useEffect(() => { setOrdenElegido(leerOrdenDeLaVisita(CLAVE_ORDEN_CELULAR)); }, []);
  const orden = ordenElegido && ordenElegido.risk === riskFilter
    ? { key: ordenElegido.key, dir: ordenElegido.dir }
    : ordenDelCelular(riskFilter);
  const apiOrden = {
    orden: { col: orden.key, dir: orden.dir },
    tocar: (col: SortKey) => {
      const nuevo: OrdenOverride = { risk: riskFilter, ...ordenAlTocarTitulo(orden, col) };
      setOrdenElegido(nuevo);
      guardarOrdenDeLaVisita(CLAVE_ORDEN_CELULAR, nuevo);
    },
  };
  const lista = useMemo(
    () => ordenarClientes(filtered, { orden, diasSinPagar: diasSinPagarDe }),
    [filtered, orden.key, orden.dir, diasSinPagarDe], // `orden` se rehace en cada pintada: manda su clave
  );

  // Apple: «Clientes +90 días» arriba y «Otros clientes» debajo, sin repetir a
  // nadie. Solo mirando la cartera entera: un chip o una búsqueda ya acotan.
  const secciones = apple && riskFilter === "all" && search === "" ? partirPorAtencion(lista) : null;
  const mas90 = useMemo(() => roleClients.reduce((s, c) => s + (c.total > 0 ? saldoMas90(c) : 0), 0), [roleClients]);

  const empresaElegida = companyFilter === "all"
    ? null
    : cxcCompanies.find((c) => c.key === companyFilter)?.name ?? null;

  // 🔴 «Actualizado 4:00 pm ↻» (4-oct-2026): sale de la hoja «Más» y va bajo
  // el total, como en Comisiones. Con una empresa, esa; con «Todas», las 6 una
  // tras otra (N/6). El aviso de la empresa sin actualizar va aparte.
  const frescura = (
    <div data-frescura-cxc>
      <LineaDeFrescura
        forma="celular"
        tabla="estadocuenta"
        empresas={companyFilter === "all" ? empresasFrescura : [companyFilter]}
        opciones={opcionesActualizarCxc(companyFilter)}
        secuencial={companyFilter === "all"}
        onSuccess={() => onSyncedNow?.()}
      />
      <SyncStatus tabla="estadocuenta" empresasEsperadas={empresasFrescura} empresaLabels={EMPRESA_KEY_TO_NAME} />
    </div>
  );

  return (
    <div className="lg:hidden min-h-screen bg-fondo-celular pb-10">
      {compacta ? (
        <div data-cabecera-cxc-v32 className="px-4">
          {/* 1 · «Cuentas por cobrar ▾» (elige empresa) · Boston · 🔍 · «···» */}
          <div data-fila-del-avatar className="relative flex h-11 min-w-0 items-center gap-1">
            <button
              type="button"
              onClick={() => { if (puedeElegirEmpresa) setHoja("empresa"); }}
              disabled={!puedeElegirEmpresa}
              className={`flex min-h-[44px] min-w-0 flex-1 items-center gap-1 text-left active:opacity-60 disabled:opacity-100 ${CLASE_TITULO_BARRA}`}
            >
              <TextoQueCabe>Cuentas por cobrar</TextoQueCabe>
              {puedeElegirEmpresa && <ChevronDown className="h-5 w-5 shrink-0 text-gray-400" aria-hidden />}
            </button>
            {/* Sin nada que ofrecer no se dibuja el «···» (`diseno.md`). */}
            {(canExport || (onBoston && !titulo2026)) && (
            <IconoBarra etiqueta="Más opciones" onClick={() => setHoja("mas")}>
              <MoreHorizontal className="h-5 w-5" strokeWidth={2} aria-hidden />
            </IconoBarra>
            )}
          </div>
          {/* n.º 14 (revisión 110): qué cartera se está mirando, en gris bajo el título. */}
          {CXC_EMPRESA_BAJO_EL_TITULO && (
            <p data-empresa-bajo-titulo className="-mt-1 truncate text-[13px] text-gray-500">
              {enBoston ? "Confecciones Boston" : empresaElegida ?? "Todas las empresas"}
            </p>
          )}
          <AvisoRechazosSwitch texto={avisoMontos} />
          {/* 2 · el total a 36 px; tocarlo abre la cartera por empresa */}
          <button type="button" onClick={() => setHoja("porEmpresa")} className="block w-full pt-1 text-left active:opacity-60">
            <span className={CLASE_TOTAL_CELULAR}>{montoExacto(totalDeLaPortada(totals, riskFilter))}</span>
          </button>
          {apple ? (
            <span data-linea-cxc-apple className={CLASE_LINEA_TOTAL}>
              {riskFilter === "all"
                ? <span className={ACCESIBILIDAD_2026_11 ? "text-[15px] font-semibold text-red-700" : "text-red-600"}>{ACCESIBILIDAD_2026_11 ? "+90 días: " : "+90 días "}{montoExacto(mas90)}</span>
                : subtituloCompacto({ cuantos: lista.length, risk: riskFilter, unaEmpresa: empresaElegida })}
              {" · "}
              {enBoston ? (
                // Boston no se actualiza a mano (~20 min): la hora sola, como en la computadora.
                <LineaDeFrescura forma="celular" tabla="estadocuenta" empresas={empresasFrescura} />
              ) : (
              <LineaDeFrescura
                forma="celular"
                tabla="estadocuenta"
                empresas={CXC_GRUPO_EMPRESA_KEYS}
                opciones={opcionesActualizarCxc(companyFilter)}
                secuencial={companyFilter === "all"}
                onSuccess={() => onSyncedNow?.()}
              />
              )}
            </span>
          ) : (
          <span className={CLASE_LINEA_TOTAL}>
            {subtituloCompacto({ cuantos: lista.length, risk: riskFilter, unaEmpresa: empresaElegida })}
          </span>
          )}
          {/* 🔴 4-oct-2026: sin la barra Apple, la misma línea va bajo el total;
              con ella, el aviso de la empresa sin actualizar, aparte. */}
          {apple
            ? <SyncStatus tabla="estadocuenta" empresasEsperadas={empresasFrescura} empresaLabels={EMPRESA_KEY_TO_NAME} />
            : frescura}
          {/* 3 · los tres tramos, delgados; tocar el prendido lo apaga (como hoy) */}
          <div className="pt-3">
            <SegmentadoCelular
              etiqueta="Tramos de antigüedad"
              activa={riskFilter === "all" ? null : riskFilter}
              onElegir={(k) => setRiskFilter(k)}
              dosRenglones={MANTENER_PRESIONADO_2026_11}
              opciones={AGING_ORDER.map((k) => {
                const monto = formatCompactCurrency(k === "current" ? totals.current : k === "watch" ? totals.watch : totals.overdue);
                return {
                  clave: k,
                  rojo: k === "overdue",
                  // 🔴 27-nov-2026: monto arriba, tramo abajo («0-90 días»); en un renglón se cortaban.
                  rotulo: MANTENER_PRESIONADO_2026_11 ? (
                    <>
                      <span className="block whitespace-nowrap font-semibold tabular-nums">{monto}</span>
                      <span data-tramo-abajo className={`block whitespace-nowrap text-[13px] font-normal ${k === "overdue" ? "text-red-600" : "text-gray-500"}`}>{AGING[k].rangoLargo}</span>
                    </>
                  ) : `${monto} · ${chipCorto(k)}`,
                };
              })}
            />
          </div>
        </div>
      ) : (<>
      {/* ── La barra: Boston a la derecha, y el «···» con lo que no es de todos
          los días (actualizar y las dos descargas). ─────────────────────── */}
      <div data-fila-del-avatar className="flex items-center justify-end gap-1 px-2 pt-1">
        {onBoston && (
          <button
            type="button"
            onClick={onBoston}
            className="min-h-[44px] px-3 text-[17px] text-blue-600 active:opacity-60"
          >
            Boston
          </button>
        )}
        {canExport && (
        <button
          type="button"
          onClick={() => setHoja("mas")}
          aria-label="Más opciones"
          className="grid h-11 w-11 place-items-center rounded-full text-gray-500 active:bg-gray-200"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" />
          </svg>
        </button>
        )}
      </div>

      {/* ── Título grande + la empresa que se mira ────────────────────────── */}
      <div className="px-4">
        <h1 className={tituloCelular("text-[32px] font-bold leading-tight tracking-tight text-gray-900")}>
          Cuentas por cobrar
        </h1>
        <button
          type="button"
          onClick={() => { if (!empresaRestriction) setHoja("empresa"); }}
          disabled={!!empresaRestriction || cxcCompanies.length <= 1}
          className="mt-0.5 min-h-[44px] -ml-1 px-1 text-[15px] text-gray-500 active:opacity-60 disabled:opacity-100"
        >
          {empresaElegida ?? (CXC_EMPRESA_BAJO_EL_TITULO ? "Todas las empresas" : ROTULO_TODAS)}
          {!empresaRestriction && cxcCompanies.length > 1 && " ▾"}
        </button>
      </div>

      {/* Qué se quedó AFUERA del número que viene abajo. Va ANTES del número. */}
      <div className="px-4">
        <AvisoRechazosSwitch texto={avisoMontos} />
      </div>

      {/* ── El número grande. Tocarlo abre la cartera por empresa. ────────── */}
      <button
        type="button"
        onClick={() => setHoja("porEmpresa")}
        className="block w-full px-4 pt-3 text-center active:opacity-60"
      >
        <span className="block text-[46px] font-light leading-none tracking-tight tabular-nums text-gray-900">
          {montoExacto(totalDeLaPortada(totals, riskFilter))}
        </span>
      </button>
      <p className="px-4 pt-2 text-center text-[14px] text-gray-500">
        {subtituloDeLaPortada({
          cuantos: lista.length,
          risk: riskFilter,
          empresas: cxcCompanies.length,
          unaEmpresa: empresaElegida,
        })}
        {riskFilter !== "all" && (
          <>
            {" · "}
            <button
              type="button"
              onClick={() => setRiskFilter(riskFilter)}
              className="text-blue-600 active:opacity-60"
            >
              ver todo
            </button>
          </>
        )}
      </p>

      <div className="px-4 text-center">{frescura}</div>

      {/* ── Los tres tramos. Tocar uno filtra Y ordena por su plata. ──────── */}
      <div className="flex gap-2 px-4 pt-3">
        {AGING_ORDER.map((k) => {
          const activo = riskFilter === k;
          const valor = k === "current" ? totals.current : k === "watch" ? totals.watch : totals.overdue;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setRiskFilter(k)}
              aria-pressed={activo}
              className={[
                "flex-1 min-h-[44px] rounded-full border px-2 py-2 text-center transition active:scale-[0.97]",
                activo
                  ? "border-gray-900 bg-gray-900 text-white"
                  : k === "overdue"
                    ? "border-red-600 bg-white text-red-600"
                    : "border-gray-200 bg-white text-gray-900",
              ].join(" ")}
            >
              <span className="block text-[13px] font-semibold tabular-nums">
                {formatCompactCurrency(valor)}
              </span>
              <span className={`block text-[11px] ${activo ? "text-gray-300" : "text-gray-500"}`}>
                {chipCorto(k)}
              </span>
            </button>
          );
        })}
      </div>

      </>)}

      {/* ── Buscar ────────────────────────────────────────────────────────── */}
      {/* 14-nov-2026 (`CXC_ORDENAR_JUNTO_AL_BUSCADOR_2026_11`): «Ordenar» va
          al lado del buscador, en la misma fila, en vez de una fila sola. */}
      <div className={JUNTO ? "flex items-center gap-2 px-4 pt-3" : "px-4 pt-3"}>
        <div className={JUNTO ? "min-w-0 flex-1" : undefined}>
          <CampoBuscar
            inputMode="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente"
            aria-label="Buscar cliente"
          />
        </div>
        {JUNTO && lista.length > 1 && (
          <span data-ordenar-cxc className="contents">
            <OrdenarEnLaBarra api={apiOrden} opciones={OPCIONES_ORDEN_CELULAR} />
          </span>
        )}
      </div>

      {!JUNTO && lista.length > 1 && (
        <div data-ordenar-cxc className="flex justify-end px-4 pt-3">
          <OrdenarEnLaBarra api={apiOrden} opciones={OPCIONES_ORDEN_CELULAR} />
        </div>
      )}

      {/* ── La lista ──────────────────────────────────────────────────────── */}
      {lista.length === 0 ? (
        <>
        <div className="mx-4 mt-3 rounded-2xl bg-white px-4 py-8 text-center">
          <p className="text-[15px] text-gray-500">No hay clientes con estos filtros</p>
          {(search || riskFilter !== "all" || companyFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setRiskFilter("all");
                if (!empresaRestriction) setCompanyFilter("all");
              }}
              className="mt-2 min-h-[44px] text-[15px] font-medium text-blue-600"
            >
              Limpiar filtros
            </button>
          )}
        </div>
        {!enBoston && vacioExtra}
        </>
      ) : secciones && secciones.atencion.length > 0 ? (
        <>
          {whatsapp && !enBoston && !ESTADO_CUENTA_EN_EL_CLIENTE_2026_11 && <EstadosPorWhatsApp celular />}
          <SeccionClientes titulo="Clientes +90 días" clientes={secciones.atencion} diasSinPagarDe={diasSinPagarDe} onCobrar={onCobrar} onEnviarEstado={onEnviarEstado} cartera={cartera} />
          {secciones.resto.length > 0 && (
            <SeccionClientes titulo="Otros clientes" clientes={secciones.resto} diasSinPagarDe={diasSinPagarDe} onCobrar={onCobrar} onEnviarEstado={onEnviarEstado} cartera={cartera} />
          )}
        </>
      ) : (
        <ul data-lista="cxc-celular" className="mx-4 mt-3 overflow-hidden rounded-2xl bg-white">
          {lista.map((c) => (
            <FilaCliente
              key={c.nombre_normalized}
              client={c}
              dias={diasSinPagarDe(c)}
              onAbrir={() => onCobrar(c)}
              cartera={cartera}
            />
          ))}
        </ul>
      )}

      {/* ── Las hojas ─────────────────────────────────────────────────────── */}
      {hoja === "empresa" && (
        <HojaElegirEmpresa
          empresas={enBoston ? (onGrupo ? empresasDelGrupo : []) : (!empresaRestriction ? cxcCompanies : [])}
          elegida={enBoston ? ELEGIDA_BOSTON : companyFilter}
          onElegir={(k) => {
            setHoja(null);
            if (k === ELEGIDA_BOSTON) { if (!enBoston) onBoston?.(); return; }
            if (enBoston) onGrupo?.(k);
            else setCompanyFilter(k);
          }}
          onCerrar={() => setHoja(null)}
          conBoston={puedeCambiarCartera || (enBoston && titulo2026)}
          conTodas={enBoston ? !!onGrupo : !empresaRestriction}
        />
      )}
      {hoja === "porEmpresa" && (
        <HojaPorEmpresa
          clientes={roleClients}
          empresas={cxcCompanies}
          onElegirEmpresa={(k) => { setCompanyFilter(k); setHoja(null); }}
          onCerrar={() => setHoja(null)}
        />
      )}
      {hoja === "mas" && (
        <HojaMasOpciones
          canExport={canExport}
          onDescargar={(clave, formato) => { setHoja(null); onDescargar(clave, formato); }}
          onCerrar={() => setHoja(null)}
          onBoston={compacta && !titulo2026 ? onBoston : null}
        />
      )}
    </div>
  );
}

/** Apple (4-oct-2026): una sección con su título gris, como Ajustes de iOS. */
function SeccionClientes({
  titulo,
  clientes,
  diasSinPagarDe,
  onCobrar,
  onEnviarEstado,
  cartera,
}: {
  titulo: string;
  clientes: ConsolidatedClient[];
  diasSinPagarDe: (client: ConsolidatedClient) => number | null;
  onCobrar: (client: ConsolidatedClient) => void;
  onEnviarEstado?: (client: ConsolidatedClient) => void;
  cartera: "grupo" | "boston";
}) {
  return (
    <section data-seccion-cxc={titulo}>
      <h2 className={ACCESIBILIDAD_2026_11 ? "px-8 pt-5 pb-1.5 text-sm font-semibold text-gray-600" : "px-8 pt-5 pb-1.5 text-xs font-medium uppercase tracking-wide text-gray-400"}>{titulo}</h2>
      <ul data-lista="cxc-celular" className="mx-4 overflow-hidden rounded-2xl bg-white">
        {clientes.map((c) => (
          <FilaCliente key={c.nombre_normalized} client={c} dias={diasSinPagarDe(c)} onAbrir={() => onCobrar(c)} onEnviar={onEnviarEstado ? () => onEnviarEstado(c) : undefined} cartera={cartera} />
        ))}
      </ul>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// La fila: DOS renglones y el monto exacto.
// ─────────────────────────────────────────────────────────────────────────────

function FilaCliente({
  client,
  dias,
  onAbrir,
  onEnviar,
  cartera = "grupo",
}: {
  client: ConsolidatedClient;
  dias: number | null;
  onAbrir: () => void;
  onEnviar?: () => void;
  cartera?: "grupo" | "boston";
}) {
  const tramo = tramoDominante(client);
  const urge = loQueUrge(client, dias);
  const rojo = urgeEnRojo(client, dias);
  // Al que tiene saldo a favor no se le cobra: su fila no abre la hoja de cobro.
  const cobrable = seLeCobra(client.total);
  // 🔴 Mantener presionado (27-nov-2026, `GESTOS_IPHONE_2026_11`): la tarjeta
  // con el saldo por empresa, de lo que ya está en pantalla (sin leer nada).
  const [tarjeta, setTarjeta] = useState(false);
  const mantener = useMantenerPresionado(() => setTarjeta(true));

  return (
    <li className="border-t border-gray-100 first:border-t-0">
      {tarjeta && MANTENER_PRESIONADO_2026_11 && (
        <TarjetaPagosCliente
          nombre={nombreDeCliente(client)}
          codigo={cartera === "boston" ? codigoDeClienteBoston(client) : codigoDeCliente(client)}
          saldo={client.total}
          cartera={cartera}
          onCerrar={() => setTarjeta(false)}
          onAbrir={cobrable ? () => { setTarjeta(false); onAbrir(); } : undefined}
        />
      )}
      {tarjeta && !MANTENER_PRESIONADO_2026_11 && (
        <TarjetaSaldoPorEmpresa
          client={client}
          onCerrar={() => setTarjeta(false)}
          onAbrir={cobrable ? () => { setTarjeta(false); onAbrir(); } : undefined}
        />
      )}
      <SwipeableRow
        leftAction={
          GESTOS_IPHONE_2026_11 && cobrable && onEnviar
            ? { label: "Estado de cuenta", color: "bg-blue-600", onAction: onEnviar }
            : undefined
        }
      >
      <button
        type="button"
        onClick={cobrable ? onAbrir : undefined}
        {...mantener}
        disabled={!cobrable && !mantener.onTouchStart}
        aria-disabled={!cobrable || undefined}
        className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-gray-50 disabled:active:bg-transparent"
      >
        {/* 🔴 27-nov-2026: sin la rayita de color (confundía: verde con $78,980 a
            +120 días); lo que urge ya lo dice la segunda línea. */}
        {!MANTENER_PRESIONADO_2026_11 && (
        <span
          aria-hidden
          className={`w-[3px] self-stretch rounded-full ${tramo ? RAYA[tramo] : "bg-gray-200"}`}
        />
        )}
        <span className="min-w-0 flex-1">
          {/* 🔴 El nombre es el que escribe Switch, y va COMPLETO: el renglón se
              parte antes que recortarlo — al llamar hace falta el nombre entero. */}
          <span className="block text-[17px] font-semibold leading-tight tracking-tight text-gray-900">
            {nombreDeCliente(client)}
          </span>
          <span className={`mt-0.5 block text-[14px] ${rojo ? "text-red-600" : "text-gray-500"}`}>
            {urge}
          </span>
        </span>
        <span className="shrink-0 text-[17px] tabular-nums text-gray-900">
          {montoExacto(client.total)}
        </span>
      </button>
      </SwipeableRow>
    </li>
  );
}

/** La tarjeta del cliente (mantener presionado): saldo por empresa y el total. */
function TarjetaSaldoPorEmpresa({
  client,
  onCerrar,
  onAbrir,
}: {
  client: ConsolidatedClient;
  onCerrar: () => void;
  onAbrir?: () => void;
}) {
  const filas = Object.entries(client.companies)
    .filter(([, c]) => Math.round(c.total ?? 0) !== 0)
    .sort((a, b) => (b[1].total ?? 0) - (a[1].total ?? 0))
    .map(([key, c]) => ({ rotulo: EMPRESA_KEY_TO_NAME[key] ?? key, valor: montoExacto(c.total) }));
  return (
    <TarjetaResumen
      titulo={nombreDeCliente(client)}
      subtitulo="Saldo por empresa"
      filas={filas}
      pie={{ rotulo: "Total", valor: montoExacto(client.total) }}
      onAbrir={onAbrir}
      onCerrar={onCerrar}
    />
  );
}
