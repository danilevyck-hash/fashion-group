// La parte con red del catálogo vivo (ver `catalogo-vivo.ts`, que es la regla).
// Lee el estado, decide, y —en segundo plano— trae SOLO la disponibilidad.

import { supabaseServer } from "@/lib/supabase-server";
import { MARCAS_CONFIG } from "@/lib/catalogo/marcas";
import { leerTodoPaginado } from "@/lib/supabase-paginado";
import { enParalelo } from "@/lib/switch-api/en-paralelo";
import { createSwitchClient, logoutSwitchSessions } from "@/lib/switch-api/client";
import { cutoffAtascado } from "@/lib/switch-api/sync-log";
import { leerPausaSwitch } from "@/lib/switch-api/pausa-io";
import { recordCronHeartbeat } from "@/lib/cron-telemetry";
import type { SyncLogType } from "@/lib/switch-api/sync-log-tipos";
import { invalidarCatalogoPublico } from "@/lib/catalogo/cache";
import { barrerPaginasArticulos, cantidadInventario } from "@/lib/switch-api/sync-catalogo";
import { cerrarSesionWeb, fetchExistenciaInventario, loginSwitchWeb, type WebSession } from "@/lib/switch-api/web-client";
import { entregarAWaitUntil } from "@/lib/catalogo/envio-en-segundo-plano";
import {
  DISPONIBILIDAD_POR_LISTA_2026_12,
  DISPONIBILIDAD_CON_LAS_CORRIDAS_2026_12,
  DISPONIBILIDAD_POR_REPORTE_2026_12,
  LOGIN_PANEL_RAPIDO_2026_12,
  SESION_PANEL_VIVA_MS,
  TOPE_ESTADO_VIVO_MS,
  MARCAS_POR_LISTA,
  MARCAS_POR_REPORTE,
  PAGINAS_VIVO_A_LA_VEZ,
  SOLO_DISPONIBILIDAD_2026_12,
} from "@/lib/ui/disponibilidad-2026-12";
import {
  decidir,
  intentoFallido,
  marcaFallo,
  marcaIntento,
  marcaOk,
  MARCAS_VIVAS,
  ultimaActualizacion,
  type Decision,
  type EstadoLeido,
  type MarcaViva,
} from "./catalogo-vivo";

/** Las mismas 8 llamadas a la vez que el sync completo (`STOCK_CONCURRENCIA`). */
const CONCURRENCIA = 8;

/** Rechaza si `p` no termina en `ms` (4-dic-2026): la base lenta nunca deja esperando a la pantalla. */
export function conTopeVivo<T>(p: PromiseLike<T>, ms: number = TOPE_ESTADO_VIVO_MS): Promise<T> {
  return new Promise<T>((ok, mal) => {
    const t = setTimeout(() => mal(new Error(`la base no contestó en ${ms} ms`)), ms);
    Promise.resolve(p).then(
      (v) => { clearTimeout(t); ok(v); },
      (e) => { clearTimeout(t); mal(e); },
    );
  });
}

export async function leerEstadoVivo(marca: MarcaViva): Promise<EstadoLeido> {
  try {
    return await conTopeVivo(leerEstadoVivoSinTope(marca));
  } catch {
    return { syncCompleto: null, syncCompletoCorriendo: false, lecturaFallida: true, intento: null, ok: null, fallo: null };
  }
}

async function leerEstadoVivoSinTope(marca: MarcaViva): Promise<EstadoLeido> {
  const cfg = MARCAS_CONFIG[marca];
  const [hb, exito, corriendo] = await Promise.all([
    supabaseServer
      .from("cron_heartbeats")
      .select("cron_name, last_success_at")
      .in("cron_name", [marcaIntento(marca), marcaOk(marca), marcaFallo(marca)]),
    supabaseServer
      .from("switch_sync_log")
      .select("finished_at")
      .eq("empresa_key", cfg.empresaKey)
      .eq("sync_type", cfg.syncType)
      .eq("status", "success")
      .order("finished_at", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle(),
    supabaseServer
      .from("switch_sync_log")
      .select("sync_type")
      .eq("empresa_key", cfg.empresaKey)
      .eq("sync_type", cfg.syncType)
      .eq("status", "running")
      .gte("started_at", cutoffAtascado())
      .limit(10),
  ]);
  const filas = (hb.data ?? []) as { cron_name: string; last_success_at: string | null }[];
  const de = (n: string) => filas.find((f) => f.cron_name === n)?.last_success_at ?? null;
  const tipos = ((corriendo.data ?? []) as { sync_type: string }[]).map((f) => f.sync_type);
  return {
    syncCompleto: (exito.data as { finished_at: string | null } | null)?.finished_at ?? null,
    // 🩸 4-dic-2026: «no se pudo leer» NO es «hay un sync corriendo» (Tommy esperó
    // 116 s con la base dando 503). Solo una fila «running» de verdad.
    syncCompletoCorriendo: tipos.includes(cfg.syncType),
    lecturaFallida: !!(hb.error || exito.error || corriendo.error),
    intento: de(marcaIntento(marca)),
    ok: de(marcaOk(marca)),
    fallo: de(marcaFallo(marca)),
  };
}

export interface RespuestaVivo {
  /** «fallo» = el último intento terminó mal (4-dic-2026): la pantalla ofrece «Reintentar». */
  /** «listo» = la ruta esperó y terminó bien (4-dic-2026, `CATALOGO_VIVO_ESPERA_2026_12`). */
  estado: Decision | "apagado" | "fallo" | "listo";
  /** «Actualizado hace X». */
  lastSync: string | null;
  /** Cuánto tardó lo que se esperó, para medir en vivo. */
  ms?: number;
  /** En qué se fue ese tiempo (4-dic-2026): ms por paso y cuántos. */
  fases?: Fases;
}

/**
 * Las FASES de una actualización (4-dic-2026): ms de cada paso (`estado`,
 * `productos`, `login_panel`, `reporte`, `cerrar_panel`, `lista`, `stock`,
 * `escritura`, `logout`, `total`), cuántos (`stock_articulos`, `cambios`) y el
 * `camino`. Viajan en la respuesta de `/refrescar` y quedan en
 * `switch_sync_log` (`catalogo_vivo`, en `skip_details`).
 */
export type Fases = Record<string, number | string>;

async function medir<T>(f: Fases, paso: string, fn: () => Promise<T>): Promise<T> {
  const t = Date.now();
  try {
    return await fn();
  } finally {
    f[paso] = (Number(f[paso]) || 0) + Date.now() - t;
  }
}

/** Una fila TERMINADA por corrida. Nunca lanza: medir no puede tumbar la actualización. */
async function guardarFases(empresaKey: string, marca: MarcaViva, inicio: number, ok: boolean, f: Fases, error?: string) {
  try {
    const tipo: SyncLogType = "catalogo_vivo";
    const { error: e } = await supabaseServer.from("switch_sync_log").insert({
      empresa_key: empresaKey,
      sync_type: tipo,
      status: ok ? "success" : "error",
      started_at: new Date(inicio).toISOString(),
      finished_at: new Date().toISOString(),
      triggered_by: "manual",
      records_inserted: 0,
      records_updated: Number(f.cambios) || 0,
      records_skipped: 0,
      skip_details: [{ campo: "fases", marca, ...f }],
      error_message: error ? error.slice(0, 2000) : null,
    });
    if (e) console.error(`[catalogo-vivo ${marca}] no se guardaron las fases: ${e.message}`);
  } catch (e) {
    console.error(`[catalogo-vivo ${marca}] no se guardaron las fases: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/**
 * Lee, decide y, si toca, deja el intento anotado y devuelve la tarea que trae
 * la disponibilidad (quien llama la entrega a `waitUntil`).
 */
export async function abrirCatalogoVivo(
  marca: MarcaViva,
  opts: { soloEstado?: boolean } & OpcionesRefresco = {},
): Promise<{ respuesta: RespuestaVivo; tarea: (() => Promise<Fases>) | null }> {
  const [estado, pausa] = await Promise.all([
    leerEstadoVivo(marca),
    conTopeVivo(leerPausaSwitch()).catch(() => null),
  ]);
  const lastSync = ultimaActualizacion(estado);
  // Sin estado no se dispara nada y se dice en el acto: la pantalla ofrece «Reintentar».
  if (estado.lecturaFallida) return { respuesta: { estado: "fallo", lastSync }, tarea: null };
  const decision = decidir(estado, { pausa: !!pausa });
  if (decision !== "disparar" || opts.soloEstado) {
    // Un sondeo nunca dispara: solo dice cómo va (y si el último intento falló).
    const quieto = decision === "disparar" ? "reciente" : decision;
    const fallo = opts.soloEstado && quieto !== "en_curso" && quieto !== "pausa" && intentoFallido(estado);
    return { respuesta: { estado: fallo ? "fallo" : quieto, lastSync }, tarea: null };
  }
  // El intento se anota ANTES de entrar a Switch: es el freno de los demás.
  // ponytail: dos aperturas en el mismo instante pueden pasar las dos; la 2.ª
  // comparte el login (`loginEnVuelo`) y solo repite lecturas. Un candado en la
  // base, si algún día se ve.
  try {
    await conTopeVivo(recordCronHeartbeat(marcaIntento(marca)));
  } catch {
    // Sin la marca del intento no hay freno para los demás: no se dispara.
    return { respuesta: { estado: "fallo", lastSync }, tarea: null };
  }
  return { respuesta: { estado: "en_curso", lastSync }, tarea: () => refrescarDisponibilidad(marca, opts) };
}

/**
 * ¿La disponibilidad de esta marca sale de la lista general? (`DISPONIBILIDAD_POR_LISTA_2026_12`).
 * La lista no trae existencia: Reebok la necesitaría para `inventory` con
 * SOLO_DISPONIBILIDAD apagado, y entonces vuelve a `/stock`.
 */
export function usaListaGeneral(marca: MarcaViva): boolean {
  if (!DISPONIBILIDAD_POR_LISTA_2026_12 || !MARCAS_POR_LISTA.includes(marca)) return false;
  return marca !== "reebok" || SOLO_DISPONIBILIDAD_2026_12;
}

/**
 * ¿La disponibilidad de esta marca sale del reporte de inventario del panel?
 * (`DISPONIBILIDAD_POR_REPORTE_2026_12`). Trae disponible Y existencia
 * (`total` / `saldoTotal`), así que sirve también al `inventory` de Reebok.
 */
export function usaReporte(marca: MarcaViva): boolean {
  return DISPONIBILIDAD_POR_REPORTE_2026_12 && marca in MARCAS_POR_REPORTE;
}

type ProductoVivo = { id: string; sku: string | null; disponibilidad: number | null };
type Leido = { disponibilidad: number; existencia: number };
type Client = ReturnType<typeof createSwitchClient>;

/**
 * Por la lista general (`/apiarticulos/lista`, páginas de 50): trae el MISMO
 * `disponible` que `/stock` (medido 3-dic-2026). `barrerPaginasArticulos` lanza
 * si no vio la última página: nada se escribe a medias. Sin existencia en la
 * lista: solo se usa con SOLO_DISPONIBILIDAD (ver `usaListaGeneral`).
 */
async function leerPorLista(
  client: Client,
  empresaKey: string,
  productos: ProductoVivo[],
  f: Fases,
): Promise<{ conId: ProductoVivo[]; leidos: Leido[] }> {
  const lista = await medir(f, "lista", () =>
    barrerPaginasArticulos(
      async (pagina) => (await client.getArticulos({ porPagina: 50, paginaActual: pagina }))?.articulos ?? [],
      { empresaKey, concurrencia: PAGINAS_VIVO_A_LA_VEZ },
    ),
  );
  const disp = new Map(
    lista.map((a) => [
      String(a.codigo ?? "").trim(),
      Math.trunc(parseFloat(String(a.disponible ?? "").replace(/,/g, "")) || 0),
    ]),
  );
  const conId = productos.filter((p) => disp.has(String(p.sku ?? "").trim()));
  const leidos = conId.map((p) => {
    const d = disp.get(String(p.sku).trim())!;
    return { disponibilidad: d, existencia: d };
  });
  return { conId, leidos };
}

/**
 * Por el reporte de inventario del panel (2.000 filas por página, filtro de
 * marcas): UNA entrada al panel y 1–5 pedidos. Lo que no venga en el reporte
 * (otra marca de Switch, un artículo nuevo) se pregunta por `/stock`. El
 * reporte lanza si trae menos filas de las que dice: nada se escribe a medias.
 */
async function leerPorReporte(
  client: Client,
  empresaKey: string,
  productos: ProductoVivo[],
  marcas: readonly number[],
  f: Fases,
): Promise<{ conId: ProductoVivo[]; leidos: Leido[] }> {
  const filas = await leerReporteConSesion(empresaKey, marcas, f);
  const disp = new Map<string, Leido>();
  for (const f of filas) {
    if (f.disponible == null) continue;
    const d = Math.trunc(f.disponible);
    disp.set(f.codigo, { disponibilidad: d, existencia: f.existencia == null ? d : Math.trunc(f.existencia) });
  }
  const enReporte = productos.filter((p) => disp.has(String(p.sku ?? "").trim()));
  const resto = productos.filter((p) => !disp.has(String(p.sku ?? "").trim()));
  const leidos: Leido[] = enReporte.map((p) => disp.get(String(p.sku).trim())!);
  if (resto.length === 0) return { conId: enReporte, leidos };
  const skusResto = [...new Set(resto.map((p) => String(p.sku ?? "").trim()).filter(Boolean))];
  const extra = await leerPorStock(client, empresaKey, resto, skusResto, f);
  return { conId: [...enReporte, ...extra.conId], leidos: [...leidos, ...extra.leidos] };
}

/**
 * La sesión del panel que se reutiliza (`SESION_PANEL_VIVA_MS`), por empresa y
 * por instancia. ponytail: en memoria; otra instancia entra por su cuenta.
 */
const sesionesPanel = new Map<string, { sesion: WebSession; hasta: number }>();

/** Solo para las pruebas. */
export function olvidarSesionesPanel() {
  sesionesPanel.clear();
}

async function leerReporteConSesion(empresaKey: string, marcas: readonly number[], f: Fases) {
  const guardar = SESION_PANEL_VIVA_MS > 0;
  const guardada = guardar ? sesionesPanel.get(empresaKey) : undefined;
  if (guardada && guardada.hasta > Date.now()) {
    f.sesion_reusada = 1;
    try {
      return await medir(f, "reporte", () => fetchExistenciaInventario(guardada.sesion, { marcas, pasos: f }));
    } catch (e) {
      // Otro entró con el mismo usuario (o venció): se olvida y se entra de nuevo, UNA vez.
      sesionesPanel.delete(empresaKey);
      f.sesion_reusada = `falló: ${(e instanceof Error ? e.message : String(e)).slice(0, 120)}`;
    }
  }
  const sesion = await medir(f, "login_panel", () =>
    loginSwitchWeb(empresaKey, { pasos: f, rapido: LOGIN_PANEL_RAPIDO_2026_12 }),
  );
  try {
    const filas = await medir(f, "reporte", () => fetchExistenciaInventario(sesion, { marcas, pasos: f }));
    if (guardar) sesionesPanel.set(empresaKey, { sesion, hasta: Date.now() + SESION_PANEL_VIVA_MS });
    return filas;
  } finally {
    if (!guardar) await medir(f, "cerrar_panel", () => cerrarSesionWeb(sesion));
  }
}

/** Por artículo: un `/stock` por producto activo, de a 8. */
async function leerPorStock(
  client: Client,
  empresaKey: string,
  productos: ProductoVivo[],
  skus: string[],
  f: Fases,
): Promise<{ conId: ProductoVivo[]; leidos: Leido[] }> {
  // El `articulo_id` de Switch ya está en la base: no hace falta barrer `/lista`.
  const idPorCodigo = new Map<string, number>();
  for (let i = 0; i < skus.length; i += 200) {
    const { data, error } = await supabaseServer
      .from("switch_articulo_info")
      .select("codigo, articulo_id")
      .eq("empresa_key", empresaKey)
      .in("codigo", skus.slice(i, i + 200));
    if (error) throw new Error(`switch_articulo_info: ${error.message}`);
    for (const r of (data ?? []) as { codigo: string; articulo_id: number | null }[]) {
      if (r.articulo_id != null) idPorCodigo.set(String(r.codigo), Number(r.articulo_id));
    }
  }
  const conId = productos.filter((p) => idPorCodigo.has(String(p.sku ?? "").trim()));
  // Read-all-then-write, como el sync: si UNA llamada falla, no se escribe nada.
  f.stock_articulos = (Number(f.stock_articulos) || 0) + conId.length;
  const leidos = await medir(f, "stock", () => enParalelo(conId, CONCURRENCIA, async (p) => {
    const sd = await client.getStock(idPorCodigo.get(String(p.sku).trim())!);
    const filas = sd?.stock ?? [];
    return {
      disponibilidad: Math.trunc(filas.reduce((s, r) => s + (Number(r.disponible) || 0), 0)),
      existencia: Math.trunc(filas.reduce((s, r) => s + (Number(r.saldo) || 0), 0)),
    };
  }));
  return { conId, leidos };
}

/**
 * Trae de Switch SOLO la disponibilidad de los productos ACTIVOS de la marca y
 * escribe donde cambió. Nunca lanza.
 */
/**
 * Cómo se refresca (4-dic-2026):
 *  · `soloApi`: solo el API (lista o `/stock`), NUNCA el panel web. Lo usan las
 *    corridas de fondo: misma sesión del API, ningún login al panel.
 *  · `sinSalir`: no cierra la sesión del API — la cierra la corrida que la abrió
 *    (facturas, Pedidos), que todavía puede estar usándola.
 *  · `origen`: quién la pidió, para las fases (`apertura` si no se dice).
 */
export interface OpcionesRefresco {
  soloApi?: boolean;
  sinSalir?: boolean;
  origen?: string;
}

export async function refrescarDisponibilidad(marca: MarcaViva, opts: OpcionesRefresco = {}): Promise<Fases> {
  const cfg = MARCAS_CONFIG[marca];
  const inicio = Date.now();
  const f: Fases = { origen: opts.origen ?? "apertura" };
  let ok = false;
  let error: string | undefined;
  try {
    // Segunda mirada justo antes de entrar: si arrancó el sync completo de la
    // marca mientras tanto, él ya trae la disponibilidad.
    const ahora = await medir(f, "estado", () => leerEstadoVivo(marca));
    if (ahora.syncCompletoCorriendo && !ahora.lecturaFallida) {
      f.camino = "sync_completo_corriendo";
      ok = true;
      return f;
    }

    const db = await cfg.db();
    const productos = await medir(f, "productos", () =>
      leerTodoPaginado<{ id: string; sku: string | null; disponibilidad: number | null }>(
        `${cfg.productsTable} (catálogo vivo)`,
        (pedirCount, desde, hasta) =>
          db
            .from(cfg.productsTable)
            .select("id, sku, disponibilidad", pedirCount ? { count: "exact" } : {})
            .eq("active", true)
            .order("id", { ascending: true })
            .range(desde, hasta),
      ),
    );
    const skus = [...new Set(productos.map((p) => String(p.sku ?? "").trim()).filter(Boolean))];
    f.productos_activos = productos.length;
    if (skus.length === 0) {
      f.camino = "sin_productos";
      ok = true;
      return f;
    }

    const client = createSwitchClient(cfg.empresaKey);
    // 🩸 3-dic-2026: si la lista se corta (p. ej. 401 «TOKEN INVALIDO» porque otro
    // entró con el mismo usuario y el cliente ya agotó sus re-entradas), no se
    // escribe nada de ella y se cae a la consulta por artículo.
    const porListaOStock = () => {
      if (!usaListaGeneral(marca)) {
        f.camino = `${f.camino ? `${f.camino}→` : ""}stock`;
        return leerPorStock(client, cfg.empresaKey, productos, skus, f);
      }
      f.camino = `${f.camino ? `${f.camino}→` : ""}lista`;
      return leerPorLista(client, cfg.empresaKey, productos, f).catch((e) => {
        console.warn(`[catalogo-vivo ${marca}] lista general falló, por artículo: ${e instanceof Error ? e.message : String(e)}`);
        f.camino += "→stock";
        return leerPorStock(client, cfg.empresaKey, productos, skus, f);
      });
    };
    let leido;
    if (usaReporte(marca) && !opts.soloApi) {
      f.camino = "reporte";
      leido = await leerPorReporte(client, cfg.empresaKey, productos, MARCAS_POR_REPORTE[marca], f).catch((e) => {
        console.warn(`[catalogo-vivo ${marca}] reporte de inventario falló, camino de antes: ${e instanceof Error ? e.message : String(e)}`);
        f.error_reporte = (e instanceof Error ? e.message : String(e)).slice(0, 200);
        return porListaOStock();
      });
    } else {
      leido = await porListaOStock();
    }
    const { conId, leidos } = leido;

    let cambios = 0;
    await medir(f, "escritura", async () => {
      for (let i = 0; i < conId.length; i++) {
        const p = conId[i];
        const { disponibilidad, existencia } = leidos[i];
        if (p.disponibilidad === disponibilidad) continue;
        cambios++;
        const { error } = await db.from(cfg.productsTable).update({ disponibilidad }).eq("id", p.id);
        if (error) throw new Error(`update ${cfg.productsTable}: ${error.message}`);
        if (marca === "reebok") {
          const { error: invErr } = await db.from("inventory").upsert(
            { product_id: p.id, size: "UNICA", quantity: cantidadInventario(existencia, disponibilidad) },
            { onConflict: "product_id,size" },
          );
          if (invErr) throw new Error(`upsert inventory: ${invErr.message}`);
        }
      }
    });
    f.cambios = cambios;
    await recordCronHeartbeat(marcaOk(marca));
    invalidarCatalogoPublico(marca);
    ok = true;
    return f;
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    // La pantalla deja de decir «Actualizando…» y ofrece «Reintentar» (4-dic-2026).
    await recordCronHeartbeat(marcaFallo(marca)).catch(() => {});
    // Sin Telegram: el cron de 4 al día sigue siendo el que avisa si Switch falla.
    console.error(`[catalogo-vivo ${marca}] no se pudo traer la disponibilidad: ${error}`);
    return f;
  } finally {
    // Salir del API no le cambia nada a la pantalla: va en segundo plano si se puede.
    if (!opts.sinSalir) {
      const salir = logoutSwitchSessions([cfg.empresaKey]).catch(() => {});
      if (!entregarAWaitUntil(salir)) await medir(f, "logout", () => salir);
    }
    f.resultado = ok ? "ok" : "fallo";
    f.total = Date.now() - inicio;
    console.log(`[catalogo-vivo ${marca}] fases ${JSON.stringify(f)}`);
    await guardarFases(cfg.empresaKey, marca, inicio, ok, f, error);
  }
}

/**
 * La disponibilidad de las marcas de estas empresas, al final de una corrida que
 * YA entró a ellas (facturas, Pedidos) — `DISPONIBILIDAD_CON_LAS_CORRIDAS_2026_12`.
 * Misma decisión que al abrir (pausa, sync completo corriendo, dato < 15 min),
 * solo API y sin cerrar la sesión de quien llama. NUNCA lanza: lo que falle se
 * anota en sus fases y la corrida sigue como si nada.
 */
export async function refrescarDisponibilidadDeEmpresas(
  empresas: readonly string[],
  origen: string,
): Promise<{ marca: MarcaViva; estado: string; ms?: number }[]> {
  if (!DISPONIBILIDAD_CON_LAS_CORRIDAS_2026_12) return [];
  const salida: { marca: MarcaViva; estado: string; ms?: number }[] = [];
  for (const marca of MARCAS_VIVAS) {
    if (!empresas.includes(MARCAS_CONFIG[marca].empresaKey)) continue;
    try {
      const { respuesta, tarea } = await abrirCatalogoVivo(marca, { soloApi: true, sinSalir: true, origen });
      if (!tarea) {
        salida.push({ marca, estado: respuesta.estado });
        continue;
      }
      const f = await tarea();
      salida.push({ marca, estado: String(f.resultado ?? "ok"), ms: Number(f.total) || undefined });
    } catch (e) {
      salida.push({ marca, estado: `error: ${(e instanceof Error ? e.message : String(e)).slice(0, 120)}` });
    }
  }
  return salida;
}
