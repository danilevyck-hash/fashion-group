// ─────────────────────────────────────────────────────────────────────────────
// 🔴 LA BARRA DE SELECCIÓN DE COMPROBANTES (3-dic-2026, `COMPROBANTES_LOTE_2026_12`)
//
// Daniel: «dale aprobado sin mockup». Al marcar filas ya no sale solo el botón
// rojo de eliminar: «N seleccionados · $total» · «Descargar PDF (N)» ·
// «Enviar a Switch como pedido (N)» · «···» con «Eliminar seleccionados».
//
// 🔴 EL ENVÍO EN LOTE NO ES UN CAMINO NUEVO. Pedido por pedido, en secuencia,
// hace lo MISMO que el botón «Pedido» del detalle (`PedidoDetalleClient` ›
// `enviarASwitchCon`): si no está confirmado, el PUT de solo `status`, y
// después `POST /orders/[id]/enviar-switch` con `{auto: true, documento:
// "pedido"}`. El rol (`PEDIDO_ROLES`), el cliente obligatorio (422), el
// at-most-once, la pausa de Switch (202 «en espera») y el error que deja el
// envío en «error» con Reintentar los pone ese servidor, igual que siempre.
//
// 🔴 El botón se apaga si UNO de los marcados no se puede mandar y dice cuál:
// sin cliente de Switch elegido («Falta el cliente en TOM-129») o ya en Switch.
// El pedido «Del cliente» que nadie abrió todavía no tiene cliente de Switch:
// su detalle lo convierte y ahí alguien elige el cliente. No se convierte solo.
//
// Módulo puro salvo `enviarLote`, que recibe el `fetch` por parámetro.
// ─────────────────────────────────────────────────────────────────────────────

import { precioTexto } from "./precio";
import type { FilaComprobante } from "./fila-comprobante";

type Fila = Pick<FilaComprobante, "id_natural" | "fuente" | "numero_pedido" | "cliente" | "en_switch" | "status" | "total"> & {
  cliente_switch_id?: number | null;
};

/** Cómo se nombra la fila en los avisos: su número; sin número, el cliente. */
export function etiquetaDeFila(f: Pick<Fila, "numero_pedido" | "cliente">): string {
  return (f.numero_pedido ?? "").trim() || (f.cliente ?? "").trim() || "sin número";
}

/** Lo que impide mandar el lote, en palabras. `null` = se puede. */
export function faltaParaEnviarLote(filas: Fila[]): string | null {
  for (const f of filas) {
    const n = etiquetaDeFila(f);
    if (f.en_switch) return `${n} ya está en Switch`;
    if (f.fuente !== "orders" || !(typeof f.cliente_switch_id === "number" && f.cliente_switch_id > 0)) {
      return `Falta el cliente en ${n}`;
    }
  }
  return null;
}

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

export function textoSeleccion(n: number, total: number): string {
  return `${n} ${plural(n, "seleccionado", "seleccionados")} · $${precioTexto(total)}`;
}

export const textoDescargarPdfLote = (n: number) => `Descargar PDF (${n})`;
export const textoEnviarLote = (n: number) => `Enviar a Switch como pedido (${n})`;

/** «Enviar 3 pedidos a Switch · $32,460 · Sport Fashion» (o «· 2 clientes»). */
export function textoConfirmarEnvio(filas: Fila[]): string {
  const n = filas.length;
  const total = filas.reduce((s, f) => s + (Number(f.total) || 0), 0);
  const clientes = [...new Set(filas.map((f) => (f.cliente ?? "").trim()))];
  const quien = clientes.length === 1 ? clientes[0] : `${clientes.length} clientes`;
  return `Enviar ${n} ${plural(n, "pedido", "pedidos")} a Switch · $${precioTexto(total)} · ${quien}`;
}

export type EstadoEnvio = "enviado" | "espera" | "error";
export interface ResultadoEnvio {
  etiqueta: string;
  estado: EstadoEnvio;
}

/**
 * Lee la respuesta de `enviar-switch` con las MISMAS ramas del detalle:
 * `ok` = creado · `enEspera` (202) = pausa o choque de sesión, sale solo ·
 * `preview` = hay algo que decidir y NADA se creó (se abre el pedido) · lo demás
 * es error (el servidor ya dejó el envío en «error» con Reintentar).
 */
export function estadoDeRespuesta(ok: boolean, body: Record<string, unknown> | null): EstadoEnvio {
  if (ok && body?.ok === true) return "enviado";
  if (ok && body?.enEspera === true) return "espera";
  return "error";
}

/** «3 enviados» · «2 enviados · 1 con error (TOM-130)» · «… · 1 en espera». */
export function textoResumenEnvio(res: ResultadoEnvio[]): string {
  const env = res.filter((r) => r.estado === "enviado").length;
  const esp = res.filter((r) => r.estado === "espera");
  const err = res.filter((r) => r.estado === "error");
  const partes = [`${env} ${plural(env, "enviado", "enviados")}`];
  if (err.length) partes.push(`${err.length} con error (${err.map((r) => r.etiqueta).join(", ")})`);
  if (esp.length) partes.push(`${esp.length} en espera (${esp.map((r) => r.etiqueta).join(", ")})`);
  return partes.join(" · ");
}

/**
 * Manda los pedidos UNO POR UNO, en secuencia, por la ruta del detalle.
 * Nunca en paralelo: Switch admite una sesión por usuario y el candado
 * at-most-once del servidor se lee pedido por pedido.
 */
export async function enviarLote(
  api: string,
  filas: Fila[],
  hacerFetch: typeof fetch,
  alAvanzar?: (hechos: number) => void,
): Promise<ResultadoEnvio[]> {
  const out: ResultadoEnvio[] = [];
  for (const f of filas) {
    const etiqueta = etiquetaDeFila(f);
    let estado: EstadoEnvio = "error";
    try {
      let confirmado = f.status === "confirmado";
      if (!confirmado) {
        const r = await hacerFetch(`${api}/orders/${f.id_natural}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "confirmado" }),
        });
        confirmado = r.ok;
      }
      if (confirmado) {
        const res = await hacerFetch(`${api}/orders/${f.id_natural}/enviar-switch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ auto: true, documento: "pedido" }),
        });
        const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
        estado = estadoDeRespuesta(res.ok, body);
      }
    } catch {
      // Se perdió la respuesta: el servidor pudo haberlo creado. La lista se
      // recarga al terminar y dice el estado real; aquí se cuenta como error.
      estado = "error";
    }
    out.push({ etiqueta, estado });
    alAvanzar?.(out.length);
  }
  return out;
}
