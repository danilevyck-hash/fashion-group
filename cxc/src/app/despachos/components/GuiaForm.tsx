"use client";

// Formulario de guía (crear y editar).
//
// Rediseño jul-2026 — "quiero al crear guía que sea super minimalista … se ve
// trabado y no se ve bien". Lo que cambió, y por qué:
//
//  1. **En el iPhone ya no hay tabla.** El detalle del envío era una tabla de 7
//     columnas con `minWidth={800}` dentro de una pantalla de 390 px: para
//     llegar a "Bultos" había que arrastrar ~410 px de lado. Eso es lo "trabado".
//     Ahora en móvil cada envío es una TARJETA con los campos apilados a lo
//     ancho, y la tabla densa queda solo en escritorio (patrón dual que el
//     módulo ya usaba en GuiasList).
//
// Ajuste de iPad (jul-2026) — "sobre guia, tambien haslo modo ipad". El corte
// tarjeta/tabla estaba en `md:` (768 px), que es EXACTAMENTE el ancho de un iPad
// vertical: el iPad caía del lado de la tabla. Medido en producción, con la barra
// lateral (`md:` en adelante) comiéndose 224 px del ancho:
//
//   768×1024  →  tabla, quedaban 496 px útiles para 720 de tabla → 224 px de
//                arrastre horizontal DENTRO de la tabla (el cuerpo de la página
//                nunca scrolleó de lado: lo contiene el ScrollableTable)
//   834×1194  →  tabla, 158 px de arrastre
//   1024+     →  tabla sin arrastre, pero con los campos en 34 px de alto
//
// Decisión: **el corte pasa a `lg:` (1024 px)**. En vertical el iPad no tiene
// ancho para 7 columnas —496-562 px útiles dan ~90 px por campo— así que va a
// tarjetas, igual que el iPhone; en horizontal sí sobra (752-1094 px) y se queda
// la tabla. Lo táctil se resuelve aparte, por tipo de puntero — ver CTRL_BASE.
//  2. **Cliente cerrado contra el directorio, con "Otro" explícito** (ver
//     src/components/ClientePicker.tsx). Escribir a mano dejó de ser un accidente.
//  3. **Empresa cerrada: las 8 del grupo, en un `<select>` nativo.** El
//     combobox escribible se fue. En iOS un `<select>` abre la rueda del
//     sistema: 44 px garantizados por el sistema operativo y cero componente
//     propio que mantener. Las guías viejas con texto sucio conservan su valor
//     como opción "(como estaba)" — ver `opcionesEmpresa`.
//  4. **El rojo prematuro se murió.** Un campo se marca como "tocado" cuando el
//     usuario lo CAMBIA, nunca al salir de él. Mirar el desplegable de empresa y
//     cerrarlo ya no deja el borde rojo con "Campo obligatorio" debajo.
//  5. **Las marcas de error van por fila (`uid`), no por posición.** Borrar una
//     fila ya no deja el rojo pegado a la de al lado.
//  6. Un solo par label/campo (`Campo` + `ctrl`) para todo el formulario, en vez
//     de las mismas clases repetidas a mano en 6 lugares con string-replace.
//
// Test manual de regresión — correr tras tocar GuiaForm o saveGuia:
//   1. Abrir una guía existente (ej GT-042) en edición
//   2. ESPERAR sin tocar nada: NO debe salir ni un PUT (17-ago-2026 — ver el
//      bloque del autoguardado más abajo; hay candado automático en
//      src/__tests__/components/guias-editar-no-guarda-sola.test.tsx)
//   3. Click "+ Agregar envío" tres veces seguidas
//   4. NO debe redirigir al listado /guias ni limpiar el form
//   5. Cambiar un campo: el auto-save silencioso dispara a los 1,5 s sin perder
//      el contexto
//   6. Click "Guardar" final sí debe redirigir al listado

import { NUEVA_GUIA_SIN_FILA_ATRAS_2026_11 } from "@/lib/ui/celopt-restos-2026-11";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CajaAviso, CLASE_AVISO_EN_PILA, EnLaPilaDeAvisos } from "@/components/CajaAviso";
import type { GuiaItem, ModoEntrega, Transportista } from "./types";
import AddNewInline from "./AddNewInline";
import DestinosDelCliente from "./DestinosDelCliente";
import { destinoParaAutollenar, type DefinidosPorCliente } from "@/lib/guias/destinos-clientes";
import FacturasDelCliente from "./FacturasDelCliente";
import EtiquetasPendientes from "./EtiquetasPendientes";
import { AGREGAR_ETIQUETAS_A_GUIA_2026_11 } from "@/lib/ui/agregar-a-guia-2026-11";
import { useEtiquetasVivas } from "./useEtiquetasVivas";
import { CODIGOS_RETIRADOS_DE_GUIAS } from "@/lib/guias/american-classics";
import ClientePicker from "@/components/ClientePicker";
import { GUIAS_ATAJOS_NUEVOS } from "@/lib/guias/atajos-facturas";
import { ScrollableTable } from "@/components/ui";
import { AmarreDelRenglon, useFacturasDeLaGuia } from "./AmarreDeFacturas";
import { EMPRESAS_CANONICAS, claveCampo, faltaParaGuardar, filaTieneDatos, opcionesEmpresa, textoFaltaAlGuardar } from "./guia-form-logic";
import DetalleDeEnvio from "./DetalleDeEnvio";
import { entregadoPorElegido, nombreDespachadoPor } from "@/lib/guias/despachado-por";
import { useDespachadores } from "./useDespachadores";
import { GUIA_APPLE_2026_10, GUIA_NUEVA_2026_10 } from "@/lib/guias/guias-2026-10";
import EnviosApple from "./EnviosApple";
import { AVISO_USA_SIN_FACTURA, GUIA_ENVIO_SIN_FACTURA_2026_11 } from "@/lib/guias/envio-sin-factura";
import { esCeroDeFactura } from "@/lib/guias/numero-factura";

/** «0000» tecleado: se avisa en el campo mismo, sin esperar a «Guardar guía». */
const esCeroEscrito = (f: string | null | undefined) => (f ?? "").split(",").some((p) => esCeroDeFactura(p));
import { usePublicarAltoBarraFija } from "@/lib/navegacion/useBarraFijaAbajo";
import { ATRIBUTO_BARRA_FIJA } from "@/lib/navegacion/barra-celular";
import { ETIQUETA_TIPO_DESPACHO } from "@/lib/guias/modo-despacho";
import { textoFalta } from "@/lib/guias/falta-para-despachar";
import { textoYaSeDespacho } from "@/lib/guias/campos-editables";
import { sugerenciasDireccion } from "@/lib/guias/direccion-sugerida";
import { CLASE_BARRA_PEGAJOSA } from "@/lib/ui/barra-pegajosa";
import { ESCALA_PANTALLA_2026_10 } from "@/lib/navegacion/escala-pantalla";
import { CONTENIDO_ANCHO_2026_10, DOS_COLUMNAS_2026_10, DOS_COLUMNAS, EN_LA_DERECHA, CLASE_COLUMNA_QUE_ESCALA } from "@/lib/navegacion/contenido-ancho";
import { bultosBloqueadosPorEtiquetas, observacionesConTraslado } from "@/lib/guias/etiquetas-por-envio";
import CampoFecha from "@/components/ui/CampoFecha";

interface GuiaFormProps {
  editingId: string | null;
  formNumero: number;
  fecha: string;
  setFecha: (v: string) => void;
  modoEntrega: ModoEntrega;
  setModoEntrega: (v: ModoEntrega) => void;
  transportistaId: string | null;
  setTransportistaId: (v: string | null) => void;
  entregadoPor: string;
  setEntregadoPor: (v: string) => void;
  observaciones: string;
  setObservaciones: (v: string) => void;
  items: GuiaItem[];
  transportistas: Transportista[];
  direcciones: string[];
  validationErrors: Set<string>;
  error: string | null;
  saving: boolean;
  onAddDireccion: (v: string) => void;
  /** 🔴 Agrega un transportista a la lista que ve TODO el equipo, y lo elige. */
  onAddTransportista: (v: string) => void;
  onUpdateItem: (idx: number, field: keyof GuiaItem, value: string | number) => void;
  onUpdateItemFields: (idx: number, partial: Partial<GuiaItem>) => void;
  onAddRow: () => void;
  onRemoveRow: (idx: number) => void;
  onRestoreRow: (idx: number, fila: GuiaItem) => void;
  onSave: (opts?: { silent?: boolean }) => void | Promise<void>;
  onCancel: () => void;
  /**
   * Qué dice el botón de volver de la barra pegajosa. Por defecto "← Guías",
   * que es a donde se va desde `/guias/nueva`. Cuando el formulario se abre
   * DENTRO de la guía (el botón "Editar" de `/guias/[id]`) no se va a ningún
   * lado: se cierra la edición y se sigue en la misma guía, así que decir
   * "Guías" sería mentir sobre a dónde lleva.
   */
  etiquetaVolver?: string;
  /**
   * ¿Lo que hay en el formulario es DISTINTO de lo último que el servidor tiene?
   * Lo calcula `useGuiaFormState` comparando instantáneas (`@/lib/guias/cambios-form`).
   *
   * 🔴 Por defecto `false`, y eso es el candado: sin que alguien afirme que hubo
   * un cambio, este componente no autoguarda ni avisa al salir. Antes se
   * deducía acá contando cuántas veces había corrido un `useEffect`, y por eso
   * abrir `/guias/[id]/editar` guardaba solo.
   */
  hayCambios?: boolean;
  /** Instantánea de lo que se mandaría. Solo se usa para no repetir el mismo autoguardado. */
  instantanea?: string;
  /** Hora del último guardado que el servidor ACEPTÓ. */
  guardadoEn?: string | null;
  /**
   * 🔴 LA GUÍA YA SALIÓ: es el MISMO formulario, con tres cosas abiertas.
   *
   * Daniel: *"Guía despachada → se puede corregir **N° del transportista ·
   * cliente · facturas**"*, y *"los **bultos** de una despachada **NO se
   * tocan** — es lo que el transportista firmó"*.
   *
   * 🔑 NO ES UN SEGUNDO FORMULARIO. Es éste, con la cabecera y los campos del
   * despacho mostrados como TEXTO en vez de como campos: un campo que parece
   * editable y no deja escribir es peor que no mostrarlo. Un formulario
   * "parecido" sería exactamente el *"algo diferente"* que Daniel pidió sacar.
   *
   * ⚠️ Y no autoguarda: corregir un papel que alguien ya firmó tiene que ser un
   * acto deliberado, no algo que pase solo a los 1,5 s de haber mirado.
   */
  soloCorregible?: boolean;
  /**
   * 🔴 EL ATAJO DE FACTURAS (4-sep-2026, Daniel: «va»). Reemplaza los renglones
   * ENTEROS de una vez — lo necesita el panel «Facturas del cliente», que al
   * marcar una factura agrega/quita números en el renglón de SU empresa.
   * Opcional y detrás de `GUIAS_ATAJOS_NUEVOS`: sin él (o con la constante en
   * `false`) el formulario es EXACTAMENTE el de hoy. Solo al CREAR: en edición
   * (y en una guía Completada) nada de esto aparece.
   */
  onReemplazarItems?: (items: GuiaItem[]) => void;
  /**
   * Los ids de las etiquetas marcadas en «Facturas etiquetadas pendientes»
   * (18-sep-2026). Los recibe quien guarda, para ATARLAS a los renglones DESPUÉS
   * de que la guía se creó. ⚠️ `POST /api/guias` no cambió: la guía se crea
   * exactamente igual y este paso escribe solo del lado de `guias_etiquetas`.
   */
  onEtiquetasSeleccionadas?: (ids: number[]) => void;
}

// ── Primitivas del formulario ────────────────────────────────────────────────
// Un solo lugar para el aspecto de labels y campos. En móvil el campo mide 44 px
// y usa text-base (con 14px Safari hace zoom al enfocar); en escritorio vuelve a
// la densidad de siempre.
//
// El alto TÁCTIL no se suelta por ANCHO, sino por TIPO DE PUNTERO. Un iPad en
// horizontal mide 1024-1366 px —más que muchas laptops— pero se sigue usando con
// el dedo, y soltar los 44 px en `md:` dejaba los campos en 34 px justo ahí
// (medido: 22 controles por debajo de 44 en los 6 tamaños de iPad).
// `(pointer: fine)` = hay mouse o trackpad → densidad de escritorio; en un iPad
// (pointer: coarse) los 44 px se conservan en las dos orientaciones. El 1440 con
// mouse que Daniel ya aprobó no cambia ni un píxel.
//
// Ojo: las clases van ESCRITAS COMPLETAS y nunca interpoladas — Tailwind escanea
// el texto del archivo, así que un `${VARIANTE}py-1.5` no generaría nada.

const CTRL_BASE =
  "w-full border-b bg-transparent outline-none transition focus:border-black " +
  "text-base md:text-sm " +
  "py-2.5 min-h-[44px] " +
  "md:[@media(pointer:fine)]:py-1.5 md:[@media(pointer:fine)]:min-h-0";

function ctrl(error: boolean, extra = ""): string {
  return `${CTRL_BASE} ${error ? "border-red-400" : "border-gray-200"} ${extra}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// 🔴 LO BLOQUEADO SE VE, Y SE VE BLOQUEADO (25-ago-2026)
//
// Daniel, textual: *«Editar guía despachada, debe de verse igual que al crear
// una guía para mantener consistencia y uso fácil»* · *«que se vea desbloqueado
// solo las editables así el usuario no adivina»*.
//
// 🩸 Lo que había: en una guía firmada, la dirección, la empresa y los bultos
// salían como TEXTO suelto mientras su rótulo seguía llevando el asterisco rojo
// de obligatorio — o sea que la pantalla decía «CLIENTE *, DIRECCIÓN *,
// EMPRESA *, FACTURA(S) *, BULTOS *» como si los cinco se pudieran tocar, y
// había que tocarlos para descubrir cuáles no. La cabecera era peor todavía:
// otra grilla, otros rótulos, nada que se pareciera al formulario del alta.
//
// 🔑 AHORA LA CAJA ES LA MISMA (misma posición, mismo alto, mismo rótulo) y lo
// que cambia es el ASPECTO: fondo apagado, subrayado punteado, texto gris y un
// candado al lado del rótulo. Se lee de un vistazo qué se puede cambiar.
//
// 🔴 ESTO ES PRESENTACIÓN, NO PERMISOS. Lo que se puede ESCRIBIR no cambió ni
// un campo: la lista sigue siendo `CAMPOS_DESPACHADA` en `campos-editables.ts`,
// las tres correcciones siguen saliendo por columna (`PATCH …/item` y
// `PATCH …/numero-transp`), el candado del PUT sigue intacto y el servidor
// sigue rechazando ENTERO un cuerpo con un campo no permitido.
//
// 🩸 Y NO ES UN `<input disabled>`: es un elemento que NO SE PUEDE ESCRIBIR
// porque no es un campo. Un input apagado sigue siendo un input —se enfoca con
// el tabulador, algunos navegadores lo dejan pegar— y acá el punto es que no
// haya ningún camino para escribir lo que el servidor va a rechazar.
// ─────────────────────────────────────────────────────────────────────────────

/** Un candado chiquito al lado del rótulo. Decorativo: el texto va en `sr-only`. */
function Candado() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className="w-3 h-3 shrink-0 text-gray-400"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="4" y="10" width="16" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/**
 * La MISMA caja que `ctrl()` —mismo alto, mismo subrayado, misma densidad en
 * escritorio— pero apagada: fondo gris, borde punteado y texto gris.
 */
const CAMPO_BLOQUEADO =
  "w-full border-b border-dashed border-gray-300 bg-gray-50 rounded-t-sm " +
  "text-base md:text-sm " +
  "py-2.5 min-h-[44px] " +
  "md:[@media(pointer:fine)]:py-1.5 md:[@media(pointer:fine)]:min-h-0 " +
  "cursor-not-allowed select-text block";

/** El valor de un campo que no se puede tocar. Ver el bloque de arriba. */
function valorBloqueado(valor: string | number | null | undefined, alineado = false, porEtiquetas = false) {
  const t = String(valor ?? "").trim();
  return (
    <span
      data-bloqueado="1"
      data-bloqueado-por-etiquetas={porEtiquetas ? "1" : undefined}
      aria-disabled="true"
      title={porEtiquetas ? "Bultos de las etiquetas impresas: no se cambian" : undefined}
      className={`${CAMPO_BLOQUEADO} px-2 ${alineado ? "text-right tabular-nums" : ""} ${
        t ? "text-gray-500" : "text-gray-300"
      } ${porEtiquetas ? "inline-flex items-center gap-1.5" : ""}`}
    >
      {porEtiquetas && <Candado />}
      {t || "—"}
      {porEtiquetas && <span className="sr-only">, de las etiquetas impresas: no se cambian</span>}
    </span>
  );
}

const LABEL = "text-xs uppercase tracking-[0.05em] text-gray-400 mb-1 flex items-center gap-1.5";

function Campo({
  label,
  requerido = false,
  bloqueado = false,
  nota,
  accion,
  htmlFor,
  children,
}: {
  label: string;
  requerido?: boolean;
  /**
   * 🔴 Este campo NO se puede tocar en el estado en que está la guía.
   * Pierde el asterisco de obligatorio —pedirle algo a quien no puede escribir
   * es la mitad de la confusión que Daniel señaló— y gana un candado.
   */
  bloqueado?: boolean;
  nota?: string;
  accion?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div>
      {/* `accion` va FUERA del <label>: un botón adentro de un label activa
          también el campo asociado (tocar "＋" abría el select). */}
      <div className={LABEL}>
        <label htmlFor={bloqueado ? undefined : htmlFor}>
          {label}
          {requerido && !bloqueado && <span className="text-red-500"> *</span>}
        </label>
        {/* El candado es un dibujo; lo que se lee en voz alta es el `sr-only`. */}
        {bloqueado && (
          <>
            <Candado />
            <span className="sr-only">bloqueado, no se puede cambiar</span>
          </>
        )}
        {nota && <span className="text-gray-300 normal-case tracking-normal">{nota}</span>}
        {accion}
      </div>
      {children}
    </div>
  );
}

/**
 * Los dos layouts (tarjeta móvil y tabla de escritorio) se renderizan a la vez;
 * uno lo esconde el CSS. Por eso el `id` lleva el layout: dos elementos con el
 * MISMO id son HTML inválido y, peor, el `htmlFor` del label termina apuntando
 * al campo del otro layout (tocar la etiqueta enfocaría un campo invisible).
 */
type Layout = "m" | "d";
function idCampo(item: Pick<GuiaItem, "uid">, campo: string, layout: Layout): string {
  return `${campo}-${item.uid}-${layout}`;
}

function ErrorCampo({ children = "Campo obligatorio" }: { children?: ReactNode }) {
  return <p className="text-red-500 text-xs mt-0.5">{children}</p>;
}

export default function GuiaForm({
  editingId, formNumero, fecha, setFecha,
  modoEntrega, setModoEntrega, transportistaId, setTransportistaId,
  entregadoPor, setEntregadoPor, observaciones, setObservaciones,
  items, transportistas, direcciones,
  validationErrors, error, saving,
  onAddDireccion,
  onAddTransportista,
  onUpdateItem, onUpdateItemFields, onAddRow, onRemoveRow, onRestoreRow, onSave, onCancel,
  etiquetaVolver = "← Guías",
  hayCambios = false, instantanea = "", guardadoEn = null,
  soloCorregible = false,
  onReemplazarItems,
  onEtiquetasSeleccionadas,
}: GuiaFormProps) {
  const totalBultos = items.reduce((s, i) => s + (i.bultos || 0), 0);

  // 🔴 UNA SOLA LECTURA DE LAS ETIQUETAS PENDIENTES, y la comparten los DOS
  // paneles: «Facturas etiquetadas pendientes» (para marcarlas) y «Facturas del
  // cliente» (para BLOQUEAR la que ya tiene etiqueta). Dos lecturas de lo mismo
  // se pueden separar —una llega y la otra no— y entonces un panel bloquearía
  // y el otro no. Falla ABIERTA: sin lista, nada se bloquea.
  const atajosDeLaGuiaNueva = Boolean(
    GUIAS_ATAJOS_NUEVOS && !editingId && !soloCorregible && onReemplazarItems,
  );
  /** 🔴 30-nov-2026: «Editar guía» también suma etiquetas pendientes; el guardado las ata. */
  const etiquetasEnEdicion = Boolean(
    AGREGAR_ETIQUETAS_A_GUIA_2026_11 && GUIAS_ATAJOS_NUEVOS && editingId && !soloCorregible && onReemplazarItems,
  );
  const etiquetasVivas = useEtiquetasVivas(atajosDeLaGuiaNueva || etiquetasEnEdicion);
  /**
   * 🔴 1-oct-2026 (Daniel aprobó el mockup): al CREAR, el detalle es UNA sola
   * tabla (`DetalleDeEnvio`) con los envíos etiquetados y los renglones sin
   * etiqueta, y el buscador de cliente vive dentro de «+ Agregar sin
   * etiquetas». Editar una guía sigue con la tabla de siempre.
   */
  const tablaUnica = GUIA_NUEVA_2026_10 && atajosDeLaGuiaNueva;
  /** 🔴 25-nov-2026: cada factura del renglón se ve amarrada a Switch (o en rojo). Frena al despachar, no al guardar. */
  const facturasGuia = useFacturasDeLaGuia(items);
  /**
   * 🔴 1-oct-2026 («Propuesta estilo Apple», prendida: Daniel aprobó las capturas, «aprobado»): la MISMA guía
   * nueva, con tarjetas y una barra fija abajo. Solo al crear; `false` = la
   * tabla única de arriba. Lo que se guarda no cambia.
   */
  const apple = GUIA_APPLE_2026_10 && tablaUnica;
  /** La barra fija de abajo dice cuánto mide, para que el botón del menú se le suba encima. */
  const barraGuardar = useRef<HTMLDivElement | null>(null);
  usePublicarAltoBarraFija(barraGuardar, apple);
  /** ¿Ya se tocó «Guardar guía»? Recién entonces se dice lo que falta. */
  const [intentoGuardar, setIntentoGuardar] = useState(false);

  // ── "Tocado" = el usuario CAMBIÓ el campo ──────────────────────────────────
  // Antes se marcaba en el onBlur, así que mirar un desplegable y cerrarlo
  // dejaba el campo en rojo sin haber escrito nada. Un campo no puede quedar en
  // error por haberlo mirado. Al guardar, `validationErrors` pinta todo lo que
  // falte igual, así que nada se escapa.
  const [touched, setTouched] = useState<Set<string>>(new Set());
  function marcarTocado(clave: string) {
    setTouched((prev) => (prev.has(clave) ? prev : new Set(prev).add(clave)));
  }
  function hayError(clave: string, valor: string): boolean {
    return validationErrors.has(clave) || (touched.has(clave) && !valor.trim());
  }

  // 🔴 LA LISTA DE «DESPACHADO POR» ES DEL EQUIPO, NO DE UN NAVEGADOR
  // (19-sep-2026). Daniel, textual: *«el + para agregar nombre debe de
  // guardarse para todos los navegadores, o más fácil ponlo en configuraciones
  // nada más y quita la opción de que sea en la creación de la guía»*.
  //
  // 🩸 Vivía mitad en una constante de este archivo y mitad en el
  // `localStorage` (`fg_entregadores`): lo que agregaba Angela con el ＋ no lo
  // veía Andrea, y no se podía quitar desde ninguna pantalla. Ahora vive en
  // `guias_despachadores` y se administra en **Guías › Configuración**; acá
  // quedó SOLO el desplegable, sin «＋» y sin «Otro…».
  //
  // Best-effort y falla ABIERTA: si la tabla todavía no existe o la red falla,
  // el desplegable ofrece los cuatro de siempre (`DESPACHADORES_BASE`).
  //
  // 🔴 EL CAMPO SIGUE ARRANCANDO VACÍO Y SIGUE SIENDO OBLIGATORIO. Daniel dijo
  // que NO a preseleccionar a nadie: *«porque puede que alguien deje ese por
  // error»*.
  // 🔴 1-oct-2026: con `GUIA_NUEVA_2026_10` el campo no se dibuja (se elige al
  // DESPACHAR), así que la lista ni se pide.
  const entregadores = useDespachadores(!GUIA_NUEVA_2026_10);

  // "Más usados arriba": clientes (por cliente_codigo) y orden de las 8 empresas
  // canónicas, ambos por frecuencia de uso en guías. Aditivo y best-effort.
  const [clientesTop, setClientesTop] = useState<{ codigo: string; nombre: string }[]>([]);
  const [empresaOptions, setEmpresaOptions] = useState<string[]>([]);
  // Código de cliente → última dirección a la que se le despachó. Ver
  // `@/lib/guias/direccion-sugerida`. Best-effort: sin esto, la lista de
  // direcciones es la de siempre.
  const [direccionPorCliente, setDireccionPorCliente] = useState<Record<string, string>>({});
  // Código de cliente → sus DESTINOS históricos (variantes agrupadas, la grafía
  // más usada, máx. 6). Alimenta los botones bajo el campo Dirección
  // (`DestinosDelCliente`, 4-sep-2026). Best-effort: sin esto, los 9 clientes
  // definidos por Daniel muestran sus botones igual (viven en el módulo).
  const [destinosPorCliente, setDestinosPorCliente] = useState<Record<string, string[]>>({});
  // Código de cliente → sus destinos DEFINIDOS en la tabla
  // `guias_destino_cliente` (Guías › Configuración, 4-sep-2026). Primera
  // fuente del orden de precedencia (tabla → constante → histórico,
  // `destinosDefinidosPara`). Best-effort: sin esto —migración pendiente,
  // offline— la constante del módulo sigue mandando.
  const [definidosPorCliente, setDefinidosPorCliente] = useState<DefinidosPorCliente>({});
  useEffect(() => {
    let cancel = false;
    fetch("/api/guias/frecuencias", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancel || !d) return;
        if (Array.isArray(d.clientes)) setClientesTop(d.clientes);
        if (Array.isArray(d.empresas)) setEmpresaOptions(d.empresas);
        if (d.direcciones && typeof d.direcciones === "object") setDireccionPorCliente(d.direcciones);
        if (d.destinos && typeof d.destinos === "object") setDestinosPorCliente(d.destinos);
        if (d.definidos && typeof d.definidos === "object") setDefinidosPorCliente(d.definidos);
      })
      .catch(() => { /* offline: cae a las 8 canónicas en su orden de siempre */ });
    return () => { cancel = true; };
  }, []);
  const empresaOpts = empresaOptions.length > 0 ? empresaOptions : EMPRESAS_CANONICAS;

  // 🔴 UNA LISTA POR CLIENTE, con SU última dirección primera. Daniel:
  // *«Ponerla sola, pero sí como primera opción.»* — aparece arriba de todo,
  // lista para tomarla de un toque; NO se escribe sola en el campo, y el campo
  // sigue siendo editable como siempre.
  //
  // ⚠️ La EMPRESA no entra acá y no debe: medido contra producción, la empresa
  // anterior de un cliente solo acierta el 34% de las veces (la dirección, el
  // 80%). Autocompletarla metería el dato equivocado en dos de cada tres envíos.
  const codigosConDireccion = [...new Set(
    items.map((i) => (i.cliente_codigo || "").trim()).filter((c) => c && direccionPorCliente[c]),
  )];
  const idListaDirecciones = (codigo: string | undefined) => {
    const c = (codigo || "").trim();
    return c && direccionPorCliente[c] ? `direcciones-list-${c}` : "direcciones-list";
  };

  // Undo delete row — vuelve la fila ENTERA (incluido cliente_codigo) a SU lugar.
  const [undoRow, setUndoRow] = useState<{ idx: number; item: GuiaItem; timer: ReturnType<typeof setTimeout> } | null>(null);
  function handleRemoveRow(idx: number) {
    const removed = items[idx];
    onRemoveRow(idx);
    if (undoRow) clearTimeout(undoRow.timer);
    const timer = setTimeout(() => setUndoRow(null), 5000);
    setUndoRow({ idx, item: removed, timer });
  }
  function handleUndoRemove() {
    if (!undoRow) return;
    clearTimeout(undoRow.timer);
    onRestoreRow(undoRow.idx, undoRow.item);
    setUndoRow(null);
  }

  // ── El guardado automático, y por qué SOLO después de un cambio de verdad ──
  //
  // 🩸 Hasta el 17-ago-2026 esto marcaba el formulario como sucio contando
  // renders (`changeCount.current > 1`): terminar de cargar los datos ya
  // contaba como "cambio", y a los ~1,5 s salía un `PUT /api/guias/[id]` que
  // REEMPLAZA los renglones (los borra e inserta otros con ids nuevos). O sea
  // que **abrir la pantalla y arrepentirse ya le cambiaba el id a cada línea.**
  // Medido contra el log del servidor con GT-204 el 17-ago-2026: abrir la
  // pantalla y no tocar nada = 1 PUT.
  //
  // Ahora la pregunta la contesta `hayCambios`, que compara lo que se mandaría
  // contra lo último que el servidor ya tiene (`@/lib/guias/cambios-form`).
  // Cargar los datos no puede producir una diferencia contra sí mismo, así que
  // el número de veces que corra este efecto deja de importar.
  //
  // 🔑 EL AUTOGUARDADO SE QUEDA, y es a propósito: bodega despacha desde el
  // celular y una pestaña que se cierra no puede llevarse los renglones que ya
  // se escribieron. `/guias/nueva` NO tiene PUT que la pise y por eso
  // `editingId` sigue siendo condición (su borrador de localStorage se quitó el
  // 1-oct-2026 — Daniel: *«son par de clics»*).
  /**
   * Lo último que este autoguardado YA intentó mandar. Es el freno anti-bucle:
   * un guardado que el servidor RECHAZA (una guía ya despachada, por ejemplo)
   * deja `hayCambios` en true —y está bien, porque de verdad no se guardó—, así
   * que sin esto el temporizador volvería a dispararse cada 1,5 s contra la
   * misma guía para siempre. Se reintenta recién cuando algo vuelve a cambiar.
   */
  const ultimoIntento = useRef<string | null>(null);
  useEffect(() => {
    // `saving` es estado, no un ref: mientras el pedido viaja este efecto sale
    // por acá, y cuando vuelve a false React lo despierta solo.
    // 🩸 ACÁ HABÍA UN `if (soloCorregible) return;` Y SE BORRÓ POR REDUNDANTE.
    // Una guía firmada no se autoguarda —corregir un papel que el transportista
    // ya firmó tiene que ser un acto deliberado— pero **quien lo impide es el
    // hook**, que ignora los guardados silenciosos en ese modo. Con las dos
    // capas, la mutación que sacaba ésta **SOBREVIVÍA**: el candado no la
    // cazaba porque quitarla no cambiaba nada. Un guard que no sostiene la
    // regla se lee como si la sostuviera, y esconde cuál es el que manda.
    if (!editingId || !hayCambios || saving) return;
    if (instantanea === ultimoIntento.current) return;
    const timer = setTimeout(() => {
      const hasItems = items.some(i => i.cliente && i.direccion && i.empresa && i.facturas && i.bultos > 0);
      const hasModo = modoEntrega === "entrega_directa" || (modoEntrega === "transportista" && !!transportistaId);
      // 1-oct-2026: «Despachado por» ya no es de la guía, se elige al despachar.
      const hasHeader = fecha.trim() && hasModo && (GUIA_NUEVA_2026_10 || entregadoPor.trim());
      if (!hasItems || !hasHeader) return;
      ultimoIntento.current = instantanea;
      void handleSave({ silent: true });
    }, 1500);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instantanea, hayCambios, editingId, saving]);

  // Warn before leaving with unsaved changes
  useEffect(() => {
    function handler(e: BeforeUnloadEvent) {
      if (hayCambios && !saving) { e.preventDefault(); e.returnValue = ""; }
    }
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hayCambios, saving]);

  function handleSave(opts?: { silent?: boolean }) {
    return onSave(opts);
  }

  // "Guía guardada" sale de la hora que dejó un guardado ACEPTADO por el
  // servidor. Antes se ponía apenas se disparaba el pedido, así que un guardado
  // rechazado igual decía "listo".
  const saveStatus = saving ? "saving" : hayCambios ? "dirty" : guardadoEn ? "saved" : null;

  // ── EL BOTÓN SE APAGA Y DICE QUÉ FALTA ────────────────────────────────────
  // 🩸 Antes se apagaba con `!items.some(i => i.cliente)` —una regla propia,
  // más floja que la que de verdad decide— y NO decía por qué. Y como era más
  // floja, también pasaba lo contrario: el botón se veía encendido, se tocaba,
  // y el formulario entero se ponía rojo de golpe. La pantalla de despachar ya
  // hacía lo correcto ("Falta: placa, recibido por y cédula") y acá se copia.
  //
  // 🔑 `faltaParaGuardar` LLAMA a `validarGuia`, la misma que rechaza el
  // guardado: el botón no puede estar en desacuerdo con lo que va a pasar.
  // 🔴 EN UNA GUÍA FIRMADA NO SE VALIDA EL ALTA, y no es un atajo. De las 207
  // despachadas, 190 (92%) tienen algún dato que hoy sería obligatorio —se
  // cerraron cuando nada bloqueaba— así que exigirles las reglas del alta
  // dejaría el botón apagado para siempre justo en las guías que hay que
  // corregir. Acá lo único que decide es si algo CAMBIÓ.
  const faltantes = soloCorregible
    ? []
    : faltaParaGuardar({ fecha, modoEntrega, transportistaId, entregadoPor, items });
  const puedeGuardar = soloCorregible ? hayCambios : faltantes.length === 0;
  // 🩸 EL AVISO SALÍA VACÍO EN UNA GUÍA YA DESPACHADA (11-sep-2026). Con
  // `soloCorregible` la lista de faltantes es `[]` y `textoFalta([])` devuelve
  // `""`: el botón quedaba gris, el `title` vacío y el renglón ámbar era un
  // `<p>` sin una sola palabra adentro. Ahora dice qué pasó y qué SÍ se puede
  // tocar, DERIVADO de `campos-editables.ts` — la misma lista que aplican el
  // formulario, el endpoint que escribe y el candado.
  const avisoFalta = soloCorregible
    ? textoYaSeDespacho()
    : tablaUnica
      ? textoFaltaAlGuardar(faltantes)
      : textoFalta(faltantes);

  /** El ÚNICO botón de guardar del formulario. Ver la nota de la barra pegajosa. */
  function SaveButton() {
    const cls =
      "bg-black text-white px-6 py-3 rounded-md text-sm font-medium hover:bg-gray-800 active:scale-[0.97] transition-all disabled:opacity-40 inline-flex items-center justify-center min-h-[44px]";
    return (
      <button
        type="button"
        onClick={() => {
          // 🔴 1-oct-2026: al crear, el botón NO se apaga. Se toca y, si falta
          // algo, sale UNA línea con TODO lo que falta; no se manda nada.
          if (tablaUnica && !puedeGuardar) {
            setIntentoGuardar(true);
            return;
          }
          void handleSave();
        }}
        disabled={saving || (!tablaUnica && !puedeGuardar)}
        title={puedeGuardar || tablaUnica ? undefined : avisoFalta}
        className={cls}
      >
        {saving ? "Guardando..." : editingId ? "Guardar cambios" : "Guardar guía"}
      </button>
    );
  }

  /**
   * 🔴 EL "Falta: …" SE DICE UNA SOLA VEZ, Y ES LA DE ABAJO (25-ago-2026).
   *
   * 🩸 Daniel lo vio en el iPhone sobre GT-230: *«Falta: el transportista»*
   * salía DOS veces en la misma pantalla —una pegada al encabezado y otra junto
   * a «Guardar Cambios»— y eligió cuál se queda: *«Dejá una sola, la de abajo,
   * que es donde está el botón»*. El 23-ago se habían puesto las dos con el
   * argumento de que apagar el botón en un lado y explicarlo en el otro era la
   * mitad del arreglo; con las dos barras a la vista en la misma pantalla, ese
   * argumento se vuelve el defecto contrario: el mismo aviso repetido.
   *
   * ⚠️ El botón de la barra pegajosa NO se quedó mudo: sigue apagado y lleva el
   * mismo texto en su `title`.
   */
  function AvisoFalta({ className = "" }: { className?: string }) {
    if (puedeGuardar || saving) return null;
    // 🔴 1-oct-2026: al crear, el aviso NO está a la vista todo el tiempo: sale
    // recién después de tocar «Guardar guía».
    if (tablaUnica && !intentoGuardar) return null;
    return <p className={`text-amber-700 ${className}`}>{avisoFalta}</p>;
  }

  function StatusBadge() {
    if (saveStatus === "saving") return <span className="text-sm text-gray-400">Guardando...</span>;
    if (saveStatus === "dirty") return <span className="text-sm text-amber-700">Sin guardar</span>;
    if (saveStatus === "saved") return <span className="text-sm text-emerald-700 animate-save-flash">Guía guardada {guardadoEn}</span>;
    return null;
  }

  /**
   * ¿Se pregunta el N° del transportista en los renglones? Solo cuando la guía
   * sale con transportista externo. En entrega directa es nuestro camión: no
   * hay a quién pedírselo, y un campo que nadie puede llenar es ruido.
   */
  const pideNumeroTransp = modoEntrega === "transportista";

  /** El asterisco rojo del encabezado de la tabla — solo antes de despachar. */
  const obligatorio = soloCorregible ? null : <span className="text-red-500"> *</span>;
  /** El candado del encabezado de una columna que en esta guía no se toca. */
  const candadoColumna = soloCorregible ? (
    <>
      {" "}
      <span className="inline-flex align-middle">
        <Candado />
      </span>
      <span className="sr-only">bloqueado, no se puede cambiar</span>
    </>
  ) : null;

  const transportistaError =
    validationErrors.has("transportista") ||
    (touched.has("transportista") && modoEntrega === "transportista" && !transportistaId);

  // ── Campos de una fila de envío ────────────────────────────────────────────
  // Se definen UNA vez y los usan los dos layouts (tarjeta en móvil, tabla en
  // escritorio). Si se agrega un campo, aparece en los dos o en ninguno.

  function campoCliente(item: GuiaItem, idx: number, layout: Layout) {
    const clave = claveCampo(item, "cliente");
    const err = hayError(clave, item.cliente);
    return (
      <>
        <ClientePicker
          id={idCampo(item, "cliente", layout)}
          value={item.cliente}
          codigo={item.cliente_codigo || ""}
          topClientes={clientesTop}
          // D-201 no se ofrece: duplicado de D-108 (`american-classics.ts`).
          codigosOcultos={CODIGOS_RETIRADOS_DE_GUIAS}
          hasError={err}
          // El `ctrl()` de siempre va acá arriba, junto a los otros campos:
          // dejarlo al final lo empujaba fuera de la ventana que mira el
          // candado del iPhone (`iphone-targets-guias.test.ts`).
          inputClassName={ctrl(err)}
          onChange={(nombre, codigo) => {
            // El `nombre` ya trae el alias de display (`nombreParaMostrar`).
            const cambios: Partial<GuiaItem> = { cliente: nombre, cliente_codigo: codigo };
            // 🔴 El destino se autollena al ELEGIR el cliente (4-sep-2026):
            // manda «EL DE SIEMPRE», o el destino único de la historia —
            // regla en `destinoParaAutollenar`. Solo con el campo vacío,
            // nunca en una guía firmada ni con el interruptor apagado.
            if (GUIAS_ATAJOS_NUEVOS && !soloCorregible && !item.direccion.trim()) {
              const destino = destinoParaAutollenar(
                codigo,
                destinosPorCliente[(codigo || "").trim()] ?? [],
                definidosPorCliente,
              );
              if (destino) cambios.direccion = destino;
            }
            onUpdateItemFields(idx, cambios);
            marcarTocado(clave);
          }}
        />
        {err && <ErrorCampo />}
      </>
    );
  }

  /**
   * 🔴 EL "＋" DE AGREGAR UN DESTINO VIVE ACÁ, PEGADO AL CAMPO (26-ago-2026).
   *
   * 🩸 TERCERA MUDANZA, y las dos anteriores fallaron por la misma razón: el
   * control estaba lejos del campo que explica qué agrega.
   *   1. Pegado al título «Detalle de Envío» → un "＋" al lado de un título se
   *      lee como si fuera a renombrar la sección.
   *   2. Debajo de la tabla, como línea suelta «＋ Agregar destino a la lista»
   *      → Daniel: *"se ve ruidoso ahí, nadie va a suponer que es para agregar
   *      uno nuevo, debería estar a la derecha del mismo campo cuando se cree"*.
   *
   * Ahora es lo que dice: **a la derecha del campo de Dirección, en la fila que
   * se está escribiendo**. Pegado a su campo el "＋" se entiende SIN LEER —
   * agregar una dirección— así que va pelado, sin rótulo visible: el nombre
   * completo sigue en `aria-label`/`title` para quien usa lector de pantalla o
   * pasa el mouse. Es el mismo trato que ya tenía el "＋" de «Despachado por»,
   * que también está pegado a su campo.
   *
   * ⚠️ **UNA INSTANCIA POR FILA, en los dos layouts.** En móvil no hay `<th>`
   * donde meterlo una sola vez —esa fue la razón por la que salió de la
   * cabecera de la tabla en primer lugar— y en la tarjeta el campo de Dirección
   * está por envío. Todas alimentan el MISMO `<datalist id="direcciones-list">`
   * de siempre; abrir una no abre las otras.
   *
   * ⚠️ El `-my-3` del botón lo mete dentro del alto de 44 px del campo: la fila
   * no crece ni un píxel por tenerlo al lado.
   *
   * ⚠️ En una guía firmada no se ofrece, porque la dirección no se puede tocar
   * (se sale por el `soloCorregible` de arriba, antes de dibujar nada).
   */
  function campoDireccion(item: GuiaItem, idx: number, layout: Layout) {
    if (soloCorregible) return valorBloqueado(item.direccion);
    const clave = claveCampo(item, "direccion");
    const err = hayError(clave, item.direccion);
    return (
      <>
        <div className="flex items-center gap-1">
          <input
            id={idCampo(item, "direccion", layout)}
            list={idListaDirecciones(item.cliente_codigo)}
            type="text"
            value={item.direccion}
            placeholder="Ciudad o destino"
            onChange={(e) => { onUpdateItem(idx, "direccion", e.target.value); marcarTocado(clave); }}
            className={ctrl(err)}
          />
          {/* 🔴 CON RÓTULO VISIBLE (7-sep-2026): antes solo lo explicaba el
              `title`, que aparece pasando el mouse por encima — y en el iPad,
              que es donde se arman las guías, no hay mouse.
              🔴 Y lo que se agrega queda PARA TODO EL EQUIPO, no en este
              navegador: la lista vive en la base (`guias_destino_lista`) y se
              administra en Guías › Configuración. */}
          <AddNewInline
            placeholder="Ciudad"
            onAdd={onAddDireccion}
            etiqueta="Agregar destino a la lista que ve todo el equipo"
            textoBoton="Agregar destino"
          />
        </div>
        {err && <ErrorCampo />}
        {/* 🔴 LOS DESTINOS DEL CLIENTE, COMO BOTONES (4-sep-2026). Se toca uno
            y se llena el campo; el campo SIGUE siendo texto libre y se escribe
            encima. Cuelga del MISMO interruptor que el panel de facturas: en
            `false` no se dibuja nada y la pantalla es la de hoy. Sin código de
            cliente, o sin historia ni definición, el componente devuelve null.
            Con «el de siempre» (o el destino único de la historia) el campo
            ya se autollenó al ELEGIR el cliente (`destinoParaAutollenar`,
            arriba); los botones NUNCA se aplican solos: elegir entre varios
            es de la persona. En una guía Completada no aparece:
            `campoDireccion` ya salió por `soloCorregible` arriba. */}
        {GUIAS_ATAJOS_NUEVOS && (
          <DestinosDelCliente
            codigo={item.cliente_codigo || ""}
            direccion={item.direccion}
            historicos={destinosPorCliente[(item.cliente_codigo || "").trim()] ?? []}
            definidos={definidosPorCliente}
            onElegir={(v) => { onUpdateItem(idx, "direccion", v); marcarTocado(clave); }}
          />
        )}
      </>
    );
  }

  function campoEmpresa(item: GuiaItem, idx: number, layout: Layout) {
    if (soloCorregible) return valorBloqueado(item.empresa);
    const clave = claveCampo(item, "empresa");
    const err = hayError(clave, item.empresa);
    // Cerrado: las 8 del grupo. Si la guía traía un valor sucio, entra a la
    // lista marcado "(como estaba)" para que se pueda abrir y guardar igual.
    const opciones = opcionesEmpresa(item.empresa, empresaOpts);
    return (
      <>
        <select
          id={idCampo(item, "empresa", layout)}
          value={item.empresa}
          onChange={(e) => { onUpdateItem(idx, "empresa", e.target.value); marcarTocado(clave); }}
          className={ctrl(err, "appearance-none")}
        >
          <option value="">Seleccionar empresa…</option>
          {opciones.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
        {err && <ErrorCampo />}
      </>
    );
  }

  function campoFacturas(item: GuiaItem, idx: number, layout: Layout) {
    const clave = claveCampo(item, "facturas");
    const err = hayError(clave, item.facturas);
    const sep = validationErrors.has(claveCampo(item, "facturas-separator"));
    const fmt = validationErrors.has(claveCampo(item, "facturas-format"));
    const cero = GUIA_ENVIO_SIN_FACTURA_2026_11 && !item.id && esCeroEscrito(item.facturas);
    return (
      <>
        <input
          id={idCampo(item, "facturas", layout)}
          type="text"
          inputMode="numeric"
          value={item.facturas}
          placeholder="Número de factura"
          onChange={(e) => { onUpdateItem(idx, "facturas", e.target.value); marcarTocado(clave); }}
          className={ctrl(err || sep || fmt || cero)}
        />
        {err && <ErrorCampo />}
        {!soloCorregible && !cero && (
          <AmarreDelRenglon
            item={item}
            porCliente={facturasGuia.porCliente}
            onCambiar={(v) => { onUpdateItem(idx, "facturas", v); marcarTocado(clave); }}
            onActualizar={() => void facturasGuia.actualizar()}
          />
        )}
        {sep && <ErrorCampo>Separar con coma y espacio (ej: FA-001, FA-002)</ErrorCampo>}
        {fmt && !sep && <ErrorCampo>Mín. 4 dígitos por factura</ErrorCampo>}
        {cero && <ErrorCampo>{AVISO_USA_SIN_FACTURA}</ErrorCampo>}
      </>
    );
  }

  function campoBultos(item: GuiaItem, idx: number, layout: Layout, alineado = false) {
    // 🔴 LOS BULTOS DE UNA GUÍA DESPACHADA NO SE TOCAN. Daniel: *"es lo que el
    // transportista firmó"*. No están en la lista de tres de
    // `campos-editables.ts` y el servidor los rechaza igual.
    if (soloCorregible) return valorBloqueado(item.bultos ?? 0, alineado);
    // 🔴 1-oct-2026: el renglón que es un ENVÍO ETIQUETADO lleva el total de sus
    // etiquetas, y lo impreso no se cambia. Se lee, con candado, y no se edita.
    if (bultosBloqueadosPorEtiquetas(item)) return valorBloqueado(item.bultos ?? 0, alineado, true);
    const clave = claveCampo(item, "bultos");
    const err = validationErrors.has(clave) || (touched.has(clave) && !item.bultos);
    return (
      <>
        <input
          id={idCampo(item, "bultos", layout)}
          type="number"
          min={0}
          inputMode="numeric"
          value={item.bultos || ""}
          // 🔴 SIN PLACEHOLDER «0» (5-sep-2026, Daniel: *«sí»*). La caja
          // arranca VACÍA: un «0» gris dentro del campo se lee como un valor
          // puesto, y la secretaria lo borraba antes de escribir el número. El
          // campo ya dice qué es por su rótulo («Bultos») y su asterisco.
          onChange={(e) => { onUpdateItem(idx, "bultos", parseInt(e.target.value) || 0); marcarTocado(clave); }}
          className={ctrl(err, `tabular-nums ${alineado ? "text-right" : ""}`)}
        />
        {err && <ErrorCampo />}
      </>
    );
  }

  /**
   * 🔴 EL N° DE GUÍA DEL TRANSPORTISTA, **POR LÍNEA Y AL LADO DE LOS BULTOS**.
   *
   * Daniel, punto 7: *"N° del transportista → POR LÍNEA, al lado de bultos —
   * en crear, editar, acordeón, papel, PDF y Excel"*. El transportista arma
   * VARIAS guías suyas por cada guía nuestra, así que el número es del renglón.
   *
   * ⚠️ **Opcional, siempre**: *"a veces el transportista lo da, a veces no"*.
   * No bloquea guardar ni despachar, y no lo pinta de rojo nunca. Lo que falte
   * queda MARCADO en la lista, no exigido acá.
   *
   * ⚠️ En entrega directa no se pide: sale en nuestro propio camión y no hay
   * transportista a quien pedírselo.
   */
  function campoNumeroTransp(item: GuiaItem, idx: number, layout: Layout) {
    return (
      <input
        id={idCampo(item, "numtransp", layout)}
        type="text"
        value={item.numero_guia_transp || ""}
        onChange={(e) => onUpdateItem(idx, "numero_guia_transp", e.target.value)}
        className={ctrl(false)}
      />
    );
  }

  function botonQuitar(idx: number, layout: Layout) {
    // 🔴 A una guía que el transportista ya firmó no se le agregan ni se le
    // quitan envíos: sería inventar (o borrar) mercancía que ya viajó.
    if (soloCorregible) return null;
    if (items.length <= 1) return null;
    return (
      <button
        type="button"
        // El de escritorio queda oculto para lectores de pantalla: en móvil y en
        // escritorio solo UNO se ve, pero los dos están en el DOM.
        aria-hidden={layout === "d"}
        tabIndex={layout === "d" ? -1 : undefined}
        aria-label={`Quitar envío ${idx + 1}`}
        title="Quitar envío"
        onClick={() => handleRemoveRow(idx)}
        className="text-gray-400 hover:text-red-500 transition text-base inline-flex items-center justify-center min-w-[44px] min-h-[44px] -mr-2"
      >
        ×
      </button>
    );
  }

  /** El desplegable de transportista con su «＋». UNO solo, lo dibuje quien lo dibuje. */
  function campoTransportista(clase = ctrl(Boolean(transportistaError), "appearance-none"), fila = "flex items-center gap-1") {
    return (
      <>
                {/* 🔴 EL ＋ PARA AGREGAR UN TRANSPORTISTA NUEVO (9-sep-2026).
                    Daniel: *«Ponme opción en configuración de guía para poder
                    agregar un transportista nuevo.»* — y quién puede: *«Todos»*
                    (admin, secretaria y bodega). 🩸 Los seis de la lista se
                    sembraron el 26-may-2026 y desde entonces nadie pudo agregar
                    uno: por eso se escribieron a mano en el campo de texto,
                    saltándose la lista («NUÑEZ GLOBAL SOLUTIONS», «CITY MODA»,
                    «SPORTING SHOES», «LUTY LUI» y uno que dice «no»).
                    🔴 Lo que se agrega queda PARA TODO EL EQUIPO, y se puede
                    quitar en Guías › Configuración. Con rótulo VISIBLE: el
                    `title` solo aparece pasando el mouse por encima, y en el
                    iPad —donde se arman las guías— no hay mouse. */}
                <div className={fila}>
                  <select
                    id="guia-transportista"
                    value={transportistaId || ""}
                    onChange={e => { setTransportistaId(e.target.value || null); marcarTocado("transportista"); }}
                    className={clase}
                  >
                    <option value="">Seleccionar transportista…</option>
                    {transportistas.map(t => (
                      <option key={t.id} value={t.id}>{t.nombre}</option>
                    ))}
                  </select>
                  <AddNewInline
                    placeholder="Nombre"
                    onAdd={onAddTransportista}
                    etiqueta="Agregar transportista a la lista que ve todo el equipo"
                    textoBoton="Agregar transportista"
                  />
                </div>
      </>
    );
  }

  /**
   * 🔴 1-oct-2026: los campos de UN renglón sin etiqueta, para escribirlo desde
   * la tabla única (✎). Son los MISMOS campos de la tarjeta de siempre.
   */
  function editorDeRenglon(item: GuiaItem, idx: number) {
    // 1-oct-2026: en la versión Apple, sin asteriscos (docs/diseno.md regla 8).
    const req = !apple;
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Campo label="Cliente" requerido={req} htmlFor={idCampo(item, "cliente", "m")}>{campoCliente(item, idx, "m")}</Campo>
        <Campo label="Dirección" requerido={req} htmlFor={idCampo(item, "direccion", "m")}>{campoDireccion(item, idx, "m")}</Campo>
        <Campo label="Empresa" requerido={req} htmlFor={idCampo(item, "empresa", "m")}>{campoEmpresa(item, idx, "m")}</Campo>
        <Campo label="Factura(s)" requerido={req} nota="ej: 10234, 10235" htmlFor={idCampo(item, "facturas", "m")}>{campoFacturas(item, idx, "m")}</Campo>
        <Campo label="Bultos" requerido={req} htmlFor={idCampo(item, "bultos", "m")}>{campoBultos(item, idx, "m")}</Campo>
        {pideNumeroTransp && (
          <Campo label="N° guía del transportista" htmlFor={idCampo(item, "numtransp", "m")}>
            {campoNumeroTransp(item, idx, "m")}
          </Campo>
        )}
      </div>
    );
  }

  // ── 🔴 NUEVA GUÍA ESTILO APPLE (1-oct-2026, `GUIA_APPLE_2026_10`) ─────────
  // «Propuesta estilo Apple» del mockup (docs/diseno.md), prendida el 1-oct-2026 (Daniel: «aprobado»):
  // una pregunta —¿qué va en esta guía?—, lo obvio ya puesto (la fecha de hoy),
  // el transportista VACÍO y solo con transportista externo, los envíos como
  // tarjetas que se tocan y UNA acción, abajo, con el total en vivo.
  // 🔴 Solo cambia la pantalla: los datos, la validación, el aviso de lo que
  // falta y el guardado son los de arriba.
  if (apple) {
    const envios = items.filter(filaTieneDatos).length;
    const SEGMENTO = "flex-1 sm:flex-none whitespace-nowrap rounded-md px-3 text-sm font-medium transition inline-flex items-center justify-center min-h-[40px]";
    const PILDORA = "rounded-full border bg-transparent px-4 text-base sm:text-sm outline-none transition focus:border-black min-h-[44px]";
    // 🔴 2-oct-2026 (`DOS_COLUMNAS_2026_10`, apagado: Daniel las rechazó): desde 1024 px, 2 columnas —fecha,
    // despacho y observaciones a la izquierda; los envíos a la derecha—. Apagado,
    // el árbol es el mismo de siempre (un fragmento no dibuja nada).
    const ancho = DOS_COLUMNAS_2026_10;
    // 🔴 2-oct-2026 (`CONTENIDO_ANCHO_2026_10`): UNA columna centrada que escala con la pantalla.
    const escala = CONTENIDO_ANCHO_2026_10;
    const dosColumnas = (nodo: React.ReactNode) =>
      ancho ? <div className={DOS_COLUMNAS} data-dos-columnas>{nodo}</div> : nodo;
    const enLaDerecha = (nodo: React.ReactNode) =>
      ancho ? <div className={`${EN_LA_DERECHA} lg:pt-4`}>{nodo}</div> : nodo;
    return (
      // 🔴 1-oct-2026 (Daniel, sobre las capturas): el MISMO marco que Reclamos, CxC y
      // Asistencia (`max-w-6xl mx-auto px-4 sm:px-6`) y, adentro, el formulario a la
      // IZQUIERDA con un ancho legible: centrado dejaba un blanco grande junto al menú.
      <div className={`max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-28 md:pb-0${escala ? ` ${CLASE_COLUMNA_QUE_ESCALA}` : ""}`}>
      {/* 🔴 2-oct-2026 (`ESCALA_PANTALLA_2026_10`, v3): el formulario de 820 px va CENTRADO en
          su caja, como el detalle de guía; la barra de «Guardar guía» vive adentro y lo sigue. */}
      <div className={ancho || escala ? undefined : `max-w-[820px]${ESCALA_PANTALLA_2026_10 ? " mx-auto" : ""}`}>
        {/* 15-nov-2026: en el celular, en Nueva guía, el título «‹ Despachos» ya vuelve: sin fila sola. */}
        <button type="button" onClick={onCancel} className={`${NUEVA_GUIA_SIN_FILA_ATRAS_2026_11 && editingId == null ? "hidden sm:inline-flex" : "inline-flex"} text-sm text-gray-400 hover:text-black transition items-center min-h-[44px] px-2 -mx-2`}>{etiquetaVolver}</button>
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-[26px] font-semibold tracking-tight">Nueva guía</h1>
          <span className="text-sm text-gray-400 tabular-nums">GT-{String(formNumero).padStart(3, "0")}</span>
        </div>

        {dosColumnas(<>
        {/* Fecha · tipo de despacho · transportista: UNA línea; en el celular se apilan.
            En 2 columnas se apilan también, uno debajo del otro (docs/diseno.md regla 9). */}
        <div className={`mt-4 mb-8 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center${ancho ? " lg:flex-col lg:flex-nowrap lg:items-stretch" : ""}`}>
          <CampoFecha
            id="guia-fecha"
            aria-label="Fecha"
            value={fecha}
            onChange={e => { setFecha(e.target.value); marcarTocado("fecha"); }}
            className={`${PILDORA} ${hayError("fecha", fecha) ? "border-red-400" : "border-gray-200"}`}
          />
          <div role="group" aria-label="Tipo de despacho" className={`flex rounded-lg bg-gray-100 p-0.5${ancho ? " lg:[&>button]:flex-1" : ""}`}>
            <button
              type="button"
              aria-pressed={modoEntrega === "transportista"}
              onClick={() => setModoEntrega("transportista")}
              className={`${SEGMENTO} ${modoEntrega === "transportista" ? "bg-white text-black border border-gray-200" : "text-gray-500 hover:text-black"}`}
            >
              {ETIQUETA_TIPO_DESPACHO.externo}
            </button>
            <button
              type="button"
              aria-pressed={modoEntrega === "entrega_directa"}
              onClick={() => { setModoEntrega("entrega_directa"); setTransportistaId(null); }}
              className={`${SEGMENTO} ${modoEntrega === "entrega_directa" ? "bg-white text-black border border-gray-200" : "text-gray-500 hover:text-black"}`}
            >
              {ETIQUETA_TIPO_DESPACHO.directo}
            </button>
          </div>
          {modoEntrega === "transportista" && (
            // Sin espacio, baja a su propia línea, debajo del tipo de despacho (docs/diseno.md regla 9).
            <div className={`min-w-0 sm:flex-1 sm:min-w-[420px]${ancho ? " lg:min-w-0" : ""}`}>
              {campoTransportista(
                `${PILDORA} min-w-[200px] flex-1 appearance-none ${transportistaError ? "border-red-400" : transportistaId ? "border-black" : "border-gray-200 text-gray-500"}`,
                "flex flex-wrap items-center gap-x-2 gap-y-1 [&>button]:shrink-0",
              )}
            </div>
          )}
        </div>

        {/* La lista de destinos, para el campo de la factura escrita a mano. */}
        <datalist id="direcciones-list">{direcciones.map(d => <option key={d} value={d} />)}</datalist>
        {codigosConDireccion.map((codigo) => (
          <datalist key={codigo} id={`direcciones-list-${codigo}`}>
            {sugerenciasDireccion(direccionPorCliente[codigo], direcciones).map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        ))}

        {enLaDerecha(<EnviosApple
          items={items}
          etiquetas={etiquetasVivas}
          onReemplazarItems={onReemplazarItems as (items: GuiaItem[]) => void}
          onSeleccion={onEtiquetasSeleccionadas}
          onQuitar={handleRemoveRow}
          editor={editorDeRenglon}
          clientesTop={clientesTop}
          destinoAutollenadoDe={(codigo) =>
            destinoParaAutollenar(codigo, destinosPorCliente[(codigo || "").trim()] ?? [], definidosPorCliente)
          }
          onLineaDeTraslado={(lineaT, poner) => setObservaciones(observacionesConTraslado(observaciones, lineaT, poner))}
        />)}

        {/* Observaciones: siempre a la vista — se escribieron en 34 de 74 guías. */}
        <div className={ancho ? "mt-7 lg:mt-0" : "mt-7"}>
          <label htmlFor="guia-observaciones" className="mb-2 block text-[15px] font-semibold">Observaciones</label>
          <textarea
            id="guia-observaciones"
            value={observaciones}
            onChange={e => setObservaciones(e.target.value)}
            rows={2}
            className="w-full min-h-[44px] resize-none rounded-lg border border-gray-200 bg-transparent px-3 py-2.5 text-base md:text-sm outline-none transition focus:border-black"
          />
        </div>
        </>)}

        {/* 🔴 LA ÚNICA ACCIÓN, ABAJO Y CON EL TOTAL EN VIVO. Apagada sin envíos;
            con faltantes se toca y sale UNA línea con TODO lo que falta. */}
        <div
          ref={barraGuardar}
          data-testid="barra-guardar"
          {...{ [ATRIBUTO_BARRA_FIJA]: "" }}
          // 🔴 1-oct-2026: en el celular va FIJA al piso de la pantalla (como Reclamos): pegajosa,
          // al llegar al final de la página el colchón de abajo la subía y el ☰ (que flota a
          // «8 px + el alto de esta barra» del piso) le caía encima a «Guardar guía». En la
          // computadora no hay ☰ y sigue pegajosa, para no tapar la barra lateral.
          className="fixed inset-x-0 bottom-0 md:sticky z-20 mt-8 border-t border-gray-200 bg-white px-4 md:px-0 pt-3"
          style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
        >
          {error && <p className="mb-2 text-sm text-red-500">{error}</p>}
          <AvisoFalta className="mb-2 text-sm" />
          <div className="flex items-center gap-3">
            <p aria-live="polite" data-testid="total-en-vivo" className="min-w-0 flex-1 text-sm text-gray-500">
              {envios === 0 ? (
                "Toca un envío para agregarlo"
              ) : (
                <>
                  <b className="text-lg font-semibold tabular-nums text-black">{totalBultos}</b>{" "}
                  {totalBultos === 1 ? "bulto" : "bultos"} · {envios} {envios === 1 ? "envío" : "envíos"}
                </>
              )}
            </p>
            <button
              type="button"
              disabled={saving || envios === 0}
              onClick={() => {
                if (!puedeGuardar) { setIntentoGuardar(true); return; }
                void handleSave();
              }}
              className="shrink-0 bg-black text-white px-6 rounded-md text-sm font-medium hover:bg-gray-800 active:scale-[0.97] transition-all disabled:opacity-40 inline-flex items-center justify-center min-h-[44px]"
            >
              {saving ? "Guardando..." : "Guardar guía"}
            </button>
          </div>
        </div>

        {undoRow && (
          <EnLaPilaDeAvisos>
            <CajaAviso message="Envío eliminado" sinIcono className={CLASE_AVISO_EN_PILA}>
              <button onClick={handleUndoRemove} className="font-medium underline hover:no-underline inline-flex items-center min-h-[44px] px-2 -my-2">Deshacer</button>
            </CajaAviso>
          </EnLaPilaDeAvisos>
        )}
      </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
      {/* Barra pegajosa de arriba. Se pega DEBAJO del encabezado de la app
          (11-sep-2026): se pegaba en el tope CERO y le pasaba por encima al
          logo y al breadcrumb, igual que la de Ventas › Clientes. */}
      <div className={`${CLASE_BARRA_PEGAJOSA} bg-white/95 backdrop-blur -mx-4 sm:-mx-6 px-4 sm:px-6 py-3 mb-6 border-b border-gray-200`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
          {/* Volver: era una línea de texto de 18 px de alto. -mx-2 para que el
              "←" siga alineado con el borde izquierdo de la barra. */}
          <button onClick={onCancel} className="text-sm text-gray-400 hover:text-black transition inline-flex items-center min-h-[44px] px-2 -mx-2 shrink-0">{etiquetaVolver}</button>
          <span className="text-sm text-gray-300 tabular-nums shrink-0">GT-{String(formNumero).padStart(3, "0")}</span>
          {/* En 390px el estado no entra junto al botón: vive abajo, en la
              cabecera de "Detalle de Envío". */}
          <span className="hidden sm:block truncate"><StatusBadge /></span>
        </div>
          {/* 🔴 UN SOLO «GUARDAR GUÍA», Y ES EL DE ABAJO (5-sep-2026, Daniel:
              *«sí»*). Acá había un segundo botón, chico, con el MISMO texto y
              la misma acción que el del pie del formulario: dos botones de
              guardar en la misma pantalla, uno arriba y otro abajo.

              🔑 Se queda el de ABAJO por la misma razón por la que se eligió
              ahí el aviso «Falta: …» el 25-ago-2026 — Daniel, textual: *«Dejá
              una sola, la de abajo, que es donde está el botón»*. Guardar,
              «Cancelar» y el aviso de lo que falta viven juntos, al final del
              formulario, que es donde se termina de llenar.

              ⚠️ La barra pegajosa NO se quedó muda: sigue diciendo «Sin
              guardar» / «Guía guardada» (`StatusBadge`), que es lo que hace
              falta saber sin bajar. */}
        </div>
      </div>

      {/* 🔴 ESTE TÍTULO SE QUEDA, y es la ÚNICA excepción de la poda de los 23
          títulos repetidos (12-ago-2026). No dice el nombre de la pantalla:
          dice si se está CREANDO o CORRIGIENDO, y eso no está en ningún otro
          lado a 390 px. La miga de pan ("Nueva guía" / "GT-004") es
          `hidden sm:flex` — en celular no existe—, y la barra pegajosa dice
          "Guías de Despacho" en los dos casos. La barra propia del formulario
          tampoco lo distingue: "← Guías · GT-###" sale igual en una guía nueva
          (con el número que le tocará) que en una que se está editando.
          Quitarlo habría dejado al usuario del iPhone sin saber cuál de las dos
          cosas está haciendo — que es el caso que la regla 2 del pedido manda
          respetar: si la pantalla no lo dice en la barra ni en la miga, su
          título NO se quita. */}
      <h1 className="text-xl font-light tracking-tight mb-6">
        {editingId ? "Editar" : "Nueva"} guía de despacho
      </h1>

      {/* Header fields */}
      <div className="mb-8">
        <div className="text-xs uppercase tracking-[0.05em] text-gray-400 mb-4">Información general</div>
        {/* 🔴 EN UNA GUÍA QUE YA SALIÓ, ESTO SE LEE. La fecha, el modo, el
            transportista y quién despachó son lo que el chofer firmó: no están
            en la lista de tres que Daniel abrió (N° del transportista · cliente
            · facturas) y el servidor los rechaza igual.
            ⚠️ Hasta el 25-ago-2026 salían como texto suelto, con el argumento
            de que "un campo gris que no deja escribir invita a pelearse con
            él". Daniel midió lo contrario en el iPhone: sin la forma del campo
            la guía firmada no se parecía a la recién creada, y con el asterisco
            todavía puesto tampoco se sabía cuál se podía tocar. Hoy conservan
            la caja y se APAGAN — ver `valorBloqueado`. */}
        {soloCorregible ? (
          /* 🔴 LA MISMA GRILLA QUE AL CREAR (`sm:grid-cols-2`, mismos rótulos,
             mismo orden), con las cajas apagadas y su candado. Antes era otra
             grilla con otro aspecto, y eso es la mitad de lo que Daniel señaló:
             la guía despachada no se parecía a la guía que se acababa de crear. */
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-6">
            <Campo label="Fecha" bloqueado>{valorBloqueado(fecha)}</Campo>
            <Campo label="Tipo de despacho" bloqueado>
              {valorBloqueado(ETIQUETA_TIPO_DESPACHO[modoEntrega === "transportista" ? "externo" : "directo"])}
            </Campo>
            <Campo label="Transportista" bloqueado>
              {valorBloqueado(transportistas.find((t) => t.id === transportistaId)?.nombre || "")}
            </Campo>
            <Campo label="Despachado por" bloqueado>
              {valorBloqueado(nombreDespachadoPor(entregadoPor))}
            </Campo>
          </div>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-6">
          <Campo label="Fecha" requerido htmlFor="guia-fecha">
            <CampoFecha
              id="guia-fecha"
              value={fecha}
              onChange={e => { setFecha(e.target.value); marcarTocado("fecha"); }}
              className={ctrl(hayError("fecha", fecha))}
            />
            {hayError("fecha", fecha) && <ErrorCampo />}
          </Campo>

          <Campo label="Tipo de despacho" requerido>
            {/* Segmented control modo_entrega — py-2 dejaba 36 px de alto. */}
            <div className="flex rounded-lg bg-gray-100 p-0.5 mb-3">
              <button
                type="button"
                onClick={() => { setModoEntrega("transportista"); marcarTocado("transportista"); }}
                className={`flex-1 text-sm px-3 rounded-md transition font-medium inline-flex items-center justify-center min-h-[44px] ${modoEntrega === "transportista" ? "bg-white text-black border border-gray-200" : "text-gray-500 hover:text-gray-700"}`}>
                {/* 🔴 LAS MISMAS PALABRAS QUE AL DESPACHAR. Acá decía
                    "Transportista" y dos pantallas después "Transportista
                    externo": dos nombres para lo mismo en el mismo flujo. */}
                {ETIQUETA_TIPO_DESPACHO.externo}
              </button>
              <button
                type="button"
                onClick={() => { setModoEntrega("entrega_directa"); setTransportistaId(null); }}
                className={`flex-1 text-sm px-3 rounded-md transition font-medium inline-flex items-center justify-center min-h-[44px] ${modoEntrega === "entrega_directa" ? "bg-white text-black border border-gray-200" : "text-gray-500 hover:text-gray-700"}`}>
                {ETIQUETA_TIPO_DESPACHO.directo}
              </button>
            </div>
            {modoEntrega === "transportista" && !GUIA_NUEVA_2026_10 ? (
              <>
                {campoTransportista()}
                {transportistaError && <ErrorCampo>Selecciona un transportista</ErrorCampo>}
              </>
            ) : modoEntrega === "entrega_directa" ? (
              <p className="text-xs text-gray-500 italic">
                Sale en nuestro propio camión: no lleva placa ni N° de guía de
                transportista.
              </p>
            ) : null}
          </Campo>

          {/* 🔴 1-oct-2026 (Daniel aprobó el mockup): «Transportista» es un
              campo PROPIO de «Información general», con el desplegable VACÍO
              («Seleccionar transportista…»): no se preselecciona el último. */}
          {GUIA_NUEVA_2026_10 && modoEntrega === "transportista" && (
            <Campo label="Transportista" requerido htmlFor="guia-transportista">
              {campoTransportista()}
              {transportistaError && <ErrorCampo>Selecciona un transportista</ErrorCampo>}
            </Campo>
          )}

          {/* 🔴 SOLO EL DESPLEGABLE (19-sep-2026). El «＋» para agregar un
              nombre —y la opción «Otro…», que era la otra forma de agregarlo—
              salieron de acá: la lista se administra en Guías › Configuración
              y la ve todo el equipo. Daniel: *«ponlo en configuraciones nada
              más y quita la opción de que sea en la creación de la guía»*. */}
          {/* 🔴 1-oct-2026: «Despachado por» SALIÓ de la guía y se elige al
              DESPACHAR (obligatorio allí y en el servidor). Con el interruptor
              apagado vuelve aquí, como antes. */}
          {!GUIA_NUEVA_2026_10 && (
          <Campo label="Despachado por" requerido htmlFor="guia-entregado-por">
            <select
              id="guia-entregado-por"
              value={entregadoPor}
              onChange={e => { setEntregadoPor(e.target.value); marcarTocado("entregadoPor"); }}
              className={ctrl(hayError("entregadoPor", entregadoPorElegido(entregadoPor) ? entregadoPor : ""), "appearance-none")}
            >
              <option value="">Seleccionar...</option>
              {entregadores.map(e => <option key={e} value={e}>{e}</option>)}
            </select>
          </Campo>
          )}

          {/* 🔴 EL N° DEL TRANSPORTISTA SALIÓ DE ACÁ: AHORA VA POR LÍNEA, al
              lado de los bultos (Daniel, punto 7). Acá se preguntaba UNA vez
              para toda la guía, y el transportista arma VARIAS guías suyas por
              cada guía nuestra — *"nos hacen varias guias el transportista por
              guia"* (10-ago-2026). Preguntarlo arriba era pedir el dato
              equivocado: se escribía uno y el papel lo repetía en las 7 filas.

              ⚠️ La columna `guia_transporte.numero_guia_transp` NO se retiró:
              la leen el buscador, el Excel, el chip ámbar y el encabezado del
              papel, y las guías viejas heredan de ella. Se sigue escribiendo,
              DERIVADA de los renglones — ver `numeroCabecera` en
              `useGuiaFormState`. */}
        </div>
        )}
      </div>

      {/* 🔴 FACTURAS DEL CLIENTE — el atajo aprobado por Daniel («va»,
          3-sep-2026): el cliente se elige UNA vez y se marcan sus facturas; la
          empresa y el número los pone la factura. Cuelga ENTERO de
          `GUIAS_ATAJOS_NUEVOS` (src/lib/guias/atajos-facturas.ts): en `false`
          la pantalla es EXACTAMENTE la de hoy. Solo al CREAR — en edición y en
          una guía Completada no aparece — y siempre es atajo, jamás candado:
          los renglones de abajo se siguen escribiendo a mano igual que hoy. */}
      {GUIAS_ATAJOS_NUEVOS && !editingId && !soloCorregible && onReemplazarItems && !tablaUnica && (
        <FacturasDelCliente
          items={items}
          onReemplazarItems={onReemplazarItems}
          clientesTop={clientesTop}
          // El destino que se autollena al marcar la primera factura del
          // cliente (4-sep-2026): el MISMO cálculo que usa el selector de
          // cliente de cada renglón — «el de siempre» del cliente, o el
          // destino único de su historia agrupada; sin marca y con varios,
          // nada.
          destinoAutollenadoDe={(codigo) =>
            destinoParaAutollenar(codigo, destinosPorCliente[(codigo || "").trim()] ?? [], definidosPorCliente)
          }
          etiquetasVivas={etiquetasVivas}
        />
      )}

      {/* 🔴 «FACTURAS ETIQUETADAS PENDIENTES» (18-sep-2026) — el atajo que
          cierra el círculo: lo que se etiquetó hace tres días LLENA los mismos
          renglones de siempre, juntando por cliente + empresa con los bultos
          sumados. La guía se sigue armando igual; si no se toca, no cambia
          nada. Solo al CREAR, y sin ninguna etiqueta pendiente no se dibuja. */}
      {((GUIAS_ATAJOS_NUEVOS && !editingId && !soloCorregible && onReemplazarItems && !tablaUnica) || etiquetasEnEdicion) && onReemplazarItems && (
        <EtiquetasPendientes
          items={items}
          etiquetas={etiquetasVivas}
          onReemplazarItems={onReemplazarItems}
          onSeleccion={onEtiquetasSeleccionadas}
        />
      )}

      {/* Detalle de envío */}
      <div className="mb-8">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="text-xs uppercase tracking-[0.05em] text-gray-400">
            {/* 🔴 EL "＋ Agregar destino" SE FUE DE ACÁ (25-ago-2026). Daniel lo
                abrió en el iPhone y no entendió qué era: pegado al TÍTULO de la
                sección, un "＋" pelado se lee como si fuera a renombrar la
                sección. Textual: *«Sobre dirección. Muévelo»*. Hoy vive PEGADO
                AL CAMPO de Dirección de cada fila — ver `campoDireccion`. */}
            Detalle de envío
          </div>
          <StatusBadge />
        </div>

        {/* La lista de siempre, para las filas sin cliente del directorio. */}
        <datalist id="direcciones-list">{direcciones.map(d => <option key={d} value={d} />)}</datalist>
        {/* Y una por cliente atado, con SU última dirección arriba de todo. */}
        {codigosConDireccion.map((codigo) => (
          <datalist key={codigo} id={`direcciones-list-${codigo}`}>
            {sugerenciasDireccion(direccionPorCliente[codigo], direcciones).map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        ))}

        {tablaUnica ? (
          <DetalleDeEnvio
            items={items}
            etiquetas={etiquetasVivas}
            onReemplazarItems={onReemplazarItems as (items: GuiaItem[]) => void}
            onSeleccion={onEtiquetasSeleccionadas}
            onQuitar={handleRemoveRow}
            editor={editorDeRenglon}
            clientesTop={clientesTop}
            destinoAutollenadoDe={(codigo) =>
              destinoParaAutollenar(codigo, destinosPorCliente[(codigo || "").trim()] ?? [], definidosPorCliente)
            }
          />
        ) : (
        <>
        {validationErrors.has("items-empty") && (
          <p className="text-red-500 text-xs mb-3">Agrega al menos un envío con todos los campos completos.</p>
        )}

        {/* ── Móvil y iPad vertical (<lg): una tarjeta por envío ─────────── */}
        <div data-layout="tarjetas" className="lg:hidden space-y-4">
          {items.map((item, idx) => (
            <div key={item.uid ?? idx} className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs uppercase tracking-[0.05em] text-gray-400">Envío {idx + 1}</span>
                {botonQuitar(idx, "m")}
              </div>
              <div className="space-y-4">
                {/* 🔴 EN UNA GUÍA FIRMADA NADA LLEVA ASTERISCO: los tres que se
                    pueden tocar ya no son "obligatorios" (no se valida el alta) y
                    los otros tres no se pueden escribir. El candado marca cuáles. */}
                <Campo label="Cliente" requerido={!soloCorregible} htmlFor={idCampo(item, "cliente", "m")}>{campoCliente(item, idx, "m")}</Campo>
                <Campo label="Dirección" requerido={!soloCorregible} bloqueado={soloCorregible} htmlFor={idCampo(item, "direccion", "m")}>{campoDireccion(item, idx, "m")}</Campo>
                <Campo label="Empresa" requerido={!soloCorregible} bloqueado={soloCorregible} htmlFor={idCampo(item, "empresa", "m")}>{campoEmpresa(item, idx, "m")}</Campo>
                <Campo label="Factura(s)" requerido={!soloCorregible} nota="ej: 10234, 10235" htmlFor={idCampo(item, "facturas", "m")}>{campoFacturas(item, idx, "m")}</Campo>
                <Campo label="Bultos" requerido={!soloCorregible && !bultosBloqueadosPorEtiquetas(item)} bloqueado={soloCorregible || bultosBloqueadosPorEtiquetas(item)} htmlFor={idCampo(item, "bultos", "m")}>{campoBultos(item, idx, "m")}</Campo>
                {/* 🔴 EL N° DEL TRANSPORTISTA, PEGADO A LOS BULTOS. Van juntos
                    porque se leen juntos del papel que trae el chofer. */}
                {pideNumeroTransp && (
                  <Campo label="N° guía del transportista" htmlFor={idCampo(item, "numtransp", "m")}>
                    {campoNumeroTransp(item, idx, "m")}
                  </Campo>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* ── iPad horizontal y escritorio (lg+): la tabla de siempre ─────── */}
        <div data-layout="tabla" className="hidden lg:block">
          {/* Con la columna del N° la tabla necesita 100 px más. El arrastre lo
              contiene `ScrollableTable`: el cuerpo de la página nunca scrollea
              de lado.

              ⚠️ EL PISO NO SUBIÓ AL METERLE EL "＋" A DIRECCIÓN, y es a
              propósito: `minWidth` es un PISO, no el ancho de la tabla. Subirlo
              a 772 dejaría la tabla angosta (entrega directa) SIN ENTRAR en el
              iPad acostado —752 px útiles— y devolvería el arrastre que el #326
              sacó. El "＋" mide 44 px pero comparte celda con un campo elástico:
              medido en el navegador a 1024 y a 1440, el ancho real de la tabla
              no se movió ni un píxel. */}
          <ScrollableTable minWidth={pideNumeroTransp ? 820 : 720}>
            <table className="w-full text-sm [&_th]:px-3.5 [&_td]:px-3.5 [&_th:first-child]:pl-0 [&_td:first-child]:pl-0 [&_th:last-child]:pr-0 [&_td:last-child]:pr-0">
              <thead className="sticky top-0 bg-white z-10">
                <tr className="border-b border-gray-200 text-xs uppercase tracking-[0.05em] text-gray-400">
                  <th className="py-3 font-normal w-8 text-left">#</th>
                  {/* Mismo criterio que en la tarjeta: sin asterisco en una guía
                      firmada, y candado en las tres columnas que no se tocan. */}
                  <th className="py-3 font-normal text-left">Cliente{obligatorio}</th>
                  <th className="py-3 font-normal text-left">Dirección{obligatorio}{candadoColumna}</th>
                  <th className="py-3 font-normal text-left">Empresa{obligatorio}{candadoColumna}</th>
                  <th className="py-3 font-normal text-left">
                    Factura(s){obligatorio}
                    <div className="text-xs text-gray-400 mt-0.5 font-normal normal-case tracking-normal">Ej: 10234, 10235</div>
                  </th>
                  <th className="py-3 font-normal w-20 text-right">Bultos{obligatorio}{candadoColumna}</th>
                  {/* 🔴 SIN "Si lo dio" DEBAJO, y sin placeholder adentro
                      (26-ago-2026). Daniel: *"quita Si lo dio"* — la columna se
                      llama "N° transportista" y con eso alcanza. Que sea
                      opcional YA se ve: es la única de las seis que no lleva el
                      asterisco rojo. Esa es la señal, no un texto. */}
                  {pideNumeroTransp && (
                    <th className="py-3 font-normal w-32 text-left">N° transportista</th>
                  )}
                  <th className="py-3 w-12"></th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => (
                  <tr key={item.uid ?? idx} className="border-b border-gray-200 align-top">
                    <td className="py-2 text-gray-300">{idx + 1}</td>
                    <td className="py-2">{campoCliente(item, idx, "d")}</td>
                    <td className="py-2">{campoDireccion(item, idx, "d")}</td>
                    <td className="py-2">{campoEmpresa(item, idx, "d")}</td>
                    <td className="py-2">{campoFacturas(item, idx, "d")}</td>
                    <td className="py-2">{campoBultos(item, idx, "d", true)}</td>
                    {pideNumeroTransp && <td className="py-2">{campoNumeroTransp(item, idx, "d")}</td>}
                    <td className="py-2 text-center">{botonQuitar(idx, "d")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollableTable>
        </div>

        <div className="mt-1 flex items-center justify-between gap-4">
          {/* Botón de solo texto: medía 21 px de alto. -mx-2 lo deja alineado
              con el borde izquierdo de la tabla pese al padding nuevo. */}
          {soloCorregible ? (
            <span />
          ) : (
            <button type="button" onClick={onAddRow} className="text-sm text-gray-400 hover:text-black transition inline-flex items-center min-h-[44px] px-2 -mx-2">+ Agregar envío</button>
          )}
          <div className="flex items-baseline gap-2">
            <span className="text-xs uppercase tracking-[0.05em] text-gray-400">Total de bultos:</span>
            <span className="text-lg font-semibold tabular-nums">{totalBultos}</span>
          </div>
        </div>
        </>
        )}
      </div>

      {/* Observaciones — se escriben donde se carga el camión. En una guía ya
          firmada se leen: tampoco están en la lista de tres.
          🔴 Se dibujan SIEMPRE, aunque estén vacías: es lo que hace que la guía
          firmada tenga la misma forma que la recién creada. Vacía dice "—". */}
      {soloCorregible ? (
        <Campo label="Observaciones" bloqueado>{valorBloqueado(observaciones)}</Campo>
      ) : (
        /* 🔴 SIN "(opcional)" (26-ago-2026). Era el último que quedaba en el
           módulo, y es el mismo texto que el "Si lo dio" que se fue del N° del
           transportista: un campo SIN asterisco rojo ya dice que es opcional.
           Ésa es la señal, no la palabra. Daniel: *"esos textos te dije que no
           hay que estar poniéndolos, que es ruido visual"*.
           ⚠️ El `nota` NO se retiró del componente: lo sigue usando
           "ej: 10234, 10235", que enseña un FORMATO que no se adivina. El
           criterio es ése — un texto que explica lo obvio se va; uno que
           muestra algo que no se adivina se queda. */
        <Campo label="Observaciones" htmlFor="guia-observaciones">
          <textarea
            id="guia-observaciones"
            value={observaciones}
            onChange={e => setObservaciones(e.target.value)}
            rows={2}
            className="w-full border-b border-gray-200 py-2 text-base md:text-sm outline-none focus:border-black transition resize-none" />
        </Campo>
      )}

      {error && <p className="text-red-500 text-sm mt-6 mb-4">{error}</p>}
      <div className="flex flex-wrap items-center gap-6 mt-8">
        <SaveButton />
        <button onClick={onCancel} className="text-sm text-gray-400 hover:text-black transition min-h-[44px] px-2">Cancelar</button>
      </div>
      <AvisoFalta className="mt-2 text-sm" />

      {/* Undo delete row toast */}
      {undoRow && (
        <EnLaPilaDeAvisos>
          <CajaAviso message="Envío eliminado" sinIcono className={CLASE_AVISO_EN_PILA}>
            <button onClick={handleUndoRemove} className="font-medium underline hover:no-underline inline-flex items-center min-h-[44px] px-2 -my-2">Deshacer</button>
          </CajaAviso>
        </EnLaPilaDeAvisos>
      )}
    </div>
  );
}
