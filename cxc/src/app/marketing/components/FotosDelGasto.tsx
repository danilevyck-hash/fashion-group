"use client";

// ============================================================================
// Marketing › LAS FOTOS DEL GASTO (1-dic-2026, `MKT_FOTOS_DEL_GASTO_2026_12`).
// Daniel: «Cada factura o gasto debe de tener foto; impulsadora no».
//
// El campo «Fotos» de «＋ Gasto» y «Editar factura». Varias a la vez; sin
// `capture`, el iPhone ofrece cámara o fototeca. Suben al cajón de la tienda
// y quedan COLGADAS DE LA FACTURA (`foto_instalacion`, la foto del gasto): así
// «Editar factura» las vuelve a mostrar y el ZIP las lleva en la carpeta del
// gasto (su tienda o General), junto al comprobante.
//
// 🩸 1-dic-2026: la primera versión las anotaba como foto de la TIENDA
// (`foto_proyecto`, sin factura). En «General» no había período que sellar, así
// que no salían en el ZIP, y Editar no las podía encontrar: Angela subió las de
// la factura 0000008065 dos veces creyendo que se habían perdido.
// ============================================================================

import { useRef, useState } from "react";
import UndoToast from "@/components/UndoToast";
import { useUndoAction } from "@/lib/hooks/useUndoAction";
import { compressImage, validateFotoFile } from "@/app/reclamos/components/fotoUpload";
import { CALIDAD_DE_LA_FOTO, LADO_MAYOR_DE_LA_FOTO } from "@/lib/marketing/celular";
import { TIENDA_GENERAL } from "@/lib/marketing/gasto";
import { subirArchivoAStorage } from "./uploadHelpers";

export const ROTULO_FOTOS_DEL_GASTO = "Fotos";
export const ROTULO_AGREGAR_FOTOS = "Agregar fotos";
export { FALTA_LA_FOTO } from "@/lib/marketing/fotos-del-gasto";

/** Una foto que YA está guardada en la factura (viene firmada del servidor). */
export interface FotoGuardada {
  id: string;
  url: string;
  nombre_original?: string | null;
}

/** Las fotos del gasto de una factura, de sus adjuntos. */
export function fotosGuardadasDe(adjuntos: ReadonlyArray<{ id: string; tipo: string; url: string; nombre_original?: string | null }> | null | undefined): FotoGuardada[] {
  return (adjuntos ?? []).filter((a) => a.tipo === TIPO_FOTO_DEL_GASTO);
}

export const TIPO_FOTO_DEL_GASTO = "foto_instalacion";

export function FotosDelGasto({
  fotos,
  onChange,
  onError,
  guardadas = [],
}: {
  fotos: File[];
  onChange: (fotos: File[]) => void;
  onError: (mensaje: string) => void;
  /** Las que ya tiene la factura (Editar): se ven, se abren y se quitan con «Deshacer». */
  guardadas?: ReadonlyArray<FotoGuardada>;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [quitadas, setQuitadas] = useState<ReadonlySet<string>>(new Set());
  const [abierta, setAbierta] = useState<FotoGuardada | null>(null);
  const deshacer = useUndoAction();
  const visibles = guardadas.filter((g) => !quitadas.has(g.id));
  const quitar = (g: FotoGuardada) =>
    deshacer.scheduleAction({
      id: g.id,
      message: "Foto quitada",
      onOptimistic: () => setQuitadas((s) => new Set(s).add(g.id)),
      onRevert: () =>
        setQuitadas((s) => {
          const n = new Set(s);
          n.delete(g.id);
          return n;
        }),
      execute: async () => {
        const res = await fetch(`/api/marketing/adjuntos/${g.id}`, { method: "DELETE" });
        if (!res.ok) throw new Error("No se pudo quitar la foto");
      },
    });
  return (
    <div data-testid="fotos-del-gasto">
      <div className="text-sm font-medium text-gray-700 mb-1 mt-3">{ROTULO_FOTOS_DEL_GASTO}</div>
      {visibles.length > 0 && (
        <ul className="mb-2 grid grid-cols-3 gap-2" data-testid="fotos-guardadas">
          {visibles.map((g) => (
            <li key={g.id} className="relative">
              <button
                type="button"
                onClick={() => setAbierta(g)}
                className="block w-full aspect-square overflow-hidden rounded-md border border-gray-200 bg-gray-50"
                aria-label={`Ver ${g.nombre_original ?? "foto"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.url} alt={g.nombre_original ?? "Foto del gasto"} className="h-full w-full object-cover" />
              </button>
              <button
                type="button"
                onClick={() => quitar(g)}
                className="mt-1 w-full text-xs text-gray-600 hover:text-black min-h-[32px]"
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}
      {abierta && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex max-h-dvh items-center justify-center bg-black/80 p-4"
          onClick={() => setAbierta(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={abierta.url} alt={abierta.nombre_original ?? "Foto del gasto"} className="max-h-full max-w-full object-contain" />
        </div>
      )}
      {deshacer.pendingUndo && (
        <UndoToast
          message={deshacer.pendingUndo.message}
          startedAt={deshacer.pendingUndo.startedAt}
          onUndo={deshacer.undoAction}
        />
      )}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        data-testid="fotos-del-gasto-input"
        onChange={(e) => {
          const nuevas = Array.from(e.target.files ?? []);
          e.target.value = "";
          const buenas: File[] = [];
          for (const f of nuevas) {
            const malo = validateFotoFile(f);
            if (malo) onError(malo);
            else buenas.push(f);
          }
          if (buenas.length > 0) onChange([...fotos, ...buenas]);
        }}
      />
      {fotos.length > 0 && (
        <ul className="mb-2 space-y-1">
          {fotos.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="flex items-center justify-between gap-3 rounded-md border border-gray-200 bg-gray-50 px-3 min-h-[44px] py-2 text-sm"
            >
              <span className="text-gray-800 truncate">{f.name}</span>
              <button
                type="button"
                onClick={() => onChange(fotos.filter((_, j) => j !== i))}
                className="shrink-0 text-sm text-gray-600 hover:text-black min-h-[44px] -my-2 inline-flex items-center"
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="w-full rounded-md border border-dashed border-gray-300 px-3 min-h-[44px] py-2 text-sm text-gray-600 hover:border-gray-500 hover:text-black transition"
        data-testid="agregar-fotos-del-gasto"
      >
        {ROTULO_AGREGAR_FOTOS}
      </button>
    </div>
  );
}

/** Una foto ya en el cajón (`tienda/<código>/…`), todavía sin su fila. */
export interface FotoEnElCajon {
  url: string;
  nombreOriginal: string;
  sizeBytes: number;
}

const tiendaDe = (codigo: string | null | undefined) => String(codigo ?? "").trim() || TIENDA_GENERAL;

/**
 * PASO 1 — sube las fotos al cajón de la tienda, ANTES de guardar el gasto:
 * así el servidor puede exigir que la factura nueva llegue con su foto
 * (`MKT_FOTOS_OBLIGATORIAS_2026_12`). Devuelve las que subieron y cuántas no.
 */
export async function subirFotosAlCajon(args: {
  fotos: ReadonlyArray<File>;
  tiendaCodigo: string | null | undefined;
}): Promise<{ subidas: FotoEnElCajon[]; fallidas: number }> {
  const tienda = tiendaDe(args.tiendaCodigo);
  const subidas: FotoEnElCajon[] = [];
  let fallidas = 0;
  for (const original of args.fotos) {
    try {
      const file = await compressImage(original, {
        maxDimension: LADO_MAYOR_DE_LA_FOTO,
        quality: CALIDAD_DE_LA_FOTO,
      });
      const res = await fetch("/api/marketing/adjuntos/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tiendaCodigo: tienda, filename: file.name, contentType: file.type }),
      });
      if (!res.ok) throw new Error();
      const { uploadUrl, path } = (await res.json()) as { uploadUrl: string; path: string };
      await subirArchivoAStorage(uploadUrl, file);
      subidas.push({ url: path, nombreOriginal: original.name, sizeBytes: file.size });
    } catch {
      fallidas++;
    }
  }
  return { subidas, fallidas };
}

/**
 * PASO 2 — cuelga cada foto de SU factura (`foto_instalacion`) por la puerta
 * de adjuntos de siempre. Devuelve cuántas fallaron.
 */
export async function registrarFotosDelGasto(args: {
  subidas: ReadonlyArray<FotoEnElCajon>;
  facturaId: string;
}): Promise<number> {
  let fallidas = 0;
  for (const s of args.subidas) {
    try {
      const res = await fetch("/api/marketing/adjuntos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...s, facturaId: args.facturaId, tipo: TIPO_FOTO_DEL_GASTO }),
      });
      if (!res.ok) throw new Error();
    } catch {
      fallidas++;
    }
  }
  return fallidas;
}

/** Los dos pasos juntos, para un gasto que YA existe (Editar). Nunca lanza. */
export async function subirFotosDelGasto(args: {
  fotos: ReadonlyArray<File>;
  facturaId: string;
  tiendaCodigo: string | null | undefined;
}): Promise<number> {
  const { subidas, fallidas } = await subirFotosAlCajon(args);
  return fallidas + (await registrarFotosDelGasto({ ...args, subidas }));
}

/** El aviso cuando alguna foto no subió. */
export function avisoFotosQueNoSubieron(n: number): string {
  return n === 1
    ? "El gasto quedó guardado, pero 1 foto no subió. Vuelve a agregarla en «Editar factura»."
    : `El gasto quedó guardado, pero ${n} fotos no subieron. Vuelve a agregarlas en «Editar factura».`;
}
