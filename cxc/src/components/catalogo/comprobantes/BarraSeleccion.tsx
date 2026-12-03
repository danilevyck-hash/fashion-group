"use client";

// 🔴 La barra de selección de Comprobantes (3-dic-2026, `COMPROBANTES_LOTE_2026_12`).
// Las reglas viven en `lib/catalogo/lote-comprobantes.ts`; aquí solo se dibuja.
// «Eliminar seleccionados» dejó de ser la acción principal: va al «···» y abre
// la MISMA ventana de borrado de antes.

import { useState } from "react";
import { ConfirmModal } from "@/components/ui";
import OverflowMenu from "@/components/ui/OverflowMenu";
import { aparatoDeQuienMira } from "@/lib/aparato";
import { descargarArchivo, verPdf } from "@/lib/compartir-archivo";
import { hoyPanama } from "@/lib/fecha-panama";
import { nombreArchivoPapel } from "@/lib/catalogo/papel-de-la-fila";
import { opcionesDelPapel, type PedidoConItems } from "@/lib/catalogo/opciones-papel";
import { textoEliminarSeleccionados } from "@/lib/catalogo/cuantas-comprobantes";
import {
  enviarLote,
  faltaParaEnviarLote,
  textoConfirmarEnvio,
  textoDescargarPdfLote,
  textoEnviarLote,
  textoResumenEnvio,
  textoSeleccion,
} from "@/lib/catalogo/lote-comprobantes";
import type { FilaComprobante } from "@/lib/catalogo/fila-comprobante";
import type { MarcaTheme } from "@/lib/catalogo/marcas-ui";

export default function BarraSeleccion({
  theme,
  filas,
  puedeEditar,
  onEliminar,
  onTerminado,
  showToast,
}: {
  theme: MarcaTheme;
  filas: FilaComprobante[];
  puedeEditar: boolean;
  onEliminar: () => void;
  /** Limpia la selección y recarga la lista. */
  onTerminado: () => Promise<void>;
  showToast: (msg: string, tono?: "error" | "success") => void;
}) {
  const [armando, setArmando] = useState(false);
  const [pdfListo, setPdfListo] = useState<{ clave: string; archivo: File } | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState<number | null>(null);

  const total = filas.reduce((s, f) => s + (Number(f.total) || 0), 0);
  // El PDF existe solo para los pedidos internos (igual que «Ver PDF» de la fila).
  const conPdf = filas.filter((f) => f.fuente === "orders");
  const clave = conPdf.map((f) => f.id_natural).join(",");
  const listo = pdfListo?.clave === clave ? pdfListo.archivo : null;
  const falta = faltaParaEnviarLote(filas);

  async function descargarPdf() {
    // Con el dedo, el segundo toque abre la hoja de compartir con el archivo YA
    // armado: un `await` de red en el medio haría que iOS bloquee la hoja.
    if (listo) { void verPdf(listo); return; }
    if (armando || conPdf.length === 0) return;
    setArmando(true);
    try {
      const lista = [];
      for (const f of conPdf) {
        const r = await fetch(`${theme.api}/orders/${f.id_natural}`);
        if (!r.ok) throw new Error("lectura");
        lista.push(opcionesDelPapel(theme, f, (await r.json()) as PedidoConItems));
      }
      const hoy = hoyPanama();
      const nombre = conPdf.length === 1 ? nombreArchivoPapel(conPdf[0], hoy) : `Comprobantes-${conPdf.length}-${hoy}.pdf`;
      const { pdfDeVariosPedidos } = await import("@/lib/catalogo/order-pdf-client");
      const archivo = await pdfDeVariosPedidos(lista, nombre);
      if (aparatoDeQuienMira() === "celular") {
        setPdfListo({ clave, archivo });
        showToast("PDF listo — toca «Compartir PDF»", "success");
      } else {
        descargarArchivo(archivo);
        showToast("PDF listo — revisa tu carpeta de descargas", "success");
      }
    } catch {
      showToast("No se pudo armar el PDF. Intenta de nuevo.", "error");
    } finally {
      setArmando(false);
    }
  }

  async function enviar() {
    if (enviando !== null || falta) return;
    setEnviando(0);
    const res = await enviarLote(theme.api, filas, fetch, setEnviando);
    setEnviando(null);
    setConfirmar(false);
    showToast(textoResumenEnvio(res), res.some((r) => r.estado === "error") ? "error" : "success");
    await onTerminado();
  }

  const n = filas.length;
  return (
    <div data-barra-seleccion className="flex flex-wrap items-center justify-end gap-2">
      <span className="text-sm text-gray-600 tabular-nums">{textoSeleccion(n, total)}</span>
      <button
        onClick={() => { void descargarPdf(); }}
        disabled={armando || conPdf.length === 0}
        className="min-h-[44px] px-4 text-sm font-medium rounded-md border border-gray-200 text-gray-700 hover:bg-gray-50 active:scale-[0.97] transition disabled:opacity-50"
      >
        {armando ? "Preparando…" : listo ? `Compartir PDF (${conPdf.length})` : textoDescargarPdfLote(conPdf.length)}
      </button>
      {puedeEditar && (
        <button
          data-enviar-lote
          onClick={() => setConfirmar(true)}
          disabled={!!falta || enviando !== null}
          title={falta ?? undefined}
          className="min-h-[44px] px-4 text-sm font-medium rounded-md bg-black text-white active:scale-[0.97] transition disabled:bg-gray-200 disabled:text-gray-600"
        >
          {falta ?? textoEnviarLote(n)}
        </button>
      )}
      <OverflowMenu
        ariaLabel="Más acciones de la selección"
        items={[{ label: textoEliminarSeleccionados(n), onClick: onEliminar, destructive: true }]}
      />
      <ConfirmModal
        open={confirmar}
        onClose={() => enviando === null && setConfirmar(false)}
        onConfirm={() => { void enviar(); }}
        title="Enviar a Switch"
        message={textoConfirmarEnvio(filas)}
        confirmLabel={enviando !== null ? `Enviando ${Math.min(enviando + 1, n)} de ${n}…` : textoEnviarLote(n)}
        loading={enviando !== null}
      />
    </div>
  );
}
