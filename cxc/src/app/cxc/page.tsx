"use client";
import { ESTADO_CUENTA_EN_EL_CLIENTE_2026_11 } from "@/lib/ui/estado-cuenta-en-el-cliente-2026-11";
import { telefonoParaWhatsApp } from "@/lib/ui/uso-2026-11";

import { ROTULO_TODAS } from "@/lib/ventas/rotulo-empresas";
import { BUSCADOR_IZQUIERDA_LLENA_2026_11 } from "@/lib/ui/revision-110-2026-11";
import { Suspense, useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { useUrlState } from "@/lib/hooks/useUrlState";
import { useAuth } from "@/lib/hooks/useAuth";
import { fmt } from "@/lib/format";
import { waHref } from "@/lib/contact-links";
import { COMPANIES, B2B_COMPANIES } from "@/lib/companies";
import type { ConsolidatedClient } from "@/lib/types";
import { normalizeName } from "@/lib/normalize";
import AppHeader from "@/components/AppHeader";
import { Toast, PullToRefresh } from "@/components/ui";
import BostonTab from "@/components/cxc/BostonTab";
import CarteraBoston from "./components/CarteraBoston";
import { useRouter } from "next/navigation";
import { casaDelRol } from "@/lib/navegacion/casa-del-rol";
import { VENTAS_BOSTON, carteraDelRolEnCxc, puedeQuedarseEnCxc } from "@/lib/boston/ventas-boston";
import TiraTotales from "./components/TiraTotales";
import ClientTable from "./components/ClientTable";
import HojaCobrar, { type CorreoProgramado } from "./components/HojaCobrar";
import { useAtrasCierra } from "@/lib/hooks/useAtrasCierra";
import { ATRAS_CIERRA_2026_11 } from "@/lib/ui/atras-cierra-2026-11";
import BarraSeleccion from "./components/BarraSeleccion";
import { SkeletonRow } from "./components/Skeleton";
import PanelCxcMobile from "./components/PanelCxcMobile";
import PanelCxcCelular from "./components/PanelCxcCelular";
import { CXC_CELULAR } from "@/lib/cxc/celular";
import { flecha } from "@/lib/orden-tabla";
import AvisoRechazosSwitch from "@/components/AvisoRechazosSwitch";
import TabsCartera from "./components/TabsCartera";
import EstadoCuentaDrawer from "./components/EstadoCuentaDrawer";
import MenuDescargar from "./components/MenuDescargar";
import EnviarEmailModal from "./components/EnviarEmailModal";
import useAdminData, { AVISO_PAGOS_NO_LEIDOS } from "./hooks/useAdminData";
import { useDescargasCartera } from "./hooks/useDescargasCartera";
import { tabCxcPermitida, pestanasCxc } from "@/lib/cxc/boston-roles";
import { veCxc } from "@/lib/cxc/roles";
import { seLeCobra } from "@/lib/cxc/cobrable";
import SyncStatus from "@/components/shared/SyncStatus";
import LineaDeFrescura from "@/components/shared/LineaDeFrescura";
import {
  CXC_GRUPO_EMPRESA_KEYS,
  EMPRESA_KEY_TO_NAME,
} from "@/lib/empresa-mapping";
import { usePersistedScroll } from "@/lib/hooks/usePersistedState";
import { useLastUsed } from "@/lib/hooks/useLastUsed";
import { useUndoAction } from "@/lib/hooks/useUndoAction";
import UndoToast from "@/components/UndoToast";
import EstadosPorWhatsApp from "./components/EstadosPorWhatsApp";
import { ESTADO_CUENTA_WHATSAPP_2026_11, puedeMandarPorWhatsApp } from "@/lib/cxc/estado-cuenta-whatsapp";
import { hoyPanama } from "@/lib/fecha-panama";
import { nombreDeCliente } from "@/lib/cxc/nombre-cliente";
import { CXC_BUSCAR_SIN_FILTRO_ESCONDIDO, CLASE_BOTON_DESCARGAR, CXC_EMPRESA_BAJO_EL_TITULO, CXC_BOSTON_COMO_GRUPO_CELULAR } from "@/lib/ui/revision-110-cxc";
import { ultimoPagoDelCliente, empresasDelCliente } from "@/lib/cxc/lista-celular";
import { CXC_DESGLOSE_CELULAR_2026_11 } from "@/lib/cxc/desglose-celular-2026-11";
import { fechaCortaPago } from "@/lib/cxc/pagos-por-fecha";
import {
  diasSinPagar,
  avisaSinPagar,
  textoSinPagar,
} from "@/lib/cxc/sin-pagar";
import {
  textoUltimoEnvio,
  diasDesdeEnvio,
  type CanalEnvio,
} from "@/lib/cxc/envios-registro";
import {
  ordenEfectivo,
  ordenAlTocarTitulo,
  ORDEN_AL_ABRIR,
  siguienteRiskFilter,
  pasaFiltroRiesgo,
  compararClientes,
  type RiskFilter,
  type SortKey,
  type OrdenOverride,
  leerOrdenDeLaVisita,
  guardarOrdenDeLaVisita,
} from "@/lib/cxc-orden";
import { vidrioSobre } from "@/lib/ui/vidrio";
import { CXC_APPLE_2026_10, opcionesActualizarCxc } from "@/lib/cxc/apple-2026-10";
import CabeceraCxcApple from "./components/CabeceraCxcApple";
import VerClienteSinSaldo from "./components/VerClienteSinSaldo";
import { coincideCodigo, puedeVerClienteSinSaldo } from "@/lib/cxc/ver-cliente-sin-saldo";

// ── Helpers ──────────────────────────────────────────────

// 🔴 EL NOMBRE ES EL QUE ESCRIBE SWITCH, el mismo del papel (20-sep-2026):
// estos dos textos son los del WhatsApp y los del «copiar mensaje», o sea que
// los LEE EL CLIENTE. Decían `nombre_normalized`, la llave de pareo en
// mayúsculas — el cliente recibía su propio nombre a los gritos.
function buildEmailSubject(client: ConsolidatedClient) {
  return `Estado de cuenta - ${nombreDeCliente(client)} - Fashion Group`;
}

function buildEmailBody(client: ConsolidatedClient) {
  // 🔴 EL SALUDO USA EL NOMBRE DEL CONTACTO CUANDO HAY UNO (5-sep-2026).
  // `contacto` es la casilla nueva de la ficha del cliente. Sin contacto el
  // texto es EXACTAMENTE el de siempre — no se inventa un nombre ni se saluda
  // con la razón social, que es lo que dice la factura y no cómo se llama la
  // persona. El resto del mensaje NO se tocó: sigue rigiendo la regla de que
  // la palabra «vencido» está prohibida hacia el cliente.
  const contacto = (client.contacto ?? "").trim();
  const lines = [
    contacto ? `Estimado ${contacto},` : `Estimado cliente,`,
    ``,
    `Le escribimos de Fashion Group para informarle sobre su estado de cuenta actualizado.`,
    ``,
    `Estado de cuenta - ${nombreDeCliente(client)}`,
    ``,
  ];
  for (const co of COMPANIES) {
    const d = client.companies[co.key];
    if (!d || d.total === 0) continue;
    lines.push(`${co.name} (${co.brand}): $${fmt(d.total)}`);
  }
  lines.push(``);
  // 🔴 ESTE TEXTO LO LEE EL CLIENTE (botones "WhatsApp" y "Copiar mensaje" del
  // menú "···"), así que le rige la MISMA regla que al correo
  // de estado de cuenta: **la palabra "vencido"/"vencida" está PROHIBIDA**
  // (ver el encabezado de `lib/cxc/estado-cuenta-email.ts`).
  //
  // 🩸 Decía, en mayúsculas y al cliente, `VENCIDO CRITICO (+120d)`. Y no es
  // solo tono: `dias` es la EDAD del documento desde su emisión, NO días de
  // mora — no sabemos el plazo de crédito de cada factura, así que llamar
  // "vencido" a un documento de 121 días es afirmar algo que el dato no dice.
  // Se rotula por ANTIGÜEDAD, exactamente como la columna "+90 días" del
  // correo aprobado.
  //
  // ⚠️ LOS TRAMOS Y LAS CIFRAS NO CAMBIAN: siguen siendo current / watch /
  // overdue (0-90 · 91-120 · 121+), los mismos campos que suma la pantalla.
  if (client.current > 0) lines.push(`0-90 días: $${fmt(client.current)}`);
  if (client.watch > 0) lines.push(`91-120 días: $${fmt(client.watch)}`);
  if (client.overdue > 0) lines.push(`+120 días: $${fmt(client.overdue)}`);
  lines.push(`Total: $${fmt(client.total)}`);
  lines.push(``);
  lines.push(`Agradecemos su pronta atención a este saldo. Quedamos a su disposición para cualquier consulta.`);
  lines.push(``);
  lines.push(`Atentamente,`);
  lines.push(`Fashion Group - Departamento de Cobros`);
  return lines.join("\n");
}

// ─────────────────────────────────────────────────────────────────────────────
// 🩸 ACÁ VIVÍA `exportCSV`, EL CSV DEL CXC — SE FUE EL 8-sep-2026.
//
// Daniel, textual: *«en ningún lado quiero exportar CSV, solo Excel»*. Bajaba
// una hoja de 12 columnas —los OCHO tramos finos más `Estado · Correo ·
// Telefono · Celular · Contacto`— que además nadie más del sistema produce: todo
// export sale por `excel-export.ts`. Las dos descargas que la reemplazan viven
// en `hooks/useDescargasCartera.ts`, y el celular usa las MISMAS.
//
// ⚠️ `lib/csv-export.ts` NO se borró — pero desde el 17-sep-2026 ya NO lo usa
// nadie: el último CSV del sistema, `GET /api/reclamos/export`, se retiró.
// El archivo se queda por el porqué del BOM. Candado:
// `reclamos-csv-retirado.test.ts`.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * «Último pago 20 ago · $234,189.21» — o que nunca pagó. Sale del dato que la
 * pantalla YA tiene (el último pago por empresa): no pide nada a la red.
 */
function textoUltimoPagoDe(client: ConsolidatedClient, hoy: string, pagosNoLeidos = false): string {
  const pago = ultimoPagoDelCliente(client);
  if (!pago && pagosNoLeidos) return "No se pudo leer el último pago";
  if (!pago) return "Sin pagos"; // 1-oct-2026, Daniel: nombres normales de ERP
  return `Último pago ${fechaCortaPago(pago.fecha, hoy)} · $${fmt(pago.monto)}`;
}

/** Nombre de cada empresa para el desglose de la hoja del celular. */
const nombrePorKeyCelular: Record<string, string> = Object.fromEntries(COMPANIES.map((c) => [c.key, c.name]));

// ── Main Component ───────────────────────────────────────


export default function AdminDashboard() {
  return (
    <Suspense>
      <AdminDashboardInner />
    </Suspense>
  );
}

function AdminDashboardInner() {
  const { authChecked, role: userRole } = useAuth({ moduleKey: "cxc", allowedRoles: ["admin", "secretaria", "vendedor"] });
  const router = useRouter();
  // ── 🔴 QUÉ CARTERA SIRVE ESTA PANTALLA LO DECIDE EL ROL (23-sep-2026) ──────
  //
  // Daniel: David (`gerente_boston`) entra a Cuentas por Cobrar y ve ÚNICAMENTE
  // Boston. La regla vive en `lib/boston/ventas-boston.ts`: para él la cartera
  // es Boston SIEMPRE —con o sin interruptor—, y con el interruptor apagado ni
  // siquiera se queda acá (vuelve a su casa). Para todos los demás, el grupo,
  // exactamente como hasta hoy.
  //
  // 🔴 Y NO SE LE PIDE NI UNA LECTURA DEL GRUPO: `useAdminData` no dispara con
  // la cartera de Boston (clave nula) y el registro de envíos tampoco. El
  // servidor le contestaría 403 igual —lo prueba `boston-acceso`—, pero pedir
  // para recibir 403 es pedir.
  const carteraDelRol = carteraDelRolEnCxc(userRole);
  const esCarteraBoston = authChecked && carteraDelRol === "boston";
  useEffect(() => {
    if (authChecked && !puedeQuedarseEnCxc(userRole)) router.replace(casaDelRol(userRole, null));
  }, [authChecked, userRole, router]);
  // `uploads` (la lista de cargas de archivo) se dejó de pedir: se desestructuraba
  // acá y no lo leía ninguna línea de la pantalla. Ver `useAdminData`.
  const { clients, loading, loadError, loadData, avisoMontos: avisoRechazos, ultimoPago, pagosNoLeidos } = useAdminData(authChecked && !esCarteraBoston);
  // El aviso de montos rechazados y el de «no se pudo leer el último pago» van en la MISMA línea ámbar.
  const avisoMontos = [avisoRechazos, pagosNoLeidos ? AVISO_PAGOS_NO_LEIDOS : null].filter(Boolean).join(" ") || null;
  usePersistedScroll("cxc", !loading && clients.length > 0);
  const searchParams = useSearchParams();
  // Pestaña activa. Las dos carteras NUNCA se ven juntas: son dos consultas a
  // dos vistas disjuntas (switch_estadocuenta_aging / _boston), así que no hay
  // ninguna pantalla donde los saldos del grupo y los de Boston puedan sumarse.
  // Vive en la URL (?tab=boston) para que refresh y compartir-link conserven la
  // vista. Tab del MISMO nivel → replace (default de useUrlState): el Atrás del
  // navegador no cicla por pestañas, sale de la página (convención del sistema).
  //
  // 🔴 El permiso lo decide `lib/cxc/boston-roles.ts`, el MISMO que usa el
  // endpoint: quien no puede leer la cartera de Boston tampoco puede quedarse
  // parado en su pestaña por un link con `?tab=boston`.
  const [tabRaw, setTab] = useUrlState<"grupo" | "boston">("tab", "grupo");
  const tab = tabCxcPermitida(tabRaw, userRole);
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  // riskFilter vive en la URL (?risk=) → compartible y sobrevive refresh.
  const [riskFilter, setRiskFilter] = useUrlState<RiskFilter>("risk", "all");
  // Tocar una píldora de tramo FILTRA y ORDENA por ese tramo en una sola acción,
  // y tocar la que ya está activa la apaga. Toda la regla vive en lib/cxc-orden.
  const [sinPagarRaw, setSinPagar] = useUrlState("sinpagar", "");
  const handleRiskFilterChange = useCallback((tocada: RiskFilter) => {
    setRiskFilter(siguienteRiskFilter(riskFilter, tocada));
    // n.º 19: «Total» es «todo»; también apaga el chip «sin pago en +90 días»,
    // que antes quedaba prendido sin que se notara y escondía clientes.
    if (CXC_BUSCAR_SIN_FILTRO_ESCONDIDO && tocada === "all") setSinPagar("");
  }, [riskFilter, setRiskFilter, setSinPagar]);

  // Per-user empresa restriction (e.g. Edwin only sees Vistana International)
  const [empresaRestriction, setEmpresaRestriction] = useState<string | null>(null);
  useEffect(() => {
    const ef = sessionStorage.getItem("fg_empresa_filter");
    if (ef) setEmpresaRestriction(ef);
  }, []);
  // Filtro de empresa: la URL (?empresa=) MANDA si está presente (compartible /
  // sobrevive refresh); si no, cae a la memoria de useLastUsed (D3,
  // fg_last_cxc_empresa). Al cambiarlo se escribe en AMBOS. La restricción por
  // usuario tiene prioridad absoluta (Edwin → Vistana), incluso sobre la URL.
  const [urlEmpresa, setUrlEmpresa] = useUrlState("empresa", "all");
  const [lastEmpresa, setLastEmpresa] = useLastUsed("cxc_empresa", "all");
  const empresaParamPresent = searchParams.get("empresa") !== null;
  const companyFilter = empresaRestriction
    ? empresaRestriction
    : (empresaParamPresent ? urlEmpresa : lastEmpresa);
  const setCompanyFilter = useCallback((next: string) => {
    setUrlEmpresa(next);   // fuente compartible
    setLastEmpresa(next);  // memoria fallback para próxima visita sin URL
  }, [setUrlEmpresa, setLastEmpresa]);
  // El orden se DERIVA del tramo activo. El clic en el título de una columna es
  // un override anclado a ese tramo: sirve para ordenar sin filtrar, y al cambiar
  // de píldora deja de aplicar solo. Así encabezado y píldora nunca se contradicen.
  //
  // 🔴 ARRANCA EN `ORDEN_AL_ABRIR` (20-sep-2026): la lista se abre por DÍAS SIN
  // PAGAR, el más viejo arriba. Un toque en el título «Total» vuelve al orden
  // por monto, y tocar una píldora de tramo sigue ordenando por SU tramo — el
  // override está anclado a «Total pendiente», así que se descarta solo.
  const [ordenOverride, setOrdenOverride] = useState<OrdenOverride | null>(ORDEN_AL_ABRIR);
  useEffect(() => {
    const guardado = leerOrdenDeLaVisita("fg_orden_cxc");
    if (guardado) setOrdenOverride(guardado);
  }, []);
  const orden = ordenEfectivo(riskFilter, ordenOverride);
  const { key: sortKey, dir: sortDir } = orden;
  const [toast, setToast] = useState<string | null>(null);
  // Solo con el interruptor APAGADO: el cajón de solo lectura.
  const [estadoClient, setEstadoClient] = useState<ConsolidatedClient | null>(null);
  const openEstadoCuenta = useCallback((client: ConsolidatedClient) => setEstadoClient(client), []);
  const [emailClient, setEmailClient] = useState<ConsolidatedClient | null>(null);
  // La hoja «Cobrar» — el único camino de cobro de una fila.
  const [cobrarClient, setCobrarClient] = useState<ConsolidatedClient | null>(null);
  const abrirCobrar = useCallback((client: ConsolidatedClient) => { setCobrarClient(client); setCobrarDesdeCelular(false); }, []);
  // 🔴 La hoja «Cobrar» es UNA sola para las dos pantallas. Lo que el celular le
  // agrega —el saldo exacto, el último pago y «Ver los documentos ›»— viaja
  // SOLO cuando la abrió el celular, así que la computadora queda idéntica.
  const [cobrarDesdeCelular, setCobrarDesdeCelular] = useState(false);
  const [enviarAlAbrir, setEnviarAlAbrir] = useState(false);
  const abrirCobrarCelular = useCallback((client: ConsolidatedClient) => { setEnviarAlAbrir(false); setCobrarClient(client); setCobrarDesdeCelular(true); }, []);
  // Deslizar a la derecha (`GESTOS_IPHONE_2026_11`): la MISMA hoja, ya en «Enviar estado de cuenta».
  const abrirEnviarCelular = useCallback((client: ConsolidatedClient) => { setEnviarAlAbrir(true); setCobrarClient(client); setCobrarDesdeCelular(true); }, []);
  // 🔴 En el celular la hoja del cliente suma una entrada: el gesto de volver la cierra.
  const volverDeCobrar = useAtrasCierra(!!cobrarClient && cobrarDesdeCelular, () => setCobrarClient(null), ATRAS_CIERRA_2026_11 && cobrarDesdeCelular);

  // 🔴 EL AVISO «SIN PAGAR HACE +90 D» ES UN FILTRO MÁS, y vive en la URL como
  // los otros (`?sinpagar=1`), con `replace`: es un filtro del MISMO nivel, así
  // que el Atrás del navegador no tiene que ciclar por él.
  const sinPagarActivo = sinPagarRaw === "1";
  const toggleSinPagar = useCallback(() => {
    setSinPagar(sinPagarActivo ? "" : "1");
  }, [sinPagarActivo, setSinPagar]);

  // Hoy en hora PANAMÁ (UTC-5 fijo). Nunca la fecha del servidor en UTC: entre
  // las 19:00 y la medianoche de Panamá el día UTC ya es el siguiente y todos
  // los "días sin pagar" saldrían con un día de más.
  const hoy = hoyPanama();

  /** Días sin pagar de un cliente. `null` = nunca pagó. */
  const diasSinPagarDe = useCallback(
    (c: ConsolidatedClient): number | null => {
      const codigo = Object.values(c.companies).find((x) => x?.codigo)?.codigo ?? null;
      return diasSinPagar(codigo ? ultimoPago[codigo] ?? null : null, hoy);
    },
    [ultimoPago, hoy],
  );

  // Qué se le mandó a cada cliente y por dónde (correo · whatsapp · copia),
  // dentro de la ventana de 7 días. Falla abierto: sin el dato no se dibuja la
  // marca y nada más cambia.
  const [envios, setEnvios] = useState<Record<string, { canal: CanalEnvio; fecha: string }>>({});
  const recargarEnvios = useCallback(() => {
    fetch("/api/cxc/envios", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { porCodigo: {} }))
      .then((d) => setEnvios(d?.porCodigo ?? {}))
      .catch(() => { /* la marca es una ayuda, no un número de plata */ });
  }, []);
  useEffect(() => { if (authChecked && !esCarteraBoston) recargarEnvios(); }, [authChecked, esCarteraBoston, recargarEnvios]);

  const marcaEnvioDe = useCallback(
    (c: ConsolidatedClient): string | null => {
      const codigo = Object.values(c.companies).find((x) => x?.codigo)?.codigo ?? null;
      const envio = codigo ? envios[codigo] : undefined;
      if (!envio) return null;
      return textoUltimoEnvio(envio.canal, diasDesdeEnvio(envio.fecha, hoy));
    },
    [envios, hoy],
  );

  // Anota un WhatsApp o un copiar. El CORREO no pasa por acá: lo anota
  // `/api/cxc/enviar-email` cuando Resend confirma que salió.
  const anotarEnvio = useCallback(
    (client: ConsolidatedClient, canal: Exclude<CanalEnvio, "correo">) => {
      const codigo = Object.values(client.companies).find((x) => x?.codigo)?.codigo ?? null;
      if (!codigo) return;
      fetch("/api/cxc/envios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigo, canal, destinatario: canal === "whatsapp" ? (client.celular || client.telefono || "") : "" }),
      })
        .then(() => recargarEnvios())
        .catch(() => { /* no se le rompe el cobro a nadie por una anotación */ });
    },
    [recargarEnvios],
  );

  // Selección para mandar a varios. La llave es el CÓDIGO, nunca el nombre.
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [enviandoLote, setEnviandoLote] = useState(false);

  // El correo de a uno sale con DESHACER de 5 segundos: el POST real ocurre al
  // vencer el plazo (patrón `useUndoAction`/`UndoToast` del sistema).
  const { scheduleAction, undoAction, pendingUndo } = useUndoAction();

  function showToast(msg: string) { setToast(msg); setTimeout(() => setToast(null), 3000); }
  const [showExport, setShowExport] = useState(false);

  // 🩸 Acá vivían los favoritos ⭐ del CXC: el estado, su copia en
  // `localStorage`, la carga desde `/api/cxc/favorites`, el toggle optimista y
  // su rollback. Se fueron el 4-sep-2026 — Daniel: *«quita favoritos»*.
  // `cxc_favorites` tuvo **0 filas en toda su historia** y su endpoint exigía
  // `rolesBoston()`, así que el vendedor que sí ve el CXC recibía 403 al tocar
  // la estrella. La tabla NO se borró (el patrón de `mayor_lineas`): queda sin
  // lectores, y `cxc-favoritos-retirados.test.ts` pone el build rojo si una
  // migración la dropea.

  // CXC sólo aplica a las 6 empresas B2B (Boston y American Classic son retail
  // sin código D-XXX, no tienen detallessaldos). B2B_COMPANIES es la lista
  // canónica desde lib/empresa-mapping.ts — incluye joystep.
  const cxcCompanies = useMemo(() => {
    if (empresaRestriction) return B2B_COMPANIES.filter(c => c.key === empresaRestriction);
    return B2B_COMPANIES;
  }, [empresaRestriction]);

  // ── Filtering + sorting ──────────────────────────────

  const filtered = useMemo(() => {
    const roleKeys = new Set(cxcCompanies.map((c) => c.key));
    let result = clients
      .map((c) => {
        const filteredCompanies: typeof c.companies = {};
        for (const [key, data] of Object.entries(c.companies)) {
          if (roleKeys.has(key)) filteredCompanies[key] = data;
        }
        if (Object.keys(filteredCompanies).length === 0) return null;
        let current = 0, watch = 0, overdue = 0, total = 0;
        let gd0 = 0, gd1 = 0, gd2 = 0, gd3 = 0, gd4 = 0;
        for (const co of Object.values(filteredCompanies)) {
          current += co.d0_30 + co.d31_60 + co.d61_90;
          watch += co.d91_120;
          overdue += co.d121_180 + co.d181_270 + co.d271_365 + co.mas_365;
          total += co.total;
          gd0 += co.d0_30; gd1 += co.d31_60; gd2 += co.d61_90;
          gd3 += co.d91_120; gd4 += co.d121_180 + co.d181_270 + co.d271_365 + co.mas_365;
        }
        return { ...c, companies: filteredCompanies, current, watch, overdue, total, d0_30: gd0, d31_60: gd1, d61_90: gd2, d91_120: gd3, d121_plus: gd4 };
      })
      .filter((c): c is ConsolidatedClient => c !== null && c.total !== 0);

    if (companyFilter !== "all") {
      result = result
        .filter((c) => c.companies[companyFilter])
        .map((c) => {
          const d = c.companies[companyFilter];
          return {
            ...c,
            current: d.d0_30 + d.d31_60 + d.d61_90,
            watch: d.d91_120,
            overdue: d.d121_180 + d.d181_270 + d.d271_365 + d.mas_365,
            total: d.total,
            d0_30: d.d0_30, d31_60: d.d31_60, d61_90: d.d61_90,
            d91_120: d.d91_120, d121_plus: d.d121_180 + d.d181_270 + d.d271_365 + d.mas_365,
          };
        });
    }

    if (riskFilter !== "all") result = result.filter((c) => pasaFiltroRiesgo(c, riskFilter));

    // 🔴 EL AVISO «SIN PAGAR HACE +90 D» TAMBIÉN FILTRA. Se aplica acá, con los
    // otros: es un filtro más de la misma lista, no una pantalla aparte. La
    // regla (y qué pasa con el que nunca pagó) vive en `lib/cxc/sin-pagar.ts`.
    if (sinPagarActivo) result = result.filter((c) => avisaSinPagar(diasSinPagarDe(c)));

    if (search) {
      const q = normalizeName(search);
      const qLower = search.toLowerCase();
      result = result.filter((c) =>
        c.nombre_normalized.includes(q) ||
        (c.correo && c.correo.toLowerCase().includes(qLower)) ||
        (c.telefono && c.telefono.includes(search)) ||
        (c.celular && c.celular.includes(search)) ||
        (c.contacto && c.contacto.toLowerCase().includes(qLower)) ||
        // Por CÓDIGO (2-dic-2026): «D-45», «d45», «D 45».
        coincideCodigo(search, Object.values(c.companies).map((x) => x?.codigo))
      );
    }

    // `diasSinPagar` solo se consulta cuando se ordena por días; va siempre para
    // que el comparador no tenga dos formas de llamarse.
    result.sort((a, b) => compararClientes(a, b, {
      orden: { key: sortKey, dir: sortDir },
      diasSinPagar: diasSinPagarDe,
    }));

    return result;
  }, [clients, cxcCompanies, companyFilter, riskFilter, search, sortKey, sortDir, sinPagarActivo, diasSinPagarDe]);

  // «Ver cliente ›» (2-dic-2026): los códigos que DEBEN en la cartera de Switch,
  // sin filtros. El que está aquí y no sale en la lista no es «Sin saldo».
  const codigosConSaldo = useMemo(() => {
    const s = new Set<string>();
    for (const c of clients) for (const co of Object.values(c.companies)) if (co?.codigo && co.total !== 0) s.add(co.codigo);
    return s;
  }, [clients]);
  const conVerCliente = puedeVerClienteSinSaldo(userRole, esCarteraBoston ? "boston" : "grupo") && !!search.trim();

  // ── Role-filtered clients ──
  const roleClients = useMemo(() => {
    const roleKeys = new Set(cxcCompanies.map((c) => c.key));
    return clients
      .map((c) => {
        const fc: typeof c.companies = {};
        for (const [key, data] of Object.entries(c.companies)) {
          if (roleKeys.has(key)) fc[key] = data;
        }
        if (Object.keys(fc).length === 0) return null;
        let current = 0, watch = 0, overdue = 0, total = 0;
        for (const co of Object.values(fc)) {
          current += co.d0_30 + co.d31_60 + co.d61_90;
          watch += co.d91_120;
          overdue += co.d121_180 + co.d181_270 + co.d271_365 + co.mas_365;
          total += co.total;
        }
        return { ...c, companies: fc, current, watch, overdue, total };
      })
      .filter((c): c is ConsolidatedClient => c !== null && c.total !== 0);
  }, [clients, cxcCompanies]);

  // ── Clients para el resumen de buckets (KPIs) ──
  // Reacciona al filtro de empresa: con "Todas" usa el total global (roleClients);
  // con una empresa seleccionada recalcula los buckets sólo para esa empresa.
  const kpiClients = useMemo(() => {
    if (companyFilter === "all") return roleClients;
    return roleClients
      .filter((c) => c.companies[companyFilter])
      .map((c) => {
        const d = c.companies[companyFilter];
        return {
          ...c,
          current: d.d0_30 + d.d31_60 + d.d61_90,
          watch: d.d91_120,
          overdue: d.d121_180 + d.d181_270 + d.d271_365 + d.mas_365,
          total: d.total,
        };
      })
      .filter((c) => c.total !== 0);
  }, [roleClients, companyFilter]);

  // ── El aviso «N sin pagar hace +90 d» de la tira de totales ──────────────
  //
  // Se cuenta sobre `kpiClients` —el universo accesible con el filtro de empresa
  // puesto, sin el filtro de riesgo ni la búsqueda—, igual que los otros tres
  // chips: los cuatro dicen "qué hay", no "qué estás mirando".
  //
  // 🔴 SOLO LOS QUE DEBEN. Un cliente con saldo a favor no es alguien a quien
  // haya que cobrarle por no pagar hace rato.
  const avisoSinPagar = useMemo(() => {
    const deudores = kpiClients.filter((c) => c.total > 0 && avisaSinPagar(diasSinPagarDe(c)));
    return {
      cuantos: deudores.length,
      monto: Math.round(deudores.reduce((s, c) => s + c.total, 0) * 100) / 100,
    };
  }, [kpiClients, diasSinPagarDe]);

  /**
   * El «no paga hace N d» de una fila.
   *
   * 🔴 SE VE SIEMPRE (20-sep-2026, pedido de Daniel). 🩸 Hasta hoy se dibujaba
   * SOLO con el filtro de «+90 d» encendido, así que el dato con el que ahora se
   * ordena la lista estaba escondido detrás de un botón: se veían las filas en
   * orden de antigüedad sin poder leer la antigüedad de ninguna.
   */
  const avisoSinPagarDe = useCallback(
    (c: ConsolidatedClient): string | null => textoSinPagar(diasSinPagarDe(c)),
    [diasSinPagarDe],
  );

  // 🔴 LAS DOS DESCARGAS. Es el MISMO hook que usa el celular: lo que se baja
  // desde la computadora y desde el «···» del teléfono es el mismo archivo.
  const descargar = useDescargasCartera(filtered, cxcCompanies, companyFilter);

  useEffect(() => {
    if (!authChecked) return;
    // El fetch inicial lo dispara SWR al activarse su clave (authChecked); aquí
    // solo levantamos el ?search de la URL.
    const q = new URLSearchParams(window.location.search).get("search");
    if (q) setSearch(q);
  }, [authChecked]);

  if (!authChecked) return null;

  // 🔴 LA CARTERA DE BOSTON, SOLA. Sin las pestañas del grupo: quien ve Boston
  // no tiene otra cartera que elegir. Con el interruptor apagado no se dibuja
  // nada mientras el efecto de arriba lo lleva a su casa.
  if (esCarteraBoston) {
    if (!puedeQuedarseEnCxc(userRole)) return null;
    return (
      <div>
        <AppHeader module="Cuentas por cobrar" tituloEnLaPantalla={CXC_BOSTON_COMO_GRUPO_CELULAR && CXC_CELULAR} />
        <CarteraBoston />
      </div>
    );
  }

  // ── Sorting ──────────────────────────────────────────

  function toggleSort(key: SortKey) {
    const nuevo: OrdenOverride = { risk: riskFilter, ...ordenAlTocarTitulo(orden, key) };
    setOrdenOverride(nuevo);
    // 🔴 Se recuerda SOLO durante la visita (sessionStorage): la próxima vez la
    // lista vuelve a abrir por «más viejo sin pagar» (`ORDEN_AL_ABRIR`).
    guardarOrdenDeLaVisita("fg_orden_cxc", nuevo);
  }

  // ▲/▼ chico, la MISMA flecha de todas las tablas (`lib/orden-tabla.ts`).
  const sortArrow = (key: SortKey) => flecha({ col: sortKey, dir: sortDir }, key);

  // ── Actions ──────────────────────────────────────────

  // Envío real desde el sistema (Resend) con estado de cuenta multi-empresa
  // adjunto. Reemplaza al viejo mailto:. El modal resuelve el destinatario y
  // permite editarlo, así que ya no exigimos client.correo acá.
  function openEmail(client: ConsolidatedClient) {
    setEmailClient(client);
  }

  // WhatsApp al celular (o teléfono) del cliente con el estado de cuenta
  // prellenado. Los usuarios cobran por WhatsApp — mailto: solo no alcanza.
  function openWhatsApp(client: ConsolidatedClient) {
    const href = waHref(telefonoParaWhatsApp(client.celular, client.telefono), buildEmailBody(client));
    if (!href) { showToast("Este cliente no tiene teléfono — cárgalo en su ficha."); return; }
    window.open(href, "_blank");
    anotarEnvio(client, "whatsapp");
  }

  // Copia el mensaje de cobro al portapapeles (para pegar donde sea).
  function copyMessage(client: ConsolidatedClient) {
    navigator.clipboard.writeText(`${buildEmailSubject(client)}\n\n${buildEmailBody(client)}`)
      .then(() => { showToast("Mensaje copiado — pégalo en WhatsApp o correo"); anotarEnvio(client, "copia"); })
      .catch(() => showToast("No se pudo copiar. Intenta de nuevo."));
  }

  // ── «Cobrar» ────────────────────────────────────────────────
  //
  // 🔴 EL CORREO SE MANDA CON UN CLIC Y SE PUEDE DESHACER 5 SEGUNDOS. El POST
  // real ocurre recién al vencer el plazo, así que «Deshacer» no cancela un
  // correo que ya salió: impide que salga. Es el patrón `useUndoAction` del
  // sistema, el mismo de depositar y de eliminar.
  function programarCorreo(datos: CorreoProgramado) {
    scheduleAction({
      id: `cxc-correo-${datos.codigo}`,
      message: `Correo enviado a ${datos.destinatario}`,
      execute: async () => {
        const res = await fetch("/api/cxc/enviar-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(datos),
        });
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          showToast(d?.error || "No se pudo enviar el correo. Intenta de nuevo.");
          return;
        }
        recargarEnvios();
      },
    });
  }

  // ── Mandar a varios ─────────────────────────────────────────
  const codigoDe = (c: ConsolidatedClient) =>
    Object.values(c.companies).find((x) => x?.codigo)?.codigo ?? c.nombre_normalized;

  function alternarSeleccion(client: ConsolidatedClient) {
    const codigo = codigoDe(client);
    setSeleccion((previa) => {
      const siguiente = new Set(previa);
      if (siguiente.has(codigo)) siguiente.delete(codigo);
      else siguiente.add(codigo);
      return siguiente;
    });
  }

  /**
   * La casilla del encabezado selecciona LO FILTRADO, no el universo entero.
   * 🔴 Y solo a los que se cobran: al saldo a favor no se le manda un cobro.
   */
  function alternarSeleccionTodos() {
    setSeleccion((previa) => {
      const todos = filtered.filter((c) => seLeCobra(c.total)).map(codigoDe);
      const yaEstaban = todos.length > 0 && todos.every((c) => previa.has(c));
      return yaEstaban ? new Set<string>() : new Set(todos);
    });
  }

  async function cobrarALosSeleccionados() {
    const elegidos = filtered.filter((c) => seleccion.has(codigoDe(c)));
    if (elegidos.length === 0) return;
    setEnviandoLote(true);
    try {
      const res = await fetch("/api/cxc/cobrar-lote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientes: elegidos.map((c) => ({
            codigo: codigoDe(c),
            nombre: nombreDeCliente(c),
            nombreNormalizado: c.nombre_normalized,
          })),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { showToast(d?.error || "No se pudo enviar el lote. Intenta de nuevo."); return; }
      // 🔴 Los que quedaron fuera se dicen POR NOMBRE, no como un número.
      const fuera = Array.isArray(d?.sinCorreo) && d.sinCorreo.length > 0
        ? ` · sin correo: ${d.sinCorreo.join(", ")}`
        : "";
      const fallidos = d?.correosFallidos > 0 ? ` · ${d.correosFallidos} no salieron` : "";
      showToast(`${d?.correosEnviados ?? 0} correos enviados${fallidos}${fuera}`);
      setSeleccion(new Set());
      recargarEnvios();
    } catch {
      showToast("No se pudo enviar el lote. Intenta de nuevo.");
    } finally {
      setEnviandoLote(false);
    }
  }

  // 🔴 EL SEGUIMIENTO DE COBRO NO EXISTE EN ESTE MÓDULO (Daniel, 14-ago-2026,
  // textual: *"sobre darle seguimiento no es algo que quiero para ese módulo,
  // llamo al cliente por fuera y ya"*). Acá vivía `handleQuickMarkContacted`,
  // que escribía en `cxc_contact_log` desde las opciones "Ya contacté ·
  // Llamada/Visita" del menú "···" — y lo escrito no se pintaba en NINGUNA
  // parte: `contactLog` llegaba como prop a la tabla y a la tarjeta del celular
  // y no se desestructuraba en ninguna de las dos. Medido: la tabla tiene 141
  // filas, todas entre el 22-mar y el 16-abr-2026, cero en los últimos 90 días.
  // La tabla y sus filas QUEDAN (son historia y no molestan); lo que se retiró
  // es el camino que las escribía sin que nadie las leyera.

  // 🔴 EL GUARDADO DE CONTACTO SE RETIRÓ DE ACÁ (24-ago-2026). `handleSaveEdit`
  // escribía en `cxc_client_overrides` y sincronizaba el directorio, y **no lo
  // llamaba nadie**: la edición de contacto vive en la ficha del cliente
  // (`/clientes/[codigo]`) desde que se retiró el formulario de `ContactPanel`.
  // Lo que quedaba era el camino de escritura sin ninguna puerta que lo abriera.
  //
  // ⚠️ La tabla `cxc_client_overrides` NO se toca y se sigue LEYENDO en
  // `useAdminData` (un override guardado antes le sigue ganando al maestro).

  // 🩸 ACÁ VIVÍA `buildExportSubtitle`, que armaba a mano el subtítulo de los
  // papeles viejos. Lo reemplaza `subtituloDelPapel()` en `lib/cxc/descargas.ts`
  // — el mismo texto para el PDF y para el título del Excel, que es lo que
  // impide que un formato diga de qué empresa es y el otro no.

  // ── Render ────────────────────────────────────────────

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <p className="text-red-500 text-sm">{loadError}</p>
        <button onClick={loadData} className="text-sm bg-black text-white px-4 py-2 rounded-md hover:bg-gray-800 active:scale-[0.97] transition-all">Reintentar</button>
      </div>
    );
  }

  // 🔴 EL ENCABEZADO Y LAS PESTAÑAS VAN PRIMERO, TAMBIÉN MIENTRAS CARGA
  // (19-sep-2026). 🩸 Esta rama dibujaba cinco filas grises SIN `AppHeader` y
  // sin la tira de pestañas: al llegar el dato aparecían las dos cosas de golpe
  // y TODA la lista bajaba de un salto. Un esqueleto que no ocupa el lugar de
  // lo que viene no arregla el parpadeo, lo convierte en un empujón — que se
  // siente peor. El encabezado no necesita ningún dato para dibujarse, así que
  // no hay razón para hacerlo esperar.
  if (loading) {
    return (
      <div>
        {/* Mientras carga se dice lo mismo que se va a decir después: con
            `CXC_CELULAR` el título grande lo pone `PanelCxcCelular`, así que
            el layout no lo agrega ni por un instante. */}
        <AppHeader module="Cuentas por cobrar" tituloEnLaPantalla={CXC_CELULAR} />
        {/* El mismo alto y el mismo borde que `TabsCartera`: sus botones son
            `min-h-[44px]` dentro de un contenedor con `pt-2`. No se dibujan las
            pestañas de verdad porque cuáles van depende del rol. */}
        <div className="max-w-6xl mx-auto px-4 pt-2">
          <div className="min-h-[44px] border-b border-gray-200" />
        </div>
        <div className="max-w-6xl mx-auto px-4 py-8">
          {[...Array(5)].map((_, i) => <SkeletonRow key={i} />)}
        </div>
      </div>
    );
  }

  // 🔴 DESCARGA TODO EL QUE VE EL MÓDULO — también el VENDEDOR (8-sep-2026).
  // Daniel, textual: *«que lo pueda usar igual que yo, a todo su poder»*. Era
  // solo admin y secretaria, y el vendedor es justamente el que sale a cobrar
  // con la lista en la mano. La lista de roles se DERIVA de `veCxc()`, la misma
  // que abre la pantalla: quien entra, descarga.
  const canExport = veCxc(userRole);
  // Solo el grupo: en la cartera de Boston no se dibuja (el envío es de las 6).
  const conWhatsApp = ESTADO_CUENTA_WHATSAPP_2026_11 && puedeMandarPorWhatsApp(userRole) && !esCarteraBoston;

  return (
    <PullToRefresh onRefresh={loadData}>
    <div>
      {/* 🔴 EN EL CELULAR LA CARTERA DEL GRUPO YA DICE «Por cobrar» en grande
          (`PanelCxcCelular`): el layout no pone otro título. En Boston no —esa
          pantalla no trae título propio— y ahí sí lo pone el layout. */}
      <AppHeader module="Cuentas por cobrar" tituloEnLaPantalla={CXC_CELULAR && (tab === "grupo" || CXC_BOSTON_COMO_GRUPO_CELULAR)} />

      {/* 🔴 EN EL CELULAR LAS PESTAÑAS SE VAN DE LA CARTERA DEL GRUPO
          (24-sep-2026): Boston es un botón arriba a la derecha de la lista, y
          el alto que ocupaban vuelve a los clientes. En Boston SÍ se dibujan —
          es la única forma de volver— y en la computadora no cambia nada. */}
      <div className={CXC_CELULAR && (tab === "grupo" || CXC_BOSTON_COMO_GRUPO_CELULAR) ? "hidden lg:block" : undefined}>
        <TabsCartera role={userRole} tab={tab} onTab={setTab} />
      </div>

      {tab === "boston" ? (
        // 🔴 La pestaña de Boston del ADMIN monta la MISMA cartera que ve David
        // (23-sep-2026): una sola pantalla de Boston, no dos. Con el
        // interruptor apagado, la pestaña de siempre.
        VENTAS_BOSTON ? (
          <CarteraBoston
            onGrupo={(empresa) => { setTab("grupo"); setCompanyFilter(empresa); }}
            empresasDelGrupo={empresaRestriction ? [] : cxcCompanies}
          />
        ) : (
          <div className="max-w-6xl mx-auto px-4 py-4 pb-16">
            <BostonTab />
          </div>
        )
      ) : (
      <>

      {CXC_CELULAR ? (
        <PanelCxcCelular
          filtered={filtered}
          roleClients={kpiClients}
          cxcCompanies={cxcCompanies}
          search={search}
          setSearch={setSearch}
          riskFilter={riskFilter}
          setRiskFilter={handleRiskFilterChange}
          companyFilter={companyFilter}
          setCompanyFilter={setCompanyFilter}
          onCobrar={abrirCobrarCelular}
          onEnviarEstado={abrirEnviarCelular}
          diasSinPagarDe={diasSinPagarDe}
          canExport={canExport}
          onDescargar={descargar}
          empresaRestriction={empresaRestriction}
          onSyncedNow={() => loadData()}
          avisoMontos={avisoMontos}
          onBoston={pestanasCxc(userRole).some((p) => p.key === "boston") ? () => setTab("boston") : null}
          whatsapp={conWhatsApp}
          vacioExtra={conVerCliente ? <VerClienteSinSaldo search={search} codigosConSaldo={codigosConSaldo} forma="celular" /> : null}
        />
      ) : (
      <PanelCxcMobile
        filtered={filtered}
        roleClients={kpiClients}
        cxcCompanies={cxcCompanies}
        search={search}
        setSearch={setSearch}
        riskFilter={riskFilter}
        setRiskFilter={handleRiskFilterChange}
        companyFilter={companyFilter}
        setCompanyFilter={setCompanyFilter}
        onOpenEstado={openEstadoCuenta}
        onCobrar={abrirCobrar}
        sinPagar={avisoSinPagar}
        sinPagarActivo={sinPagarActivo}
        onToggleSinPagar={toggleSinPagar}
        avisoSinPagarDe={avisoSinPagarDe}
        marcaEnvioDe={marcaEnvioDe}
        canExport={canExport}
        onDescargar={descargar}
        empresaRestriction={empresaRestriction}
        onSyncedNow={() => loadData()}
        avisoMontos={avisoMontos}
      />
      )}

      <div className="hidden lg:block max-w-6xl mx-auto px-6 py-8">

      {/* Estados de cuenta por WhatsApp de la semana (27-nov-2026): admin y secretaria. */}
      {conWhatsApp && !ESTADO_CUENTA_EN_EL_CLIENTE_2026_11 && <EstadosPorWhatsApp celular={false} />}

      {/* Apple (4-oct-2026, apagado): el total y lo de +90 días primero, con
          la frescura a la derecha. Reemplaza la frescura y «Actualizar ahora»
          de la fila de filtros. */}
      {CXC_APPLE_2026_10 && (
        <CabeceraCxcApple clientes={kpiClients} companyFilter={companyFilter} onSuccess={() => loadData()} />
      )}

      {/* ── UNA SOLA LÍNEA DE FILTROS (5-sep-2026) ──────────────────────────
          🩸 Eran SEIS bloques antes del primer cliente: la frescura por su
          cuenta, el aviso de rechazos, una línea que solo tenía el botón
          Exportar, un buscador de ancho completo, cuatro píldoras de tramo y el
          conteo «N de M clientes». Ahora quedan DOS: esta línea y la tira de
          totales pegada a la tabla.

          El orden es el del uso: primero se elige la empresa, después se busca,
          y a la derecha —lejos de los controles, para no tocarlos sin querer—
          la frescura del dato y los dos botones.

          ⚠️ El buscador es ANGOSTO a propósito (~230 px): a ancho completo
          empujaba todo lo demás a otro renglón, y lo que se teclea son tres o
          cuatro letras del nombre, no una frase. */}
      <div className="mb-3 flex flex-wrap items-center gap-3">
        {cxcCompanies.length > 1 && (
          <select
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
            disabled={!!empresaRestriction}
            aria-label="Empresa"
            className="border border-gray-200 rounded-lg px-3 min-h-[44px] text-sm focus:outline-none focus:ring-1 focus:ring-gray-300 bg-white disabled:opacity-60"
          >
            <option value="all">{CXC_EMPRESA_BAJO_EL_TITULO ? "Todas las empresas" : ROTULO_TODAS}</option>
            {cxcCompanies.map((co) => <option key={co.key} value={co.key}>{co.name}</option>)}
          </select>
        )}

        <div className={BUSCADOR_IZQUIERDA_LLENA_2026_11 ? "relative min-w-[230px] flex-1 md:order-first" : "relative w-[230px]"}>
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente…"
            aria-label="Buscar cliente"
            className="w-full pl-10 pr-3 min-h-[44px] bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* La frescura, empujada a la derecha y en texto tenue: se lee ANTES de
            creerle a un número, pero no compite con los controles. */}
        <div className="ml-auto flex items-center gap-3">
          {!CXC_APPLE_2026_10 && (
          <SyncStatus
            tabla="estadocuenta"
            empresasEsperadas={CXC_GRUPO_EMPRESA_KEYS}
            empresaLabels={EMPRESA_KEY_TO_NAME}
          />
          )}
          {canExport && (
            <div className="relative">
              {/* 🔴 «Descargar», no «Exportar» (8-sep-2026): el sistema entero
                  dice «Descargar» — el diccionario de la casa lo manda y los
                  otros módulos ya lo cumplen. Mismo botón, mismo lugar, mismo
                  color; cambia el verbo y lo que ofrece. */}
              <button
                onClick={() => setShowExport(!showExport)}
                aria-haspopup="menu"
                aria-expanded={showExport}
                className={`text-sm px-4 rounded-lg font-medium active:scale-[0.97] transition-all flex items-center gap-2 min-h-[44px] ${CLASE_BOTON_DESCARGAR}`}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                Descargar
              </button>
              {showExport && (<>
                {/* modal-cabe: fondo invisible que cierra el menú «Descargar»; no es un panel. */}
                <div className="fixed inset-0 z-10" onClick={() => setShowExport(false)} />
                <div className={vidrioSobre("absolute right-0 mt-2 bg-white border border-gray-200 rounded-lg shadow-lg z-20 w-80 py-1")}>
                  <MenuDescargar
                    onDescargar={(clave, formato) => { setShowExport(false); void descargar(clave, formato); }}
                  />
                </div>
              </>)}
            </div>
          )}
          {/* 🔴 4-oct-2026: con `CXC_APPLE_2026_10` apagado, la misma línea de
              frescura (con él, va en `CabeceraCxcApple`). */}
          {!CXC_APPLE_2026_10 && (
          <LineaDeFrescura
            forma="computadora"
            tabla="estadocuenta"
            empresas={CXC_GRUPO_EMPRESA_KEYS}
            opciones={opcionesActualizarCxc(companyFilter)}
            secuencial={companyFilter === "all"}
            onSuccess={() => loadData()}
          />
          )}
        </div>
      </div>

      {/* Qué se quedó AFUERA de estos totales. Pegado a la frescura porque
          contestan la misma pregunta: "¿le puedo creer a este número?".
          Acotado a las 6 del grupo por el servidor: Boston lo dice en SU
          pestaña. Sin rechazos no se dibuja nada. */}
      <AvisoRechazosSwitch texto={avisoMontos} className="mb-4" />

      {/* Smart empty state: no CXC data loaded */}
      {!loading && roleClients.length === 0 && (
        <div className="flex flex-col items-center py-16 text-center mb-8">
          <p className="text-sm font-medium text-gray-500 mb-1">No hay datos de cartera cargados</p>
          <p className="text-xs text-gray-400 mb-4 max-w-xs">Los datos de cartera se actualizan automáticamente desde Switch.</p>
          {/* Botón "Importar archivo de cartera" → /upload OCULTO: upload manual
              de CSV deprecado (el sync de Switch cubre la carga). La página
              /upload sigue viva y accesible por URL directa. */}
        </div>
      )}

      {/* La tira de totales va PEGADA a la tabla, en su misma grilla: cada
          total queda parado sobre su columna. El buscador y el selector de
          empresa viven arriba, en la única línea de filtros. */}
      <TiraTotales
        roleClients={kpiClients}
        riskFilter={riskFilter}
        onRiskFilterChange={handleRiskFilterChange}
        sinPagar={avisoSinPagar}
        sinPagarActivo={sinPagarActivo}
        onToggleSinPagar={toggleSinPagar}
      />

      <ClientTable
        filtered={filtered}
        roleCompanies={cxcCompanies}
        companyFilter={companyFilter}
        toggleSort={toggleSort}
        sortArrow={sortArrow}
        onCobrar={abrirCobrar}
        onOpenEstado={openEstadoCuenta}
        seleccion={seleccion}
        onSeleccionar={alternarSeleccion}
        onSeleccionarTodos={alternarSeleccionTodos}
        avisoSinPagarDe={avisoSinPagarDe}
        marcaEnvioDe={marcaEnvioDe}
        onQuitarFiltros={
          CXC_BUSCAR_SIN_FILTRO_ESCONDIDO && search && (riskFilter !== "all" || sinPagarActivo)
            ? () => { setRiskFilter("all"); setSinPagar(""); }
            : null
        }
        vacioExtra={conVerCliente ? <VerClienteSinSaldo search={search} codigosConSaldo={codigosConSaldo} forma="computadora" /> : null}
      />

      {/* Mandar a varios: UN correo por DIRECCIÓN, nunca uno por cliente. */}
      <BarraSeleccion
        clientes={filtered
          .filter((c) => seleccion.has(codigoDe(c)))
          .map((c) => ({
            codigo: codigoDe(c),
            nombre: nombreDeCliente(c),
            correo: c.correo || null,
            total: c.total,
          }))}
        onQuitarSeleccion={() => setSeleccion(new Set())}
        onCobrarATodos={cobrarALosSeleccionados}
        enviando={enviandoLote}
      />
      </div>
      </>
      )}

      {/* Solo con el interruptor APAGADO (`ESTADO_CUENTA_UN_BOTON_2026_10`):
          el cajón de solo lectura. PRENDIDO, el botón único abre directo
          `HojaCobrar` — ver `ContactPanel` y `PanelCxcMobile`. */}
      <EstadoCuentaDrawer
        client={estadoClient}
        companyFilter={companyFilter}
        onClose={() => setEstadoClient(null)}
        onCobrar={(c) => { setEstadoClient(null); abrirCobrar(c); }}
      />

      {/* «Escribirlo yo»: el formulario completo de siempre, con destinatario,
          asunto y cuerpo editables. NO se borró — es la salida para el caso que
          la hoja de un clic no cubre.
          ⚠️ Ya no recibe `companyFilter`: lo que se manda son SIEMPRE las 6
          empresas y eso lo decide el servidor. */}
      <EnviarEmailModal
        client={emailClient}
        onClose={() => setEmailClient(null)}
        onSent={(msg) => { showToast(msg); recargarEnvios(); }}
      />

      <HojaCobrar
        client={cobrarClient}
        companyFilter={companyFilter}
        onClose={() => volverDeCobrar()}
        onCerrarAlSalir={() => setCobrarClient(null)}
        salidasAlAbrir={enviarAlAbrir}
        onProgramarCorreo={programarCorreo}
        onWhatsApp={openWhatsApp}
        onCopiar={copyMessage}
        onEscribirloYo={openEmail}
        marcaEnvio={cobrarClient ? marcaEnvioDe(cobrarClient) : null}
        totalDeLaFila={cobrarDesdeCelular && cobrarClient ? cobrarClient.total : null}
        ultimoPagoTexto={cobrarDesdeCelular && cobrarClient && !CXC_DESGLOSE_CELULAR_2026_11 ? textoUltimoPagoDe(cobrarClient, hoy, pagosNoLeidos) : null}
        desglose={
          cobrarDesdeCelular && cobrarClient && CXC_DESGLOSE_CELULAR_2026_11
            ? empresasDelCliente(cobrarClient, nombrePorKeyCelular, {})
            : null
        }
        hrefDocumentos={
          cobrarDesdeCelular && cobrarClient
            ? `/cxc/cliente/${encodeURIComponent(codigoDe(cobrarClient))}`
            : null
        }
      />

      {pendingUndo && (
        <UndoToast
          message={pendingUndo.message}
          startedAt={pendingUndo.startedAt}
          onUndo={undoAction}
        />
      )}

      <Toast message={toast} />
    </div>
    </PullToRefresh>
  );
}
