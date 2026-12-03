"use client";

// ─────────────────────────────────────────────────────────────────────────────
// «REPORTAR UN PROBLEMA» — la ventana y el botón de la computadora (3-dic-2026,
// Daniel aprobó el mockup: «a»; `REPORTAR_PROBLEMA_2026_12`).
//
// Primero se toma la captura de la pantalla y después se abre la ventana (no
// sale en la foto; el botón ni cambia de rótulo —solo late— para no correr nada
// y se oculta en la foto). Se pide la «Descripción del problema» y «Enviar reporte» la manda a
// `/api/reportar-problema`, que pone quién desde la SESIÓN. Si la captura no
// sale, se envía igual sin foto y se dice.
// En el celular la abre la primera opción del menú de la cuenta
// (`AvatarDelUsuario`), que cierra su hoja antes para que no salga en la foto.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { MessageSquareWarning } from "lucide-react";
import { Modal } from "@/components/ui";
import { ToastProviderSiFalta, useToastOpcional } from "@/components/ToastSystem";
import { capturarPantalla } from "@/lib/reportar-problema/captura";
import { AVISO_TEXTO_VACIO, MAX_TEXTO, moduloDeRuta } from "@/lib/reportar-problema/reportar-problema";
import { REPORTAR_PROBLEMA_2026_12 } from "@/lib/ui/reportar-problema-2026-12";

export const ROTULO_REPORTAR = "Reportar un problema";

/**
 * Abrir la ventana: PRIMERO la captura y DESPUÉS la ventana. Al abrir, la
 * ventana fija el `body` para que no se deslice detrás, y eso movería la foto.
 * `esperaMs`: en el celular, lo que tarda en bajar la hoja de la cuenta.
 */
export function useReportarProblema() {
  const [abierta, setAbierta] = useState(false);
  const [tomando, setTomando] = useState(false);
  const [foto, setFoto] = useState<Blob | null>(null);
  const abrir = useCallback(async (esperaMs = 0) => {
    setTomando(true);
    if (esperaMs) await new Promise((ok) => setTimeout(ok, esperaMs));
    setFoto(await capturarPantalla());
    setTomando(false);
    setAbierta(true);
  }, []);
  const cerrar = useCallback(() => { setAbierta(false); setFoto(null); }, []);
  return { abrir, tomando, ventana: <ToastProviderSiFalta><VentanaReportarProblema abierta={abierta} foto={foto} onCerrar={cerrar} /></ToastProviderSiFalta> };
}

export function VentanaReportarProblema({ abierta, foto, onCerrar }: { abierta: boolean; foto: Blob | null; onCerrar: () => void }) {
  const pathname = usePathname() || "/";
  const toast = useToastOpcional();
  const [texto, setTexto] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const url = useMemo(() => (foto ? URL.createObjectURL(foto) : null), [foto]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  function cerrar() {
    setTexto(""); setError(""); setEnviando(false);
    onCerrar();
  }

  async function enviar() {
    if (!texto.trim()) { setError(AVISO_TEXTO_VACIO); return; }
    setEnviando(true); setError("");
    const form = new FormData();
    form.append("texto", texto.trim());
    form.append("ruta", `${window.location.pathname}${window.location.search}`);
    form.append("pantalla", `${window.innerWidth}x${window.innerHeight}`);
    if (foto) form.append("foto", foto, "captura.jpg");
    try {
      const res = await fetch("/api/reportar-problema", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error || "No se pudo enviar el reporte. Intenta de nuevo en unos segundos."); setEnviando(false); return; }
      toast(data.telegram ? "Reporte enviado" : "Reporte guardado, pero no llegó el aviso por Telegram", data.telegram ? "success" : "error");
      cerrar();
    } catch {
      setError("Sin conexión. Verifica tu internet e intenta de nuevo.");
      setEnviando(false);
    }
  }

  return (
    <Modal open={abierta} onClose={cerrar} title={ROTULO_REPORTAR}
      pie={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={cerrar} disabled={enviando}
            className="min-h-[44px] rounded-md border border-gray-300 px-4 text-sm text-gray-700 transition hover:bg-gray-50">
            Cancelar
          </button>
          <button type="button" onClick={enviar} disabled={enviando}
            className="min-h-[44px] rounded-md bg-black px-4 text-sm font-medium text-white transition active:scale-[0.97] disabled:opacity-50">
            {enviando ? "Enviando…" : "Enviar reporte"}
          </button>
        </div>
      }
    >
      <div className="space-y-3" data-reportar-problema>
        <div className="relative overflow-hidden rounded-md border border-gray-200 bg-gray-50">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="Captura de esta pantalla" className="block max-h-48 w-full object-contain" />
          ) : (
            <div className="flex h-28 items-center justify-center px-4 text-center text-sm text-gray-500">
              No se pudo tomar la captura. El reporte se envía sin foto.
            </div>
          )}
          {url && (
            <span className="absolute bottom-2 right-2 rounded-full bg-gray-800/80 px-2 py-0.5 text-xs text-white">Captura de esta pantalla</span>
          )}
        </div>
        <p className="text-xs text-gray-500">{moduloDeRuta(pathname)} · se envía con tu nombre y el enlace</p>
        <label className="block">
          <span className="mb-1 block text-sm text-gray-700">Descripción del problema</span>
          <textarea value={texto} onChange={(e) => { setTexto(e.target.value); setError(""); }} maxLength={MAX_TEXTO} rows={3}
            disabled={enviando}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-base focus:border-black focus:outline-none sm:text-sm" />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </Modal>
  );
}

/** El botón del encabezado de la computadora, entre ⌘K y «?». */
export function BotonReportarProblema({ className = "flex" }: { className?: string }) {
  const { abrir, tomando, ventana } = useReportarProblema();
  if (!REPORTAR_PROBLEMA_2026_12) return null;
  return (
    <>
      <button type="button" onClick={() => void abrir()} disabled={tomando} data-boton-reportar
        className={`${className} min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-medium text-gray-700 transition hover:bg-gray-100 active:scale-[0.97] ${tomando ? "animate-pulse" : ""}`}>
        <MessageSquareWarning size={15} strokeWidth={1.75} aria-hidden="true" />
        {ROTULO_REPORTAR}
      </button>
      {ventana}
    </>
  );
}
