"use client";

/**
 * Despachos › Etiquetas: con envíos sin guía marcados, el botón según las guías
 * abiertas (30-nov-2026, `AGREGAR_ETIQUETAS_A_GUIA_2026_11`): una → «Agregar a
 * GT-n»; varias → elegir; ninguna → «Crear guía». El servidor decide roles,
 * Completada (400) y cambios en el medio (409).
 */
import { useEffect, useState } from "react";
import { rotuloGuia } from "@/lib/guias/etiquetas";
import { fmtDate } from "@/lib/format";
import { accionConMarcados, guiasAbiertas, type GuiaAbierta } from "@/lib/ui/agregar-a-guia-2026-11";

interface Props {
  /** Las etiquetas (filas) de los envíos marcados. */
  ids: number[];
  envios: number;
  onListo: (mensaje: string) => void;
  onError: (mensaje: string) => void;
  onLimpiar: () => void;
}

const BOTON = "rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition active:scale-[0.97] disabled:opacity-40";

export default function AgregarAGuia({ ids, envios, onListo, onError, onLimpiar }: Props) {
  const [abiertas, setAbiertas] = useState<GuiaAbierta[] | null>(null);
  const [eligiendo, setEligiendo] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vivo = true;
    fetch("/api/guias", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((g) => { if (vivo) setAbiertas(Array.isArray(g) ? guiasAbiertas(g) : []); })
      .catch(() => { if (vivo) setAbiertas([]); });
    return () => { vivo = false; };
  }, []);

  async function agregar(g: GuiaAbierta) {
    setEnviando(true);
    try {
      const r = await fetch(`/api/guias/${g.id}/etiquetas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const d = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) { onError(d.error || "No se pudo agregar a la guía"); return; }
      onListo(`${envios === 1 ? "Envío agregado" : `${envios} envíos agregados`} a ${rotuloGuia(g.numero)}`);
    } finally {
      setEnviando(false);
      setEligiendo(false);
    }
  }

  const accion = abiertas ? accionConMarcados(abiertas) : null;
  return (
    <div data-testid="agregar-a-guia" className="mb-4 rounded-lg border border-gray-200 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="mr-auto text-sm font-medium">
          {envios === 1 ? "1 envío marcado" : `${envios} envíos marcados`}
        </span>
        <button type="button" onClick={onLimpiar} className="text-sm text-gray-500 hover:text-gray-900">Desmarcar</button>
        {accion?.tipo === "crear" && <a href="/despachos/nueva" className={BOTON}>Crear guía</a>}
        {accion?.tipo === "agregar" && (
          <button type="button" disabled={enviando} onClick={() => agregar(accion.guia)} className={BOTON}>
            Agregar a {rotuloGuia(accion.guia.numero)}
          </button>
        )}
        {accion?.tipo === "elegir" && (
          <button type="button" disabled={enviando} onClick={() => setEligiendo((e) => !e)} className={BOTON}>
            Agregar a una guía
          </button>
        )}
      </div>
      {eligiendo && abiertas && (
        <ul data-testid="elegir-guia" className="mt-3 divide-y divide-gray-100 border-t border-gray-100">
          {abiertas.map((g) => (
            <li key={g.id}>
              <button
                type="button"
                disabled={enviando}
                onClick={() => agregar(g)}
                className="flex w-full min-h-[44px] items-center gap-3 px-1 py-2 text-left text-sm hover:bg-gray-50"
              >
                <span className="shrink-0 font-medium tabular-nums">{rotuloGuia(g.numero)}</span>
                {g.fecha && <span className="shrink-0 text-gray-500">{fmtDate(g.fecha)}</span>}
                <span className="min-w-0 truncate text-gray-700">{g.quien}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
