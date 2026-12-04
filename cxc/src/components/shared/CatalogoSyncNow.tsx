"use client";

// ─────────────────────────────────────────────────────────────────────────────
// <CatalogoSyncNow /> — la línea de frescura (`LineaDeFrescura`, 4-oct-2026:
// «Actualizado hace 3 h · Actualizar») para la vista de
// CATÁLOGO DE VENDEDORES (Reebok /catalogo/reebok/productos y Joybees
// /catalogo/joybees). Al tocarlo dispara POST /api/admin/sync-now con
// {modulo: catalogo-reebok | catalogo-joybees} y al terminar refresca los
// productos de la vista (onSuccess) y el "hace X min" (sync-status).
//
// Gate por SESIÓN REAL, en dos capas (el catálogo PÚBLICO jamás lo ve):
//   1) sessionStorage cxc_role ∈ admin|secretaria|vendedor, leído tras montar
//      (nunca en el primer render — SSR). Un visitante del catálogo público no
//      tiene rol → null.
//   2) el fetch inicial a /api/catalogo/<marca>/sync-status valida la cookie
//      HMAC en el server (requireRole admin+secretaria+vendedor): 401/403 →
//      el botón se oculta. sessionStorage manipulado no alcanza.
// Además este componente NO se importa desde /catalogo-publico ni /pedido-*.
//
// 409 del candado: "running" (sync corriendo YA) NO se muestra — el botón se
// engancha al sync en curso (syncConEnganche, ver syncNowClient.ts) y refresca
// al terminar. Sin freno de 10 min: el toque siempre lee de Switch (26-nov-2026).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useRef, useState } from "react";
import { CajaAviso, CLASE_AVISO_EN_PILA, EnLaPilaDeAvisos } from "@/components/CajaAviso";
import LineaDeFrescura from "./LineaDeFrescura";
import { syncConEnganche } from "./syncNowClient";
import { puedePedir, usuarioDelNavegador } from "@/lib/catalogo/roles";

const ROLES_PERMITIDOS = ["admin", "secretaria", "vendedor"];

interface CatalogoSyncNowProps {
  catalogo: "reebok" | "joybees" | "tommy" | "calvin";
  /** Reload de los productos de la vista tras un sync exitoso. */
  onSuccess?: () => void | Promise<void>;
  className?: string;
  /** Omitida = celular hasta `md` y computadora desde `md`. */
  forma?: "celular" | "computadora";
  /** La hora del catálogo vivo (3-dic-2026): se muestra la más nueva de las dos. */
  vivo?: string | null;
  /** El estado del catálogo vivo (4-dic-2026): «Actualizando…» con barra fina o la falla. */
  vivoEstado?: "actualizando" | "fallo" | null;
}

const MODULO_POR_CATALOGO = {
  reebok: "catalogo-reebok",
  joybees: "catalogo-joybees",
  tommy: "catalogo-tommy",
  calvin: "catalogo-calvin",
} as const;

export default function CatalogoSyncNow({ catalogo, onSuccess, className, forma, vivo, vivoEstado }: CatalogoSyncNowProps) {
  const modulo = MODULO_POR_CATALOGO[catalogo];
  const [visible, setVisible] = useState(false);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  /** La última actualización falló: la línea lo dice hasta el próximo intento (3-dic-2026). */
  const [fallo, setFallo] = useState(false);
  /** Tras tocar «Actualizar», manda ese resultado y no el del catálogo vivo. */
  const [tocado, setTocado] = useState(false);
  const [toast, setToast] = useState<{ msg: string; error: boolean } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchStatus = useCallback(async (): Promise<void> => {
    try {
      const res = await fetch(`/api/catalogo/${catalogo}/sync-status`, { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        // Sin sesión válida en el server → el botón no existe para este usuario.
        setVisible(false);
        return;
      }
      if (!res.ok) return;
      const json = (await res.json()) as { lastSync?: string | null };
      setLastSync(json?.lastSync ?? null);
    } catch {
      /* red caída — se queda el último valor */
    }
  }, [catalogo]);

  // Capa 1 del gate: rol en sessionStorage tras montar (browser-only, jamás en
  // useState inicial — SSR). Solo si pasa, se consulta el sync-status (capa 2).
  useEffect(() => {
    const role = sessionStorage.getItem("cxc_role") || "";
    if (!ROLES_PERMITIDOS.includes(role) && !puedePedir({ role, userName: usuarioDelNavegador() })) return;
    setVisible(true);
    void fetchStatus();
  }, [fetchStatus]);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  if (!visible) return null;

  const showToast = (msg: string, error: boolean) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ msg, error });
    // UX del repo: éxitos 3s, errores 8s.
    toastTimer.current = setTimeout(() => setToast(null), error ? 8000 : 3000);
  };

  const disparar = async () => {
    if (running) return;
    setRunning(true);
    setFallo(false);
    setTocado(true);
    try {
      // syncConEnganche absorbe el 409 running (sync corriendo YA): el botón
      // queda en "Actualizando…" y se resuelve solo cuando el sync terminó.
      // 🩸 3-dic-2026: nunca gira para siempre — pasado el tope, cuenta como falla.
      const r = await conTope(syncConEnganche({ modulo }), TOPE_ACTUALIZAR_MS);
      if (r.tipo === "ok") {
        showToast(r.resumen ? `Catálogo actualizado. ${r.resumen}` : "Catálogo actualizado", false);
        await fetchStatus();
        await onSuccess?.();
      } else {
        // Sin el texto técnico de Switch: la línea dice «No se pudo actualizar · Reintentar».
        setFallo(true);
      }
    } catch {
      setFallo(true);
    } finally {
      setRunning(false);
    }
  };

  return (
    <>
      <LineaDeFrescura
        forma={forma}
        className={className}
        actualizado={masNueva(lastSync, vivo ?? null)}
        onActualizar={disparar}
        actualizando={running}
        fallo={!running && (fallo || (!tocado && vivoEstado === "fallo"))}
        cargando={!running && !tocado && vivoEstado === "actualizando"}
        // Reebok es el sync más pesado (~3 min): se dice mientras corre.
        ocupado={catalogo === "reebok" ? "Actualizando… (~3 min)" : undefined}
      />

      {toast && (
        <EnLaPilaDeAvisos>
          <CajaAviso
            message={toast.msg}
            type={toast.error ? "error" : "success"}
            onDismiss={() => setToast(null)}
            className={CLASE_AVISO_EN_PILA}
          />
        </EnLaPilaDeAvisos>
      )}
    </>
  );
}

/** Más que el tope del enganche (12 min) y que una corrida de Tommy: si pasa, no va a contestar. */
export const TOPE_ACTUALIZAR_MS = 14 * 60_000;

/** La promesa, o una falla si pasa el tope. */
export function conTope<T>(p: Promise<T>, ms: number): Promise<T | { tipo: "error"; mensaje: string }> {
  return Promise.race([
    p,
    new Promise<{ tipo: "error"; mensaje: string }>((r) => setTimeout(() => r({ tipo: "error", mensaje: "tope" }), ms)),
  ]);
}

/** La más nueva de dos horas ISO (cualquiera puede faltar). */
function masNueva(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(b) > Date.parse(a) ? b : a;
}
