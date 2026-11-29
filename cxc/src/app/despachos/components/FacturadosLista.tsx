"use client";

// Despachos › Pedidos › «Facturados» (26-nov-2026, `PEDIDOS_PIPELINE_2026_11`):
// facturas del grupo que todavía no entraron a ninguna guía. Misma tabla que
// Pedidos: agrupada por empresa, del más viejo al más nuevo. Al entrar en una
// guía, desaparece sola (la lista se relee de la base).

import { B2B_EMPRESA_KEYS, nombreCortoEmpresa } from "@/lib/empresa-mapping";
import { facturaParaMostrar } from "@/lib/guias/numero-factura";
import { diasDesde, haceDias, haceDiasCorto } from "@/lib/guias/pedidos-bodega";
import { useState } from "react";
import { SwipeableRow } from "@/components/ui";
import OverflowMenu from "@/components/ui/OverflowMenu";
import { fmtDate } from "@/lib/format";
import { horaPanama } from "@/lib/guias/pedidos-bultos";
import { nombreConMayuscula } from "@/lib/ui/revision-110-despachos";
import { GESTOS_IPHONE_2026_11 } from "@/lib/ui/gestos-iphone-2026-11";
import { rotuloDiasHabiles, diasHabilesDesde } from "@/lib/ui/facturados-anteriores-2026-11";
import {
  FACTURADOS_POR_CLIENTE_2026_11, HABILES_AVISO, agruparPorCliente, bultosDe, bultosDelCliente, lineaMontoYBultos, rotuloHabiles,
} from "@/lib/ui/facturados-por-cliente-2026-11";

export interface Facturado {
  empresa_key: string;
  secuencial: string;
  /** ISO de Switch. */
  fecha: string;
  cliente_codigo: string | null;
  cliente_nombre: string | null;
  /** Bultos de su etiqueta; null = sin etiquetar. */
  bultos: number | null;
  /** Bultos del pedido amarrado por `pedido_referencia` (`FACTURADOS_POR_CLIENTE_2026_11`); null = sin dato. */
  bultos_pedido?: number | null;
  /** Solo viaja para quien ve montos (`montoDelPedido`). */
  monto?: number | null;
}

/** Una factura quitada a mano (`FACTURADOS_QUITAR_2026_11`). */
export interface FacturadoQuitado extends Facturado {
  quitada_id: number;
  quitada_por: string;
  quitada_en: string;
}

/** «Quitada por Andrea · 27 nov 2026 3:15 p. m.», día y hora de Panamá. */
export function lineaQuitada(q: Pick<FacturadoQuitado, "quitada_por" | "quitada_en">): string {
  const dia = new Date(q.quitada_en).toLocaleDateString("en-CA", { timeZone: "America/Panama" });
  return `Quitada por ${nombreConMayuscula(q.quitada_por)} · ${fmtDate(dia)} ${horaPanama(q.quitada_en)}`;
}

interface Props {
  filas: readonly Facturado[];
  /** Solo admin y secretaria (lo decide el servidor): «Quitar» en la fila. */
  onQuitar?: (f: Facturado) => void;
  quitadas?: readonly FacturadoQuitado[];
  onDevolver?: (q: FacturadoQuitado) => void;
  /** Las que pasaron el corte de días hábiles (`FACTURADOS_ANTERIORES_2026_11`). */
  anteriores?: readonly Facturado[];
  /** Cambia en cada lectura de la lista: «Ver quitadas» vuelve a plegarse. */
  plegarClave?: number;
  hoy: string;
  /** Celular: tarjetas de dos líneas en vez de tabla. */
  celular?: boolean;
}

/** Más de dos semanas sin guía se pinta en ámbar (aviso). */
const DIAS_AVISO = 14;

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

function Accion({ f, alta }: { f: Facturado; alta?: boolean }) {
  const h = alta ? "h-11 px-3.5 text-[14px]" : "h-7 px-2.5 text-xs";
  // Por cliente (29-nov-2026): un solo botón, «Etiquetar»; «Crear guía» sale de esta lista.
  if (FACTURADOS_POR_CLIENTE_2026_11 && f.bultos) return <span className="shrink-0 text-[13px] text-gray-500 sm:text-xs">Etiquetada</span>;
  return f.bultos && !FACTURADOS_POR_CLIENTE_2026_11 ? (
    <a href="/despachos/nueva" className={`inline-flex shrink-0 items-center rounded-full border border-gray-900 bg-gray-900 font-medium text-white transition active:scale-[0.97] ${h}`}>Crear guía</a>
  ) : (
    <a href="/despachos?vista=etiquetas" className={`inline-flex shrink-0 items-center rounded-full border border-gray-300 bg-white font-medium text-gray-900 transition active:scale-[0.97] ${h}`}>Etiquetar</a>
  );
}

/** «Ver quitadas (N)» al final de la lista: factura, cliente, quién y cuándo, y «Devolver». */
function VerQuitadas({ quitadas, onDevolver, celular }: { quitadas: readonly FacturadoQuitado[]; onDevolver?: (q: FacturadoQuitado) => void; celular?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  if (quitadas.length === 0) return null;
  return (
    <div className={celular ? "mt-3" : "mt-4"}>
      <button type="button" onClick={() => setAbierto((x) => !x)} aria-expanded={abierto} className="min-h-[44px] text-sm font-medium text-gray-600 hover:text-gray-900 sm:min-h-0">
        {abierto ? "Ocultar quitadas" : `Ver quitadas (${quitadas.length})`}
      </button>
      {abierto && (
        <ul className={`mt-1 divide-y divide-gray-100 border-y border-gray-200 bg-white ${celular ? "-mx-4" : "sm:rounded-lg sm:border-x"}`}>
          {quitadas.map((q) => (
            <li key={q.quitada_id} className="flex items-center gap-3 px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium text-gray-900 sm:text-sm">{q.cliente_nombre}</p>
                <p className="mt-0.5 truncate text-[13px] text-gray-500 sm:text-xs">
                  {nombreCortoEmpresa(q.empresa_key)} · Factura {facturaParaMostrar(q.secuencial)}
                </p>
                <p className="mt-0.5 text-[13px] text-gray-500 sm:text-xs">{lineaQuitada(q)}</p>
              </div>
              {onDevolver && (
                <button type="button" onClick={() => onDevolver(q)} className="inline-flex h-11 shrink-0 items-center rounded-full border border-gray-300 bg-white px-3.5 text-[14px] font-medium text-gray-900 transition active:scale-[0.97] sm:h-7 sm:px-2.5 sm:text-xs">
                  Devolver
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** «Ver anteriores (N)»: las que pasaron el corte, con su antigüedad en días hábiles en ámbar, y «Quitar». */
function VerAnteriores({ anteriores, hoy, onQuitar, celular }: { anteriores: readonly Facturado[]; hoy: string; onQuitar?: (f: Facturado) => void; celular?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  if (anteriores.length === 0) return null;
  const orden = [...anteriores].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.secuencial.localeCompare(b.secuencial));
  return (
    <div className={celular ? "mt-3" : "mt-4"}>
      <button type="button" onClick={() => setAbierto((x) => !x)} aria-expanded={abierto} className="min-h-[44px] text-sm font-medium text-gray-600 hover:text-gray-900 sm:min-h-0">
        {abierto ? "Ocultar anteriores" : `Ver anteriores (${anteriores.length})`}
      </button>
      {abierto && (
        <ul className={`mt-1 divide-y divide-gray-100 border-y border-gray-200 bg-white ${celular ? "-mx-4" : "sm:rounded-lg sm:border-x"}`}>
          {orden.map((f) => (
            <li key={f.empresa_key + f.secuencial} className="flex items-center gap-3 px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-gray-900 sm:text-sm">{f.cliente_nombre}</span>
                  {typeof f.monto === "number" && <span className="shrink-0 text-[14px] tabular-nums text-gray-700 sm:text-sm">{usd(f.monto)}</span>}
                </div>
                <p className="mt-0.5 truncate text-[13px] text-gray-500 sm:text-xs">
                  {nombreCortoEmpresa(f.empresa_key)} · Factura {facturaParaMostrar(f.secuencial)} · <span className="font-medium text-amber-700">{rotuloDiasHabiles(f.fecha, hoy)}</span>
                </p>
              </div>
              <Accion f={f} alta={celular} />
              {onQuitar && (
                <button type="button" onClick={() => onQuitar(f)} className="inline-flex h-11 shrink-0 items-center rounded-full border border-gray-300 bg-white px-3.5 text-[14px] font-medium text-red-600 transition active:scale-[0.97] sm:h-7 sm:px-2.5 sm:text-xs">
                  Quitar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Una fila por cliente y empresa; tocarla abre sus facturas (`FACTURADOS_POR_CLIENTE_2026_11`). */
function FilaCliente({ fs, vieja, monto, hoy, onQuitar, celular }: { fs: Facturado[]; vieja: string; monto: number | null; hoy: string; onQuitar?: (f: Facturado) => void; celular?: boolean }) {
  const [abierto, setAbierto] = useState(false);
  const aviso = diasHabilesDesde(vieja, hoy) >= HABILES_AVISO;
  return (
    <li>
      <button type="button" onClick={() => setAbierto((x) => !x)} aria-expanded={abierto} className="flex min-h-[44px] w-full items-center gap-3 px-4 py-2.5 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-gray-900 sm:text-sm">{fs[0].cliente_nombre}</span>
            <span data-monto-bultos className="shrink-0 whitespace-nowrap text-[14px] tabular-nums text-gray-700 sm:text-sm">{lineaMontoYBultos(monto, bultosDelCliente(fs))}</span>
          </div>
          <p className="mt-0.5 truncate text-[13px] text-gray-500 sm:text-xs">
            {fs.length} {fs.length === 1 ? "factura" : "facturas"} · <span className={aviso ? "font-medium text-amber-700" : ""}>{rotuloHabiles(vieja, hoy)}</span>
          </p>
        </div>
        <span aria-hidden className={`shrink-0 text-[18px] text-gray-400 transition-transform ${abierto ? "rotate-90" : ""}`}>›</span>
      </button>
      {abierto && (
        <ul className="divide-y divide-gray-100 border-t border-gray-100 bg-gray-50/60">
          {fs.map((f) => {
            const b = bultosDe(f);
            const quitar = celular && GESTOS_IPHONE_2026_11 && onQuitar ? { label: "Quitar", color: "bg-red-600", onAction: () => onQuitar(f) } : undefined;
            return (
              <li key={f.empresa_key + f.secuencial}>
                <SwipeableRow rightAction={quitar}>
                  <div className="flex min-h-[56px] items-center gap-3 py-2 pl-8 pr-4">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] text-gray-900 sm:text-sm">
                        Factura {facturaParaMostrar(f.secuencial)}
                        <span className="text-gray-500"> · {lineaMontoYBultos(f.monto, b)}{b && !f.bultos ? " del pedido" : ""}</span>
                      </p>
                      <p className="mt-0.5 truncate text-[13px] text-gray-500 sm:text-xs">{rotuloHabiles(f.fecha, hoy)}</p>
                    </div>
                    <Accion f={f} alta={celular} />
                    {!celular && onQuitar && <OverflowMenu ariaLabel={`Más opciones de la factura ${facturaParaMostrar(f.secuencial)}`} items={[{ label: "Quitar", destructive: true, onClick: () => onQuitar(f) }]} />}
                  </div>
                </SwipeableRow>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

export default function FacturadosLista({ filas, hoy, celular, onQuitar, quitadas = [], onDevolver, anteriores = [], plegarClave = 0 }: Props) {
  if (FACTURADOS_POR_CLIENTE_2026_11) {
    const porEmpresa = B2B_EMPRESA_KEYS.map((k) => ({ k, clientes: agruparPorCliente(filas.filter((f) => f.empresa_key === k)) })).filter((g) => g.clientes.length > 0);
    return (
      <>
      <div className="-mx-4 border-y border-gray-200 bg-white sm:mx-0 sm:overflow-hidden sm:rounded-lg sm:border-x">
        {porEmpresa.map((g) => (
          <section key={g.k}>
            <h3 className="bg-gray-50 px-4 py-2 text-[13px] font-semibold text-gray-900 sm:text-sm">
              {nombreCortoEmpresa(g.k)} · {g.clientes.length} {g.clientes.length === 1 ? "cliente" : "clientes"}
            </h3>
            <ul className="divide-y divide-gray-100">
              {g.clientes.map((c) => <FilaCliente key={c.clave} fs={c.facturas} vieja={c.vieja} monto={c.monto} hoy={hoy} onQuitar={onQuitar} celular={celular} />)}
            </ul>
          </section>
        ))}
      </div>
      <VerAnteriores key={`a${plegarClave}`} anteriores={anteriores} hoy={hoy} onQuitar={onQuitar} celular={celular} />
      <VerQuitadas key={plegarClave} quitadas={quitadas} onDevolver={onDevolver} celular={celular} />
      </>
    );
  }
  const conMonto = filas.some((f) => typeof f.monto === "number");
  const grupos = B2B_EMPRESA_KEYS.map((k) => ({
    k,
    filas: filas.filter((f) => f.empresa_key === k).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.secuencial.localeCompare(b.secuencial)),
  })).filter((g) => g.filas.length > 0);
  const columnas = conMonto ? 5 : 4;

  if (celular) {
    // Tarjeta de dos líneas: cliente + monto arriba; factura · antigüedad · bultos abajo; la acción a la derecha.
    return (
      <>
      <div className="-mx-4 border-y border-gray-200 bg-white">
        {grupos.map((g) => (
          <section key={g.k}>
            <h3 className="bg-gray-50 px-4 py-2 text-[13px] font-semibold text-gray-900">{nombreCortoEmpresa(g.k)} · {g.filas.length}</h3>
            <ul className="divide-y divide-gray-100">
              {g.filas.map((f) => {
                const viejo = diasDesde(f.fecha, hoy) > DIAS_AVISO;
                const quitar = GESTOS_IPHONE_2026_11 && onQuitar
                  ? { label: "Quitar", color: "bg-red-600", onAction: () => onQuitar(f) }
                  : undefined;
                return (
                  <li key={f.empresa_key + f.secuencial}>
                  <SwipeableRow rightAction={quitar}>
                  <div className="flex items-center gap-3 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-gray-900">{f.cliente_nombre}</span>
                        {typeof f.monto === "number" && <span className="shrink-0 text-[14px] tabular-nums text-gray-700">{usd(f.monto)}</span>}
                      </div>
                      <p className="mt-0.5 truncate text-[13px] text-gray-500">
                        Factura {facturaParaMostrar(f.secuencial)} · <span className={viejo ? "font-medium text-amber-700" : ""}>{haceDiasCorto(f.fecha, hoy)}</span>
                        {f.bultos ? ` · ${f.bultos} ${f.bultos === 1 ? "bulto" : "bultos"}` : ""}
                      </p>
                    </div>
                    <Accion f={f} alta />
                  </div>
                  </SwipeableRow>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <VerAnteriores key={`a${plegarClave}`} anteriores={anteriores} hoy={hoy} onQuitar={onQuitar} celular />
      <VerQuitadas key={plegarClave} quitadas={quitadas} onDevolver={onDevolver} celular />
      </>
    );
  }

  return (
    <>
    <div className="-mx-4 overflow-x-auto border-y border-gray-200 bg-white sm:mx-0 sm:rounded-lg sm:border-x">
      <table className="w-full text-left text-xs sm:text-sm">
        <thead className="border-b border-gray-200 text-xs font-medium text-gray-400 sm:uppercase sm:tracking-wide">
          <tr>
            <th className="py-2 pl-3 pr-1 sm:px-3"><span className="sm:hidden">Antig.</span><span className="hidden sm:inline">Antigüedad</span></th>
            <th className="px-1 py-2 sm:px-3">Cliente</th>
            {conMonto && <th className="hidden px-3 py-2 text-right sm:table-cell">Monto</th>}
            <th className="hidden px-3 py-2 text-right sm:table-cell">Bultos</th>
            <th className="py-2 pl-0.5 pr-3 text-right sm:px-3"><span className="sr-only">Acción</span></th>
          </tr>
        </thead>
        {grupos.map((g) => (
          <tbody key={g.k} className="divide-y divide-gray-100 align-top">
            <tr className="bg-gray-50">
              <th colSpan={columnas} scope="colgroup" className="px-3 py-2 text-left text-sm font-semibold text-gray-900">
                {nombreCortoEmpresa(g.k)} · {g.filas.length}
              </th>
            </tr>
            {g.filas.map((f) => {
              const viejo = diasDesde(f.fecha, hoy) > DIAS_AVISO;
              return (
                <tr key={f.empresa_key + f.secuencial}>
                  <td className={`whitespace-nowrap py-2 pl-3 pr-1 sm:px-3 ${viejo ? "font-medium text-amber-700" : "text-gray-700"}`}>
                    <span className="sm:hidden">{haceDiasCorto(f.fecha, hoy)}</span>
                    <span className="hidden sm:inline">{haceDias(f.fecha, hoy)}</span>
                  </td>
                  <td className="break-words px-1 py-2 sm:px-3">
                    <span className="font-medium text-gray-900">{f.cliente_nombre}</span>
                    <span className="block text-xs text-gray-500">
                      Factura {facturaParaMostrar(f.secuencial)}{f.cliente_codigo ? ` · ${f.cliente_codigo}` : ""}
                      {typeof f.monto === "number" && <span className="sm:hidden"> · {usd(f.monto)}</span>}
                      {f.bultos ? <span className="sm:hidden"> · {f.bultos} bultos</span> : null}
                    </span>
                  </td>
                  {conMonto && (
                    <td className="hidden whitespace-nowrap px-3 py-2 text-right tabular-nums text-gray-700 sm:table-cell">
                      {typeof f.monto === "number" ? usd(f.monto) : <span className="text-gray-300">—</span>}
                    </td>
                  )}
                  <td className="hidden whitespace-nowrap px-3 py-2 text-right tabular-nums text-gray-700 sm:table-cell">
                    {f.bultos ? f.bultos : <span className="text-gray-300">—</span>}
                  </td>
                  <td className="whitespace-nowrap py-1.5 pl-0.5 pr-3 text-right sm:px-3">
                    <span className="inline-flex items-center gap-1">
                      <Accion f={f} />
                      {onQuitar && <OverflowMenu ariaLabel={`Más opciones de la factura ${facturaParaMostrar(f.secuencial)}`} items={[{ label: "Quitar", destructive: true, onClick: () => onQuitar(f) }]} />}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
    </div>
    <VerAnteriores key={`a${plegarClave}`} anteriores={anteriores} hoy={hoy} onQuitar={onQuitar} />
    <VerQuitadas key={plegarClave} quitadas={quitadas} onDevolver={onDevolver} />
    </>
  );
}
