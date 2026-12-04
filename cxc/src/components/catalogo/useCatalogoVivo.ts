"use client";

// El catálogo vivo, del lado de la pantalla (3-dic-2026, `CATALOGO_VIVO_2026_12`).
// Al abrir avisa al servidor (que decide si trae la disponibilidad de Switch) y,
// si quedó trayéndola, pregunta cómo va. Cuando cambia la hora, llama
// `recargar` — la pantalla vuelve a leer los productos sin recargar la página y
// sin tocar el carrito. Devuelve la hora para «Actualizado hace X».
//
// 4-dic-2026 (`CATALOGO_VIVO_SE_NOTA_2026_12`, Daniel: «a»): también devuelve
// el estado — «actualizando» mientras corre (la línea dice «Actualizando…» con
// una barra fina; nada se bloquea) y «fallo» si el servidor lo dice o si pasa
// `TOPE_CATALOGO_VIVO_MS`; `reintentar` vuelve a preguntar.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CATALOGO_VIVO_2026_12,
  CATALOGO_VIVO_SE_NOTA_2026_12,
  SONDEO_CATALOGO_VIVO_MS,
  TOPE_CATALOGO_VIVO_MS,
} from "@/lib/ui/disponibilidad-2026-12";

const CADA_MS_ANTES = 10_000;
const TOPE_MS_ANTES = 5 * 60_000;

interface Respuesta { estado: string; lastSync: string | null }

export type EstadoVivo = "actualizando" | "fallo" | null;

export interface CatalogoVivo {
  lastSync: string | null;
  estado: EstadoVivo;
  reintentar: () => void;
}

export function useCatalogoVivo(api: string, recargar: () => void): CatalogoVivo {
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [estado, setEstado] = useState<EstadoVivo>(null);
  const [vuelta, setVuelta] = useState(0);
  const recargarRef = useRef(recargar);
  recargarRef.current = recargar;
  const seNota = CATALOGO_VIVO_SE_NOTA_2026_12;

  useEffect(() => {
    if (!CATALOGO_VIVO_2026_12) return;
    let vivo = true;
    const marcar = (e: EstadoVivo) => { if (vivo && seNota) setEstado(e); };
    const preguntar = async (qs = ""): Promise<Respuesta | null> => {
      try {
        const r = await fetch(`${api}/public/refrescar${qs}`, { method: "POST", cache: "no-store" });
        return r.ok ? ((await r.json()) as Respuesta) : null;
      } catch {
        return null;
      }
    };
    (async () => {
      // 4-dic-2026: la ruta ESPERA a que termine (hasta 60 s); si tarda más de
      // un instante, ya se dice «Actualizando…».
      const aviso = setTimeout(() => marcar("actualizando"), 300);
      const inicio = await preguntar();
      clearTimeout(aviso);
      if (!vivo) return;
      if (!inicio) { marcar(vuelta > 0 ? "fallo" : null); return; }
      setLastSync(inicio.lastSync);
      if (inicio.estado === "listo") {
        recargarRef.current();
        marcar(null);
        return;
      }
      if (inicio.estado === "fallo") { marcar("fallo"); return; }
      if (inicio.estado !== "en_curso") { marcar(null); return; }
      marcar("actualizando");
      const cada = seNota ? SONDEO_CATALOGO_VIVO_MS : CADA_MS_ANTES;
      const tope = Date.now() + (seNota ? TOPE_CATALOGO_VIVO_MS : TOPE_MS_ANTES);
      while (vivo && Date.now() < tope) {
        await new Promise((r) => setTimeout(r, cada));
        if (!vivo) return;
        const e = await preguntar(`?solo=estado&desde=${encodeURIComponent(inicio.lastSync ?? "")}`);
        if (!vivo) return;
        if (!e) continue;
        if (e.lastSync && e.lastSync !== inicio.lastSync) {
          setLastSync(e.lastSync);
          recargarRef.current();
          marcar(null);
          return;
        }
        if (e.estado === "fallo") { marcar("fallo"); return; }
        if (e.estado !== "en_curso") { marcar(null); return; }
      }
      // Pasó el tope: nunca «Actualizando…» para siempre.
      marcar("fallo");
    })();
    return () => { vivo = false; };
  }, [api, vuelta, seNota]);

  const reintentar = useCallback(() => setVuelta((v) => v + 1), []);
  return { lastSync, estado, reintentar };
}
