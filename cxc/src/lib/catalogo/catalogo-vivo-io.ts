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
import { invalidarCatalogoPublico } from "@/lib/catalogo/cache";
import { barrerPaginasArticulos, cantidadInventario } from "@/lib/switch-api/sync-catalogo";
import { cerrarSesionWeb, fetchExistenciaInventario, loginSwitchWeb } from "@/lib/switch-api/web-client";
import {
  DISPONIBILIDAD_POR_LISTA_2026_12,
  DISPONIBILIDAD_POR_REPORTE_2026_12,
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
  ultimaActualizacion,
  type Decision,
  type EstadoLeido,
  type MarcaViva,
} from "./catalogo-vivo";

/** Las mismas 8 llamadas a la vez que el sync completo (`STOCK_CONCURRENCIA`). */
const CONCURRENCIA = 8;

export async function leerEstadoVivo(marca: MarcaViva): Promise<EstadoLeido> {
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
    // Si no se pudo leer, se trata como en curso: ante la duda, no se duplica.
    syncCompletoCorriendo: !!corriendo.error || tipos.includes(cfg.syncType),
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
}

/**
 * Lee, decide y, si toca, deja el intento anotado y devuelve la tarea que trae
 * la disponibilidad (quien llama la entrega a `waitUntil`).
 */
export async function abrirCatalogoVivo(
  marca: MarcaViva,
  opts: { soloEstado?: boolean } = {},
): Promise<{ respuesta: RespuestaVivo; tarea: (() => Promise<void>) | null }> {
  const [estado, pausa] = await Promise.all([leerEstadoVivo(marca), leerPausaSwitch().catch(() => null)]);
  const lastSync = ultimaActualizacion(estado);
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
  await recordCronHeartbeat(marcaIntento(marca));
  return { respuesta: { estado: "en_curso", lastSync }, tarea: () => refrescarDisponibilidad(marca) };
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
): Promise<{ conId: ProductoVivo[]; leidos: Leido[] }> {
  const lista = await barrerPaginasArticulos(
    async (pagina) => (await client.getArticulos({ porPagina: 50, paginaActual: pagina }))?.articulos ?? [],
    { empresaKey, concurrencia: PAGINAS_VIVO_A_LA_VEZ },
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
): Promise<{ conId: ProductoVivo[]; leidos: Leido[] }> {
  const sesion = await loginSwitchWeb(empresaKey);
  let filas;
  try {
    filas = await fetchExistenciaInventario(sesion, { marcas });
  } finally {
    await cerrarSesionWeb(sesion);
  }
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
  const extra = await leerPorStock(client, empresaKey, resto, skusResto);
  return { conId: [...enReporte, ...extra.conId], leidos: [...leidos, ...extra.leidos] };
}

/** Por artículo: un `/stock` por producto activo, de a 8. */
async function leerPorStock(
  client: Client,
  empresaKey: string,
  productos: ProductoVivo[],
  skus: string[],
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
  const leidos = await enParalelo(conId, CONCURRENCIA, async (p) => {
    const sd = await client.getStock(idPorCodigo.get(String(p.sku).trim())!);
    const filas = sd?.stock ?? [];
    return {
      disponibilidad: Math.trunc(filas.reduce((s, r) => s + (Number(r.disponible) || 0), 0)),
      existencia: Math.trunc(filas.reduce((s, r) => s + (Number(r.saldo) || 0), 0)),
    };
  });
  return { conId, leidos };
}

/**
 * Trae de Switch SOLO la disponibilidad de los productos ACTIVOS de la marca y
 * escribe donde cambió. Nunca lanza.
 */
export async function refrescarDisponibilidad(marca: MarcaViva): Promise<void> {
  const cfg = MARCAS_CONFIG[marca];
  try {
    // Segunda mirada justo antes de entrar: si arrancó el sync completo de la
    // marca mientras tanto, él ya trae la disponibilidad.
    const ahora = await leerEstadoVivo(marca);
    if (ahora.syncCompletoCorriendo) return;

    const db = await cfg.db();
    const productos = await leerTodoPaginado<{ id: string; sku: string | null; disponibilidad: number | null }>(
      `${cfg.productsTable} (catálogo vivo)`,
      (pedirCount, desde, hasta) =>
        db
          .from(cfg.productsTable)
          .select("id, sku, disponibilidad", pedirCount ? { count: "exact" } : {})
          .eq("active", true)
          .order("id", { ascending: true })
          .range(desde, hasta),
    );
    const skus = [...new Set(productos.map((p) => String(p.sku ?? "").trim()).filter(Boolean))];
    if (skus.length === 0) return;

    const client = createSwitchClient(cfg.empresaKey);
    // 🩸 3-dic-2026: si la lista se corta (p. ej. 401 «TOKEN INVALIDO» porque otro
    // entró con el mismo usuario y el cliente ya agotó sus re-entradas), no se
    // escribe nada de ella y se cae a la consulta por artículo.
    const { conId, leidos } = usaReporte(marca)
      ? await leerPorReporte(client, cfg.empresaKey, productos, MARCAS_POR_REPORTE[marca]).catch((e) => {
          console.warn(`[catalogo-vivo ${marca}] reporte de inventario falló, camino de antes: ${e instanceof Error ? e.message : String(e)}`);
          return usaListaGeneral(marca)
            ? leerPorLista(client, cfg.empresaKey, productos)
            : leerPorStock(client, cfg.empresaKey, productos, skus);
        })
      : usaListaGeneral(marca)
      ? await leerPorLista(client, cfg.empresaKey, productos).catch((e) => {
          console.warn(`[catalogo-vivo ${marca}] lista general falló, por artículo: ${e instanceof Error ? e.message : String(e)}`);
          return leerPorStock(client, cfg.empresaKey, productos, skus);
        })
      : await leerPorStock(client, cfg.empresaKey, productos, skus);

    for (let i = 0; i < conId.length; i++) {
      const p = conId[i];
      const { disponibilidad, existencia } = leidos[i];
      if (p.disponibilidad === disponibilidad) continue;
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
    await recordCronHeartbeat(marcaOk(marca));
    invalidarCatalogoPublico(marca);
  } catch (e) {
    // La pantalla deja de decir «Actualizando…» y ofrece «Reintentar» (4-dic-2026).
    await recordCronHeartbeat(marcaFallo(marca)).catch(() => {});
    // Sin Telegram: el cron de 4 al día sigue siendo el que avisa si Switch falla.
    console.error(`[catalogo-vivo ${marca}] no se pudo traer la disponibilidad: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    await logoutSwitchSessions([cfg.empresaKey]).catch(() => {});
  }
}
