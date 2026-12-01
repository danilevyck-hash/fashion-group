"use client";

// ============================================================================
// Marketing › LAS FOTOS DEL GASTO (1-dic-2026, `MKT_FOTOS_DEL_GASTO_2026_12`).
// Daniel: «Cada factura o gasto debe de tener foto; impulsadora no».
//
// El campo «Fotos» de «＋ Gasto» y «Editar factura». Varias a la vez; sin
// `capture`, el iPhone ofrece cámara o fototeca. Se suben DESPUÉS de guardar,
// como fotos de la TIENDA del gasto (o «General»), por la MISMA puerta de
// Mobiliario (`subirAdjunto` → `/api/marketing/tienda/<código>/fotos`), y el
// servidor las sella al período de su factura: salen en el ZIP en la carpeta
// de la tienda, junto al comprobante.
// ============================================================================

import { useRef } from "react";
import { compressImage, validateFotoFile } from "@/app/reclamos/components/fotoUpload";
import { CALIDAD_DE_LA_FOTO, LADO_MAYOR_DE_LA_FOTO } from "@/lib/marketing/celular";
import { TIENDA_GENERAL } from "@/lib/marketing/gasto";
import { subirArchivoAStorage } from "./uploadHelpers";

export const ROTULO_FOTOS_DEL_GASTO = "Fotos";
export const ROTULO_AGREGAR_FOTOS = "Agregar fotos";
export { FALTA_LA_FOTO } from "@/lib/marketing/fotos-del-gasto";

export function FotosDelGasto({
  fotos,
  onChange,
  onError,
}: {
  fotos: File[];
  onChange: (fotos: File[]) => void;
  onError: (mensaje: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div data-testid="fotos-del-gasto">
      <div className="text-sm font-medium text-gray-700 mb-1 mt-3">{ROTULO_FOTOS_DEL_GASTO}</div>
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
 * PASO 2 — anota cada foto en la tienda por la MISMA puerta de Mobiliario
 * (`/api/marketing/tienda/<código>/fotos`), con el id de su factura para que
 * el servidor la selle al período de esa factura. Devuelve cuántas fallaron.
 */
export async function registrarFotosDelGasto(args: {
  subidas: ReadonlyArray<FotoEnElCajon>;
  tiendaCodigo: string | null | undefined;
  facturaId: string;
}): Promise<number> {
  const tienda = tiendaDe(args.tiendaCodigo);
  let fallidas = 0;
  for (const s of args.subidas) {
    try {
      const res = await fetch(`/api/marketing/tienda/${encodeURIComponent(tienda)}/fotos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...s, facturaId: args.facturaId }),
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
    ? "El gasto quedó guardado, pero 1 foto no subió. Súbela desde «Fotos» de la tienda."
    : `El gasto quedó guardado, pero ${n} fotos no subieron. Súbelas desde «Fotos» de la tienda.`;
}
