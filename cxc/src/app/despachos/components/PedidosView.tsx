"use client";

// Guías › «Pedidos» (5-oct-2026, `PEDIDOS_BODEGA_2026_10`). La pregunta de la
// pantalla: «¿qué pedidos me faltan por preparar?». Lista del más viejo al más
// nuevo; un toque cambia Pendiente ↔ Preparado. 🔴 Sin enlace a Etiquetas ni
// a Guías (Daniel, 5-oct-2026). Solo LEE lo que trajo el cron de madrugada:
// «Actualizar» trae las 6 empresas por `sync-now` (módulo «pedidos»), A LA VEZ
// desde el 15-nov-2026 (`PEDIDOS_ACTUALIZAR_EN_PARALELO`).

import { NBSP, TEXTOS_SIN_PARTIR } from "@/lib/ui/revision-110-ajustes";
import { ROTULO_TODAS } from "@/lib/ventas/rotulo-empresas";
import { useReleerAlVolver } from "@/lib/hooks/useReleerAlVolver";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { DESPACHOS_RAPIDO_2026_12 } from "@/lib/ui/despachos-rapido-2026-12";
import { Check, Pencil, Printer, Undo2 } from "lucide-react";
import { ConfirmModal } from "@/components/ui";
import { SwipeableRow, type SwipeAction } from "@/components/ui";
import UndoToast from "@/components/UndoToast";
import { useUndoAction } from "@/lib/hooks/useUndoAction";
import { GESTOS_IPHONE_2026_11 } from "@/lib/ui/gestos-iphone-2026-11";
import { AJUSTES_APPLE_6_2026_10 as CIRCULO } from "@/lib/ajustes-apple-6-2026-10";
import { ESTADOS_CELULAR_2026_11 as ESTADOS_CELULAR, PEDIDOS_CELULAR_2026_11 as PEDIDOS_CELULAR } from "@/lib/ui/celular-optimizar-2026-11";
import LineaDeFrescura from "@/components/shared/LineaDeFrescura";
import { PEDIDOS_ACTUALIZAR_EN_PARALELO } from "@/lib/ui/velocidad-2026-11";
import { CLASE_BOTON_TEXTO, CLASE_FILA_MENU, ChipSelector, EnLaBarra, IconoBarra, useHayBarraCelular } from "@/components/celular/BarraDeControles";
import {
  PEDIDOS_LINEA_DE_LA_PESTANA,
  PEDIDOS_EMPRESA_SIN_PREFIJO,
  PEDIDOS_IMPRESORA_EN_EL_TITULO,
  PEDIDOS_FIRMA_EN_UNA_LINEA,
  PEDIDO_REGRESO_EN_EL_TITULO,
  PEDIDOS_BOTONES_44,
  PEDIDOS_REFRESCO_AUTOMATICO,
  PEDIDOS_REFRESCO_MS,
  nombreConMayuscula,
  horaSinPartir,
} from "@/lib/ui/revision-110-despachos";
import { useToast } from "@/components/ToastSystem";
import { Aviso } from "@/components/ui/Aviso";
import { ThOrden, useOrdenTabla } from "@/components/ui/OrdenTabla";
import { verPdf } from "@/lib/compartir-archivo";
import { fmtDate } from "@/lib/format";
import { fechaPanamaDe, hoyPanama } from "@/lib/fecha-panama";
import { B2B_EMPRESA_KEYS, nombreCortoEmpresa } from "@/lib/empresa-mapping";
import PedidoBultos, { type PedidoDelDetalle } from "./PedidoBultos";
import PedidoAbierto from "./PedidoAbierto";
import { MUESTRAS_2026_11 as MUESTRAS, lineaDeEsperaDelPedido } from "@/lib/guias/muestras";
import { useAtrasCierra } from "@/lib/hooks/useAtrasCierra";
import { PEDIDO_CON_ACCION_EN_DETALLE } from "@/lib/ui/uso-2026-11";
import { MANTENER_PRESIONADO_2026_11 } from "@/lib/ui/mantener-presionado-2026-11";
import { ponerGlobito } from "@/lib/globito";
import { PEDIDOS_CONTEOS_2026_11 as CONTEOS, PEDIDOS_EMPRESA_JUNTO_A_IMPRIMIR, conteosPorEstado, lineaDeResumen, lineaMasViejo, textoMonto } from "@/lib/ui/pedidos-conteos-2026-11";
import { BULTOS_EN_EL_PEDIDO } from "@/lib/ui/revision-110-61";
import { PEDIDOS_PIPELINE_2026_11, ROTULO_VENTANA_FACTURADOS } from "@/lib/guias/facturados-sin-guia";
import PipelinePedidos from "./PipelinePedidos";
import FacturadosLista, { type Facturado, type FacturadoQuitado } from "./FacturadosLista";
import { claveQuitada } from "@/lib/ui/facturados-quitar-2026-11";
import { FACTURADOS_ANTERIORES_2026_11, esAnterior } from "@/lib/ui/facturados-anteriores-2026-11";
import { FACTURADOS_POR_CLIENTE_2026_11, agruparPorCliente, rotuloHabiles } from "@/lib/ui/facturados-por-cliente-2026-11";
import { facturaParaMostrar } from "@/lib/guias/numero-factura";
import {
  PEDIDOS_BULTOS_2026_10 as BULTOS,
  ESTADOS_BULTOS,
  ROTULO_ESTADO_BULTOS,
  estadoLeido,
  faltaParaVerificar,
  textoUnidades,
  tituloDeFirmas,
  ultimaFirma,
  siguienteEstado,
  type EstadoBultos,
} from "@/lib/guias/pedidos-bultos";
import {
  PEDIDOS_FLUJO_SIMPLE_2026_10 as SIMPLE,
  ESTADOS_FLUJO_SIMPLE,
  ROTULO_ESTADO_FLUJO_SIMPLE,
  PESTANA_FLUJO_SIMPLE,
  MAX_NOTA_MUESTRA,
  lineaEsperaMuestra,
  estadoFlujoSimpleLeido,
  pasoAlDeslizar,
  ultimaFirmaFlujoSimple,
  diasEnPreparado,
  preparadoViejo,
  lineaPreparadoHaceDias,
  validarCantidadBultos,
  type EstadoFlujoSimple,
  type FirmasFlujoSimple,
} from "@/lib/guias/pedidos-flujo-simple";
import {
  PEDIDOS_BODEGA_ROLES,
  PEDIDOS_TABLA_2026_10 as NUEVO,
  ROTULO_ESTADO,
  PEDIDOS_POR_EMPRESA_2026_10 as POR_EMPRESA,
  abreviarEmpresa,
  agruparPorEmpresa,
  haceDias,
  haceDiasCorto,
  diasDesde,
  fechaDeAntiguedad,
  lineaDePendientes,
  lineaDePendientesCorta,
  lineaDeLaPestana,
  tituloPedidosImpresos,
  vendedorEnPantalla,
  porVendedor,
  antiguedadCompleta,
  type EstadoPedido,
  type PedidoBodega,
} from "@/lib/guias/pedidos-bodega";

type Filtro = EstadoPedido | EstadoBultos | EstadoFlujoSimple | "facturado";
/**
 * 🔴 Con el flujo SIMPLIFICADO (7-oct-2026) son CUATRO chips: Pendiente →
 * Preparado → Facturado → Despachado. Con bultos (lo de hoy) son tres:
 * Pendiente → Terminado (bodega) → Recibido (la secretaria) → Etiquetas.
 * Apagados los dos, quedan los de siempre.
 */
const CHIPS: { value: Filtro; label: string }[] = SIMPLE
  ? ESTADOS_FLUJO_SIMPLE.map((e) => ({ value: e, label: PESTANA_FLUJO_SIMPLE[e] }))
  : BULTOS
  ? ESTADOS_BULTOS.map((e) => ({ value: e, label: `${ROTULO_ESTADO_BULTOS[e]}s` }))
  : [
      { value: "pendiente", label: "Pendientes" },
      { value: "preparado", label: "Preparados" },
    ];

/** n.º 58: cómo se nombra cada pestaña en la línea de arriba («12 en preparación»). */
const NOMBRE_DE_LA_PESTANA: Record<EstadoFlujoSimple, { singular: string; plural: string }> = {
  pendiente: { singular: "pendiente", plural: "pendientes" },
  en_preparacion: { singular: "en preparación", plural: "en preparación" },
  preparado: { singular: "preparado", plural: "preparados" },
  recibido: { singular: "recibido", plural: "recibidos" },
};

/** n.º 62: «Preparado · Julio · 4:00 p. m.» — el nombre con mayúscula y la hora sin partir. */
function firmaParaLeer(t: string | null): string | null {
  if (!t || !PEDIDOS_FIRMA_EN_UNA_LINEA) return t;
  const partes = t.split(" · ");
  if (partes.length >= 3) partes[1] = nombreConMayuscula(partes[1]);
  return horaSinPartir(partes.join(" · "));
}

const ALTO_BOTON_FILA = PEDIDOS_BOTONES_44 ? "h-11 sm:h-9" : "h-9";

const clave = (p: Pick<PedidoBodega, "empresa_key" | "pedido_switch_id">) => `${p.empresa_key}:${p.pedido_switch_id}`;

/** Lo que el detalle con bultos necesita de la fila. */
/** El rótulo del estado, con los tres juegos: los 2 de hoy, los 3 con bultos y los 3 del flujo simple. */
const rotuloDe = (e: PedidoBodega["estado"]): string =>
  e === "pendiente" || e === "preparado"
    ? ROTULO_ESTADO[e]
    : e === "recibido" || e === "en_preparacion"
    ? ROTULO_ESTADO_FLUJO_SIMPLE[e]
    : ROTULO_ESTADO_BULTOS[e];

const detalleDe = (p: PedidoBodega): PedidoDelDetalle => ({
  empresa_key: p.empresa_key,
  pedido_switch_id: p.pedido_switch_id,
  secuencial: p.secuencial,
  cliente_codigo: p.cliente_codigo,
  cliente_nombre: p.cliente_nombre,
});

/** `?empresa=` de un enlace (Vista general); cualquier otra cosa = «todas». */
function empresaDelEnlace(): string {
  if (typeof window === "undefined") return "todas";
  const e = new URLSearchParams(window.location.search).get("empresa") ?? "";
  return (B2B_EMPRESA_KEYS as readonly string[]).includes(e) ? e : "todas";
}

export default function PedidosView({
  puedeMarcar = true,
  /** 🔴 «Verificado» lo marca la secretaria (y admin), nunca bodega. */
  puedeRecibir = false,
  puedeCambiarBultos = false,
  onDetalle,
}: {
  puedeMarcar?: boolean;
  puedeRecibir?: boolean;
  /** Revisión 110 · 61: bodega y admin cambian los bultos de un Preparado (el servidor decide igual). */
  puedeCambiarBultos?: boolean;
  /** Revisión 110 · n.º 63: avisa a la página si hay un pedido abierto (para callar el título «Pedidos ▾»). */
  onDetalle?: (abierto: boolean) => void;
}) {
  const barra = useHayBarraCelular();
  // El pedido abierto en el detalle con bultos; `null` = la lista.
  const [abierto, setAbierto] = useState<PedidoDelDetalle | null>(null);
  // El gesto de volver cierra el pedido y deja en la lista (`useAtrasCierra`).
  const volverDelPedido = useAtrasCierra(!!abierto, () => {
    setAbierto(null);
    void cargar();
  });
  const { toast } = useToast();
  const [pedidos, setPedidos] = useState<PedidoBodega[] | null>(null);
  const [actualizado, setActualizado] = useState<string | null>(null);
  // 🔴 Las empresas que ESTA persona ve, según el SERVIDOR (`empresasQueVe`):
  // el chip no puede ofrecer Vistana a Julio y devolverle una lista vacía.
  const [susEmpresas, setSusEmpresas] = useState<readonly string[]>(B2B_EMPRESA_KEYS);
  const [error, setError] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>("pendiente");
  // «Facturados» (26-nov-2026): facturas sin guía. null = todavía no se leyó.
  const [facturados, setFacturados] = useState<Facturado[] | null>(null);
  const [errorFacturados, setErrorFacturados] = useState(false);
  // «Quitar» (27-nov-2026, `FACTURADOS_QUITAR_2026_11`): lo dice el SERVIDOR.
  const [quitadas, setQuitadas] = useState<FacturadoQuitado[]>([]);
  // «Ver anteriores» (29-nov-2026): las que pasaron el corte; no cuentan en el paso.
  const [anteriores, setAnteriores] = useState<Facturado[]>([]);
  const [puedeQuitar, setPuedeQuitar] = useState(false);
  // «Ver quitadas» arranca SIEMPRE plegado (Daniel, 27-nov-2026): cada lectura
  // de la lista —entrar, cambiar de paso, volver, «Actualizar», deslizar— lo
  // vuelve a plegar. No se recuerda en ningún lado; solo el botón lo abre.
  const [plegarQuitadas, setPlegarQuitadas] = useState(0);
  // v2: filtro simple; abre SIEMPRE en «Todas» y no se acota por persona (Daniel, 5-oct-2026).
  // 27-nov-2026: si llega desde Vista general con `?empresa=`, abre en ESA (solo al entrar).
  const [empresa, setEmpresa] = useState("todas");
  useEffect(() => setEmpresa(empresaDelEnlace()), []);
  // La fecha exacta se ve al pasar el mouse (title) o al tocar la celda.
  const [fechaAbierta, setFechaAbierta] = useState<string | null>(null);
  // AJUSTES_APPLE_6: el círculo se llena (o se vacía) un instante antes de que
  // el pedido pase a la otra lista, como en Recordatorios de iOS.
  const [enTransito, setEnTransito] = useState<ReadonlySet<string>>(new Set());
  /**
   * 🔴 CAMBIAR DE ESTADO PIDE CONFIRMAR (Daniel, 7-oct-2026: *«al menos que al
   * poner, ponga botón de confirmar para que no se le vaya sin querer»*). Era
   * un toque y con el dedo en la lista se marcaba un pedido ajeno sin querer.
   * Un pedido marcado por error hace que lo prepare o lo verifique quien no
   * debía, y la regla de los dos pares de ojos vive de esa firma.
   */
  const [porConfirmar, setPorConfirmar] = useState<{ pedido: PedidoBodega; destino: EstadoBultos } | null>(null);

  const lecturaPedidos = useRef(0);
  const lecturaFacturados = useRef(0);
  async function cargarFacturados() {
    const mia = ++lecturaFacturados.current;
    if (!PIPELINE) return;
    try {
      const r = await fetch("/api/guias/pedidos/facturados", { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as { facturados: Facturado[]; anteriores?: Facturado[]; quitadas?: FacturadoQuitado[]; puedeQuitar?: boolean };
      if (mia !== lecturaFacturados.current) return;
      setFacturados(d.facturados);
      setAnteriores(FACTURADOS_ANTERIORES_2026_11 ? d.anteriores ?? [] : []);
      setQuitadas(d.quitadas ?? []);
      setPuedeQuitar(!!d.puedeQuitar);
      setErrorFacturados(false);
    } catch {
      if (mia === lecturaFacturados.current) setErrorFacturados(true);
    }
  }

  async function cargar(fondo = false, sinPlegar = false) {
    if (!sinPlegar) setPlegarQuitadas((n) => n + 1);
    // Sin esperar: la lista de pedidos no depende de las facturas.
    void cargarFacturados();
    // 🔴 Varias lecturas pueden cruzarse (una por empresa al «Actualizar»): solo pinta la última pedida.
    const mia = ++lecturaPedidos.current;
    try {
      const r = await fetch("/api/guias/pedidos", { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as { pedidos: PedidoBodega[]; actualizado: string | null; empresas?: string[] };
      if (mia !== lecturaPedidos.current) return;
      setPedidos(d.pedidos);
      setActualizado(d.actualizado);
      if (d.empresas?.length) setSusEmpresas(d.empresas);
      setError(false);
    } catch {
      // El refresco de fondo (n.º 65) falla en silencio: la lista se queda y
      // el siguiente lo vuelve a intentar.
      if (fondo || mia !== lecturaPedidos.current) return;
      // Con la lista ya en pantalla (refresco al cambiar de pestaña), se deja
      // lo que hay y se avisa; solo la primera carga cae al aviso rojo.
      if (pedidos === null) setError(true);
      else toast("No se pudo actualizar la lista. Intenta de nuevo.", "warning");
    }
  }
  useEffect(() => { void cargar(); }, []);
  // 🔴 Al volver a la ventana se relee la BASE en segundo plano (nunca Switch).
  useReleerAlVolver(() => void cargar(true));
  // 🔴 Revisión 110 · n.º 65 (Daniel, 14-nov-2026): la lista se vuelve a leer
  // SOLA cada 5 minutos mientras está abierta y a la vista. Lee la BASE
  // (`GET /api/guias/pedidos`), NUNCA Switch: entrar a Despachos sigue sin
  // llamar a Switch (7-oct-2026). El ↻ «Actualizar» se queda.
  useEffect(() => {
    if (!PEDIDOS_REFRESCO_AUTOMATICO) return;
    const t = setInterval(() => {
      // El relevo de cada 5 min no pliega lo que la persona abrió.
      if (document.visibilityState === "visible") void cargar(true, true);
    }, PEDIDOS_REFRESCO_MS);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { onDetalle?.(!!abierto); }, [abierto, onDetalle]);
  // 🔴 El número rojo del ícono (solo bodega, 27-nov-2026): baja en el acto al
  // marcar un pedido. La lista ya viene acotada a SUS empresas por el servidor.
  useEffect(() => {
    if (!MANTENER_PRESIONADO_2026_11 || !pedidos) return;
    let rol = "";
    try { rol = window.sessionStorage.getItem("cxc_role") ?? ""; } catch { /* sin almacenamiento */ }
    if (rol === "bodega") ponerGlobito(pedidos.filter((p) => p.estado === "pendiente").length);
  }, [pedidos]);

  /**
   * Mueve el pedido al estado que se pide. Con bultos el flujo AVANZA
   * (pendiente → terminado → recibido); apagado, el interruptor alterna como
   * siempre entre los dos de hoy.
   */
  async function cambiar(p: PedidoBodega, destino?: EstadoBultos) {
    const nuevo = destino ?? (BULTOS
      ? siguienteEstado(estadoLeido(p.estado))
      : p.estado === "pendiente" ? "preparado" : "pendiente");
    if (!nuevo) return;
    const poner = (estado: PedidoBodega["estado"]) =>
      setPedidos((xs) => (xs ?? []).map((x) => (clave(x) === clave(p) ? { ...x, estado } : x)));
    poner(nuevo); // optimista; se revierte si el servidor no guarda
    try {
      const r = await fetch("/api/guias/pedidos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empresa_key: p.empresa_key, pedido_switch_id: p.pedido_switch_id, estado: nuevo }),
      });
      const d = (await r.json().catch(() => null)) as
        | {
            cambiado_por: string;
            cambiado_en: string;
            envio?: { bultos: number };
            avisoEnvio?: string;
            envioAnulado?: boolean;
            error?: string;
          }
        | null;
      if (!r.ok) throw new Error(d?.error ?? String(r.status));
      setPedidos((xs) => (xs ?? []).map((x) => (clave(x) === clave(p) ? { ...x, cambiado_por: d!.cambiado_por, cambiado_en: d!.cambiado_en } : x)));
      // Regla 6: el envío de Etiquetas nace al recibir. Si no se pudo, se DICE
      // (el pedido quedó recibido igual: el aviso no es un error).
      if (d?.envio) toast(`Envío de Etiquetas creado · ${d.envio.bultos} ${d.envio.bultos === 1 ? "bulto" : "bultos"}`, "success");
      else if (d?.avisoEnvio) toast(`Verificado. ${d.avisoEnvio}`, "warning");
      // 🔴 Volver a Preparado anula el envío: se dice, no se calla.
      else if (d?.envioAnulado) toast("Volvió a Preparado · envío de Etiquetas anulado", "success");
    } catch (e) {
      poner(p.estado);
      const msg = e instanceof Error && e.message.length < 90 ? e.message : "No se pudo guardar el estado. Intenta de nuevo.";
      toast(msg, "error");
    }
  }

  /**
   * Lo que dice la ventana de confirmar, por destino. El título es el pedido
   * —para que se vea CUÁL se está marcando, que es justo lo que se marcaba por
   * error— y el mensaje, la consecuencia.
   */
  function textoDeConfirmar(p: PedidoBodega, destino: EstadoBultos) {
    const titulo = `Pedido ${p.secuencial} · ${p.cliente_nombre}`;
    if (destino === "verificado") {
      return { titulo, mensaje: "Queda verificado, con la firma de quien confirma, y nace su envío de Etiquetas.", boton: "Marcar verificado" };
    }
    if (estadoLeido(p.estado) === "verificado") {
      return {
        titulo,
        mensaje: "Vuelve a Preparado y se anula su envío de Etiquetas. La firma de quien lo preparó se conserva.",
        boton: "Volver a Preparado",
      };
    }
    return { titulo, mensaje: "Queda preparado, con la firma de quien confirma, y pasa a la lista de Preparados.", boton: "Marcar preparado" };
  }

  /** Confirmar y recién entonces mover el pedido. */
  function confirmar() {
    const pedir = porConfirmar;
    setPorConfirmar(null);
    if (!pedir) return;
    const { pedido: p, destino } = pedir;
    // El círculo se llena un instante antes de saltar de lista, como antes.
    if (destino === "preparado" && estadoLeido(p.estado) === "pendiente") {
      const k = clave(p);
      setEnTransito((s) => new Set(s).add(k));
      setTimeout(() => {
        setEnTransito((s) => { const n = new Set(s); n.delete(k); return n; });
        void cambiar(p, destino);
      }, 450);
      return;
    }
    void cambiar(p, destino);
  }

  // ── FLUJO SIMPLIFICADO (7-oct-2026) ─────────────────────────────────────
  // «Facturado» y «Despachado» SÍ piden confirmar (son el trabajo de la
  // secretaria, con el mismo riesgo de marcar la fila de al lado); «Preparado»
  // no: es UN toque (12-nov-2026, Daniel: sin número de bultos).
  const [porConfirmarSimple, setPorConfirmarSimple] = useState<{ pedido: PedidoBodega; destino: EstadoFlujoSimple } | null>(null);

  /** Mueve el pedido. Optimista, revierte si falla. */
  async function moverSimple(p: PedidoBodega, destino: EstadoFlujoSimple, bultos?: number) {
    const antes = { estado: p.estado, bultos: p.bultos, espera_muestra_desde: p.espera_muestra_desde, espera_muestra_nota: p.espera_muestra_nota };
    // Marcar Preparado (o volver a Pendiente) quita la espera de muestra.
    const sinEspera = destino === "en_preparacion" ? {} : { espera_muestra_desde: null, espera_muestra_nota: null };
    setPedidos((xs) => (xs ?? []).map((x) => (clave(x) === clave(p) ? { ...x, estado: destino, ...(bultos != null ? { bultos } : {}), ...sinEspera } : x)));
    try {
      const r = await fetch("/api/guias/pedidos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresa_key: p.empresa_key,
          pedido_switch_id: p.pedido_switch_id,
          estado: destino,
          ...(bultos != null ? { bultos } : {}),
        }),
      });
      const d = (await r.json().catch(() => null)) as Record<string, unknown> | null;
      if (!r.ok) throw new Error(typeof d?.error === "string" ? d.error : String(r.status));
      setPedidos((xs) => (xs ?? []).map((x) => (clave(x) === clave(p) ? { ...x, ...d } : x)));
    } catch (e) {
      setPedidos((xs) => (xs ?? []).map((x) => (clave(x) === clave(p) ? { ...x, ...antes } : x)));
      const msg = e instanceof Error && e.message.length < 90 ? e.message : "No se pudo guardar el estado. Intenta de nuevo.";
      toast(msg, "error");
    }
  }

  // ── 🔴 Deslizar a la derecha = el paso siguiente (27-nov-2026, `GESTOS_IPHONE_2026_11`) ──
  // Como marcar «leído» en Mail. El paso sale de `pasoAlDeslizar` (la misma
  // regla de los botones) y viaja por `moverSimple` (la misma ruta) recién a
  // los 5 s: mientras, se ve movido y «Deshacer» lo devuelve sin tocar nada.
  // «Preparado» exige los bultos: abre su ventana, no avanza solo.
  const deshacerPaso = useUndoAction();
  const deslizarAvanza = (p: PedidoBodega): SwipeAction | undefined => {
    if (!GESTOS_IPHONE_2026_11) return undefined;
    const destino = pasoAlDeslizar(estadoFlujoSimpleLeido(p.estado), { puedeMarcar, puedeRecibir });
    if (!destino) return undefined;
    const onAction = destino === "preparado"
      ? () => { setPorPreparar(p); setBultosTexto(""); setErrorBultos(null); }
      : () => {
          const antes = p.estado;
          const poner = (estado: PedidoBodega["estado"]) =>
            setPedidos((xs) => (xs ?? []).map((x) => (clave(x) === clave(p) ? { ...x, estado } : x)));
          deshacerPaso.scheduleAction({
            id: clave(p),
            message: `Pedido ${p.secuencial} · ${ROTULO_ESTADO_FLUJO_SIMPLE[destino]}`,
            onOptimistic: () => poner(destino),
            onRevert: () => poner(antes),
            execute: () => moverSimple(p, destino),
          });
        };
    return { label: ROTULO_ESTADO_FLUJO_SIMPLE[destino], color: destino === "recibido" ? "bg-emerald-600" : "bg-blue-600", onAction };
  };

  // ── 🔴 Quitar de «Facturados» (27-nov-2026, `FACTURADOS_QUITAR_2026_11`) ──
  // Sale de la lista al instante; el servidor se entera recién a los 5 s, así
  // «Deshacer» la devuelve sin tocar nada. No borra la factura.
  const deshacerQuitar = useUndoAction();
  const sinEsta = (f: Facturado) => (xs: Facturado[] | null) => (xs ?? []).filter((x) => claveQuitada(x) !== claveQuitada(f));
  // Una factura vive en la lista o en «Ver anteriores», según el corte.
  const devolverA = (f: Facturado) => (cambio: (xs: Facturado[] | null) => Facturado[]) =>
    FACTURADOS_ANTERIORES_2026_11 && esAnterior(f.fecha, hoyPanama()) ? setAnteriores(cambio) : setFacturados(cambio);
  const quitarFacturado = (f: Facturado) => {
    deshacerQuitar.scheduleAction({
      id: claveQuitada(f),
      message: `Factura ${facturaParaMostrar(f.secuencial)} quitada`,
      onOptimistic: () => {
        setFacturados(sinEsta(f));
        setAnteriores(sinEsta(f));
      },
      onRevert: () => {
        devolverA(f)((xs) => [...sinEsta(f)(xs), f]);
        toast("No se pudo quitar la factura", "error");
      },
      execute: async () => {
        const r = await fetch("/api/guias/pedidos/facturados/quitadas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ empresa_key: f.empresa_key, secuencial: f.secuencial, fecha: f.fecha }),
        });
        if (!r.ok) throw new Error(String(r.status));
        void cargarFacturados();
      },
    });
  };
  async function devolverFacturado(q: FacturadoQuitado) {
    const antes = quitadas;
    setQuitadas((xs) => xs.filter((x) => x.quitada_id !== q.quitada_id));
    devolverA(q)((xs) => [...sinEsta(q)(xs), q]);
    try {
      const r = await fetch("/api/guias/pedidos/facturados/quitadas", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: q.quitada_id }),
      });
      if (!r.ok) throw new Error(String(r.status));
    } catch {
      setQuitadas(antes);
      devolverA(q)(sinEsta(q));
      toast("No se pudo devolver la factura", "error");
    }
    void cargarFacturados();
  }

  // ── 🔴 13-nov-2026 (propuesta): «Preparado» pide los bultos ─────────────
  // Un toque abre la ventana con UN número, obligatorio. El botón no se apaga:
  // si falta el número, lo dice (como «Despachar»).
  const [porPreparar, setPorPreparar] = useState<PedidoBodega | null>(null);
  const [bultosTexto, setBultosTexto] = useState("");
  const [errorBultos, setErrorBultos] = useState<string | null>(null);
  function confirmarPreparado() {
    if (!porPreparar) return;
    const v = validarCantidadBultos(bultosTexto);
    if (!v.ok) { setErrorBultos(v.error ?? "Escribe cuántos bultos son"); return; }
    const p = porPreparar;
    setPorPreparar(null);
    void moverSimple(p, "preparado", v.valor);
  }

  // ── Revisión 110 · 61: cambiar SOLO los bultos de un Preparado ─────────
  // La misma ventanita de «Preparado»; no mueve el estado ni la firma.
  const [porCambiarBultos, setPorCambiarBultos] = useState<PedidoBodega | null>(null);
  async function guardarBultos() {
    const p = porCambiarBultos;
    if (!p) return;
    const v = validarCantidadBultos(bultosTexto);
    if (!v.ok) { setErrorBultos(v.error ?? "Escribe cuántos bultos son"); return; }
    setPorCambiarBultos(null);
    const antes = p.bultos;
    setPedidos((xs) => (xs ?? []).map((x) => (clave(x) === clave(p) ? { ...x, bultos: v.valor! } : x)));
    try {
      const r = await fetch("/api/guias/pedidos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empresa_key: p.empresa_key, pedido_switch_id: p.pedido_switch_id, solo_bultos: true, bultos: v.valor }),
      });
      const d = (await r.json().catch(() => null)) as Record<string, unknown> | null;
      if (!r.ok) throw new Error(typeof d?.error === "string" ? d.error : String(r.status));
    } catch (e) {
      setPedidos((xs) => (xs ?? []).map((x) => (clave(x) === clave(p) ? { ...x, bultos: antes } : x)));
      toast(e instanceof Error && e.message.length < 90 ? e.message : "No se pudieron guardar los bultos. Intenta de nuevo.", "error");
    }
  }

  // ── «En espera de muestra» (9-oct-2026) ─────────────────────────────────
  // Un solo motivo, así que un solo botón y una nota opcional. Poner y quitar
  // piden confirmar, con la misma ventana del sistema.
  const [porMarcarMuestra, setPorMarcarMuestra] = useState<{ pedido: PedidoBodega; poner: boolean } | null>(null);
  const [notaMuestra, setNotaMuestra] = useState("");

  async function marcarEsperaMuestra() {
    const pedir = porMarcarMuestra;
    setPorMarcarMuestra(null);
    if (!pedir) return;
    const { pedido: p, poner } = pedir;
    try {
      const r = await fetch("/api/guias/pedidos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empresa_key: p.empresa_key, pedido_switch_id: p.pedido_switch_id, muestra: poner, nota: poner ? notaMuestra : undefined }),
      });
      const d = (await r.json().catch(() => null)) as Record<string, unknown> | null;
      if (!r.ok) throw new Error(typeof d?.error === "string" ? d.error : String(r.status));
      setPedidos((xs) => (xs ?? []).map((x) => (clave(x) === clave(p) ? { ...x, ...d } : x)));
      setNotaMuestra("");
    } catch (e) {
      const msg = e instanceof Error && e.message.length < 90 ? e.message : "No se pudo guardar. Intenta de nuevo.";
      toast(msg, "error");
    }
  }

  function confirmarSimple() {
    const pedir = porConfirmarSimple;
    setPorConfirmarSimple(null);
    if (pedir) void moverSimple(pedir.pedido, pedir.destino);
  }

  function textoDeConfirmarSimple(p: PedidoBodega, destino: EstadoFlujoSimple) {
    const titulo = `Pedido ${p.secuencial} · ${p.cliente_nombre}`;
    if (destino === "recibido") {
      return { titulo, mensaje: "Queda recibido: confirmas que ya tienes el pedido en mano. Se cierra en Pedidos.", boton: "Marcar recibido" };
    }
    if (destino === "en_preparacion" && estadoFlujoSimpleLeido(p.estado) === "pendiente") {
      return { titulo, mensaje: "Confirmas que recibiste la hoja del pedido. Pasa a En preparación.", boton: "Iniciar preparación" };
    }
    // 🔴 Deshacer (8-oct-2026): le toca a quien marcó el paso. El registro de
    // actividad guarda quién lo había marcado.
    const mensaje =
      destino === "pendiente"
        ? "Vuelve a Pendiente: bodega todavía no tiene la hoja del pedido."
        : destino === "en_preparacion"
          ? "Vuelve a En preparación: se quita la firma de Preparado."
          : "Vuelve a Preparado: se quita la recepción. La firma de bodega se conserva.";
    return { titulo, mensaje, boton: `Volver a ${ROTULO_ESTADO_FLUJO_SIMPLE[destino]}` };
  }

  const firmasSimpleDe = (p: PedidoBodega): FirmasFlujoSimple => ({
    en_preparacion_por: p.en_preparacion_por ?? null,
    en_preparacion_en: p.en_preparacion_en ?? null,
    preparado_por: p.preparado_por ?? null,
    preparado_en: p.preparado_en ?? null,
    recibido_por: p.recibido_por ?? null,
    recibido_en: p.recibido_en ?? null,
  });

  const hoy = hoyPanama();
  const deLaEmpresa = (pedidos ?? []).filter((p) => !NUEVO || empresa === "todas" || p.empresa_key === empresa);
  const visibles = deLaEmpresa.filter((p) => p.estado === filtro);
  // 6-oct-2026: cada encabezado ordena DENTRO de su empresa; sin tocar, del más viejo al más nuevo.
  const orden = useOrdenTabla<"antiguedad" | "cliente" | "vendedor">("guias-pedidos", {
    columnas: ["antiguedad", "cliente", "vendedor"], textos: ["cliente", "vendedor"],
  });
  const ordenarGrupo = (ps: PedidoBodega[]) => orden.ordenar(ps, (p, c) =>
    c === "antiguedad" ? -Date.parse(fechaDeAntiguedad(p)) : c === "cliente" ? p.cliente_nombre : vendedorEnPantalla(p.vendedor_nombre));
  // Con una sola empresa el chip no decide nada: no se dibuja (docs/diseno.md).
  const OPCIONES_EMPRESA = [
    // n.º 59 + regla n.º 1: el chip dice qué filtra, sin «Empresa:» delante.
    { valor: "todas", etiqueta: PEDIDOS_EMPRESA_SIN_PREFIJO ? "Todas las empresas" : ROTULO_TODAS },
    ...susEmpresas.map((k) => ({ valor: k, etiqueta: nombreCortoEmpresa(k) })),
  ];
  const hayQueElegirEmpresa = susEmpresas.length > 1;

  // Imprime lo filtrado (estado + empresa), para bodega sin celular. Pestaña
  // nueva pidiendo imprimir, como la nota de entrega; si la bloquean, se descarga.
  async function imprimir() {
    try {
      const { construirPdfPedidos } = await import("@/lib/guias/pdf-pedidos");
      // Con bultos el estado del título sale del rótulo nuevo; apagado, de los dos de siempre.
      const titulo = SIMPLE
        ? `Pedidos · ${PESTANA_FLUJO_SIMPLE[filtro as EstadoFlujoSimple].toLowerCase()} · ${empresa === "todas" ? "Todas las empresas" : nombreCortoEmpresa(empresa)} · impreso ${fmtDate(hoy)}`
        : BULTOS
        ? `Pedidos ${ROTULO_ESTADO_BULTOS[filtro as EstadoBultos].toLowerCase()}s · ${empresa === "todas" ? "Todas las empresas" : nombreCortoEmpresa(empresa)} · impreso ${fmtDate(hoy)}`
        : tituloPedidosImpresos(filtro as EstadoPedido, empresa === "todas" ? null : nombreCortoEmpresa(empresa), new Date());
      const doc = construirPdfPedidos(titulo, visibles, hoy);
      doc.autoPrint();
      const archivo = new File([doc.output("blob")], `pedidos-${filtro}-${hoy}.pdf`, { type: "application/pdf" });
      if ((await verPdf(archivo)) === "descargado") {
        toast("Lista descargada — ábrela para imprimir", "success");
      }
    } catch {
      toast("No se pudo preparar la lista. Intenta de nuevo.", "error");
    }
  }
  const sinNadaQueImprimir = visibles.length === 0;
  // 24-nov-2026: cada pestaña dice cuántos tiene (respeta la empresa) y la
  // línea de resumen va al lado del filtro de empresa. Para TODOS.
  const conConteos = SIMPLE && CONTEOS;
  const conteos = conteosPorEstado(deLaEmpresa);
  // 🔴 Pipeline (26-nov-2026): los cuatro pasos del pedido + «Facturados».
  const PIPELINE = PEDIDOS_PIPELINE_2026_11 && conConteos;
  const esFacturados = PIPELINE && filtro === "facturado";
  const facturadosVisibles = (facturados ?? []).filter((f) => !NUEVO || empresa === "todas" || f.empresa_key === empresa);
  const quitadasVisibles = quitadas.filter((f) => !NUEVO || empresa === "todas" || f.empresa_key === empresa);
  const anterioresVisibles = anteriores.filter((f) => !NUEVO || empresa === "todas" || f.empresa_key === empresa);
  const pasos = [
    ...CHIPS.map((c) => ({ valor: c.value, rotulo: c.label, corto: c.value === "en_preparacion" ? "Preparación" : undefined, cuenta: pedidos ? conteos[c.value as EstadoFlujoSimple] : null })),
    { valor: "facturado", rotulo: "Facturados", cuenta: facturados ? facturadosVisibles.length : null },
  ];
  const elegirPaso = (v: string) => { setFiltro(v as Filtro); void cargar(); };
  // 25-nov-2026: en la computadora la empresa sube a la fila de los estados, junto a «Imprimir».
  const empresaJuntoAImprimir = conConteos && !barra && PEDIDOS_EMPRESA_JUNTO_A_IMPRIMIR && NUEVO && hayQueElegirEmpresa;

  // 🩸 Con TRES chips de estado, el de «Empresa» quedaba aplastado a «E. ⌄» en
  // el celular: el grupo de estados no se encoge y el que sobraba era el otro.
  // La fila corre de lado, como las de chips del resto del sistema, en vez de
  // recortar un rótulo hasta dejarlo sin sentido.
  const chips = (
    <div className="-mx-4 flex min-w-0 items-center gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:overflow-visible sm:px-0">
      {PIPELINE ? (
        <div className="min-w-0 flex-1">
          <PipelinePedidos pasos={pasos} elegido={filtro} onElegir={elegirPaso} />
        </div>
      ) : (
      <div role="group" aria-label="Estado" className="flex shrink-0 gap-1.5">
        {CHIPS.map((c) => (
          <button
            key={c.value}
            type="button"
            aria-pressed={filtro === c.value}
            // 🔴 Cambiar de pestaña vuelve a leer la lista de la BASE (Daniel,
            // 9-oct-2026: «que al poner uno de los filtros se actualice»), para
            // ver lo que marcó otra persona. Instantáneo: se muestra lo que ya
            // hay y se refresca encima. NUNCA llama a Switch: los pedidos
            // nuevos siguen llegando por los crons y por «Actualizar».
            onClick={() => { setFiltro(c.value); void cargar(); }}
            className={`relative h-9 rounded-full border px-3 text-[13px] font-medium transition active:scale-[0.97] before:absolute before:inset-x-0 before:-inset-y-1 before:content-[''] ${
              filtro === c.value ? "border-gray-900 bg-gray-900 text-white" : "border-gray-300 bg-white text-gray-700"
            }`}
          >
            {c.label}
            {conConteos && <span className={`ml-1.5 tabular-nums ${conteos[c.value as EstadoFlujoSimple] === 0 ? "text-gray-400" : ""}`}>{conteos[c.value as EstadoFlujoSimple]}</span>}
          </button>
        ))}
      </div>
      )}
      {/* Con `PEDIDOS_CELULAR_2026_11` la empresa del celular va en su propia fila. */}
      {NUEVO && hayQueElegirEmpresa && !(barra && PEDIDOS_CELULAR) && !conConteos && <ChipSelector rotulo="Empresa" soloValor={PEDIDOS_EMPRESA_SIN_PREFIJO} valor={empresa} opciones={OPCIONES_EMPRESA} onCambiar={setEmpresa} />}
      {empresaJuntoAImprimir && (
        <span data-empresa-junto-a-imprimir className="ml-auto flex shrink-0">
          <ChipSelector rotulo="Empresa" sinRotulo valor={empresa} opciones={OPCIONES_EMPRESA} onCambiar={setEmpresa} />
        </span>
      )}
      {POR_EMPRESA && !barra && (
        <button type="button" onClick={() => void imprimir()} disabled={sinNadaQueImprimir} className={`${CLASE_BOTON_TEXTO} gap-1.5 ${conConteos && !empresaJuntoAImprimir ? "ml-auto" : ""}`}>
          <Printer size={15} strokeWidth={1.8} aria-hidden /> Imprimir
        </button>
      )}
    </div>
  );

  // 🔴 Celular (14-nov-2026): los estados en el celular tienen su propio
  // interruptor, `ESTADOS_CELULAR_2026_11` (ver su comentario):
  //   · "deslizar"   = la fila de chips de siempre (se desliza de lado);
  //   · "una-linea"  = segmentado de iOS, los 4 en UNA línea, sin deslizar;
  //   · "dos-por-dos"= cuatro botones iguales en dos filas de dos.
  // La empresa va en su propia fila, debajo (`filaEmpresaCelular`).
  const dosPorDos = ESTADOS_CELULAR === "dos-por-dos";
  const segmentadoCelular = PIPELINE ? (
    <div className="flex w-full min-w-0 shrink grow basis-full">
      <PipelinePedidos celular pasos={pasos} elegido={filtro} onElegir={elegirPaso} />
    </div>
  ) : (
    <div
      role="group"
      aria-label="Estado"
      data-segmentado-pedidos
      className={dosPorDos
        ? "grid w-full min-w-0 shrink grow basis-full grid-cols-2 gap-2"
        : "flex w-full min-w-0 shrink grow basis-full gap-0.5 rounded-xl bg-pista-celular p-1"}
    >
      {CHIPS.map((c) => {
        const activo = filtro === c.value;
        const clase = dosPorDos
          ? `min-h-11 rounded-lg border px-2 text-[14px] font-medium transition active:scale-[0.97] ${activo ? "border-gray-900 bg-gray-900 text-white" : "border-gray-300 bg-white text-gray-700"}`
          : `relative min-h-9 flex-auto whitespace-nowrap rounded-lg px-1 text-[13px] font-medium tracking-tight transition active:scale-[0.97] before:absolute before:inset-x-0 before:-inset-y-1 before:content-[''] max-[379px]:text-[12px] ${activo ? "bg-white text-gray-900 shadow-sm" : "text-gray-600"}`;
        return (
          <button
            key={c.value}
            type="button"
            aria-pressed={activo}
            onClick={() => { setFiltro(c.value); void cargar(); }}
            className={`${clase} ${conConteos ? "py-1 leading-tight" : ""}`}
          >
            {c.label}
            {conConteos && (
              <span className={`block text-[15px] font-semibold tabular-nums ${conteos[c.value as EstadoFlujoSimple] === 0 ? "text-gray-400" : ""}`}>
                {conteos[c.value as EstadoFlujoSimple]}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
  const pedidosCelular = barra && PEDIDOS_CELULAR;
  const frescura = (
    <LineaDeFrescura
      className={conConteos ? (barra ? "shrink-0 whitespace-nowrap !text-[12px]" : "shrink-0 !text-[12px]") : pedidosCelular ? "shrink-0 !text-[12px]" : CIRCULO ? "!text-xs" : undefined}
      actualizado={actualizado}
      opciones={susEmpresas.map((empresa) => ({ modulo: "pedidos", empresa, label: nombreCortoEmpresa(empresa) }))}
      secuencial
      paralelo={PEDIDOS_ACTUALIZAR_EN_PARALELO}
      resumenExito={(n) => `${n === 1 ? "1 pedido" : `${n} pedidos`} al día`}
      roles={[...PEDIDOS_BODEGA_ROLES]}
      onSuccess={() => cargar()}
      // 🔴 `DESPACHOS_RAPIDO_2026_12`: cada empresa que termina se pinta sin esperar a las otras.
      alTerminarCada={DESPACHOS_RAPIDO_2026_12 && PEDIDOS_ACTUALIZAR_EN_PARALELO ? () => cargar(true, true) : undefined}
    />
  );
  const vacioDelCentro = `Sin pedidos ${CHIPS.find((c) => c.value === filtro)?.label.toLowerCase() ?? ""}`.trim();
  const etiquetadas = facturadosVisibles.filter((f) => f.bultos).length;
  const nClientes = FACTURADOS_POR_CLIENTE_2026_11 ? agruparPorCliente(facturadosVisibles).length : 0;
  const lineaDeArriba = esFacturados
    ? (facturadosVisibles.length === 0 ? "Sin facturas pendientes de guía" : FACTURADOS_POR_CLIENTE_2026_11
      ? `${nClientes} ${nClientes === 1 ? "cliente" : "clientes"} · ${facturadosVisibles.length} ${facturadosVisibles.length === 1 ? "factura sin guía" : "facturas sin guía"}`
      : `${facturadosVisibles.length} ${facturadosVisibles.length === 1 ? "factura sin guía" : "facturas sin guía"}${etiquetadas ? ` · ${etiquetadas} ${etiquetadas === 1 ? "etiquetada" : "etiquetadas"}` : ""}`)
    : conConteos
    ? lineaDeResumen(deLaEmpresa, filtro, NOMBRE_DE_LA_PESTANA[filtro as EstadoFlujoSimple], { corta: barra })
    : SIMPLE && PEDIDOS_LINEA_DE_LA_PESTANA
    ? lineaDeLaPestana(deLaEmpresa, filtro, NOMBRE_DE_LA_PESTANA[filtro as EstadoFlujoSimple], hoy)
    : CIRCULO ? lineaDePendientesCorta(deLaEmpresa, hoy) : lineaDePendientes(deLaEmpresa, hoy);
  const masViejaFacturada = facturadosVisibles.length
    ? facturadosVisibles.map((f) => f.fecha).reduce((m, f) => (f < m ? f : m))
    : null;
  const segundaLinea = esFacturados
    ? [masViejaFacturada ? `la más vieja, ${FACTURADOS_POR_CLIENTE_2026_11 ? rotuloHabiles(masViejaFacturada, hoy) : haceDiasCorto(masViejaFacturada, hoy)}` : null, ROTULO_VENTANA_FACTURADOS, !barra && facturadosVisibles.some((f) => typeof f.monto === "number") ? "montos sin ITBMS" : null].filter(Boolean).join(" · ")
    : lineaMasViejo(deLaEmpresa, filtro, hoy);
  const filaEmpresaCelular = pedidosCelular && NUEVO && hayQueElegirEmpresa && !conConteos ? (
    <div data-fila-empresa className="mb-2 flex">
      <ChipSelector rotulo="Empresa" soloValor={PEDIDOS_EMPRESA_SIN_PREFIJO} valor={empresa} opciones={OPCIONES_EMPRESA} onCambiar={setEmpresa} />
    </div>
  ) : null;

  // v2: chip chico que se toca para cambiar; quien no marca ve el mismo rótulo, quieto.
  const chipEstado = (p: PedidoBodega) => {
    const color = p.estado === "preparado" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-gray-300 bg-white text-gray-700";
    const clase = `inline-flex h-7 items-center whitespace-nowrap rounded-full border px-1.5 text-xs font-medium sm:px-2.5 ${color}`;
    if (!puedeMarcar) return <span className={clase}>{rotuloDe(p.estado)}</span>;
    return (
      <button
        type="button"
        onClick={() => void cambiar(p)}
        title={p.cambiado_por && p.cambiado_en ? `${p.cambiado_por} · ${fmtDate(fechaPanamaDe(p.cambiado_en))}` : undefined}
        className={`${clase} relative transition active:scale-[0.97] before:absolute before:-inset-x-1 before:-inset-y-2 before:content-['']`}
      >
        {rotuloDe(p.estado)}
      </button>
    );
  };

  /**
   * 🔴 CON BULTOS, UN SOLO CONTROL POR FILA Y DICE QUÉ HACE (6-oct-2026):
   *   · Pendiente  → el círculo ○ de siempre, que lo pasa a Preparado.
   *   · Preparado  → «Verificar», y SOLO lo ve quien puede marcarlo: bodega lee
   *     el chip «Preparado» quieto, porque «no se puede confiar solo en bodega».
   *   · Verificado → ✓ quieto, y al lado «Volver a Preparado» para la
   *     secretaria y admin (7-oct-2026); bodega solo lee el ✓.
   *
   * 🔴 Y «VERIFICAR» ESTÁ APAGADO MIENTRAS FALTEN ARTÍCULOS SIN BULTO
   * (7-oct-2026). El botón apagado DICE qué falta, como en Préstamos. Lo decide
   * el SERVIDOR con la misma función (`faltaParaVerificar`); la pantalla solo
   * deja de ofrecer lo que la ruta va a rechazar.
   */
  const controlBultos = (p: PedidoBodega) => {
    const e = estadoLeido(p.estado);
    const firma = p.cambiado_por && p.cambiado_en ? `${p.cambiado_por} · ${fmtDate(fechaPanamaDe(p.cambiado_en))}` : undefined;
    if (e === "pendiente") return circulo(p);
    const base = "inline-flex h-7 items-center whitespace-nowrap rounded-full border px-2.5 text-xs font-medium";
    if (e === "verificado") {
      const visto = (
        <span className={`${base} border-emerald-200 bg-emerald-50 text-emerald-700`} title={firma}>
          <Check size={13} strokeWidth={3} aria-hidden className="mr-1" />
          {ROTULO_ESTADO_BULTOS.verificado}
        </span>
      );
      if (!puedeRecibir) return visto;
      return (
        <span className="inline-flex items-center gap-1.5">
          {visto}
          <button
            type="button"
            onClick={() => setPorConfirmar({ pedido: p, destino: "preparado" })}
            title="Volver a Preparado"
            className="relative inline-flex h-7 items-center gap-1 rounded-full px-1.5 text-xs font-medium text-blue-600 transition hover:text-blue-800 active:scale-[0.97] before:absolute before:-inset-x-1 before:-inset-y-2 before:content-['']"
          >
            <Undo2 size={13} strokeWidth={1.8} aria-hidden />
            <span className="hidden sm:inline">Volver a Preparado</span>
            <span className="sr-only sm:hidden">Volver a Preparado</span>
          </button>
        </span>
      );
    }
    if (!puedeRecibir) {
      return <span className={`${base} border-gray-300 bg-white text-gray-700`} title={firma}>{ROTULO_ESTADO_BULTOS.preparado}</span>;
    }
    // `sin_bulto` en `null` = el servidor todavía no sabe: no se apaga nada.
    const falta = p.sin_bulto == null ? null : faltaParaVerificar(p.sin_bulto, p.articulos ?? 0);
    return (
      <>
        <button
          type="button"
          onClick={() => setPorConfirmar({ pedido: p, destino: "verificado" })}
          disabled={!!falta}
          title={falta ?? firma}
          className={`${base} relative border-gray-900 bg-gray-900 text-white transition active:scale-[0.97] disabled:border-gray-200 disabled:bg-gray-100 disabled:text-gray-400 before:absolute before:-inset-x-1 before:-inset-y-2 before:content-['']`}
        >
          Verificar
        </button>
        {/* El botón apagado dice qué falta, visible (como «Falta: la cuota» de
            Préstamos): un `title` no se ve en el celular. */}
        {falta && <span className="mt-0.5 block text-xs text-gray-400">{falta}</span>}
      </>
    );
  };

  // AJUSTES_APPLE_6 (punto 1): un círculo ○ en vez del botón «Pendiente». Lleno ✓ = preparado.
  // Quien no marca ve el mismo círculo, quieto.
  const circulo = (p: PedidoBodega) => {
    const k = clave(p);
    const lleno = (p.estado === "preparado") !== enTransito.has(k);
    const disco = (
      <span
        aria-hidden
        className={`flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 transition-colors ${
          lleno ? "border-emerald-600 bg-emerald-600 text-white" : "border-gray-300 bg-white"
        }`}
      >
        {lleno && <Check size={14} strokeWidth={3} />}
      </span>
    );
    if (!puedeMarcar) return <span className="flex h-11 w-9 items-center justify-center">{disco}</span>;
    return (
      <button
        type="button"
        role="checkbox"
        aria-checked={lleno}
        aria-label={`${p.cliente_nombre} · ${p.secuencial}: ${lleno ? "preparado" : "pendiente"}`}
        disabled={enTransito.has(k)}
        onClick={() => {
          // 🔴 Con bultos, el círculo PIDE CONFIRMAR (7-oct-2026): un toque
          // suelto marcaba el pedido de la fila de al lado. Apagado, el toque
          // de siempre.
          if (BULTOS) return setPorConfirmar({ pedido: p, destino: "preparado" });
          setEnTransito((s) => new Set(s).add(k));
          setTimeout(() => {
            setEnTransito((s) => { const n = new Set(s); n.delete(k); return n; });
            void cambiar(p);
          }, 450);
        }}
        title={p.cambiado_por && p.cambiado_en ? `${p.cambiado_por} · ${fmtDate(fechaPanamaDe(p.cambiado_en))}` : undefined}
        className="flex h-11 w-9 items-center justify-center transition active:scale-[0.9]"
      >
        {disco}
      </button>
    );
  };

  const firmasDe = (p: PedidoBodega) => ({
    preparado_por: p.preparado_por ?? null,
    preparado_en: p.preparado_en ?? null,
    verificado_por: p.verificado_por ?? null,
    verificado_en: p.verificado_en ?? null,
  });

  // ── El control de la fila, flujo simplificado ───────────────────────────
  // UN control por fila, que dice lo que hace (docs/diseno.md, regla 6):
  //   · En preparación → «Preparado», un toque (12-nov-2026: sin bultos).
  //   · Preparado → las unidades, quietas, + «Recibir» (solo
  //     la secretaria o admin; bodega solo lee el chip). Termina AQUÍ:
  //     facturar en Switch y Etiquetas quedan afuera de Pedidos.
  //   · Recibido → el pedido ya se cerró: un chip quieto y nada más.
  const controlSimple = (p: PedidoBodega) => {
    const e = estadoFlujoSimpleLeido(p.estado);
    const base = "inline-flex h-7 items-center whitespace-nowrap rounded-full border px-2.5 text-xs font-medium";
    // En el celular los controles se APILAN (nunca de lado, regla de
    // `docs/diseno.md`: «nada se desliza de lado en el celular»): el botón de
    // abajo quedaba cortado contra el borde a 390 px.
    const fila = "flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-1.5";
    // 🔴 LAS UNIDADES TAMBIÉN EN PENDIENTES (Daniel, 8-oct-2026): antes solo
    // salían pegadas a los bultos, y un pedido pendiente no tiene bultos.
    // 24-nov-2026: el monto (solo le llega a daniel, lo decide el servidor),
    // chico y gris, ANTES de las unidades; en el celular, arriba.
    const monto = typeof p.monto === "number" && (
      <span data-monto-pedido className="whitespace-nowrap text-xs tabular-nums text-gray-500">{textoMonto(p.monto)}</span>
    );
    const conMonto = (x: ReactNode) =>
      monto ? <span className="inline-flex flex-col items-end gap-0.5 sm:flex-row sm:items-center sm:gap-1.5">{monto}{x}</span> : x;
    const chipUnidades = conMonto(p.piezas != null && (
      <span className={`${base} border-gray-300 bg-white text-gray-700`}>{textoUnidades(p.piezas)}</span>
    ));
    // 🔴 DESHACER (Daniel, 8-oct-2026): le toca a quien marcó el paso —bodega
    // deshace Preparado, la secretaria deshace Recibido; admin, los dos—. El
    // servidor aplica la misma regla (`puedeMoverFlujoSimple`).
    const deshacer = (destino: EstadoFlujoSimple) => (
      <button
        type="button"
        onClick={() => setPorConfirmarSimple({ pedido: p, destino })}
        className="h-7 whitespace-nowrap px-1 text-xs text-gray-500 underline-offset-2 hover:text-gray-900 hover:underline"
      >
        Volver a {ROTULO_ESTADO_FLUJO_SIMPLE[destino]}
      </button>
    );
    if (e === "pendiente") {
      if (!puedeMarcar) return chipUnidades || <span className="text-gray-400">—</span>;
      // 🔴 9-oct-2026: bodega confirma que le entregaron la hoja del pedido.
      return (
        <div className={fila}>
          {chipUnidades}
          <button
            type="button"
            onClick={() => setPorConfirmarSimple({ pedido: p, destino: "en_preparacion" })}
            className={`${ALTO_BOTON_FILA} whitespace-nowrap rounded-md bg-black px-3 text-xs font-medium text-white transition active:scale-[0.97]`}
          >
            Iniciar preparación
          </button>
        </div>
      );
    }
    if (e === "en_preparacion") {
      if (!puedeMarcar) return chipUnidades || <span className="text-gray-400">—</span>;
      const enEspera = !!p.espera_muestra_desde;
      // Lo principal (Preparado) en una línea; lo secundario, debajo:
      // en la computadora los cinco controles de corrido se salían de la tabla.
      return (
        <div className="flex flex-col items-end gap-1">
        <div className={fila}>
          {chipUnidades}
          <button
            type="button"
            onClick={() => { setPorPreparar(p); setBultosTexto(""); setErrorBultos(null); }}
            className={`${ALTO_BOTON_FILA} whitespace-nowrap rounded-md bg-black px-3 text-xs font-medium text-white transition active:scale-[0.97]`}
          >
            Preparado
          </button>
        </div>
        <div className={fila}>
          {/* Un solo motivo, un solo botón (Daniel, 9-oct-2026). 🔴 Con
              «Muestras» (24-nov-2026) la espera es automática: sin botón. */}
          {!MUESTRAS && (
          <button
            type="button"
            onClick={() => setPorMarcarMuestra({ pedido: p, poner: !enEspera })}
            className="h-7 whitespace-nowrap px-1 text-xs text-amber-700 underline-offset-2 hover:underline"
          >
            {enEspera ? "Quitar espera" : "En espera de muestra"}
          </button>
          )}
          {deshacer("pendiente")}
        </div>
        </div>
      );
    }
    // 🔴 LAS UNIDADES (7-oct-2026, Daniel: «¿puedes poner la cantidad de
    // pieza?»). 🔴 12-nov-2026: los bultos ya no se anotan ni se muestran.
    // `p.piezas == null` = sin líneas todavía: se calla, no se inventa.
    // Revisión 110 · 61: «N bultos ✎» o «+ Bultos» se toca (bodega y admin;
    // en Recibido, mientras no se facture) y las unidades van en gris al lado.
    const editaBultos = BULTOS_EN_EL_PEDIDO && puedeCambiarBultos && (e === "preparado" || (e === "recibido" && p.facturado === false));
    const chipBultos = conMonto(BULTOS_EN_EL_PEDIDO ? (
      <span className="inline-flex items-center gap-1.5">
        {editaBultos ? (
          <button
            type="button"
            data-cambiar-bultos
            onClick={() => { setPorCambiarBultos(p); setBultosTexto(p.bultos ? String(p.bultos) : ""); setErrorBultos(null); }}
            className={p.bultos
              ? `${base} border-gray-300 bg-white text-gray-900 transition hover:border-gray-900 active:scale-[0.97]`
              : `${base} border-blue-600 bg-white text-blue-700 transition hover:bg-blue-100 active:scale-[0.97]`}
          >
            {p.bultos ? <>{p.bultos} {p.bultos === 1 ? "bulto" : "bultos"}<Pencil size={11} aria-hidden className="ml-1 text-gray-400" /></> : "+ Bultos"}
          </button>
        ) : p.bultos ? (
          <span className={`${base} border-gray-300 bg-white text-gray-700`}>{p.bultos} {p.bultos === 1 ? "bulto" : "bultos"}</span>
        ) : null}
        {p.piezas != null && <span className="whitespace-nowrap text-xs text-gray-500">{textoUnidades(p.piezas)}</span>}
        {!editaBultos && !p.bultos && p.piezas == null && <span className="text-gray-400">—</span>}
      </span>
    ) : (
      <span className={`${base} border-gray-300 bg-white text-gray-700`}>
        {[p.bultos ? `${p.bultos} ${p.bultos === 1 ? "bulto" : "bultos"}` : null, p.piezas != null ? textoUnidades(p.piezas) : null].filter(Boolean).join(" · ") || "—"}
      </span>
    ));
    if (e === "preparado") {
      if (!puedeRecibir) {
        return puedeMarcar ? (
          <div className={fila}>
            {chipBultos}
            {deshacer("en_preparacion")}
          </div>
        ) : chipBultos;
      }
      return (
        <div className={fila}>
          {chipBultos}
          {puedeMarcar && deshacer("en_preparacion")}
          <button
            type="button"
            onClick={() => setPorConfirmarSimple({ pedido: p, destino: "recibido" })}
            className={`${PEDIDOS_BOTONES_44 ? "h-11 sm:h-7" : "h-7"} whitespace-nowrap rounded-full border border-gray-900 bg-gray-900 px-2.5 text-xs font-medium text-white transition active:scale-[0.97]`}
          >
            Recibir
          </button>
        </div>
      );
    }
    // recibido: cerrado. Solo la secretaria (o admin) puede deshacerlo.
    const chipRecibido = (
      <span className={`${base} border-emerald-200 bg-emerald-50 text-emerald-700`}>
        <Check size={13} strokeWidth={3} aria-hidden className="mr-1" />
        {ROTULO_ESTADO_FLUJO_SIMPLE.recibido}
      </span>
    );
    // 🔴 Las unidades se ven en TODAS las pestañas (Daniel, 8-oct-2026: «lo quiero afuera»).
    if (!puedeRecibir) {
      return (
        <div className={fila}>
          {chipBultos}
          {chipRecibido}
        </div>
      );
    }
    return (
      <div className={fila}>
        {chipBultos}
        {chipRecibido}
        {deshacer("preparado")}
      </div>
    );
  };

  /**
   * 🔴 UN «PREPARADO» QUE NADIE RECIBE TIENE QUE VERSE (Daniel): en la lista
   * de la secretaria, la línea de antigüedad se vuelve ámbar y dice cuánto
   * lleva, a los `PREPARADO_VIEJO_DIAS` (2) de marcado. Mismo tono de aviso
   * que el resto del sistema (`docs/diseno.md`: ámbar = aviso).
   */
  const avisoPreparadoViejo = (p: PedidoBodega) => {
    if (estadoFlujoSimpleLeido(p.estado) !== "preparado" || !p.preparado_en) return null;
    // El instante EXACTO de ahora, no la fecha-sin-hora de `hoy`: dos
    // pedidos preparados el mismo día pueden llevar horas muy distintas.
    // 24-nov-2026: por día de Panamá, como la fila («hace 2 días» = «2 d»).
    const dias = diasDesde(p.preparado_en, hoy);
    if (!preparadoViejo(dias)) return null;
    return <span className="block text-xs font-medium text-amber-700">{lineaPreparadoHaceDias(dias)}</span>;
  };

  /**
   * 🔴 «En espera de muestra» (9-oct-2026): ámbar, con los días que lleva y la
   * nota si tiene. Lo ve todo el que ve Pedidos.
   */
  const avisoEsperaMuestra = (p: PedidoBodega) => {
    // 🔴 «Muestras» (24-nov-2026): la cuenta de referencias manda, solo En preparación.
    if (MUESTRAS) {
      const linea = estadoFlujoSimpleLeido(p.estado) === "en_preparacion" ? lineaDeEsperaDelPedido(p.muestras_abiertas ?? 0, p.estado) : null;
      return linea && <span className="mt-0.5 block text-xs font-medium text-amber-700">{linea}</span>;
    }
    if (estadoFlujoSimpleLeido(p.estado) !== "en_preparacion" || !p.espera_muestra_desde) return null;
    const dias = diasEnPreparado(p.espera_muestra_desde, new Date().toISOString());
    return (
      <span className="mt-0.5 block text-xs font-medium text-amber-700">
        {lineaEsperaMuestra(dias, p.espera_muestra_por, p.espera_muestra_desde)}
        {p.espera_muestra_nota && <span className="block font-normal">{p.espera_muestra_nota}</span>}
      </span>
    );
  };

  const firmaAparte = (p: PedidoBodega) => PEDIDOS_FIRMA_EN_UNA_LINEA && barra && !!ultimaFirmaFlujoSimple(firmasSimpleDe(p));
  const tablaSimple = (
    <div className="-mx-4 border-y border-gray-200 bg-white sm:mx-0 sm:rounded-lg sm:border-x">
      <table className="w-full text-left text-xs sm:text-sm">
        <thead className="border-b border-gray-200 text-xs font-medium text-gray-400 sm:uppercase sm:tracking-wide">
          <tr>
            <ThOrden col="antiguedad" api={orden} className="py-2 pl-3 pr-1 sm:px-3">{MANTENER_PRESIONADO_2026_11 ? "Antigüedad" : <><span className="sm:hidden">Antig.</span><span className="hidden sm:inline">Antigüedad</span></>}</ThOrden>
            <ThOrden col="cliente" api={orden} className="px-1 py-2 sm:px-3">Cliente</ThOrden>
            <th className="hidden px-3 py-2 sm:table-cell">Firma</th>
            <th className="py-2 pl-0.5 pr-3 text-right sm:px-3"><span className="sr-only sm:not-sr-only">Estado</span></th>
          </tr>
        </thead>
        {agruparPorEmpresa(visibles).map((g) => (
          <tbody key={g.empresa_key} className="divide-y divide-gray-100 align-top">
            <tr className="bg-gray-50">
              <th colSpan={4} scope="colgroup" className="px-3 py-2 text-left text-sm font-semibold text-gray-900">
                {nombreCortoEmpresa(g.empresa_key)} · {g.pedidos.length}
              </th>
            </tr>
            {ordenarGrupo(g.pedidos).map((p) => (
              <Fragment key={clave(p)}>
              <tr className={firmaAparte(p) ? "[&>td]:pb-1" : undefined}>
                <td className="whitespace-nowrap py-2 pl-3 pr-1 text-gray-700 sm:px-3">
                  <button
                    type="button"
                    title={fmtDate(fechaPanamaDe(fechaDeAntiguedad(p)))}
                    onClick={() => setFechaAbierta((k) => (k === clave(p) ? null : clave(p)))}
                    className="text-left"
                  >
                    {fechaAbierta === clave(p) ? fmtDate(fechaPanamaDe(fechaDeAntiguedad(p))) : (
                      <>
                        <span className="sm:hidden">{haceDiasCorto(fechaDeAntiguedad(p), hoy)}</span>
                        <span className="hidden sm:inline">{haceDias(fechaDeAntiguedad(p), hoy)}</span>
                      </>
                    )}
                  </button>
                </td>
                <td className="break-words px-1 py-2 sm:px-3">
                  <button type="button" onClick={() => setAbierto(detalleDe(p))} className="text-left">
                    <span className="font-medium text-blue-600 hover:text-blue-800">{p.cliente_nombre}</span>
                    {/* En el celular el renglón se parte: de corrido empujaba la
                        columna de controles fuera de la pantalla. */}
                    <span className="block text-xs text-gray-500 sm:whitespace-nowrap">
                      {p.secuencial}
                      {vendedorEnPantalla(p.vendedor_nombre) ? ` · ${vendedorEnPantalla(p.vendedor_nombre)}` : ""}
                    </span>
                    {!PEDIDOS_FIRMA_EN_UNA_LINEA && <span className="block text-xs text-gray-500 sm:hidden">{ultimaFirmaFlujoSimple(firmasSimpleDe(p))}</span>}
                  </button>
                  {avisoEsperaMuestra(p)}
                </td>
                <td
                  title={ultimaFirmaFlujoSimple(firmasSimpleDe(p)) ?? undefined}
                  className="hidden whitespace-nowrap px-3 py-2 text-xs text-gray-600 sm:table-cell"
                >
                  {firmaParaLeer(ultimaFirmaFlujoSimple(firmasSimpleDe(p))) ?? <span className="text-gray-300">—</span>}
                </td>
                <td className="py-1.5 pl-0.5 pr-3 text-right sm:px-3">
                  {controlSimple(p)}
                  {avisoPreparadoViejo(p)}
                </td>
              </tr>
              {/* n.º 62 (celular): quién marcó, en SU renglón a todo el ancho —al
                  lado de los botones no cabe en una línea— y sin partir «p. m.». */}
              {firmaAparte(p) && (
                <tr className="!border-t-0 sm:hidden">
                  <td />
                  <td colSpan={3} className="whitespace-nowrap px-1 pb-2 pt-0 text-xs text-gray-500">
                    {firmaParaLeer(ultimaFirmaFlujoSimple(firmasSimpleDe(p)))}
                  </td>
                </tr>
              )}
              </Fragment>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );

  // 🔴 Celular con el pipeline (26-nov-2026): la MISMA tarjeta de dos líneas
  // que «Facturados» en los cinco pasos —cliente arriba; pedido · antigüedad ·
  // vendedor abajo; los controles a la derecha—. La firma y los avisos, si los
  // hay, debajo, chicos.
  const listaCelular = (
    <div className="-mx-4 border-y border-gray-200 bg-white">
      {agruparPorEmpresa(visibles).map((g) => (
        <section key={g.empresa_key}>
          <h3 className="bg-gray-50 px-4 py-2 text-[13px] font-semibold text-gray-900">{nombreCortoEmpresa(g.empresa_key)} · {g.pedidos.length}</h3>
          {(MANTENER_PRESIONADO_2026_11 ? porVendedor(ordenarGrupo(g.pedidos)) : [{ vendedor: null as string | null, pedidos: ordenarGrupo(g.pedidos) }]).map((sub) => (
          <Fragment key={sub.vendedor ?? "·"}>
          {/* 🔴 27-nov-2026: el vendedor UNA vez, como subtítulo bajo la empresa. */}
          {MANTENER_PRESIONADO_2026_11 && (
            <h4 data-vendedor-subtitulo className="px-4 pb-1 pt-2.5 text-[13px] font-medium text-gray-500">{sub.vendedor ?? "Sin vendedor"} · {sub.pedidos.length}</h4>
          )}
          <ul className="divide-y divide-gray-100">
            {sub.pedidos.map((p) => {
              const firma = firmaParaLeer(ultimaFirmaFlujoSimple(firmasSimpleDe(p)));
              const vendedor = vendedorEnPantalla(p.vendedor_nombre);
              return (
                <li key={clave(p)}>
                <SwipeableRow leftAction={deslizarAvanza(p)}>
                <div className="flex items-center gap-3 px-4 py-2.5">
                  <button type="button" onClick={() => setAbierto(detalleDe(p))} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[15px] font-medium text-gray-900">{p.cliente_nombre}</span>
                    {MANTENER_PRESIONADO_2026_11 ? (
                      <>
                        <span className="mt-0.5 block truncate text-[13px] text-gray-500">{p.secuencial}</span>
                        <span data-antiguedad className="block truncate text-[13px] text-gray-500">{antiguedadCompleta(fechaDeAntiguedad(p), hoy)}</span>
                      </>
                    ) : (
                    <span className="mt-0.5 block truncate text-[13px] text-gray-500">
                      {p.secuencial} · {haceDiasCorto(fechaDeAntiguedad(p), hoy)}{vendedor ? ` · ${vendedor}` : ""}
                    </span>
                    )}
                    {firma && <span className="block truncate text-xs text-gray-500">{firma}</span>}
                    {avisoEsperaMuestra(p)}
                  </button>
                  <div className="shrink-0 text-right">
                    {controlSimple(p)}
                    {avisoPreparadoViejo(p)}
                  </div>
                </div>
                </SwipeableRow>
                </li>
              );
            })}
          </ul>
          </Fragment>
          ))}
        </section>
      ))}
    </div>
  );

  // 🔴 CADA LISTA MUESTRA UN SOLO TIPO DE CONTROL, porque se filtra por UN
  // estado: en «Pendientes» va el círculo a la izquierda, como hoy; en
  // «Terminados» y «Recibidos» va la columna Estado a la derecha, donde cabe
  // «Marcar recibido». Así no conviven dos controles en la misma fila.
  const conCirculo = CIRCULO && (!BULTOS || filtro === "pendiente");
  const conEstado = BULTOS ? filtro !== "pendiente" : !CIRCULO;
  const columnas = 3 + (conCirculo ? 1 : 0) + (conEstado ? 1 : 0) + (BULTOS ? 1 : 0);

  // Agrupada por empresa (Daniel, 6-oct-2026): el encabezado del grupo dice la
  // empresa y la cuenta; las filas ya no la repiten. Con una sola empresa, un solo grupo.
  const tabla = (
    <div className="-mx-4 border-y border-gray-200 bg-white sm:mx-0 sm:rounded-lg sm:border-x">
      <table className="w-full text-left text-xs sm:text-sm">
        <thead className="border-b border-gray-200 text-xs font-medium text-gray-400 sm:uppercase sm:tracking-wide">
          <tr>
            {conCirculo && <th className="w-11 py-2 pl-1.5 sm:pl-2"><span className="sr-only">Preparado</span></th>}
            <ThOrden col="antiguedad" api={orden} className={`py-2 pr-1 sm:px-3 ${conCirculo ? "pl-1" : "pl-3"}`}>{MANTENER_PRESIONADO_2026_11 ? "Antigüedad" : <><span className="sm:hidden">Antig.</span><span className="hidden sm:inline">Antigüedad</span></>}</ThOrden>
            <ThOrden col="cliente" api={orden} className="px-1 py-2 sm:px-3">Cliente</ThOrden>
            {/* 🔴 EL VENDEDOR BAJA DEBAJO DEL CLIENTE (Daniel, 6-oct-2026): no
                merece una columna propia, y la que deja libre la ocupa Bultos
                —cuántos bultos lleva armados—, que es el dato de este módulo y
                el que dice de un vistazo el tamaño del trabajo. Sin bultos
                sigue teniendo su columna, como hoy. */}
            {!BULTOS && <ThOrden col="vendedor" api={orden} className={`py-2 sm:px-3 ${conCirculo ? "pl-1 pr-3" : "px-1"}`}>Vendedor</ThOrden>}
            {BULTOS && <th className="px-1 py-2 text-right sm:px-3">Bultos</th>}
            {/* 🔴 UNA SOLA columna de firma, con el ÚLTIMO paso (Daniel,
                6-oct-2026: «Verificado por» ocupaba demasiado y se comía el
                ancho del cliente). El paso anterior, al tocar. */}
            {BULTOS && <th className="hidden px-3 py-2 sm:table-cell">Firma</th>}
            {/* En el celular el rótulo sobra —el botón dice lo que hace— y
                recortado se veía mal; en la computadora sí va. */}
            {conEstado && (
              <th className="py-2 pl-0.5 pr-3 text-right sm:px-3">
                <span className="sr-only sm:not-sr-only">Estado</span>
              </th>
            )}
          </tr>
        </thead>
        {agruparPorEmpresa(visibles).map((g) => (
          <tbody key={g.empresa_key} className="divide-y divide-gray-100 align-top">
            <tr className="bg-gray-50">
              <th colSpan={columnas} scope="colgroup" className="px-3 py-2 text-left text-sm font-semibold text-gray-900">
                {nombreCortoEmpresa(g.empresa_key)} · {g.pedidos.length}
              </th>
            </tr>
            {ordenarGrupo(g.pedidos).map((p) => (
              <tr key={clave(p)}>
                {conCirculo && <td className="py-0 pl-1.5 align-top sm:pl-2">{circulo(p)}</td>}
                <td className={`whitespace-nowrap py-2 pr-1 text-gray-700 sm:px-3 ${conCirculo ? "pl-1 pt-3" : "pl-3"}`}>
                  <button
                    type="button"
                    title={fmtDate(fechaPanamaDe(fechaDeAntiguedad(p)))}
                    onClick={() => setFechaAbierta((k) => (k === clave(p) ? null : clave(p)))}
                    className="text-left"
                  >
                    {fechaAbierta === clave(p) ? fmtDate(fechaPanamaDe(fechaDeAntiguedad(p))) : (
                      <>
                        <span className="sm:hidden">{haceDiasCorto(fechaDeAntiguedad(p), hoy)}</span>
                        <span className="hidden sm:inline">{haceDias(fechaDeAntiguedad(p), hoy)}</span>
                      </>
                    )}
                  </button>
                </td>
                <td className={`break-words px-1 py-2 sm:px-3 ${conCirculo ? "pt-3" : ""}`}>
                  {/* Con bultos, tocar el cliente abre el detalle del pedido. */}
                  {BULTOS ? (
                    <button type="button" onClick={() => setAbierto(detalleDe(p))} className="text-left">
                      <span className="font-medium text-blue-600 hover:text-blue-800">{p.cliente_nombre}</span>
                      <span className="block whitespace-nowrap text-xs text-gray-500">
                        {p.secuencial}
                        {/* El vendedor, acá debajo: ya no gasta una columna. */}
                        {vendedorEnPantalla(p.vendedor_nombre) ? ` · ${vendedorEnPantalla(p.vendedor_nombre)}` : ""}
                      </span>
                      {/* En el CELULAR, debajo del pedido; en la computadora
                          tienen su propia columna. */}
                      {/* En el celular, la misma firma corta de la columna:
                          «Preparado por Julio · 3:20 p. m.» se iba a dos
                          renglones y empujaba la fila. */}
                      <span className="block text-xs text-gray-500 sm:hidden">{ultimaFirma(firmasDe(p))}</span>
                    </button>
                  ) : (
                    <>
                      <span className="font-medium text-gray-900">{p.cliente_nombre}</span>
                      <span className="block whitespace-nowrap text-xs text-gray-500">{p.secuencial}</span>
                    </>
                  )}
                </td>
                {!BULTOS && (
                  <td className={`break-words py-2 text-gray-700 sm:px-3 ${conCirculo ? "pl-1 pr-3 pt-3" : "px-1"}`}>{vendedorEnPantalla(p.vendedor_nombre)}</td>
                )}
                {/* ponytail: esta tabla (flujo bulto-por-línea) queda DORMIDA
                    mientras `SIMPLE` esté prendido — ver el render de abajo:
                    `SIMPLE ? tablaSimple : …`. Las piezas se wirearon en
                    `chipBultos` de `tablaSimple`, que es la que se ve hoy;
                    agrégalas aquí también si ese flujo vuelve a activarse. */}
                {BULTOS && (
                  <td className={`whitespace-nowrap px-1 py-2 text-right tabular-nums text-gray-700 sm:px-3 ${conCirculo ? "pt-3" : ""}`}>
                    {p.bultos ? p.bultos : <span className="text-gray-300">—</span>}
                  </td>
                )}
                {BULTOS && (
                  <td
                    title={tituloDeFirmas(firmasDe(p))}
                    className={`hidden whitespace-nowrap px-3 py-2 text-xs text-gray-600 sm:table-cell ${conCirculo ? "pt-3" : ""}`}
                  >
                    {ultimaFirma(firmasDe(p)) ?? <span className="text-gray-300">—</span>}
                  </td>
                )}
                {conEstado && (
                  <td className="py-1.5 pl-0.5 pr-3 text-right sm:px-3">{BULTOS ? controlBultos(p) : chipEstado(p)}</td>
                )}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );

  // v2 (hoy): la empresa apilada debajo del Vendedor en el celular.
  const tablaV2 = (
    <div className="-mx-4 border-y border-gray-200 bg-white sm:mx-0 sm:rounded-lg sm:border-x">
      <table className="w-full text-left text-xs sm:text-sm">
        <thead className="border-b border-gray-200 text-xs font-medium text-gray-400 sm:uppercase sm:tracking-wide">
          <tr>
            <th className="py-2 pl-3 pr-1 sm:px-3">{MANTENER_PRESIONADO_2026_11 ? "Antigüedad" : <><span className="sm:hidden">Antig.</span><span className="hidden sm:inline">Antigüedad</span></>}</th>
            <th className="px-1 py-2 sm:px-3">Cliente</th>
            {/* En el celular, Empresa va apilada debajo del Vendedor: así entra en 375 sin scroll. */}
            <th className="px-1 py-2 sm:px-3">Vendedor</th>
            <th className="hidden px-3 py-2 sm:table-cell">Empresa</th>
            <th className="py-2 pl-0.5 pr-3 text-right sm:px-3">Estado</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 align-top">
          {visibles.map((p) => (
            <tr key={clave(p)}>
              <td className="py-2 pl-3 pr-1 text-gray-700 sm:whitespace-nowrap sm:px-3">
                <button
                  type="button"
                  title={fmtDate(fechaPanamaDe(fechaDeAntiguedad(p)))}
                  onClick={() => setFechaAbierta((k) => (k === clave(p) ? null : clave(p)))}
                  className="text-left"
                >
                  {fechaAbierta === clave(p) ? fmtDate(fechaPanamaDe(fechaDeAntiguedad(p))) : haceDias(fechaDeAntiguedad(p), hoy).replace(/ días$/, "\u00a0días")}
                </button>
              </td>
              <td className="break-words px-1 py-2 sm:px-3">
                <span className="font-medium text-gray-900">{p.cliente_nombre}</span>
                <span className="block whitespace-nowrap text-xs text-gray-500">{p.secuencial}</span>
              </td>
              <td className="break-words px-1 py-2 text-gray-700 sm:px-3">
                {vendedorEnPantalla(p.vendedor_nombre)}
                <span className="block text-xs text-gray-500 sm:hidden">{abreviarEmpresa(nombreCortoEmpresa(p.empresa_key))}</span>
              </td>
              <td className="hidden whitespace-nowrap px-3 py-2 text-gray-700 sm:table-cell">{nombreCortoEmpresa(p.empresa_key)}</td>
              <td className="py-1.5 pl-0.5 pr-3 text-right sm:px-3">{chipEstado(p)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const botonEstado = (p: PedidoBodega) => (
    <button
      type="button"
      onClick={() => void cambiar(p)}
      title={p.cambiado_por && p.cambiado_en ? `${p.cambiado_por} · ${fmtDate(fechaPanamaDe(p.cambiado_en))}` : undefined}
      className={`min-h-[44px] shrink-0 rounded-full border px-3 text-sm font-medium transition active:scale-[0.97] ${
        p.estado === "preparado"
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-gray-300 bg-white text-gray-700"
      }`}
    >
      {rotuloDe(p.estado)}
    </button>
  );

  const confirmacion = porConfirmar && textoDeConfirmar(porConfirmar.pedido, porConfirmar.destino);
  const confirmacionSimple = porConfirmarSimple && textoDeConfirmarSimple(porConfirmarSimple.pedido, porConfirmarSimple.destino);
  const muestra = porMarcarMuestra;
  // Las ventanas de confirmar son las MISMAS en la lista y en el pedido abierto (ux-04).
  const ventanas = (
    <>
    {deshacerPaso.pendingUndo && (
      <UndoToast message={deshacerPaso.pendingUndo.message} startedAt={deshacerPaso.pendingUndo.startedAt} onUndo={deshacerPaso.undoAction} />
    )}
    {deshacerQuitar.pendingUndo && (
      <UndoToast message={deshacerQuitar.pendingUndo.message} startedAt={deshacerQuitar.pendingUndo.startedAt} onUndo={deshacerQuitar.undoAction} />
    )}
    <>
      {/* 🔴 Cambiar de estado pide confirmar (7-oct-2026). La MISMA ventana del
          sistema (`ConfirmModal`), nunca una propia. */}
      {confirmacion && (
        <ConfirmModal
          open
          onClose={() => setPorConfirmar(null)}
          onConfirm={confirmar}
          title={confirmacion.titulo}
          message={confirmacion.mensaje}
          confirmLabel={confirmacion.boton}
        />
      )}
      {/* 🔴 Flujo simplificado: «Facturado» y «Despachado» también piden
          confirmar —son el trabajo de la secretaria—; «Preparado» no (ver el
          porqué arriba de `moverSimple`). */}
      {confirmacionSimple && (
        <ConfirmModal
          open
          onClose={() => setPorConfirmarSimple(null)}
          onConfirm={confirmarSimple}
          title={confirmacionSimple.titulo}
          message={confirmacionSimple.mensaje}
          confirmLabel={confirmacionSimple.boton}
        />
      )}
      {porPreparar && (
        <ConfirmModal
          open
          onClose={() => setPorPreparar(null)}
          onConfirm={confirmarPreparado}
          title={`Pedido ${porPreparar.secuencial} · ${porPreparar.cliente_nombre}`}
          message="Escribe cuántos bultos salieron. Etiquetas los trae puestos al elegir su factura."
          confirmLabel="Marcar preparado"
        >
          <label className="block text-sm text-gray-700">
            Bultos
            <input
              type="number"
              inputMode="numeric"
              min={1}
              autoFocus
              aria-label="Cantidad de bultos"
              value={bultosTexto}
              onChange={(ev) => { setBultosTexto(ev.target.value); setErrorBultos(null); }}
              onKeyDown={(ev) => { if (ev.key === "Enter") confirmarPreparado(); }}
              className="mt-1 block h-12 w-32 rounded-md border border-gray-300 px-3 text-center text-lg font-semibold tabular-nums focus:border-gray-900 focus:outline-none"
            />
          </label>
          {errorBultos && <p className="mt-1 text-sm text-red-600">{errorBultos}</p>}
        </ConfirmModal>
      )}
      {porCambiarBultos && (
        <ConfirmModal
          open
          onClose={() => setPorCambiarBultos(null)}
          onConfirm={() => void guardarBultos()}
          title="Bultos del pedido"
          message={`${porCambiarBultos.secuencial} · ${porCambiarBultos.cliente_nombre}${porCambiarBultos.piezas != null ? ` · ${textoUnidades(porCambiarBultos.piezas)}` : ""}`}
          confirmLabel="Guardar bultos"
        >
          <label className="block text-sm text-gray-700">
            Bultos
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={9999}
              autoFocus
              aria-label="Cantidad de bultos"
              placeholder="Cantidad de bultos"
              value={bultosTexto}
              onChange={(ev) => { setBultosTexto(ev.target.value); setErrorBultos(null); }}
              onKeyDown={(ev) => { if (ev.key === "Enter") void guardarBultos(); }}
              className="mt-1 block h-12 w-full rounded-md border border-gray-300 px-3 text-lg font-semibold tabular-nums focus:border-gray-900 focus:outline-none"
            />
          </label>
          {errorBultos && <p className="mt-1 text-sm text-red-600">{errorBultos}</p>}
        </ConfirmModal>
      )}
      {muestra && (
        <ConfirmModal
          open
          onClose={() => { setPorMarcarMuestra(null); setNotaMuestra(""); }}
          onConfirm={() => void marcarEsperaMuestra()}
          title={`Pedido ${muestra.pedido.secuencial} · ${muestra.pedido.cliente_nombre}`}
          message={
            muestra.poner
              ? "Queda En espera de muestra: le faltan piezas que bodega trae de otro lado."
              : "Se quita la espera: la pieza ya llegó. Sigue En preparación."
          }
          confirmLabel={muestra.poner ? "Marcar en espera" : "Quitar espera"}
        >
          {muestra.poner && (
            <label className="mb-2 block text-sm text-gray-700">
              Observaciones (opcional)
              <input
                type="text"
                value={notaMuestra}
                maxLength={MAX_NOTA_MUESTRA}
                onChange={(ev) => setNotaMuestra(ev.target.value)}
                placeholder="Qué pieza falta"
                className="mt-1 h-11 w-full rounded-md border border-gray-300 px-3 text-base focus:border-gray-900 focus:outline-none sm:h-10 sm:text-sm"
              />
            </label>
          )}
        </ConfirmModal>
      )}
    </>
    </>
  );

  // ── ux-04 (15-nov-2026): el pedido abierto trae abajo el MISMO paso de la
  // fila —las mismas ventanas, la misma regla de quién marca qué—, y el
  // servidor decide igual (`puedeMoverFlujoSimple`).
  const accionDelDetalle = (p: PedidoBodega | undefined) => {
    if (!PEDIDO_CON_ACCION_EN_DETALLE || !p) return null;
    const e = estadoFlujoSimpleLeido(p.estado);
    const boton = (rotulo: string, onClick: () => void) => ({ rotulo, onClick });
    const accion =
      e === "pendiente" && puedeMarcar ? boton("Iniciar preparación", () => setPorConfirmarSimple({ pedido: p, destino: "en_preparacion" }))
        : e === "en_preparacion" && puedeMarcar ? boton("Preparado", () => { setPorPreparar(p); setBultosTexto(""); setErrorBultos(null); })
          : e === "preparado" && puedeRecibir ? boton("Recibir", () => setPorConfirmarSimple({ pedido: p, destino: "recibido" }))
            : null;
    return {
      linea: `${ROTULO_ESTADO_FLUJO_SIMPLE[e]} · ${haceDias(fechaDeAntiguedad(p), hoy)}`,
      accion,
    };
  };

  // Una pantalla, una pregunta: el detalle REEMPLAZA la lista, no la tapa.
  // 🔴 Flujo simplificado: el detalle es de SOLO MIRAR —sin columna Bulto, sin
  // casillas, sin barra de abajo—, porque el número se anota desde la lista.
  if (SIMPLE && abierto) {
    return (
      <>
        {PEDIDO_CON_ACCION_EN_DETALLE && ventanas}
        <PedidoAbierto
          puedePedirMuestras={puedeMarcar}
          estadoPedido={(pedidos ?? []).find((p) => clave(p) === clave(abierto))?.estado ?? null}
          pedido={abierto}
          puedePoner={false}
          ocultarBulto
          volverEnElTitulo={barra && PEDIDO_REGRESO_EN_EL_TITULO}
          paso={accionDelDetalle((pedidos ?? []).find((p) => clave(p) === clave(abierto)))}
          onVolver={() => volverDelPedido()}
        />
      </>
    );
  }
  if (BULTOS && abierto) {
    // 🔴 Verificado = congelado (7-oct-2026): las casillas del bulto no se
    // dibujan y el servidor rechaza el PATCH con la misma regla.
    const verificado = estadoLeido((pedidos ?? []).find((p) => clave(p) === clave(abierto))?.estado) === "verificado";
    return (
      <PedidoBultos
        pedido={abierto}
        puedePoner={puedeMarcar && !verificado}
        verificado={verificado}
        onVolver={() => volverDelPedido()}
      />
    );
  }


  return (
    <div className={`max-w-6xl mx-auto px-4 sm:px-6 ${barra ? "pb-6 pt-3" : "py-6"}`}>
      {ventanas}
      {barra && (
        <EnLaBarra
          pestana="pedidos"
          // El pipeline de íconos es más alto que el renglón de 44 px de la barra: va en la página.
          filaIzq={PIPELINE || (pedidosCelular && dosPorDos) ? null : pedidosCelular && ESTADOS_CELULAR === "una-linea" ? segmentadoCelular : chips}
          // n.º 60: el «···» tenía UNA opción; la impresora (ícono de línea) va directo al título.
          iconos={POR_EMPRESA && PEDIDOS_IMPRESORA_EN_EL_TITULO && !sinNadaQueImprimir ? (
            <IconoBarra etiqueta="Imprimir" onClick={() => void imprimir()}>
              <Printer size={22} strokeWidth={1.8} aria-hidden />
            </IconoBarra>
          ) : null}
          menu={POR_EMPRESA && !PEDIDOS_IMPRESORA_EN_EL_TITULO ? (
            <button type="button" onClick={() => void imprimir()} disabled={sinNadaQueImprimir} className={CLASE_FILA_MENU}>
              <Printer size={18} strokeWidth={1.8} aria-hidden /> Imprimir
            </button>
          ) : null}
        />
      )}

      {/* Dos por dos no cabe en el renglón de 44 px de la barra: va arriba de la página. */}
      {barra && (PIPELINE || (pedidosCelular && dosPorDos)) && <div className="mb-2 flex">{segmentadoCelular}</div>}
      {filaEmpresaCelular}
      {conConteos ? (
        <div data-resumen-pedidos className="mb-3">
          {!barra && <div className="mb-3">{chips}</div>}
          {empresaJuntoAImprimir ? (
            // 25-nov-2026: con la empresa arriba, el resumen, «el más viejo» y la frescura van en UNA línea.
            <div data-una-linea className="flex min-w-0 items-baseline justify-between gap-3">
              <p data-linea-resumen className="min-w-0 text-base font-semibold leading-snug text-gray-900">
                {pedidos ? partesSinPartir(lineaDeArriba) : NBSP}
                <span className="ml-3 text-xs font-normal text-gray-500">
                  {partesSinPartir([pedidos ? segundaLinea : null, visibles.some((p) => typeof p.monto === "number") ? "montos sin ITBMS" : null].filter(Boolean).join(" · "))}
                </span>
              </p>
              {frescura}
            </div>
          ) : (<>
          <div className={`flex min-w-0 items-center justify-between ${barra ? "gap-1.5" : "gap-2"}`}>
            {NUEVO && hayQueElegirEmpresa && !empresaJuntoAImprimir ? (
              // Celular (24-nov-2026): la cápsula más chica para que el resumen quepa en UN renglón a 360 px.
              <span className={barra ? "flex shrink-0 [&_[data-chip-selector]]:!h-8 [&_[data-chip-selector]]:!px-1.5 [&_[data-chip-selector]]:!text-[12px]" : "shrink-0"}>
                <ChipSelector rotulo="Empresa" sinRotulo valor={empresa} opciones={OPCIONES_EMPRESA} onCambiar={setEmpresa} />
              </span>
            ) : <span />}
            <p data-linea-resumen className={`min-w-0 text-right font-semibold leading-snug text-gray-900 ${barra ? "whitespace-nowrap text-[12px] tracking-tighter" : "text-base"}`}>
              {pedidos ? (barra ? resumenCelular(lineaDeArriba) : partesSinPartir(lineaDeArriba)) : NBSP}
            </p>
          </div>
          <div className={`mt-1 flex min-w-0 items-center justify-between gap-2 text-gray-500 ${barra ? "text-[12px]" : "text-xs"}`}>
            <span className={barra ? "min-w-0 truncate whitespace-nowrap" : "min-w-0"}>
              {(barra ? (t: string) => t : partesSinPartir)([pedidos ? segundaLinea : null, visibles.some((p) => typeof p.monto === "number") ? "montos sin ITBMS" : null].filter(Boolean).join(" · "))}
            </span>
            {frescura}
          </div>
          </>)}
        </div>
      ) : (
      <div className={pedidosCelular ? "mb-2" : "mb-3 flex flex-wrap items-center justify-between gap-3"}>
        {/* AJUSTES_APPLE_6 (punto 2): el título en una línea y la frescura al lado si cabe; si no, debajo, chica.
            En el celular (14-nov-2026) van en UNA línea: el resumen a la izquierda y la frescura a la derecha. */}
        <div
          data-titulo-pedidos
          className={pedidosCelular ? "flex min-w-0 items-center justify-between gap-1.5" : CIRCULO ? "flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5" : undefined}
        >
          <p className={pedidosCelular ? "min-w-0 text-[13px] font-semibold leading-snug text-gray-900" : "text-base font-semibold text-gray-900"}>
            {pedidos
              ? partesSinPartir(lineaDeArriba)
              // Revisión 110 · ajustes (13): mientras carga, la línea guarda su
              // alto (un espacio que no se colapsa) y nada de abajo salta.
              : TEXTOS_SIN_PARTIR ? NBSP : " "}
          </p>
          {frescura}
        </div>
        {!barra && chips}
      </div>
      )}

      {esFacturados ? (
        errorFacturados && !facturados ? (
          <Aviso tono="error">No se pudieron leer las facturas. Intenta de nuevo.</Aviso>
        ) : !facturados ? (
          <p className="py-10 text-center text-sm text-gray-500">Cargando…</p>
        ) : facturadosVisibles.length === 0 && quitadasVisibles.length === 0 && anterioresVisibles.length === 0 ? null : (
          <FacturadosLista
            filas={facturadosVisibles}
            hoy={hoy}
            celular={barra}
            onQuitar={puedeQuitar ? quitarFacturado : undefined}
            quitadas={quitadasVisibles}
            onDevolver={puedeQuitar ? devolverFacturado : undefined}
            anteriores={anterioresVisibles}
            plegarClave={plegarQuitadas}
          />
        )
      ) : error ? (
        <Aviso tono="error">No se pudieron leer los pedidos. Intenta de nuevo.</Aviso>
      ) : !pedidos ? (
        <p className="py-10 text-center text-sm text-gray-500">Cargando…</p>
      ) : visibles.length === 0 ? (
        // Revisión de 12 detalles (17-nov-2026): si la línea de arriba ya dice
        // lo mismo («Sin pedidos pendientes»), el centro no lo repite.
        lineaDeArriba === vacioDelCentro ? null : (
        <p className="py-10 text-center text-sm text-gray-500">{vacioDelCentro}</p>
        )
      ) : SIMPLE ? (
        barra && PIPELINE ? listaCelular : tablaSimple
      ) : NUEVO ? (
        POR_EMPRESA ? tabla : tablaV2
      ) : barra ? (
        <ul className="divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white">
          {visibles.map((p) => (
            <li key={clave(p)} className="flex items-center gap-3 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium text-gray-900">{p.cliente_nombre}</p>
                <p className="truncate text-xs text-gray-500">
                  {fmtDate(fechaPanamaDe(p.fecha))} · {p.secuencial} · {vendedorEnPantalla(p.vendedor_nombre)} · {nombreCortoEmpresa(p.empresa_key)}
                </p>
              </div>
              {botonEstado(p)}
            </li>
          ))}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 text-left text-xs font-medium uppercase tracking-wide text-gray-400">
              <tr>
                <th className="px-3 py-2">Fecha</th>
                <th className="px-3 py-2">N° de pedido</th>
                <th className="px-3 py-2">Vendedor</th>
                <th className="px-3 py-2">Cliente</th>
                <th className="px-3 py-2">Empresa</th>
                <th className="px-3 py-2 text-right">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {visibles.map((p) => (
                <tr key={clave(p)}>
                  <td className="whitespace-nowrap px-3 py-1.5 tabular-nums">{fmtDate(fechaPanamaDe(p.fecha))}</td>
                  <td className="whitespace-nowrap px-3 py-1.5 tabular-nums">{p.secuencial}</td>
                  <td className="px-3 py-1.5">{vendedorEnPantalla(p.vendedor_nombre)}</td>
                  <td className="px-3 py-1.5">{p.cliente_nombre}</td>
                  <td className="whitespace-nowrap px-3 py-1.5">{nombreCortoEmpresa(p.empresa_key)}</td>
                  <td className="px-3 py-1.5 text-right">{botonEstado(p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/**
 * 24-nov-2026: en el celular la línea va en UN renglón junto al filtro. Con la
 * plata (tres tramos) no cabe a 360 px con la letra mínima del sistema (12 px):
 * ahí se calla «16 pendientes», que la pestaña de arriba ya dice.
 */
function resumenCelular(texto: string): ReactNode {
  const partes = texto.split(" · ");
  if (partes.length < 3) return texto;
  return <><span className="max-[379px]:hidden">{partes[0]} · </span>{partes.slice(1).join(" · ")}</>;
}

/**
 * Revisión 110 · ajustes (4): «12 en preparación · el más viejo, 17 d». Se
 * puede partir en el «·», nunca adentro de un tramo («el más viejo, 17 d»).
 */
function partesSinPartir(texto: string): ReactNode {
  if (!TEXTOS_SIN_PARTIR) return texto;
  return texto.split(" · ").map((parte, i) => (
    <span key={i}>{i > 0 && " · "}<span className="whitespace-nowrap">{parte}</span></span>
  ));
}
