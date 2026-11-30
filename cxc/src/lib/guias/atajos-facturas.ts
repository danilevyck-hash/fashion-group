// ─────────────────────────────────────────────────────────────────────────────
// GUÍAS › NUEVA GUÍA — el cliente se elige UNA vez y sus FACTURAS se marcan.
// (módulo PURO: sin React, sin fetch, sin fecha implícita)
//
// Daniel aprobó el mockup con un *«va»* (3-sep-2026) y fijó la salida:
// *«te aviso si quiero revertir todo después de probarlo en producción con mi
// secretaria estas semanas»*. Por eso TODO lo nuevo de esa pantalla cuelga de
// UNA constante (`GUIAS_ATAJOS_NUEVOS`): en `false`, el formulario queda
// EXACTAMENTE como hoy — mismos campos, mismo orden, mismos textos.
//
// 🔴 NADA DE ESTO CAMBIA LO QUE SE GUARDA. Marcar facturas solo LLENA los
// mismos renglones que hoy se escriben a mano (`guia_items`: cliente, empresa,
// facturas "2535, 2536", bultos POR EMPRESA). El payload del POST/PUT, la guía
// impresa y el Excel son idénticos con la constante encendida o apagada — por
// eso apagarla no deja datos raros atrás. Hay candado que compara los dos
// caminos con `instantaneaRenglones`.
//
// 🔴 Reglas duras que este módulo sostiene:
//   · Elegir cliente NO es obligatorio y sigue sin serlo: todo esto es atajo,
//     jamás candado. Escribir cliente, empresa y facturas a mano sigue igual.
//   · Marcar una factura SÍ rellena cliente y empresa — es una ELECCIÓN del
//     usuario (tocó la casilla), no una sugerencia que ata sola.
//   · «Ya salió en otra guía» es AVISO, nunca bloqueo. Y el pareo del aviso es
//     exacto y normalizado POR EMPRESA: los secuenciales de Switch se repiten
//     entre empresas ("2535" existe en Vistana Y en Fashion Wear).
// ─────────────────────────────────────────────────────────────────────────────

import { TIPOS_VENTA_SUMAN } from "@/lib/ventas/tipos-comprobante";
import { fechaPanamaDe } from "@/lib/fecha-panama";
import { claveDeFactura } from "./numero-factura";

/**
 * 🔴 EL INTERRUPTOR DE REVERSIÓN — un solo lugar.
 *
 * Daniel: *«te aviso si quiero revertir todo después de probarlo en producción
 * con mi secretaria estas semanas»* (3-sep-2026). Angela y Andrea lo prueban;
 * si no va, esto se pone en `false` y la pantalla de Nueva guía vuelve a ser
 * la de hoy, sin nada que migrar: lo guardado nunca cambió de forma.
 */
export const GUIAS_ATAJOS_NUEVOS = true;

/**
 * El único tipo de comprobante que se ofrece para marcar. Amarra por tipo al
 * vocabulario canónico de `tipos-comprobante.ts`: si esa lista algún día
 * renombra «Factura», esto se pone rojo en compilación en vez de filtrar cero
 * filas en silencio.
 */
export const TIPO_FACTURA = "Factura" satisfies (typeof TIPOS_VENTA_SUMAN)[number];

/**
 * 🔴 LA LISTA ABRE CON LOS ÚLTIMOS 3 DÍAS **CON FACTURA** — no días de
 * calendario (4-sep-2026, mockup final aprobado: «dale aprobado»).
 *
 * Medido contra producción, y es por lo que Daniel lo pidió: de 471 facturas
 * usadas en guías este año, el **77% salen del ÚLTIMO día facturado**, el 92%
 * de los últimos 2 y el **95% de los últimos 3**. Si el último día con
 * factura fue hace dos semanas, ESE día es el primer grupo — un corte por
 * calendario dejaría el panel vacío justo para el cliente que menos compra.
 * «Ver más días» trae 3 días más cada vez.
 */
export const DIAS_CON_FACTURA_VISIBLES = 3;
export const DIAS_POR_VER_MAS = 3;

/** Una factura del cliente, tal como la sirve `/api/guias/facturas-cliente`. */
export interface FacturaDelCliente {
  empresa_key: string;
  /**
   * 🔴 El id REAL de la factura en Switch (`switch_facturas.switch_factura_id`).
   * Viaja desde el 18-sep-2026 y lo usan las ETIQUETAS (`guias_etiquetas`): es
   * el dato que la guía NUNCA guardó, porque su columna `facturas` es texto
   * libre pareado por empresa + últimos 4 dígitos. ⚠️ ADITIVO: los renglones
   * de la guía siguen guardándose exactamente igual.
   */
  switch_factura_id?: number | null;
  /** Nombre de display de la empresa — el MISMO que escribe el `<select>` del formulario. */
  empresa: string;
  secuencial: string;
  /** timestamptz ISO de `switch_facturas.fecha`. */
  fecha: string;
  /** 🔴 BODEGA NO VE PLATA (7-oct-2026): el servidor manda `null` a quien no
   *  puede ver precio — la pantalla no dibuja el monto si no llegó. */
  total: number | null;
  /** N° de la guía VIVA donde esta factura ya aparece, o null. Aviso, nunca bloqueo. */
  yaSalioEn: number | null;
  /** 13-nov-2026: `true` = la guía de `yaSalioEn` sigue «Pendiente Bodega» y la
   *  factura SÍ se etiqueta. Ausente o `false` = bloquea como siempre. */
  yaSalioPendiente?: boolean;
  /** N.° de pedido guardado con la factura (12-nov-2026); null = sin pedido o sin leer. */
  pedido?: string | null;
  /** 13-nov-2026 (propuesta): bultos que anotó bodega al marcar su pedido Preparado. */
  pedidoBultos?: number;
  pedidoPreparadoPor?: string | null;
  /** Revisión 110 · 61: en cuántas facturas está su pedido (más de 1 = el campo queda vacío). */
  pedidoFacturas?: number;
  /** 30-nov-2026: los bultos salieron de las etiquetas vivas de la factura (el pedido no los traía). */
  bultosDeEtiqueta?: boolean;
  /** ¿Ya se leyó el pedido del panel? `false` = la pantalla lo pide en segundo plano. */
  pedidoLeido?: boolean;
}

/**
 * Un renglón del formulario, reducido a lo que este módulo toca. Es
 * estructuralmente compatible con `GuiaItem` (`app/guias/components/types.ts`);
 * no se importa de `app/` porque `lib/` no puede depender de `app/`.
 */
export interface RenglonDeGuia {
  id?: string;
  uid?: string;
  orden: number;
  cliente: string;
  cliente_codigo?: string;
  direccion: string;
  empresa: string;
  facturas: string;
  bultos: number;
  numero_guia_transp: string;
}

export interface ClienteElegido {
  nombre: string;
  codigo: string;
}

// ─── Normalización (exacta, nunca por parecido) ──────────────────────────────

/**
 * 🔴 LA CLAVE DE COMPARACIÓN SON LOS ÚLTIMOS 4 DÍGITOS (5-sep-2026, Daniel:
 * *«¿Sugieres agregar la factura completa pero que solo se refleje los últimos
 * 4 dígitos?»* → sí). Vive en `numero-factura.ts`, con la medición que la
 * sostiene: en las 10.279 facturas de 2026, los últimos 4 dígitos **no se
 * repiten ni una vez dentro de una empresa** (y sí 2.449 veces entre empresas,
 * que es por lo que la empresa sigue siendo parte de la clave).
 *
 * 🩸 Acá vivía `normalizarNumeroFactura`, que solo quitaba ceros a la izquierda
 * de un número PELADO. Con el atajo guardando `11-000002534` esa función
 * devolvía el texto entero, así que el aviso «ya salió» comparaba
 * `11-000002534` contra los 518 renglones viejos escritos `2534` y NUNCA
 * pareaba con ninguno. Se retiró: dos normalizaciones para lo mismo es cómo
 * nace un pareo que no parea.
 */

/** Las CLAVES de un campo `facturas` ("2535, 2536"), sin vacíos ni repetidas. */
export function numerosDeFacturas(facturas: string | null | undefined): string[] {
  return (facturas ?? "")
    .split(",")
    .flatMap(clavesDeUnaParte)
    .filter((n) => n !== "");
}

/** Tope de facturas que expande UN rango («3171-3172»); más que eso se trata como texto. */
export const TOPE_RANGO_FACTURAS = 50;
const RANGO_CON_SERIE = /^\d{1,3}-(\d+)\s*(?:-|a|al)\s*(\d+)$/i;
const RANGO_PELADO = /^(\d+)\s*(?:-|a|al)\s*(\d+)$/i;
const SECUENCIAL_SWITCH = /^\d{1,3}-\d{5,}$/;

/** Una parte entre comas → sus claves; «3171-3172», «3185 a 3190», «11-000003171-3172» se expanden. */
function clavesDeUnaParte(parte: string): string[] {
  const t = parte.trim();
  const m = RANGO_CON_SERIE.exec(t) ?? (SECUENCIAL_SWITCH.test(t) ? null : RANGO_PELADO.exec(t));
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (b > a && b - a < TOPE_RANGO_FACTURAS) return Array.from({ length: b - a + 1 }, (_, i) => claveDeFactura(String(a + i)));
  }
  return [claveDeFactura(t)];
}

/**
 * Normaliza el nombre de empresa de un renglón para el pareo del aviso «ya
 * salió»: trim + minúsculas. Exacto — "VISTANA INTERNATIONAL" (texto viejo
 * sucio) parea con "Vistana International"; "Vistana" a secas NO.
 */
export function normalizarEmpresaGuia(v: string | null | undefined): string {
  return (v ?? "").trim().toLowerCase();
}

// ─── Agrupar POR DÍA: los últimos N días con factura ─────────────────────────
//
// (4-sep-2026) Reemplaza el agrupado «Hoy · Esta semana · Antes»: Daniel
// aprobó el mockup final con los últimos 3 días EN QUE ESE CLIENTE TUVO
// FACTURA, el más reciente arriba, cada día con su encabezado en palabras
// («Miércoles 3 sep»). El día es el de PANAMÁ (`fechaPanamaDe`) — una factura
// de las 22:00 de Panamá no puede caer en el día siguiente por estar en UTC.

/** Un día con sus facturas, la más reciente primero. `dia` es YYYY-MM-DD (Panamá). */
export interface GrupoDia {
  dia: string;
  facturas: FacturaDelCliente[];
}

/**
 * Agrupa las facturas por día de Panamá y devuelve los `diasVisibles` días MÁS
 * RECIENTES con factura (no de calendario), cada uno con sus facturas en orden
 * de fecha descendente. `diasOcultos` = cuántos días con factura quedan sin
 * mostrar (alimenta el «Ver más días»).
 */
export function agruparPorDia(
  facturas: readonly FacturaDelCliente[],
  diasVisibles: number,
): { grupos: GrupoDia[]; diasOcultos: number } {
  const porDia = new Map<string, FacturaDelCliente[]>();
  for (const f of facturas) {
    const dia = fechaPanamaDe(f.fecha);
    const lista = porDia.get(dia);
    if (lista) lista.push(f);
    else porDia.set(dia, [f]);
  }
  // 🔴 Días CON factura, el más reciente arriba — nunca un rango de calendario.
  const dias = [...porDia.keys()].sort().reverse();
  const visibles = dias.slice(0, Math.max(0, diasVisibles));
  const grupos = visibles.map((dia) => ({
    dia,
    facturas: [...(porDia.get(dia) as FacturaDelCliente[])].sort((a, b) =>
      a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0,
    ),
  }));
  return { grupos, diasOcultos: dias.length - visibles.length };
}

// ─── Los días se PLIEGAN: solo el más reciente abre ──────────────────────────
//
// (10-sep-2026) Daniel, textual: *«al menos déjame poder desplegar más días y
// que no me llene la pantalla»* y *«que se pueda desplegar los días, que ya
// venga plegado solo el último día desplegado by default»*.
//
// 🩸 El caso real: Sporting Shoes N 4 (D-142) tiene 3 días con 12-17 facturas
// cada uno, así que el panel abría con ~45 renglones y tapaba la pantalla
// entera — justo debajo está «Detalle de Envío», que es donde se ve lo marcado.
//
// 🔑 QUÉ ESTÁ ABIERTO SE DERIVA, NO SE GUARDA. El estado es solo el conjunto de
// días que la persona ALTERNÓ a mano; abierto = (es el más reciente) XOR
// (lo alternó). Así, los días que trae «Ver más días» nacen plegados sin
// ningún efecto de inicialización, y un día que alguien abrió a mano sigue
// abierto cuando llegan más días.

/**
 * ¿Este día se dibuja abierto? `diaMasReciente` es el primer grupo (el de
 * arriba) o null si no hay ninguno; `alternados` son los días que la persona
 * tocó.
 */
export function diaAbierto(
  dia: string,
  diaMasReciente: string | null,
  alternados: ReadonlySet<string>,
): boolean {
  const abrePorDefecto = dia === diaMasReciente;
  return alternados.has(dia) ? !abrePorDefecto : abrePorDefecto;
}

/** Alterna un día, devolviendo un conjunto NUEVO (nunca muta el anterior). */
export function alternarDia(alternados: ReadonlySet<string>, dia: string): Set<string> {
  const siguiente = new Set(alternados);
  if (siguiente.has(dia)) siguiente.delete(dia);
  else siguiente.add(dia);
  return siguiente;
}

/**
 * Lo que dice el encabezado del día al lado del título: cuántas facturas tiene
 * y —SOLO cuando está plegado— cuántas de ellas ya están marcadas.
 *
 * 🔴 Las marcadas se dicen únicamente si están ESCONDIDAS: con el día abierto
 * las casillas se ven, y repetirlo sería una palabra de más. Con el día
 * plegado, callarlo escondería trabajo ya hecho.
 */
export function resumenDelDia(total: number, marcadas: number, abierto: boolean): string {
  const facturas = `${total} ${total === 1 ? "factura" : "facturas"}`;
  if (abierto || marcadas <= 0) return facturas;
  return `${facturas} · ${marcadas} ${marcadas === 1 ? "marcada" : "marcadas"}`;
}

const DIAS_SEMANA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/**
 * El encabezado del día, en palabras: «Miércoles 3 sep». Puro y sin reloj: el
 * día de la semana de una fecha calendario no depende de la zona horaria.
 */
export function tituloDelDia(dia: string): string {
  const [y, m, d] = String(dia ?? "").split("-").map(Number);
  if (!y || !m || m < 1 || m > 12 || !d) return String(dia ?? "");
  const diaSemana = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DIAS_SEMANA[diaSemana]} ${d} ${MESES_CORTOS[m - 1]}`;
}

/**
 * La fecha de una factura al lado de su número: «12 nov», y con el año solo si
 * no es el de `hoy` (YYYY-MM-DD en Panamá): «4 mar 2026». Puro.
 */
export function fechaDeLaFactura(fechaIso: string, hoy: string): string {
  const dia = fechaPanamaDe(fechaIso);
  const [y, m, d] = String(dia ?? "").split("-").map(Number);
  if (!y || !m || m < 1 || m > 12 || !d) return "";
  return `${d} ${MESES_CORTOS[m - 1]}${String(y) === hoy.slice(0, 4) ? "" : ` ${y}`}`;
}

/** Lo de más de estos días (por fecha de factura, en Panamá) empieza plegado en «Ver más». */
export const DIAS_FACTURAS_RECIENTES = 30;

/**
 * Parte una lista (ya ordenada) en las de los últimos `dias` y las más viejas,
 * sin reordenar. 🔴 Si NINGUNA es reciente, no se pliega nada: un resultado
 * que solo trae viejas (p. ej. la búsqueda exacta de un número) se muestra.
 */
export function separarRecientes<T extends { fecha: string }>(
  lista: readonly T[],
  hoy: string,
  dias: number = DIAS_FACTURAS_RECIENTES,
): { recientes: T[]; viejas: T[] } {
  const [y, m, d] = hoy.split("-").map(Number);
  const corte = new Date(Date.UTC(y, m - 1, d - dias)).toISOString().slice(0, 10);
  const recientes = lista.filter((f) => fechaPanamaDe(f.fecha) >= corte);
  if (recientes.length === 0) return { recientes: [...lista], viejas: [] };
  return { recientes, viejas: lista.filter((f) => !recientes.includes(f)) };
}

/** ¿La factura es del día `hoy` (YYYY-MM-DD en Panamá)? Para mostrar la hora. */
export function esDeHoy(fechaIso: string, hoy: string): boolean {
  return fechaPanamaDe(fechaIso) === hoy;
}

// ─── El aviso «ya salió en otra guía» ────────────────────────────────────────
//
// 🔴 El sistema puede afirmar «ya salió», pero NO lo contrario: hay facturas
// sin guía que son mostrador o retiro en bodega (Multi Fashion Holding tiene
// 135 así). Por eso el índice solo produce el aviso positivo, y el aviso nunca
// deshabilita nada.

/** Un renglón VIVO de una guía VIVA, en lo mínimo que el índice necesita. */
export interface RenglonVivo {
  empresa: string | null;
  facturas: string | null;
  guiaNumero: number;
  /** ¿La guía sigue «Pendiente Bodega»? (13-nov-2026: esa factura SÍ se etiqueta). */
  pendiente?: boolean;
}

function claveYaSalio(empresaNombre: string | null | undefined, numeroNormalizado: string): string {
  return `${normalizarEmpresaGuia(empresaNombre)}|${numeroNormalizado}`;
}

/**
 * Índice (empresa normalizada, número normalizado) → N° de guía viva. Con la
 * misma factura en dos guías vivas gana la de número más ALTO (la más
 * reciente), que es la que sirve para ir a mirar.
 */
export function indiceYaSalio(renglones: readonly RenglonVivo[]): Map<string, number> {
  const indice = new Map<string, number>();
  for (const r of renglones) {
    for (const n of numerosDeFacturas(r.facturas)) {
      const clave = claveYaSalio(r.empresa, n);
      const previa = indice.get(clave);
      if (previa === undefined || r.guiaNumero > previa) indice.set(clave, r.guiaNumero);
    }
  }
  return indice;
}

/**
 * 🔴 13-nov-2026 (Daniel): una factura en una guía «Pendiente Bodega» SÍ se
 * etiqueta; en una guía despachada, NO. `indice` = todas las guías vivas (el
 * chip de Nueva guía no cambia); `despachadas` = solo las que NO están
 * pendientes, y es la que bloquea en Etiquetas (pantalla y servidor). Si la
 * factura está en una pendiente y en una despachada, bloquea.
 */
export function indicesYaSalio(renglones: readonly RenglonVivo[]): {
  indice: Map<string, number>;
  despachadas: Map<string, number>;
} {
  return {
    indice: indiceYaSalio(renglones),
    despachadas: indiceYaSalio(renglones.filter((r) => !r.pendiente)),
  };
}

/** ¿En qué guía viva ya salió esta factura de ESTA empresa? null = no consta. */
export function yaSalioEn(
  indice: ReadonlyMap<string, number>,
  empresaNombre: string,
  secuencial: string,
): number | null {
  const clave = claveDeFactura(secuencial);
  // Sin clave (un secuencial sin dígitos) no se puede afirmar nada: el aviso
  // solo existe en positivo.
  if (clave === "") return null;
  return indice.get(claveYaSalio(empresaNombre, clave)) ?? null;
}

// ─── Marcar y desmarcar: las facturas LLENAN los renglones de siempre ────────

function filaVacia(r: RenglonDeGuia): boolean {
  return (
    !(r.cliente ?? "").trim() &&
    !(r.direccion ?? "").trim() &&
    !(r.empresa ?? "").trim() &&
    !(r.facturas ?? "").trim() &&
    !((r.bultos ?? 0) > 0)
  );
}

function renglonNuevo(orden: number): RenglonDeGuia {
  // Sin `uid`: lo asigna `reemplazarItems` en el hook (el generador vive en la
  // capa de app). `id` tampoco: es un renglón que nace en esta pantalla.
  return {
    orden,
    cliente: "",
    cliente_codigo: "",
    direccion: "",
    empresa: "",
    facturas: "",
    bultos: 0,
    numero_guia_transp: "",
  };
}

/** ¿Este renglón es el del cliente elegido para esta empresa? */
function esRenglonDe(r: RenglonDeGuia, cliente: ClienteElegido, empresaNombre: string): boolean {
  return (
    normalizarEmpresaGuia(r.empresa) === normalizarEmpresaGuia(empresaNombre) &&
    (r.cliente_codigo ?? "").trim() === cliente.codigo
  );
}

/** ¿Está marcada esta factura en los renglones actuales? (la fuente de verdad son los renglones) */
export function facturaMarcada(
  items: readonly RenglonDeGuia[],
  cliente: ClienteElegido,
  f: Pick<FacturaDelCliente, "empresa" | "secuencial">,
): boolean {
  const numero = claveDeFactura(f.secuencial);
  if (numero === "") return false;
  return items.some(
    (r) => esRenglonDe(r, cliente, f.empresa) && numerosDeFacturas(r.facturas).includes(numero),
  );
}

/**
 * Marca una factura: se AGREGA al renglón del cliente en ESA empresa (uno por
 * empresa — el formato de hoy: `"2535, 2536"`), o llena la primera fila vacía,
 * o crea un renglón nuevo. Devuelve un arreglo NUEVO; nunca muta.
 *
 * ⚠️ Lo que la persona ya escribió a mano en `facturas` se CONSERVA: marcar
 * agrega el número al final, no reescribe el campo.
 */
export function marcarFactura(
  items: readonly RenglonDeGuia[],
  cliente: ClienteElegido,
  f: Pick<FacturaDelCliente, "empresa" | "secuencial">,
  direccionAutollenada?: string | null,
): RenglonDeGuia[] {
  if (facturaMarcada(items, cliente, f)) return [...items];
  const sec = (f.secuencial ?? "").trim();

  // 🔴 1-oct-2026: nunca se suma a un renglón que es un ENVÍO ETIQUETADO
  // (`con_etiquetas`): sus bultos están bloqueados y son los de sus etiquetas.
  // La factura suelta va a su propio renglón, con sus propios bultos.
  const idxRenglon = items.findIndex(
    (r) => esRenglonDe(r, cliente, f.empresa) && (r as { con_etiquetas?: boolean }).con_etiquetas !== true,
  );
  if (idxRenglon >= 0) {
    return items.map((r, i) => {
      if (i !== idxRenglon) return r;
      const previas = (r.facturas ?? "").trim();
      return { ...r, facturas: previas ? `${previas}, ${sec}` : sec };
    });
  }

  const relleno = (r: RenglonDeGuia): RenglonDeGuia => ({
    ...r,
    cliente: cliente.nombre,
    cliente_codigo: cliente.codigo,
    // 🔴 El destino se AUTOLLENA también acá (4-sep-2026, Daniel: «sí quiero
    // que se llene sola, ¿ese no era el propósito de todo esto?»): marcar la
    // primera factura de un cliente ES elegirlo. El valor lo calcula quien
    // llama con `destinoParaAutollenar` (UN solo destino, definido o único en
    // la historia agrupada); acá solo se escribe en una fila que nace vacía o
    // nueva — lo escrito nunca se pisa, `filaVacia` garantiza que
    // `r.direccion` está vacía en este punto.
    direccion: r.direccion || (direccionAutollenada ?? ""),
    empresa: f.empresa,
    facturas: sec,
  });

  const idxVacia = items.findIndex(filaVacia);
  if (idxVacia >= 0) return items.map((r, i) => (i === idxVacia ? relleno(r) : r));
  return [...items, relleno(renglonNuevo(items.length + 1))];
}

/**
 * Desmarca una factura: se quita el número del renglón que la tenía. Si el
 * renglón queda sin NADA que la persona haya escrito (sin bultos, sin
 * dirección, sin otras facturas), se retira; lo escrito a mano nunca se borra.
 */
export function desmarcarFactura(
  items: readonly RenglonDeGuia[],
  cliente: ClienteElegido,
  f: Pick<FacturaDelCliente, "empresa" | "secuencial">,
  direccionAutollenada?: string | null,
): RenglonDeGuia[] {
  const numero = claveDeFactura(f.secuencial);
  // Clave vacía = no hay nada que desmarcar. Sin este freno, desmarcar algo sin
  // dígitos borraría todos los `0000` del renglón.
  if (numero === "") return [...items];
  const idx = items.findIndex(
    (r) => esRenglonDe(r, cliente, f.empresa) && numerosDeFacturas(r.facturas).includes(numero),
  );
  if (idx < 0) return [...items];

  const r = items[idx];
  const quedan = (r.facturas ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t !== "" && claveDeFactura(t) !== numero);
  const facturas = quedan.join(", ");

  // La dirección AUTOLLENADA (el destino único del cliente, tal cual) no
  // cuenta como escrita a mano: si es exactamente ese valor, desmarcar la
  // última factura puede retirar la fila sin perder trabajo de nadie. Cualquier
  // edición encima la vuelve texto de la persona y la fila se conserva.
  const direccionEsLaPrellenada =
    (r.direccion ?? "").trim() !== "" &&
    direccionAutollenada != null &&
    (r.direccion ?? "") === direccionAutollenada;
  const quedoSinNada =
    facturas === "" &&
    (!(r.direccion ?? "").trim() || direccionEsLaPrellenada) &&
    !((r.bultos ?? 0) > 0);
  if (quedoSinNada) {
    const sinLaFila = items.filter((_, i) => i !== idx);
    // El formulario siempre tiene al menos una fila donde escribir.
    return sinLaFila.length > 0 ? sinLaFila : [renglonNuevo(1)];
  }
  return items.map((fila, i) => (i === idx ? { ...fila, facturas } : fila));
}

/**
 * «Escribir el número» / «Traslado»: un renglón del cliente con lo que se le
 * pase en `facturas` ("" = escribir el número a mano, como hoy; `Traslado` =
 * el envío sin factura). Llena la primera fila vacía o agrega una al final.
 * Nunca es obligatorio pasar por acá.
 */
export function renglonDelCliente(
  items: readonly RenglonDeGuia[],
  cliente: ClienteElegido,
  facturas: string,
  direccionAutollenada?: string | null,
): RenglonDeGuia[] {
  const relleno = (r: RenglonDeGuia): RenglonDeGuia => ({
    ...r,
    cliente: cliente.nombre,
    cliente_codigo: cliente.codigo,
    // El mismo autollenado que en `marcarFactura`: este renglón también nace
    // de elegir al cliente, y la fila es vacía o nueva, así que no hay nada
    // escrito que pisar.
    direccion: r.direccion || (direccionAutollenada ?? ""),
    facturas,
  });
  const idxVacia = items.findIndex(filaVacia);
  if (idxVacia >= 0) return items.map((r, i) => (i === idxVacia ? relleno(r) : r));
  return [...items, relleno(renglonNuevo(items.length + 1))];
}

/**
 * 🔴 EL TRASLADO ES DEL ENVÍO, NO DEL CLIENTE (4-sep-2026). Daniel, textual:
 * *«tiene que haber la factura normal, y opción traslado por si a no solo
 * Multifashion pero también otra tienda se le mandan cosas, que en factura
 * salga traslado»*.
 *
 * Se guarda el texto `Traslado` en el MISMO campo `facturas`, y así sale
 * impreso en la columna FACTURA(S) del papel (`PrintDocument`), en el PDF y
 * en el Excel. Sirve para CUALQUIER cliente — medido: 31 de los 58 renglones
 * viejos con «0000» son Multi Fashion y American Classics, pero Nova Lux,
 * City Mall David y Plaza Los Ángeles también tienen — y el mismo cliente
 * unas veces lleva factura y otras no.
 *
 * 🔴 Son DOS caminos y nada más: factura o Traslado. Daniel descartó
 * explícitamente «Factura pendiente» y «Sin factura». Con Traslado no se pide
 * factura, y la EMPRESA SÍ se elige a mano (no hay factura que la diga).
 *
 * ⚠️ Los 58 renglones viejos con «0000» NO se tocan: es lo que el
 * transportista firmó. Cero migración que limpie el histórico.
 */
export const TEXTO_TRASLADO = "Traslado";

/** ¿Este texto (una parte del campo `facturas`) es el Traslado? Exacto y
 *  normalizado (bordes + mayúsculas), nunca por parecido. */
export function esTraslado(v: string | null | undefined): boolean {
  return (v ?? "").trim().toLowerCase() === TEXTO_TRASLADO.toLowerCase();
}

// ─── «+ Agregar sin etiquetas» (1-oct-2026) ──────────────────────────────────

/**
 * 🔴 «AGREGAR A LA GUÍA» — los renglones SIN ETIQUETA que nacen del panel de
 * Nueva guía (Daniel aprobó el mockup el 1-oct-2026): se eligió el cliente, se
 * marcaron facturas, se escribieron los bultos y el destino (prellenado con el
 * de siempre). Sale UN renglón por EMPRESA —el formato de siempre, «A, B» en
 * `facturas`— con sus bultos. Llena primero las filas vacías y después agrega
 * al final. Nunca toca un renglón que ya existe. Devuelve un arreglo NUEVO.
 */
export function agregarFacturasSueltas<R extends RenglonDeGuia>(
  items: readonly R[],
  cliente: ClienteElegido,
  facturas: readonly Pick<FacturaDelCliente, "empresa" | "secuencial">[],
  bultosPorEmpresa: Readonly<Record<string, number>>,
  destino: string,
): R[] {
  const porEmpresa = new Map<string, string[]>();
  for (const f of facturas) {
    porEmpresa.set(f.empresa, [...(porEmpresa.get(f.empresa) ?? []), (f.secuencial ?? "").trim()]);
  }
  const salida = [...items];
  for (const [empresa, secs] of porEmpresa) {
    const datos = {
      cliente: cliente.nombre,
      cliente_codigo: cliente.codigo,
      empresa,
      direccion: destino.trim(),
      facturas: secs.join(", "),
      bultos: Math.max(0, Math.floor(bultosPorEmpresa[empresa] ?? 0)),
    };
    const idxVacia = salida.findIndex(filaVacia);
    if (idxVacia >= 0) salida[idxVacia] = { ...salida[idxVacia], ...datos };
    else salida.push({ ...(renglonNuevo(salida.length + 1) as R), ...datos });
  }
  return salida;
}
