"use client";

// El número y la visibilidad de «Muestras» (lo decide el SERVIDOR con 403). Vive
// aparte de `MuestrasView` para que la pantalla se cargue solo al abrir la
// pestaña (`DESPACHOS_RAPIDO_2026_12`): el número de la pestaña sí se lee al entrar.

import { useCallback, useEffect, useState } from "react";
import { MUESTRAS_2026_11, esPorMandar, type PedidoDeMuestras } from "@/lib/guias/muestras";

type Pedido = PedidoDeMuestras;

/** Lo que el vendedor tiene por mandar; `null` = esta persona no manda muestras. */
export function useMuestrasPorMandar(activo: boolean) {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [error, setError] = useState(false);
  /** Lo dice el SERVIDOR: quien solo mira (Angel) no envía. */
  const [soloLectura, setSoloLectura] = useState(false);
  const recargar = useCallback(async () => {
    if (!MUESTRAS_2026_11 || !activo) return;
    try {
      const r = await fetch("/api/guias/muestras", { cache: "no-store" });
      if (r.status === 403 || r.status === 404) return setPedidos(null);
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as { pedidos: Pedido[]; soloLectura?: boolean };
      setPedidos(d.pedidos ?? []);
      setSoloLectura(d.soloLectura === true);
      setError(false);
    } catch {
      setError(true);
    }
  }, [activo]);
  useEffect(() => { void recargar(); }, [recargar]);
  const total = (pedidos ?? []).reduce((s, p) => s + p.muestras.filter((m) => esPorMandar(m.estado)).length, 0);
  return { pedidos, setPedidos, error, recargar, total, soloLectura, visible: pedidos !== null };
}

