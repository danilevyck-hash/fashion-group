"use client";

// El catálogo vivo, del lado de la pantalla (3-dic-2026, `CATALOGO_VIVO_2026_12`).
// Al abrir avisa al servidor (que decide si trae la disponibilidad de Switch) y,
// si quedó trayéndola, pregunta cada 10 s cómo va. Cuando cambia la hora, llama
// `recargar` — la pantalla vuelve a leer los productos sin recargar la página y
// sin tocar el carrito. Devuelve la hora para «Actualizado hace X».

import { useEffect, useRef, useState } from "react";
import { CATALOGO_VIVO_2026_12 } from "@/lib/ui/disponibilidad-2026-12";

const CADA_MS = 10_000;
const MAX_SONDEOS = 30; // 5 min

interface Respuesta { estado: string; lastSync: string | null }

export function useCatalogoVivo(api: string, recargar: () => void): string | null {
  const [lastSync, setLastSync] = useState<string | null>(null);
  const recargarRef = useRef(recargar);
  recargarRef.current = recargar;

  useEffect(() => {
    if (!CATALOGO_VIVO_2026_12) return;
    let vivo = true;
    const preguntar = async (qs = ""): Promise<Respuesta | null> => {
      try {
        const r = await fetch(`${api}/public/refrescar${qs}`, { method: "POST", cache: "no-store" });
        return r.ok ? ((await r.json()) as Respuesta) : null;
      } catch {
        return null;
      }
    };
    (async () => {
      const inicio = await preguntar();
      if (!vivo || !inicio) return;
      setLastSync(inicio.lastSync);
      if (inicio.estado !== "en_curso") return;
      for (let i = 0; i < MAX_SONDEOS && vivo; i++) {
        await new Promise((r) => setTimeout(r, CADA_MS));
        if (!vivo) return;
        const e = await preguntar(`?solo=estado&desde=${encodeURIComponent(inicio.lastSync ?? "")}`);
        if (!vivo || !e) continue;
        if (e.lastSync && e.lastSync !== inicio.lastSync) {
          setLastSync(e.lastSync);
          recargarRef.current();
          return;
        }
        if (e.estado !== "en_curso") return;
      }
    })();
    return () => { vivo = false; };
  }, [api]);

  return lastSync;
}
