"use client";

// ============================================================================
// Marketing › registrar un cargo a la marca (7-oct-2026,
// `MKT_SOLO_COBRABLE_2026_10`, apagado). Las dos piezas propias de la pantalla
// nueva; los datos de la factura siguen siendo los de `FacturaForm`.
//
//   1. COMPROBANTE — arriba de todo: el PDF (o la foto) y la IA llena los datos.
//   2. DESTINO     — debajo de los datos: Marca · Tienda (una, o «Sin tienda» → «General») ·
//                    Se cobra 100 % · 50 % · Observaciones, discretas.
//
// Nada viene preseleccionado salvo lo que da el contexto (la marca o la tienda
// desde la que se abrió): son decisiones de una persona (diseno.md, regla 4).
// La excepción es «Se cobra», que viene en 50 % (`PCT_AL_REGISTRAR`, Daniel,
// 8-oct-2026).
// ============================================================================

import { useState } from "react";
import ClientePicker from "@/components/ClientePicker";
import { CODIGOS_FUERA_DE_TIENDA_MARKETING } from "@/lib/marketing/gasto";
import type { MkMarca } from "@/lib/marketing/types";
import { ENLACE } from "@/lib/marketing/marketing-2026-10";
import {
  NO_RECUPERABLE,
  PCT_QUE_SE_COBRA,
  type DestinoDelCargo,
  type PctQueSeCobra,
  type SeCobraAlRegistrar,
} from "@/lib/marketing/solo-cobrable-2026-10";
import { ROTULO_COMPROBANTE, ROTULO_SE_COBRA } from "@/lib/marketing/proveedores-2026-10";
import { MKT_GENERAL_2026_11, MKT_SIN_TIENDA_AL_REGISTRAR_2026_11, ROTULO_SIN_TIENDA } from "@/lib/ui/marketing-gastos-2026-11";

export const ROTULO_SUBIR_FACTURA = "Subir factura";

const CAMPO =
  "w-full rounded-md border border-gray-300 px-3 py-2 min-h-[44px] text-base sm:text-sm focus:border-black focus:outline-none bg-white";

const OPCION = (sel: boolean) =>
  `rounded-md border-2 px-3 min-h-[44px] text-sm transition ${
    sel ? "border-black bg-gray-50 font-medium text-gray-900" : "border-gray-200 text-gray-700 hover:border-gray-400"
  }`;

// ─── 1 · EL COMPROBANTE ─────────────────────────────────────────────────────

export function ComprobanteDelCargo({
  archivo,
  leyendo,
  onAdjuntar,
  onQuitar,
}: {
  archivo: string | null;
  leyendo: boolean;
  /** Abre el selector: en el celular, cámara o archivo; en la computadora, archivo. */
  onAdjuntar: () => void;
  onQuitar: () => void;
}) {
  return (
    <div data-testid="comprobante-del-cargo">
      <div className="text-sm font-medium text-gray-700 mb-1">{ROTULO_COMPROBANTE}</div>
      {leyendo ? (
        <div className="rounded-md border border-gray-200 bg-gray-50 px-3 min-h-[44px] py-2 text-sm text-gray-600 flex items-center">
          Leyendo la factura…
        </div>
      ) : archivo ? (
        <div className="flex items-center justify-between gap-3 rounded-md border border-gray-200 bg-gray-50 px-3 min-h-[44px] py-2 text-sm">
          <span className="text-gray-800 truncate">{archivo}</span>
          <button
            type="button"
            onClick={onQuitar}
            className="shrink-0 text-sm text-gray-600 hover:text-black min-h-[44px] -my-2 inline-flex items-center"
          >
            Quitar
          </button>
        </div>
      ) : (
        // 🔴 UN SOLO BOTÓN (8-oct-2026). Daniel: «Escanear y Subir PDF son lo
        // mismo». Sin `capture`, el celular ofrece cámara, fotos o archivo; la
        // computadora, archivo. La lectura llena los datos igual.
        <button
          type="button"
          onClick={onAdjuntar}
          className="w-full rounded-md border border-dashed border-gray-300 px-3 min-h-[56px] py-3 text-sm text-gray-600 hover:border-gray-500 hover:text-black transition"
          data-testid="adjuntar-cargo"
        >
          {ROTULO_SUBIR_FACTURA}
        </button>
      )}
    </div>
  );
}

// ─── «SE COBRA» 50 % · 100 % (· NO RECUPERABLE) ─────────────────────────────

/** 50 % primero: es lo que viene puesto (`PCT_AL_REGISTRAR`). */
const ORDEN_SE_COBRA: readonly PctQueSeCobra[] = [50, 100];

/**
 * El selector de cuánto se le cobra a la marca. Lo comparten la factura y el
 * pago de impulsadora; la factura suma «No recuperable» (`conNoRecuperable`).
 */
export function SeCobraPct<T extends SeCobraAlRegistrar>({
  id,
  valor,
  onChange,
  conNoRecuperable = false,
}: {
  id: string;
  valor: T | null;
  onChange: (p: T) => void;
  conNoRecuperable?: boolean;
}) {
  const opciones: ReadonlyArray<{ v: SeCobraAlRegistrar; rotulo: string }> = [
    ...ORDEN_SE_COBRA.map((p) => ({ v: p, rotulo: `${p} %` })),
    ...(conNoRecuperable ? [{ v: NO_RECUPERABLE, rotulo: "No recuperable" }] : []),
  ];
  return (
    <div>
      <div id={id} className="text-sm font-medium text-gray-700 mb-1">
        {ROTULO_SE_COBRA}
      </div>
      <div
        role="radiogroup"
        aria-labelledby={id}
        className={`grid gap-2 ${conNoRecuperable ? "grid-cols-3 sm:max-w-md" : "grid-cols-2 sm:max-w-xs"}`}
      >
        {opciones.map((o) => (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={valor === o.v}
            data-pct={o.v}
            onClick={() => onChange(o.v as T)}
            className={`tabular-nums ${OPCION(valor === o.v)}`}
          >
            {o.rotulo}
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── 2 · EL DESTINO ─────────────────────────────────────────────────────────

export function DestinoDelCargoBloque({
  marcas,
  valor,
  onChange,
  tiendaFija,
  nota,
  onNota,
}: {
  /** Ya ordenadas por la puerta. Solo las activas se ofrecen. */
  marcas: MkMarca[];
  valor: DestinoDelCargo;
  onChange: (v: DestinoDelCargo) => void;
  /** La tienda desde la que se abrió: viene puesta, no se pregunta. */
  tiendaFija: { codigo: string; nombre: string } | null;
  nota: string;
  onNota: (n: string) => void;
}) {
  const [verNota, setVerNota] = useState(nota.trim() !== "");
  const activas = marcas.filter((m) => m.activo !== false);
  const cambiar = (parte: Partial<DestinoDelCargo>) => onChange({ ...valor, ...parte });
  const tienda = valor.tienda;
  // 🔴 No recuperable: Marca y Tienda se ocultan (no se le cobra a nadie) y
  // quedan solo las observaciones, opcionales como en cualquier gasto. Sin
  // «Motivo» aparte (Daniel, 8-oct-2026: «¿no es lo mismo como notas, de
  // modo opcional?»).
  const noRecuperable = valor.pct === NO_RECUPERABLE;

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 space-y-5" data-testid="destino-del-cargo">
      {!noRecuperable && (
      <>
      <div>
        <div id="cargo-marca" className="text-sm font-medium text-gray-700 mb-1">
          Marca
        </div>
        <div role="radiogroup" aria-labelledby="cargo-marca" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {activas.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={valor.marcaId === m.id}
              data-marca={m.codigo}
              onClick={() => cambiar({ marcaId: m.id })}
              className={`text-left truncate ${OPCION(valor.marcaId === m.id)}`}
            >
              {m.nombre}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="text-sm font-medium text-gray-700 mb-1">Tienda</div>
        {tiendaFija ? (
          <div className="rounded-md border border-gray-200 bg-gray-50 px-3 min-h-[44px] py-2 text-sm flex items-center gap-2">
            <span className="text-gray-900 font-medium truncate">{tiendaFija.nombre}</span>
            <span className="text-gray-500 tabular-nums">{tiendaFija.codigo}</span>
          </div>
        ) : MKT_SIN_TIENDA_AL_REGISTRAR_2026_11 && valor.sinTienda && !tienda ? (
          // 🔴 «Sin tienda» (27-nov-2026): se cobra a la marca y va a «General».
          <div
            className="rounded-md border border-gray-200 bg-gray-50 px-3 min-h-[44px] py-2 text-sm flex items-center justify-between gap-2"
            data-testid="sin-tienda-elegida"
          >
            <span className="text-gray-900 font-medium">
              {ROTULO_SIN_TIENDA}
              {!MKT_GENERAL_2026_11 && <span className="text-gray-500 font-normal"> · va a «General»</span>}
            </span>
            <button
              type="button"
              onClick={() => cambiar({ sinTienda: false })}
              className={`shrink-0 text-sm min-h-[44px] -my-2 inline-flex items-center ${ENLACE}`}
            >
              Cambiar
            </button>
          </div>
        ) : (
          <div className={MKT_SIN_TIENDA_AL_REGISTRAR_2026_11 ? "flex items-start gap-2" : ""}>
            <div className="flex-1 min-w-0">
              <ClientePicker
                value={tienda ? tienda.nombre : ""}
                codigo={tienda ? tienda.codigo : ""}
                onChange={(nombre, codigo) =>
                  cambiar({
                    tienda: codigo.trim() ? { codigo: codigo.trim().toUpperCase(), nombre } : null,
                    sinTienda: false,
                  })
                }
                permitirOtro={false}
                codigosOcultos={CODIGOS_FUERA_DE_TIENDA_MARKETING}
                placeholder="Buscar…"
                inputClassName={`${CAMPO} pr-16`}
              />
            </div>
            {MKT_SIN_TIENDA_AL_REGISTRAR_2026_11 && !tienda && (
              <button
                type="button"
                onClick={() => cambiar({ tienda: null, sinTienda: true })}
                className="shrink-0 rounded-md border border-gray-300 px-3 min-h-[44px] text-sm text-gray-700 hover:border-gray-500 active:scale-[0.97] transition"
                data-testid="boton-sin-tienda"
              >
                {ROTULO_SIN_TIENDA}
              </button>
            )}
          </div>
        )}
      </div>

      </>
      )}

      <SeCobraPct id="cargo-se-cobra" valor={valor.pct} onChange={(pct) => cambiar({ pct })} conNoRecuperable />

      {verNota ? (
        <div>
          <label htmlFor="cargo-nota" className="block text-sm font-medium text-gray-700 mb-1">
            Observaciones
          </label>
          <input
            id="cargo-nota"
            type="text"
            value={nota}
            onChange={(e) => onNota(e.target.value)}
            maxLength={120}
            className={CAMPO}
            autoFocus={nota === ""}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setVerNota(true)}
          className={`text-sm min-h-[44px] inline-flex items-center ${ENLACE}`}
        >
          + Agregar observaciones
        </button>
      )}
    </div>
  );
}

// ─── 3 · AL EDITAR: «SE COBRA» CON «NO RECUPERABLE» ─────────────────────────

export type SeCobraAlEditarValor = 100 | 50 | "no-recuperable";

/**
 * 🔴 SOLO LO COBRABLE (7-oct-2026, apagado): la ficha de edición pregunta lo
 * mismo que el registro —Marca y Se cobra— y suma «No recuperable». Es la
 * puerta para que Daniel pase una factura ya cargada (las de Boston, la #145)
 * fuera de la marca y del ZIP; aparece en la pestaña «No recuperable». La
 * marca se conserva: volver a 100 % la devuelve tal cual.
 */
export function SeCobraAlEditar({
  marcas,
  marcaId,
  onMarcaId,
  valor,
  onChange,
}: {
  marcas: MkMarca[];
  marcaId: string;
  onMarcaId: (id: string) => void;
  valor: SeCobraAlEditarValor;
  onChange: (v: SeCobraAlEditarValor) => void;
}) {
  const activas = marcas.filter((m) => m.activo !== false || m.id === marcaId);
  const opciones: ReadonlyArray<{ v: SeCobraAlEditarValor; rotulo: string }> = [
    ...PCT_QUE_SE_COBRA.map((p) => ({ v: p as SeCobraAlEditarValor, rotulo: `${p} %` })),
    { v: "no-recuperable", rotulo: "No recuperable" },
  ];
  return (
    <div className="space-y-5" data-testid="se-cobra-al-editar">
      <div>
        <div id="editar-marca" className="text-sm font-medium text-gray-700 mb-1">
          Marca
        </div>
        <div role="radiogroup" aria-labelledby="editar-marca" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {activas.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={marcaId === m.id}
              onClick={() => onMarcaId(m.id)}
              className={`text-left truncate ${OPCION(marcaId === m.id)}`}
            >
              {m.nombre}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div id="editar-se-cobra" className="text-sm font-medium text-gray-700 mb-1">
          {ROTULO_SE_COBRA}
        </div>
        <div role="radiogroup" aria-labelledby="editar-se-cobra" className="grid grid-cols-3 gap-2 sm:max-w-md">
          {opciones.map((o) => (
            <button
              key={String(o.v)}
              type="button"
              role="radio"
              aria-checked={valor === o.v}
              data-se-cobra={String(o.v)}
              onClick={() => onChange(o.v)}
              className={`tabular-nums ${OPCION(valor === o.v)}`}
            >
              {o.rotulo}
            </button>
          ))}
        </div>
        {valor === "no-recuperable" && (
          <p className="mt-1 text-xs text-gray-500">No suma a la marca ni entra al ZIP. Queda en «No recuperable».</p>
        )}
      </div>
    </div>
  );
}
