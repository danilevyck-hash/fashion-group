/**
 * Guías › «Pedidos» (5-oct-2026, `PEDIDOS_BODEGA_2026_10`).
 *
 *   GET   → { pedidos: PedidoBodega[], actualizado: string | null }
 *   PATCH → { empresa_key, pedido_switch_id, estado } → { ok, cambiado_por, cambiado_en }
 *   PATCH → { empresa_key, pedido_switch_id, muestra: true|false, nota? } → «En espera de muestra»
 *
 * Ven los de `PEDIDOS_VER_ROLES`; marcan solo admin y bodega. 🔴 Montos: SOLO
 * a `daniel` le viaja `monto` (subtotal sin ITBMS, `montoDelPedido`, 24-nov-2026);
 * a nadie más le sale ese campo. `total` no sale nunca. Lee `switch_pedidos` (lo escribe el cron de madrugada)
 * y escribe SOLO `pedidos_bodega_estado`. 🔴 No abre Switch: la ruta no saca
 * a nadie del panel. El quién sale de la cookie FIRMADA, nunca del cuerpo.
 */
import { NextRequest, NextResponse } from "next/server";
import { requireRole, type SessionPayload } from "@/lib/requireRole";
import { supabaseServer } from "@/lib/supabase-server";
import { montoDelPedido } from "@/lib/ui/pedidos-conteos-2026-11";
import { leerPaginadoEnTandas, leerTodoPaginado } from "@/lib/supabase-paginado";
import { DESPACHOS_RAPIDO_2026_12 } from "@/lib/ui/despachos-rapido-2026-12";
import {
  PEDIDOS_BODEGA_2026_10,
  PEDIDOS_BODEGA_ROLES,
  PEDIDOS_VER_ROLES,
  esEstadoPedido,
  ordenarPedidos,
  type EstadoPedido,
  type PedidoBodega,
} from "@/lib/guias/pedidos-bodega";
import {
  PEDIDOS_BULTOS_2026_10,
  empresasQueVe,
  estadoLeido,
  esEstadoBultos,
  puedeMover,
  ROLES_PREPARADO,
  type EstadoBultos,
} from "@/lib/guias/pedidos-bultos";
import {
  PEDIDOS_FLUJO_SIMPLE_2026_10,
  ROLES_FLUJO_SIMPLE_TODAS,
  esEstadoFlujoSimple,
  estadoFlujoSimpleLeido,
  puedeMoverFlujoSimple,
  columnasDelPaso,
  validarCantidadBultos,
  esDeshacerFlujoSimple,
  puedeMarcarEsperaMuestra,
  columnasEsperaMuestra,
  type EstadoFlujoSimple,
} from "@/lib/guias/pedidos-flujo-simple";
import { logActivity } from "@/lib/log-activity";
import {
  crearEnvioDelPedido,
  deshacerEnvioDelPedido,
  faltaParaVerificarPedido,
  leerAsignacion,
} from "@/lib/guias/pedido-detalle-server";
import { B2B_EMPRESA_KEYS } from "@/lib/empresa-mapping";
import { aplicarAlias } from "@/lib/comisiones/alias";
import { leerAliasOVacio } from "@/lib/comisiones/exclusiones-server";
import { TIPO_FACTURA } from "@/lib/guias/atajos-facturas";
import { MUESTRAS_2026_11 } from "@/lib/guias/muestras";
import { contarAbiertasPorPedido, sincronizarEspera } from "@/lib/guias/muestras-server";
import {
  BULTOS_EN_EL_PEDIDO,
  columnasSoloBultos,
  puedeCambiarBultos,
  referenciaDePedido,
} from "@/lib/ui/revision-110-61";

export const dynamic = "force-dynamic";

const apagado = () => NextResponse.json({ error: "No disponible" }, { status: 404 });

// 🔴 El flujo SIMPLIFICADO (7-oct-2026) REEMPLAZA al de bulto-por-línea: con
// los dos interruptores prendidos a la vez, manda el simplificado. Así no
// hace falta apagar `PEDIDOS_BULTOS_2026_10` a mano el día que éste se prenda.
const BULTOS_ACTIVO = PEDIDOS_BULTOS_2026_10 && !PEDIDOS_FLUJO_SIMPLE_2026_10;

/** Lo que marcó bodega, con las firmas si la migración ya corrió. */
interface EstadoDeBodega {
  empresa_key: string;
  pedido_switch_id: number;
  estado: string | null;
  cambiado_por: string | null;
  cambiado_en: string | null;
  envio_id?: string | null;
  preparado_por?: string | null;
  preparado_en?: string | null;
  verificado_por?: string | null;
  verificado_en?: string | null;
  /** 🔴 Flujo simplificado: el número de bultos y la firma de Recibido. */
  bultos?: number | null;
  recibido_por?: string | null;
  recibido_en?: string | null;
  en_preparacion_por?: string | null;
  en_preparacion_en?: string | null;
  espera_muestra_desde?: string | null;
  espera_muestra_por?: string | null;
  espera_muestra_nota?: string | null;
}

const COLUMNAS_BASE = "empresa_key, pedido_switch_id, estado, cambiado_por, cambiado_en, envio_id";
const COLUMNAS_CON_FIRMAS = `${COLUMNAS_BASE}, preparado_por, preparado_en, verificado_por, verificado_en`;
const COLUMNAS_FLUJO_SIMPLE = `${COLUMNAS_BASE}, preparado_por, preparado_en, bultos, recibido_por, recibido_en, en_preparacion_por, en_preparacion_en, espera_muestra_desde, espera_muestra_por, espera_muestra_nota`;

/**
 * 🔴 FALLA ABIERTA SOBRE LAS COLUMNAS NUEVAS. 🩸 Pedirlas a secas devolvía un
 * **500** y la pantalla entera se caía al aviso rojo mientras la migración
 * `20261231120000` no estuviera aplicada —que es justo el estado de producción
 * hoy—. Se piden; si no están, se vuelve a pedir sin ellas y las firmas
 * simplemente no se dibujan.
 */
async function leerEstadoPrevio(empresa: string, id: number): Promise<EstadoDeBodega | null> {
  const pedir = (cols: string) =>
    supabaseServer
      .from("pedidos_bodega_estado")
      .select(cols)
      .eq("empresa_key", empresa)
      .eq("pedido_switch_id", id)
      .maybeSingle();
  if (PEDIDOS_FLUJO_SIMPLE_2026_10) {
    const simple = await pedir(COLUMNAS_FLUJO_SIMPLE);
    if (!simple.error) return simple.data as unknown as EstadoDeBodega;
  } else if (BULTOS_ACTIVO) {
    const con = await pedir(COLUMNAS_CON_FIRMAS);
    if (!con.error) return con.data as unknown as EstadoDeBodega;
  }
  // Falla ABIERTA igual que la lista: sin las columnas nuevas, se lee lo de siempre.
  const sin = await pedir(COLUMNAS_BASE);
  return (sin.data as unknown as EstadoDeBodega | null) ?? null;
}

/** 🩸 Una sola lectura PAGINADA (`db-max-rows` = 1000 corta en silencio): llave (empresa_key, pedido_switch_id).
 * ANTES_DE_DESPACHOS_RAPIDO: toda la tabla; se borra al retirar el interruptor. */
const leerEstadoCon = (cols: string) =>
  leerTodoPaginado<EstadoDeBodega>("pedidos_bodega_estado", (pedirCount, from, to) =>
    supabaseServer
      .from("pedidos_bodega_estado")
      .select(cols, pedirCount ? { count: "exact" } : {})
      .order("empresa_key", { ascending: true })
      .order("pedido_switch_id", { ascending: true })
      .range(from, to),
  );

/** 🔴 `DESPACHOS_RAPIDO_2026_12`: el estado SOLO de los pedidos vivos (eran las 388 filas de toda la historia). */
const leerEstadoDe = (cols: string, vivos: PedidosVivos) =>
  leerPaginadoEnTandas<EstadoDeBodega, number>("pedidos_bodega_estado (pedidos vivos)", vivos.ids, (tanda, pedirCount, from, to) =>
    supabaseServer
      .from("pedidos_bodega_estado")
      .select(cols, pedirCount ? { count: "exact" } : {})
      .in("empresa_key", vivos.empresas)
      .in("pedido_switch_id", tanda)
      .order("empresa_key", { ascending: true })
      .order("pedido_switch_id", { ascending: true })
      .range(from, to),
  );

/** Las empresas que ve quien mira y los ids de sus pedidos vivos (`switch_pedidos`). */
interface PedidosVivos {
  empresas: string[];
  ids: number[];
}

async function leerEstadoDeBodega(vivos?: PedidosVivos): Promise<{ data: EstadoDeBodega[] | null; error: unknown }> {
  // Falla ABIERTA igual que antes: si faltan columnas nuevas, se baja a las de siempre.
  const intentos = PEDIDOS_FLUJO_SIMPLE_2026_10
    ? [COLUMNAS_FLUJO_SIMPLE, COLUMNAS_BASE]
    : BULTOS_ACTIVO
      ? [COLUMNAS_CON_FIRMAS, COLUMNAS_BASE]
      : [COLUMNAS_BASE];
  let error: unknown = null;
  for (const cols of intentos) {
    try {
      // ANTES_DE_DESPACHOS_RAPIDO: sin `vivos`, toda la tabla.
      return { data: await (vivos ? leerEstadoDe(cols, vivos) : leerEstadoCon(cols)), error: null };
    } catch (e) {
      error = e;
    }
  }
  return { data: null, error };
}

/**
 * 🔴 CUÁNTOS BULTOS LLEVA CADA PEDIDO, para la columna que quedó libre al bajar
 * el vendedor debajo del cliente (Daniel, 6-oct-2026). Se cuentan los números
 * de bulto DISTINTOS, que es lo que se carga al camión: 56 líneas pueden ser
 * 416 bultos (medido).
 *
 * FALLA ABIERTA: `pedidos_linea_bulto` es una tabla nueva, así que si la
 * migración no corrió esto devuelve un mapa vacío y la columna dice «—». La
 * lista nunca se cae por una tabla que todavía no existe.
 */
async function leerCuentaDeBultos(empresas: string[], vivos?: PedidosVivos): Promise<Map<string, number>> {
  const cuenta = new Map<string, Set<number>>();
  if (!BULTOS_ACTIVO) return new Map();
  let data: Array<{ empresa_key: string; pedido_switch_id: number; bulto: number }>;
  if (vivos) {
    // 🩸 Era `.limit(50000)` sin paginar: `db-max-rows` = 1000 lo cortaba EN SILENCIO.
    try {
      data = await leerPaginadoEnTandas("pedidos_linea_bulto (pedidos vivos)", vivos.ids, (tanda, pedirCount, desde, hasta) =>
        supabaseServer
          .from("pedidos_linea_bulto")
          .select("empresa_key, pedido_switch_id, codigo_barra_id, bulto", pedirCount ? { count: "exact" } : {})
          .in("empresa_key", vivos.empresas)
          .in("pedido_switch_id", tanda)
          .order("empresa_key")
          .order("pedido_switch_id")
          .order("codigo_barra_id")
          .order("bulto")
          .range(desde, hasta),
      );
    } catch {
      return new Map();
    }
  } else {
    // ANTES_DE_DESPACHOS_RAPIDO: se borra al retirar el interruptor.
    const r = await supabaseServer
      .from("pedidos_linea_bulto")
      .select("empresa_key, pedido_switch_id, bulto")
      .in("empresa_key", empresas)
      .limit(50000);
    if (r.error || !r.data) return new Map();
    data = r.data;
  }
  for (const f of data) {
    const k = `${f.empresa_key}:${f.pedido_switch_id}`;
    (cuenta.get(k) ?? cuenta.set(k, new Set()).get(k)!).add(Number(f.bulto));
  }
  return new Map([...cuenta].map(([k, v]) => [k, v.size]));
}

/** Último success del sync de pedidos entre las empresas que ve. Falla a null. */
async function ultimaLecturaDePedidos(empresas: string[]): Promise<string | null> {
  const { data, error } = await supabaseServer
    .from("switch_sync_log")
    .select("finished_at")
    .eq("sync_type", "pedidos")
    .eq("status", "success")
    .in("empresa_key", empresas)
    .order("finished_at", { ascending: false })
    .limit(1);
  if (error) return null;
  return (data?.[0]?.finished_at as string | undefined) ?? null;
}

export async function GET(req: NextRequest) {
  if (!PEDIDOS_BODEGA_2026_10) return apagado();
  // VER: los de Guías (con v2); MARCAR (PATCH): solo admin y bodega.
  const auth = requireRole(req, [...PEDIDOS_VER_ROLES]);
  if (auth instanceof NextResponse) return auth;

  // 🔴 El RECORTE POR EMPRESA lo decide el SERVIDOR (6-oct-2026): Julio no ve
  // Vistana y Rodrigo/Jorman solo ven Vistana, pidan lo que pidan. Es duro,
  // como el de Boston. Admin y los no listados siguen viendo las 6.
  const empresas = PEDIDOS_FLUJO_SIMPLE_2026_10 || PEDIDOS_BULTOS_2026_10 ? empresasQueVe(auth.userName, auth.role) : B2B_EMPRESA_KEYS;

  const l = DESPACHOS_RAPIDO_2026_12 ? await leerTodoRapido([...empresas]) : await leerTodoComoAntes([...empresas]);
  const { ped, est, alias, bultos, asignacion, abiertas } = l;
  if (ped.error) return NextResponse.json({ error: "No se pudieron leer los pedidos" }, { status: 500 });
  if (est.error) return NextResponse.json({ error: "No se pudo leer el estado de bodega" }, { status: 500 });

  const marca = new Map((est.data ?? []).map((e) => [`${e.empresa_key}:${e.pedido_switch_id}`, e]));
  const facturados = l.facturados;
  // 🔴 26-nov-2026: «Actualizado hace…» es la hora de la última LECTURA de
  // Switch (switch_sync_log), no el synced_at de las filas: sin pedidos nuevos
  // la fila no cambia y la línea se quedaba en «hace 8 min» tras Actualizar.
  // Sin log legible, cae a la fila más nueva (como antes).
  let actualizado: string | null = l.actualizado;
  const sinLog = actualizado === null;
  const pedidos: PedidoBodega[] = (ped.data ?? []).map((p) => {
    if (sinLog && (!actualizado || p.synced_at > actualizado)) actualizado = p.synced_at;
    const m = marca.get(`${p.empresa_key}:${p.pedido_switch_id}`);
    return {
      empresa_key: p.empresa_key,
      pedido_switch_id: p.pedido_switch_id,
      secuencial: p.secuencial,
      fecha: p.fecha,
      cliente_codigo: p.cliente_codigo,
      cliente_nombre: p.cliente_nombre,
      vendedor_nombre: p.vendedor_nombre ? aplicarAlias(p.vendedor_nombre, alias) : null,
      // Flujo simplificado: TRES estados (termina en Recibido). Con bultos
      // (lo de hoy) también son tres, con otro significado. Los dos fallan
      // abierto mientras su migración no corra.
      estado: PEDIDOS_FLUJO_SIMPLE_2026_10
        ? estadoFlujoSimpleLeido(m?.estado)
        : PEDIDOS_BULTOS_2026_10
          ? estadoLeido(m?.estado)
          : m && esEstadoPedido(m.estado)
            ? m.estado
            : "pendiente",
      cambiado_por: m?.cambiado_por ?? null,
      cambiado_en: m?.cambiado_en ?? null,
      // 🔴 Flujo simplificado: el número que anotó bodega es SU PROPIA
      // columna (`pedidos_bodega_estado.bultos`), no una cuenta de líneas.
      bultos: PEDIDOS_FLUJO_SIMPLE_2026_10
        ? m?.bultos ?? null
        : bultos.get(`${p.empresa_key}:${p.pedido_switch_id}`) ?? null,
      // 🔴 `null` = todavía no se sabe; la pantalla entonces no apaga «Verificar».
      // Solo aplica al flujo de bulto-por-línea.
      articulos: BULTOS_ACTIVO ? asignacion.get(`${p.empresa_key}:${p.pedido_switch_id}`)?.articulos ?? null : null,
      sin_bulto: BULTOS_ACTIVO ? asignacion.get(`${p.empresa_key}:${p.pedido_switch_id}`)?.sinBulto ?? null : null,
      // 🔴 Las piezas SÍ viajan en los dos flujos: `null` = nadie abrió
      // todavía el detalle de este pedido, y la fila dice «—» en vez de un 0.
      piezas: asignacion.get(`${p.empresa_key}:${p.pedido_switch_id}`)?.piezas ?? null,
      preparado_por: m?.preparado_por ?? null,
      preparado_en: m?.preparado_en ?? null,
      verificado_por: m?.verificado_por ?? null,
      verificado_en: m?.verificado_en ?? null,
      recibido_por: m?.recibido_por ?? null,
      recibido_en: m?.recibido_en ?? null,
      en_preparacion_por: m?.en_preparacion_por ?? null,
      en_preparacion_en: m?.en_preparacion_en ?? null,
      espera_muestra_desde: m?.espera_muestra_desde ?? null,
      espera_muestra_por: m?.espera_muestra_por ?? null,
      espera_muestra_nota: m?.espera_muestra_nota ?? null,
      ...(MUESTRAS_2026_11 ? { muestras_abiertas: abiertas.get(`${p.empresa_key}:${p.pedido_switch_id}`) ?? 0 } : {}),
      ...(BULTOS_EN_EL_PEDIDO ? { facturado: facturados.has(`${p.empresa_key}:${p.pedido_switch_id}`) } : {}),
      // 🔴 La plata la decide el SERVIDOR: el campo solo existe para `daniel`.
      ...montoDelPedido(auth.userName, p.subtotal),
    };
  });
  return NextResponse.json({
    pedidos: ordenarPedidos(pedidos),
    actualizado,
    ...(PEDIDOS_FLUJO_SIMPLE_2026_10 || PEDIDOS_BULTOS_2026_10 ? { empresas } : {}),
  });
}

interface FilaPedido {
  empresa_key: string;
  pedido_switch_id: number;
  secuencial: string;
  fecha: string;
  cliente_codigo: string;
  cliente_nombre: string;
  vendedor_nombre: string | null;
  synced_at: string;
  subtotal: number | null;
}
const COLUMNAS_PEDIDO = "empresa_key, pedido_switch_id, secuencial, fecha, cliente_codigo, cliente_nombre, vendedor_nombre, synced_at, subtotal";

/** Los recibidos se miran contra las facturas (para ofrecer o no cambiar sus bultos). */
function facturadosDe(ped: readonly FilaPedido[], est: readonly EstadoDeBodega[]): Promise<Set<string>> {
  if (!(BULTOS_EN_EL_PEDIDO && PEDIDOS_FLUJO_SIMPLE_2026_10)) return Promise.resolve(new Set<string>());
  const marca = new Map(est.map((e) => [`${e.empresa_key}:${e.pedido_switch_id}`, e]));
  return leerFacturados(ped.filter((p) => marca.get(`${p.empresa_key}:${p.pedido_switch_id}`)?.estado === "recibido"));
}

/**
 * 🔴 `DESPACHOS_RAPIDO_2026_12` (4-dic-2026): primero los pedidos VIVOS
 * (`switch_pedidos`, solo los Activo de Switch), y con sus ids todo lo demás,
 * EN PARALELO: estado de bodega, líneas, bultos y muestras de esos pedidos y
 * nada más. Lo que no depende de los ids (alias, hora de lectura) corre a la
 * vez que los pedidos. Las facturas de los recibidos esperan solo al estado.
 */
async function leerTodoRapido(empresas: string[]) {
  const pedP = leerTodoPaginado<FilaPedido>("switch_pedidos (despachos)", (pedirCount, desde, hasta) =>
    supabaseServer
      .from("switch_pedidos")
      .select(COLUMNAS_PEDIDO, pedirCount ? { count: "exact" } : {})
      .in("empresa_key", empresas)
      .order("fecha")
      .order("empresa_key")
      .order("pedido_switch_id")
      .range(desde, hasta),
  ).then((data) => ({ data, error: null as unknown }), (error: unknown) => ({ data: null as FilaPedido[] | null, error }));
  const porIds = pedP.then(async (ped) => {
    const vivos: PedidosVivos = { empresas, ids: [...new Set((ped.data ?? []).map((p) => p.pedido_switch_id))] };
    const estP = leerEstadoDeBodega(vivos);
    const [est, bultos, asignacion, abiertas, facturados] = await Promise.all([
      estP,
      leerCuentaDeBultos(empresas, vivos),
      leerAsignacion(empresas, vivos.ids),
      MUESTRAS_2026_11 ? contarAbiertasPorPedido(empresas, vivos.ids) : new Map<string, number>(),
      estP.then((est) => facturadosDe(ped.data ?? [], est.data ?? [])),
    ]);
    return { est, bultos, asignacion, abiertas, facturados };
  });
  const [ped, alias, actualizado, resto] = await Promise.all([pedP, leerAliasOVacio(), ultimaLecturaDePedidos(empresas), porIds]);
  return { ped, alias, actualizado, ...resto };
}

/** ANTES_DE_DESPACHOS_RAPIDO: lo de antes, tal cual; se borra al retirar el interruptor. */
async function leerTodoComoAntes(empresas: string[]) {
  // ponytail: sin paginar; los Activo medidos el 5-oct son decenas, no miles.
  // El alias de Comisiones (REINALDO/REYNALDO/REINDALDO → una persona); falla abierto.
  const [ped, est, alias, bultos, asignacion] = await Promise.all([
    supabaseServer
      .from("switch_pedidos")
      .select("empresa_key, pedido_switch_id, secuencial, fecha, cliente_codigo, cliente_nombre, vendedor_nombre, synced_at, subtotal")
      .in("empresa_key", [...empresas])
      .order("fecha")
      .limit(1000),
    leerEstadoDeBodega(),
    leerAliasOVacio(),
    leerCuentaDeBultos([...empresas]),
    // 🔴 Cuántos artículos siguen sin bulto (apaga «Verificar», solo con el
    // flujo de bulto-por-línea) Y cuántas PIEZAS tiene el pedido (Daniel,
    // 7-oct-2026: «¿puedes poner la cantidad de pieza?»; vale en los DOS
    // flujos, se haya o no prendido `BULTOS_ACTIVO`). Falla ABIERTA: sin
    // tabla o sin que alguien haya abierto el detalle, mapa vacío — la
    // pantalla no apaga nada ni inventa piezas, muestra «—».
    leerAsignacion([...empresas]),
  ]);
  // «Muestras» (24-nov-2026): cuántas referencias esperan muestra. Falla ABIERTA.
  const abiertas = MUESTRAS_2026_11 ? await contarAbiertasPorPedido([...empresas]) : new Map<string, number>();
  const marca = new Map((est.data ?? []).map((e) => [`${e.empresa_key}:${e.pedido_switch_id}`, e]));
  const facturados = BULTOS_EN_EL_PEDIDO && PEDIDOS_FLUJO_SIMPLE_2026_10 && !ped.error
    ? await leerFacturados(
        (ped.data ?? []).filter((p) => marca.get(`${p.empresa_key}:${p.pedido_switch_id}`)?.estado === "recibido"),
      )
    : new Set<string>();
  const actualizado = await ultimaLecturaDePedidos([...empresas]);
  return { ped: ped as { data: FilaPedido[] | null; error: unknown }, est, alias, bultos, asignacion, abiertas, facturados, actualizado };
}

/**
 * Revisión 110 · 61: ¿qué pedidos Recibidos ya tienen factura en Switch? Por
 * el N.° de pedido EXACTO de la factura y la MISMA empresa, nunca por nombre.
 * 🔴 Falla CERRADA: sin lectura, se toman como facturados y no se ofrece
 * cambiar sus bultos.
 */
async function leerFacturados(
  pedidos: ReadonlyArray<{ empresa_key: string; pedido_switch_id: number }>,
): Promise<Set<string>> {
  const salida = new Set<string>();
  if (pedidos.length === 0) return salida;
  const { data, error } = await supabaseServer
    .from("switch_facturas")
    .select("empresa_key, pedido_referencia")
    .eq("tipo_comprobante", TIPO_FACTURA)
    .in("empresa_key", [...new Set(pedidos.map((p) => p.empresa_key))])
    .in("pedido_referencia", [...new Set(pedidos.map((p) => referenciaDePedido(p.pedido_switch_id)))]);
  const conFactura = new Set(((data ?? []) as Array<{ empresa_key: string; pedido_referencia: string }>).map((f) => `${f.empresa_key}:${f.pedido_referencia}`));
  for (const p of pedidos) {
    if (error || conFactura.has(`${p.empresa_key}:${referenciaDePedido(p.pedido_switch_id)}`)) salida.add(`${p.empresa_key}:${p.pedido_switch_id}`);
  }
  return salida;
}

/**
 * Revisión 110 · 61: cambia SOLO el número de bultos de un pedido Preparado (o
 * Recibido sin factura). Estado, firmas y `cambiado_*` NO se tocan; el rastro
 * —quién, cuándo, antes y después— queda en `activity_logs`.
 */
async function patchSoloBultos(auth: SessionPayload, empresa: string, id: number, bultos: unknown): Promise<NextResponse> {
  // Rol y número primero: no hace falta leer la base para rechazarlos.
  const previa = puedeCambiarBultos(auth.role, "preparado", false, bultos);
  if (!previa.ok) return NextResponse.json({ error: previa.error }, { status: previa.status });
  const { data: pedido } = await supabaseServer
    .from("switch_pedidos")
    .select("empresa_key")
    .eq("empresa_key", empresa)
    .eq("pedido_switch_id", id)
    .maybeSingle();
  if (!pedido || !empresasQueVe(auth.userName, auth.role).includes(empresa)) {
    return NextResponse.json({ error: "Ese pedido no existe" }, { status: 404 });
  }
  const previo = await leerEstadoPrevio(empresa, id);
  const estado = previo?.estado ?? null;
  const facturado = estado === "recibido" ? (await leerFacturados([{ empresa_key: empresa, pedido_switch_id: id }])).size > 0 : false;
  const v = puedeCambiarBultos(auth.role, estado, facturado, bultos);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: v.status });
  // `.eq("estado", …)`: si alguien lo movió entretanto, no se escribe.
  const { data: escritas, error } = await supabaseServer
    .from("pedidos_bodega_estado")
    .update(columnasSoloBultos(v.bultos))
    .eq("empresa_key", empresa)
    .eq("pedido_switch_id", id)
    .eq("estado", estado as string)
    .select("bultos");
  if (error) return NextResponse.json({ error: "No se pudieron guardar los bultos" }, { status: 500 });
  if (!escritas || escritas.length === 0) {
    return NextResponse.json({ error: "El pedido cambió de estado. Vuelve a cargar la lista." }, { status: 409 });
  }
  await logActivity(
    auth.role,
    "cambiar_bultos",
    "pedidos_bodega_estado",
    { pedido: `${empresa}:${id}`, estado, antes: previo?.bultos ?? null, despues: v.bultos, por: auth.userName || auth.userId, en: new Date().toISOString() },
    auth.userName,
  );
  return NextResponse.json({ ok: true, bultos: v.bultos });
}

/**
 * 🔴 Flujo simplificado (7-oct-2026): PATCH propio, SIN crear envío de
 * Etiquetas (ese enlace no se programó — Daniel, 7-oct-2026: «se usa la
 * factura, no el pedido») y sin la regla de «otra persona»: el porqué, en
 * `pedidos-flujo-simple.ts`. Termina en «Recibido» — facturar en Switch
 * queda AFUERA de Pedidos (alcance recortado el mismo día).
 */
async function patchFlujoSimple(
  auth: SessionPayload,
  empresa: string,
  id: number,
  estado: EstadoFlujoSimple,
  body: Record<string, unknown> | null,
): Promise<NextResponse> {
  const quienFirma = auth.userName || auth.userId;
  if (!quienFirma) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const { data: pedido } = await supabaseServer
    .from("switch_pedidos")
    .select("empresa_key")
    .eq("empresa_key", empresa)
    .eq("pedido_switch_id", id)
    .maybeSingle();
  if (!pedido || !empresasQueVe(auth.userName, auth.role).includes(empresa)) {
    return NextResponse.json({ error: "Ese pedido no existe" }, { status: 404 });
  }

  const previo = await leerEstadoPrevio(empresa, id);
  const desde = estadoFlujoSimpleLeido(previo?.estado);
  const v = puedeMoverFlujoSimple({ desde, hasta: estado, empresa_key: empresa }, { role: auth.role, userName: auth.userName });
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 403 });

  // 🔴 13-nov-2026 (propuesta): Preparado desde En preparación EXIGE los bultos.
  let bultosNuevos: number | null = null;
  if (estado === "preparado" && desde === "en_preparacion") {
    const val = validarCantidadBultos(body?.bultos);
    if (!val.ok) return NextResponse.json({ error: val.error }, { status: 400 });
    bultosNuevos = val.valor!;
  }
  const ahora = new Date().toISOString();
  // 🩸 8-oct-2026: volver a «Pendiente» caía en la rama de Recibido y FIRMABA
  // «recibido_por». Ahora avanzar y deshacer salen de una sola función.
  const cols = columnasDelPaso(desde, estado, quienFirma, ahora, bultosNuevos);
  const fila = { empresa_key: empresa, pedido_switch_id: id, cambiado_por: quienFirma, cambiado_en: ahora, ...cols };
  // 🔴 Guarda `.eq("estado", …)` como la de bultos: si alguien lo movió entretanto
  // (dos toques, dos personas), no se escribe y se contesta 409. Sin fila previa
  // se INSERTA, y si otro la creó en el medio, el choque de llave también es 409.
  const yaMovido = () => NextResponse.json({ error: "El pedido cambió de estado. Vuelve a cargar la lista." }, { status: 409 });
  if (previo) {
    const estadoLeido = (previo.estado ?? null) as string | null;
    const base = supabaseServer
      .from("pedidos_bodega_estado")
      .update(fila)
      .eq("empresa_key", empresa)
      .eq("pedido_switch_id", id);
    const { data: escritas, error } = await (estadoLeido == null ? base.is("estado", null) : base.eq("estado", estadoLeido)).select("pedido_switch_id");
    if (error) return NextResponse.json({ error: "No se pudo guardar el estado" }, { status: 500 });
    if (!escritas || escritas.length === 0) return yaMovido();
  } else {
    const { error } = await supabaseServer.from("pedidos_bodega_estado").insert(fila);
    if (error?.code === "23505") return yaMovido();
    if (error) return NextResponse.json({ error: "No se pudo guardar el estado" }, { status: 500 });
  }
  // 🔴 «Muestras»: al entrar a En preparación con muestras pendientes, la
  // espera se prende sola (y el CHECK de la base la deja solo ahí).
  if (MUESTRAS_2026_11 && estado === "en_preparacion") {
    const cambio = await sincronizarEspera(empresa, id, quienFirma);
    if (cambio === "poner") Object.assign(fila, { espera_muestra_desde: ahora, espera_muestra_por: quienFirma, espera_muestra_nota: null });
  }
  // Rastro de cada paso, con la fila de ANTES: deshacer no borra quién lo había marcado.
  await logActivity(
    auth.role,
    esDeshacerFlujoSimple(desde, estado) ? "deshacer_paso" : "cambiar_estado",
    "pedidos_bodega_estado",
    { pedido: `${empresa}:${id}`, desde, hasta: estado, antes: previo, despues: fila },
    auth.userName,
  );
  const despues = { ...previo, ...fila };
  return NextResponse.json({
    ok: true,
    estado,
    en_preparacion_por: despues.en_preparacion_por ?? null,
    en_preparacion_en: despues.en_preparacion_en ?? null,
    espera_muestra_desde: despues.espera_muestra_desde ?? null,
    espera_muestra_por: despues.espera_muestra_por ?? null,
    espera_muestra_nota: despues.espera_muestra_nota ?? null,
    bultos: despues.bultos ?? null,
    cambiado_por: fila.cambiado_por,
    cambiado_en: fila.cambiado_en,
    preparado_por: despues.preparado_por ?? null,
    preparado_en: despues.preparado_en ?? null,
    recibido_por: despues.recibido_por ?? null,
    recibido_en: despues.recibido_en ?? null,
  });
}

/**
 * 🔴 «En espera de muestra» (Daniel, 9-oct-2026): bodega la pone o la quita
 * sobre un pedido En preparación. No cambia el estado. Queda en el registro de
 * actividad quién la puso, cuándo, y cuándo se quitó.
 */
async function patchEsperaMuestra(
  auth: SessionPayload,
  empresa: string,
  id: number,
  poner: boolean,
  nota: unknown,
): Promise<NextResponse> {
  const quienFirma = auth.userName || auth.userId;
  if (!quienFirma) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const { data: pedido } = await supabaseServer
    .from("switch_pedidos")
    .select("empresa_key")
    .eq("empresa_key", empresa)
    .eq("pedido_switch_id", id)
    .maybeSingle();
  if (!pedido || !empresasQueVe(auth.userName, auth.role).includes(empresa)) {
    return NextResponse.json({ error: "Ese pedido no existe" }, { status: 404 });
  }
  const previo = await leerEstadoPrevio(empresa, id);
  const v = puedeMarcarEsperaMuestra(
    { estado: estadoFlujoSimpleLeido(previo?.estado), empresa_key: empresa },
    { role: auth.role, userName: auth.userName },
  );
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 403 });
  const ahora = new Date().toISOString();
  const cols = columnasEsperaMuestra(poner, quienFirma, ahora, nota);
  // UPDATE, no upsert: la fila ya existe (el pedido está En preparación), y el
  // CHECK de la base rechaza la marca en cualquier otro estado.
  const { error } = await supabaseServer
    .from("pedidos_bodega_estado")
    .update({ ...cols, cambiado_por: quienFirma, cambiado_en: ahora })
    .eq("empresa_key", empresa)
    .eq("pedido_switch_id", id)
    .eq("estado", "en_preparacion");
  if (error) return NextResponse.json({ error: "No se pudo guardar" }, { status: 500 });
  await logActivity(
    auth.role,
    poner ? "marcar_espera_muestra" : "quitar_espera_muestra",
    "pedidos_bodega_estado",
    {
      pedido: `${empresa}:${id}`,
      ...(poner ? { nota: cols.espera_muestra_nota } : { desde: previo?.espera_muestra_desde ?? null, por: previo?.espera_muestra_por ?? null }),
    },
    auth.userName,
  );
  return NextResponse.json({ ok: true, ...cols });
}

export async function PATCH(req: NextRequest) {
  if (!PEDIDOS_BODEGA_2026_10) return apagado();
  // Quién puede marcar QUÉ lo decide `puedeMover`/`puedeMoverFlujoSimple` abajo
  // (que miran el estado DESTINO, no esta puerta): aquí solo se exige estar en
  // ALGUNA de las listas del flujo activo —con el simplificado, bodega
  // (Preparado) o secretaria (Recibido), nunca una sola de las dos, o la
  // secretaria quedaría sin poder ni entrar a marcar Recibido—.
  const auth = requireRole(req, [
    ...(PEDIDOS_FLUJO_SIMPLE_2026_10 ? ROLES_FLUJO_SIMPLE_TODAS : BULTOS_ACTIVO ? ROLES_PREPARADO : PEDIDOS_BODEGA_ROLES),
  ]);
  if (auth instanceof NextResponse) return auth;

  // El CHECK de la tabla exige la firma; una inventada es peor que ninguna.
  const quienFirma = auth.userName || auth.userId;
  if (!quienFirma) return NextResponse.json({ error: "No autenticado" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const empresa = String(body?.empresa_key ?? "");
  const id = Number(body?.pedido_switch_id);
  const estado = body?.estado;
  if (BULTOS_EN_EL_PEDIDO && PEDIDOS_FLUJO_SIMPLE_2026_10 && body?.solo_bultos === true) {
    if (!(B2B_EMPRESA_KEYS as readonly string[]).includes(empresa) || !Number.isInteger(id)) {
      return NextResponse.json({ error: "Datos incompletos" }, { status: 400 });
    }
    return patchSoloBultos(auth, empresa, id, body.bultos);
  }
  if (PEDIDOS_FLUJO_SIMPLE_2026_10 && typeof body?.muestra === "boolean") {
    // 🔴 «Muestras» (24-nov-2026): la espera la deciden las referencias, ya no se marca a mano.
    if (MUESTRAS_2026_11) return NextResponse.json({ error: "La espera de muestra se marca sola con las muestras de cada referencia" }, { status: 409 });
    if (!(B2B_EMPRESA_KEYS as readonly string[]).includes(empresa) || !Number.isInteger(id)) {
      return NextResponse.json({ error: "Datos incompletos" }, { status: 400 });
    }
    return patchEsperaMuestra(auth, empresa, id, body.muestra, body.nota);
  }
  const valido = PEDIDOS_FLUJO_SIMPLE_2026_10 ? esEstadoFlujoSimple(estado) : BULTOS_ACTIVO ? esEstadoBultos(estado) : esEstadoPedido(estado);
  if (!(B2B_EMPRESA_KEYS as readonly string[]).includes(empresa) || !Number.isInteger(id) || !valido) {
    return NextResponse.json({ error: "Datos incompletos" }, { status: 400 });
  }

  if (PEDIDOS_FLUJO_SIMPLE_2026_10) {
    return patchFlujoSimple(auth, empresa, id, estado as EstadoFlujoSimple, body);
  }

  let envio: { envio_id: string; bultos: number } | null = null;
  let avisoEnvio: string | null = null;
  // El estado previo y de dónde viene el pedido: los lee el bloque de abajo y
  // los necesita la FIRMA, que tiene que conservar la de quien lo preparó.
  let previo: EstadoDeBodega | null = null;
  let desde: EstadoBultos = "pendiente";
  // Deshacer un paso borra el envío que había: si no, queda huérfano.
  let deshacerElEnvio = false;

  if (PEDIDOS_BULTOS_2026_10) {
    // 🔴 El pedido tiene que existir Y ser de una empresa de esta persona: si no,
    // 404 (no se confirma que exista), como `/api/clientes/[codigo]`.
    const { data: pedido } = await supabaseServer
      .from("switch_pedidos")
      .select("empresa_key, pedido_switch_id, secuencial, cliente_codigo, cliente_nombre")
      .eq("empresa_key", empresa)
      .eq("pedido_switch_id", id)
      .maybeSingle();
    if (!pedido || !empresasQueVe(auth.userName, auth.role).includes(empresa)) {
      return NextResponse.json({ error: "Ese pedido no existe" }, { status: 404 });
    }

    // 🔑 `cambiado_por` del estado «terminado» ES quien lo terminó: de ahí sale
    // la regla «quien marcó Terminado solo marca Recibido si es admin».
    previo = await leerEstadoPrevio(empresa, id);
    desde = estadoLeido(previo?.estado);
    // Quien lo preparó sale de SU columna; antes de la migración cae a la vieja
    // `cambiado_por`, que con el pedido en «preparado» es la misma persona.
    const preparadoPor = previo?.preparado_por ?? (desde === "preparado" ? (previo?.cambiado_por ?? null) : null);

    const v = puedeMover(
      { desde, hasta: estado as EstadoBultos, empresa_key: empresa, preparado_por: preparadoPor },
      { role: auth.role, userName: auth.userName },
    );
    if (!v.ok) return NextResponse.json({ error: v.error }, { status: 403 });

    // 🔴 «VERIFICAR» ESTÁ BLOQUEADO MIENTRAS QUEDE UNA LÍNEA SIN BULTO
    // (Daniel, 7-oct-2026). 🩸 Antes solo avisaba: el envío de Etiquetas no se
    // creaba, pero el pedido quedaba «Verificado» igual. Ahora el toque se
    // rechaza y dice cuántos artículos faltan.
    if (estado === "verificado") {
      const falta = await faltaParaVerificarPedido(empresa, id);
      if (falta) return NextResponse.json({ error: falta }, { status: 409 });
    }

    // 🔴 VOLVER A «PREPARADO» DESHACE EL ENVÍO QUE NACIÓ AL VERIFICAR, para que
    // no quede huérfano con el conteo viejo (Daniel, 7-oct-2026). Si no se
    // puede anular —ya salió en una guía—, NO se mueve el estado y se DICE.
    if (desde === "verificado" && previo?.envio_id) {
      try {
        const r = await deshacerEnvioDelPedido(previo.envio_id, quienFirma);
        if (!r.ok) return NextResponse.json({ error: r.error }, { status: 409 });
        deshacerElEnvio = true;
      } catch {
        return NextResponse.json({ error: "No se pudo deshacer el envío de Etiquetas" }, { status: 503 });
      }
    }

    // Regla 6: al VERIFICAR nace el envío de Etiquetas, con el cliente, los
    // bultos y el contenido ya puestos. 🔴 FALLA ABIERTA: si no se puede crear,
    // «Verificado» se marca igual y se dice por qué. Y no se crea dos veces.
    if (estado === "verificado" && !previo?.envio_id) {
      try {
        const r = await crearEnvioDelPedido(pedido, quienFirma);
        if (r.ok) envio = { envio_id: r.envio_id, bultos: r.bultos };
        else avisoEnvio = r.motivo;
      } catch {
        avisoEnvio = "No se pudo crear el envío de Etiquetas";
      }
    }
  }

  const ahora = new Date().toISOString();
  // 🔴 Cada paso firma SU columna, y al deshacer un paso se borra su firma: un
  // pedido que volvió a «Pendiente» no puede seguir diciendo quién lo terminó.
  //
  // 🔴 PERO «VOLVER A PREPARADO» CONSERVA LA FIRMA ORIGINAL DE QUIEN PREPARÓ
  // (Daniel, 7-oct-2026). 🩸 Antes el servidor la pisaba con la de quien
  // deshacía, y entonces la secretaria que devolvía el pedido quedaba como su
  // preparadora — con lo que podía verificarlo ella misma y los dos pares de
  // ojos dejaban de existir. Volver atrás solo borra la firma del paso que se
  // deshace.
  const firma = PEDIDOS_BULTOS_2026_10
    ? estado === "preparado"
      ? desde === "verificado"
        ? {
            preparado_por: previo?.preparado_por ?? null,
            preparado_en: previo?.preparado_en ?? null,
            verificado_por: null,
            verificado_en: null,
          }
        : { preparado_por: quienFirma, preparado_en: ahora, verificado_por: null, verificado_en: null }
      : estado === "verificado"
        ? { verificado_por: quienFirma, verificado_en: ahora }
        : { preparado_por: null, preparado_en: null, verificado_por: null, verificado_en: null }
    : {};
  const fila = {
    empresa_key: empresa,
    pedido_switch_id: id,
    estado,
    cambiado_por: quienFirma,
    cambiado_en: ahora,
    ...firma,
    // El envío nuevo se guarda; el que se acaba de anular se suelta, para que
    // verificar otra vez cree uno con los bultos de ese momento.
    ...(envio ? { envio_id: envio.envio_id } : deshacerElEnvio ? { envio_id: null } : {}),
  };
  const { error } = await supabaseServer.from("pedidos_bodega_estado").upsert(fila, { onConflict: "empresa_key,pedido_switch_id" });
  if (error) return NextResponse.json({ error: "No se pudo guardar el estado" }, { status: 500 });
  return NextResponse.json({
    ok: true,
    cambiado_por: fila.cambiado_por,
    cambiado_en: fila.cambiado_en,
    ...(envio ? { envio } : {}),
    ...(avisoEnvio ? { avisoEnvio } : {}),
    // 🔴 Deshacer el envío se DICE en pantalla, nunca en silencio (7-oct-2026).
    ...(deshacerElEnvio ? { envioAnulado: true } : {}),
  });
}
