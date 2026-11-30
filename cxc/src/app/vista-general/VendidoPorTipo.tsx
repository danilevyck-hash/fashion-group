"use client";

// «Vendido por tipo» (28-nov-2026, `VG_UTILIDAD_Y_VENDIDO_POR_TIPO_2026_11`):
// venta, piezas y utilidad por el valor de Switch (rubro / subrubro / marca, la
// regla de Inventario; 29-nov-2026), con SU período (el resto de la Vista
// general es «hoy»). Tocar una fila abre sus artículos. Las reglas viven en
// `lib/vista-general/vendido-por-tipo.ts`.

import { useMemo, useState } from "react";
import useSWR from "swr";
import { ChipSelector } from "@/components/celular/BarraDeControles";
import { BottomSheet } from "@/components/ui";
import { useUrlState } from "@/lib/hooks/useUrlState";
import { hoyPanama } from "@/lib/fecha-panama";
import { nombreCortoEmpresa } from "@/lib/empresa-mapping";
import { VALOR_GRUPO, empresasDe, porcentaje, type Comparado } from "@/lib/vista-general/hoy";
import { rotuloCampo, tituloVendido } from "@/lib/vista-general/inventario-por-tipo";
import {
  agruparPorTipo,
  articulosDeFila,
  esBoston,
  margenTexto,
  ROTULO_SIN_DETALLE,
  totalConFacturas,
  opcionesPeriodoTipo,
  periodoTipoValido,
  piezasTexto,
  type ArticuloVendido,
  type FilaTipo,
} from "@/lib/vista-general/vendido-por-tipo";
import { money, moneyK } from "./formato";

interface Respuesta {
  desde: string;
  hasta: string;
  sinTipo: boolean;
  articulos: ArticuloVendido[];
}

const fetcher = (url: string) => fetch(url).then((r) => { if (!r.ok) throw new Error("err"); return r.json(); });

/** Nombre · Venta · Piezas · Utilidad · %: las mismas columnas en el encabezado y en cada fila. */
const COLUMNAS = "grid grid-cols-[minmax(0,1fr)_3.6rem_3.6rem_3.6rem_2.6rem] items-baseline gap-x-1.5";

function Celdas({ f, fuerte = false }: { f: FilaTipo; fuerte?: boolean }) {
  return (
    <>
      <span className="text-right font-semibold text-gray-900">{moneyK(f.venta)}</span>
      <span className={`text-right ${fuerte ? "font-semibold text-gray-900" : "text-gray-600"}`}>{piezasTexto(f.piezas)}</span>
      <span className={`text-right ${fuerte ? "font-semibold" : ""} ${f.utilidad != null && f.utilidad < 0 ? "text-red-700" : "text-gray-900"}`}>
        {f.utilidad == null ? "—" : moneyK(f.utilidad)}
      </span>
      <span className="text-right text-gray-500">{margenTexto(f.margen)}</span>
    </>
  );
}

/**
 * La comparación de la tarjeta «Ventas» que se retiró (`VG_SIN_TARJETA_VENTAS_2026_11`):
 * la MISMA regla (mismos días del año pasado), con «Año» y con el mes en curso.
 */
export interface ComparacionTotal {
  anio: Comparado | null;
  mes: Comparado | null;
  /** «2025» y «nov 2025». */
  rotuloAnio: string;
  rotuloMes: string;
}

export default function VendidoPorTipo({
  empresa,
  className = "",
  comparacion = null,
  mantenerTotal,
}: {
  empresa: string;
  className?: string;
  comparacion?: ComparacionTotal | null;
  mantenerTotal?: object;
}) {
  const hoy = hoyPanama();
  const [periodoUrl, setPeriodo] = useUrlState("periodoTipo", "anio");
  const empresas = empresasDe(empresa);
  const opciones = opcionesPeriodoTipo(hoy, empresas);
  // Un año que esta empresa no tiene (Joystep 2024) abre en el año en curso.
  const pedido = periodoTipoValido(periodoUrl, hoy);
  const periodo = opciones.some((o) => o.valor === pedido) ? pedido : "anio";
  const { data, error, isLoading } = useSWR<Respuesta>(
    `/api/dashboard/vista-general/vendido-por-tipo?empresa=${encodeURIComponent(empresa)}&periodo=${periodo}`,
    fetcher,
    { dedupingInterval: 300_000, revalidateOnFocus: false, keepPreviousData: true },
  );
  const r = useMemo(() => (data ? agruparPorTipo(data.articulos) : null), [data]);
  const [abierto, setAbierto] = useState<string | null>(null);
  const max = r ? Math.max(0, ...r.filas.map((f) => f.venta)) : 0;
  // Con «Año» o el mes en curso, el Total es el de Ventas (facturas) y la diferencia va en su fila.
  const comparado = comparacion ? (periodo === "anio" ? comparacion.anio : periodo === "mes" ? comparacion.mes : null) : null;
  const cuadre = r ? totalConFacturas(r.total, comparado?.actual) : null;
  const vacio = r != null && (r.total.venta <= 0 || r.filas.length === 0);

  return (
    <section className={`block rounded-[14px] border border-gray-200 bg-white p-4 ${className}`} data-vendido-por-tipo>
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-medium text-gray-500">{tituloVendido(empresas)}</h2>
        <span className="flex-1" />
        <ChipSelector rotulo="Período" soloValor valor={periodo} opciones={opciones} onCambiar={setPeriodo} />
      </div>

      {error ? (
        <p className="mt-1 text-sm text-gray-500">No se pudo medir</p>
      ) : isLoading && !data ? (
        <div className="mt-3 animate-pulse space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-7 rounded bg-gray-100" />
          ))}
        </div>
      ) : data?.sinTipo ? (
        <p className="mt-2 text-sm text-gray-500">
          {esBoston(empresa) ? "Confecciones Boston" : "Esta empresa"} no tiene el detalle por artículo en Switch.
        </p>
      ) : vacio || !r ? (
        <p className="mt-2 text-sm text-gray-500">
          Sin ventas en este período{r && r.total.venta < 0 ? `. Solo notas de crédito: ${money(r.total.venta)}.` : "."}
        </p>
      ) : (
        <div className="mt-2 text-sm tabular-nums" data-vendido-tabla>
          <div className={`${COLUMNAS} pb-1 text-[12px] font-semibold text-gray-500`}>
            <span className="min-w-0 break-words leading-tight">{rotuloCampo(empresas)}</span>
            <span className="text-right">Venta</span>
            <span className="text-right">Piezas</span>
            <span className="text-right">Utilidad</span>
            <span className="text-right">%</span>
          </div>
          <ul>
            {r.filas.map((f) => {
              const gris = f.tipo.startsWith("Sin ") || f.tipo.startsWith("+");
              return (
                <li key={f.tipo}>
                  <button
                    type="button"
                    onClick={() => setAbierto(f.tipo)}
                    className="block min-h-[44px] w-full rounded-md py-1.5 text-left transition active:bg-gray-50"
                    aria-label={`${f.tipo}: venta ${money(f.venta)}, ${piezasTexto(f.piezas)} piezas. Ver artículos`}
                  >
                    <span className={COLUMNAS}>
                      <span className={`min-w-0 break-words leading-snug ${gris ? "text-gray-500" : "text-gray-900"}`}>{f.tipo.replace(/-/g, "\u2011")}</span>
                      <Celdas f={f} />
                    </span>
                    <span className="mt-1 block h-2 overflow-hidden rounded-full bg-gray-100">
                      <span
                        className={`block h-full rounded-full ${gris ? "bg-gray-300" : "bg-gray-900"}`}
                        style={{ width: `${max > 0 && f.venta > 0 ? Math.max((f.venta / max) * 100, 1.5) : 0}%` }}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {cuadre?.sinDetalle != null && (
            <div className={`${COLUMNAS} min-h-[44px] py-1.5`} data-vendido-sin-detalle>
              <span className="min-w-0 leading-snug text-gray-500">{ROTULO_SIN_DETALLE}</span>
              <span className={`text-right font-semibold ${cuadre.sinDetalle < 0 ? "text-red-700" : "text-gray-900"}`}>{moneyK(cuadre.sinDetalle)}</span>
              <span className="text-right text-gray-500">—</span>
              <span className="text-right text-gray-500">—</span>
              <span />
            </div>
          )}
          <div {...mantenerTotal} className="mt-1 border-t border-gray-200 pt-2" data-vendido-total>
            <div className={COLUMNAS}>
              <span className="font-semibold text-gray-900">Total</span>
              <Celdas f={cuadre?.total ?? r.total} fuerte />
            </div>
            {comparacion && (periodo === "anio" || periodo === "mes") && (
              <VsAnioPasado c={periodo === "anio" ? comparacion.anio : comparacion.mes} rotulo={periodo === "anio" ? comparacion.rotuloAnio : comparacion.rotuloMes} />
            )}
          </div>
        </div>
      )}

      {r && data && (
        <ArticulosDelTipo
          tipo={abierto}
          articulos={abierto ? articulosDeFila(data.articulos, r, abierto) : []}
          variasEmpresas={empresa === VALOR_GRUPO}
          periodo={opciones.find((o) => o.valor === periodo)?.etiqueta ?? ""}
          onCerrar={() => setAbierto(null)}
        />
      )}
    </section>
  );
}

/** «▲ +5% vs 2025» bajo el Total; sin base, no se dibuja. */
function VsAnioPasado({ c, rotulo }: { c: Comparado | null; rotulo: string }) {
  if (!c || c.pct == null) return null;
  const sube = c.pct >= 0;
  return (
    <p data-vendido-vs className={`mt-0.5 text-right text-sm font-medium ${sube ? "text-emerald-700" : "text-red-700"}`}>
      {sube ? "▲ +" : "▼ −"}
      {porcentaje(Math.abs(c.pct))} <span className="font-normal text-gray-500">vs {rotulo}</span>
    </p>
  );
}

function ArticulosDelTipo({
  tipo,
  articulos,
  variasEmpresas,
  periodo,
  onCerrar,
}: {
  tipo: string | null;
  articulos: ArticuloVendido[];
  variasEmpresas: boolean;
  periodo: string;
  onCerrar: () => void;
}) {
  const venta = articulos.reduce((s, a) => s + a.venta, 0);
  const piezas = articulos.reduce((s, a) => s + a.piezas, 0);
  return (
    <BottomSheet open={tipo != null} onClose={onCerrar} abreCompleta>
      <div className="flex items-center justify-between px-1 pb-2">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold text-gray-900">{tipo}</h2>
          <p className="text-sm tabular-nums text-gray-500">
            {periodo} · {money(venta)} · {piezasTexto(piezas)} piezas · {articulos.length.toLocaleString("en-US")} artículos
          </p>
        </div>
        <button type="button" onClick={onCerrar} className="min-h-[44px] px-2 text-[16px] text-blue-600">
          Listo
        </button>
      </div>
      <table className="w-full border-collapse text-sm tabular-nums">
        <thead>
          <tr className="text-left text-[12px] font-semibold text-gray-500">
            <th className="py-2 pr-2">Artículo</th>
            <th className="py-2 pr-2 text-right">Venta</th>
            <th className="py-2 text-right">Piezas</th>
          </tr>
        </thead>
        <tbody>
          {articulos.map((a) => (
            <tr key={`${a.empresa}|${a.codigo}`} className="border-t border-gray-100 align-top">
              <td className="py-2 pr-2">
                <span className="block text-gray-900">{a.descripcion || "(sin descripción)"}</span>
                <span className="block text-[12px] text-gray-500">
                  {a.codigo}
                  {variasEmpresas ? ` · ${nombreCortoEmpresa(a.empresa)}` : ""}
                </span>
              </td>
              <td className={`whitespace-nowrap py-2 pr-2 text-right font-semibold ${a.venta < 0 ? "text-red-700" : "text-gray-900"}`}>
                {money(a.venta)}
              </td>
              <td className={`whitespace-nowrap py-2 text-right ${a.piezas < 0 ? "text-red-700" : "text-gray-600"}`}>{piezasTexto(a.piezas)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </BottomSheet>
  );
}
