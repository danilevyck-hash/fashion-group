"use client";

// Vista general › «Dónde está tu plata» (`VG_PLATA_2026_11`, mockups v7 y v8).
// Una tarjeta: inventario a la venta y al costo, por cobrar, por pagar y capital
// de trabajo. Cada renglón se toca y abre su detalle sin alargar la pantalla:
// Inventario → por rubro / subrubro / marca de Switch (unidades · valor de venta ·
// al costo) y sus 90 días;
// Por cobrar y Por pagar → sus 120 días. Las cuentas viven en `lib/vista-general/plata.ts`.

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { BottomSheet } from "@/components/ui";
import { DIAS_INVENTARIO_NUEVO } from "@/lib/ui/inventario-90-dias-2026-11";
import { montoCorto, type Celda, type Resumen } from "@/lib/vista-general/hoy";
import { apartadoTexto, diasTexto, mesesTexto, type Plata } from "@/lib/vista-general/plata";
import { agruparInventarioPorTipo, rotuloCampo, type TipoInventario } from "@/lib/vista-general/inventario-por-tipo";
import { VG_PLATA_SIN_TOCAR_2026_11 } from "@/lib/ui/vista-general-todo-a-la-vista-2026-11";

type Detalle = "inventario" | "cxc" | "cxp" | null;

const unidades = (n: number) => Math.round(n).toLocaleString("en-US");
/** En el desglose los montos chicos van completos («$1,119», no «$1k»). */
const monto = (n: number) => (n >= 1e4 || n <= -1e4 ? montoCorto(n) : `${n < 0 ? "-" : ""}$${Math.round(Math.abs(n)).toLocaleString("en-US")}`);

export default function DondeEstaTuPlata({
  plata,
  r,
  keys,
  nombreEmpresa,
  rotuloMes,
  anio,
  enlaceCxc,
  enlaceCxp,
  enlaceInventario,
}: {
  plata: Plata;
  r: Resumen;
  keys: readonly string[];
  nombreEmpresa: string;
  rotuloMes: string;
  anio: number;
  enlaceCxc: string | null;
  enlaceCxp: string | null;
  enlaceInventario: string | null;
}) {
  const [abierto, setAbierto] = useState<Detalle>(null);
  const inv = r.inventario.estado === "ok" ? r.inventario.valor : null;
  const tipos = useMemo(() => (inv?.porTipo ? agruparInventarioPorTipo(inv.porTipo, keys) : null), [inv, keys]);
  const cerrar = () => setAbierto(null);

  if (VG_PLATA_SIN_TOCAR_2026_11) {
    const apartado =
      plata.venta.estado === "ok" && plata.ventaDisponible != null ? apartadoTexto(plata.venta.valor, plata.ventaDisponible, montoCorto) : null;
    return (
      <section data-donde-esta-tu-plata data-plata-a-la-vista className="col-span-2 rounded-[14px] border border-gray-200 bg-white px-4 pb-3 pt-4 lg:col-span-4">
        <h2 className="text-sm font-semibold text-gray-900">Dónde está tu plata</h2>
        <div className="lg:grid lg:grid-cols-3 lg:gap-x-8">
          {plata.costo.estado !== "no-maneja" && (
            <Bloque>
              <Cabeza rotulo="Inventario a la venta" c={plata.venta} href={enlaceInventario} grande />
              <Cabeza rotulo="Inventario al costo" c={plata.costo} />
              {inv?.antiguedad && (
                <>
                  <Sub rotulo={`0-${DIAS_INVENTARIO_NUEVO} días`} v={inv.antiguedad.nuevo} />
                  <Sub rotulo={`Más de ${DIAS_INVENTARIO_NUEVO} días`} v={inv.antiguedad.viejo} />
                  {Math.round(inv.antiguedad.sinFecha) > 0 && <Sub rotulo="Sin fecha de llegada" v={inv.antiguedad.sinFecha} />}
                </>
              )}
              {apartado && <p className="mt-1 text-sm tabular-nums text-gray-500">{apartado}</p>}
              {plata.meses != null && <p className="text-sm tabular-nums text-gray-500">{mesesTexto(plata.meses)}</p>}
              {tipos && tipos.length > 0 && <InventarioPorTipo tipos={tipos} rotulo={rotuloCampo(keys)} className="lg:hidden" />}
            </Bloque>
          )}
          {plata.cxc.estado !== "no-maneja" && (
            <Bloque>
              <Cabeza rotulo="Por cobrar" c={plata.cxc} href={enlaceCxc} />
              {plata.dias != null && <p className="text-sm tabular-nums text-gray-500">{diasTexto(plata.dias)}</p>}
              {r.cxc.estado === "ok" && (
                <>
                  <Sub rotulo="0-120 días" v={r.cxc.valor.total - r.cxc.valor.mas120} />
                  <Sub rotulo="Más de 120 días" v={r.cxc.valor.mas120} rojo={r.cxc.valor.mas120 > 0} />
                </>
              )}
              {r.cobros.estado === "ok" && (
                <div className="mt-2">
                  <Sub rotulo={`Cobrado en ${rotuloMes}`} v={r.cobros.valor} />
                  {r.cobrosAnio.estado === "ok" && <Sub rotulo={`Cobrado en ${anio}`} v={r.cobrosAnio.valor} />}
                </div>
              )}
            </Bloque>
          )}
          {plata.cxp.estado !== "no-maneja" && (
            <Bloque>
              <Cabeza rotulo="Por pagar" c={plata.cxp} href={enlaceCxp} negativo />
              {r.cxp.estado === "ok" && (
                <>
                  <Sub rotulo="0-120 días" v={r.cxp.valor.total - r.cxp.valor.mas120} />
                  <Sub rotulo="Más de 120 días" v={r.cxp.valor.mas120} />
                </>
              )}
            </Bloque>
          )}
        </div>
        {/* En la computadora el desglose va a todo el ancho, bajo las tres columnas. */}
        {plata.costo.estado !== "no-maneja" && tipos && tipos.length > 0 && (
          <InventarioPorTipo tipos={tipos} rotulo={`Inventario por ${rotuloCampo(keys).toLowerCase()}`} className="mt-4 hidden lg:block" />
        )}
        {plata.capital != null && (
          <div className="mt-3 border-t-[1.5px] border-gray-900 pt-2">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-base font-bold text-gray-900">Capital de trabajo</span>
              <span className={`text-2xl font-extrabold tabular-nums ${plata.capital < 0 ? "text-red-700" : "text-gray-900"}`}>{montoCorto(plata.capital)}</span>
            </div>
            <p className="text-sm text-gray-500">Inventario al costo + por cobrar − por pagar</p>
          </div>
        )}
      </section>
    );
  }

  return (
    <section data-donde-esta-tu-plata className="col-span-2 rounded-[14px] border border-gray-200 bg-white px-4 pb-3 pt-4 lg:col-span-4">
      <h2 className="text-sm font-semibold text-gray-900">Dónde está tu plata</h2>

      {plata.costo.estado !== "no-maneja" && (
        <Renglon onTocar={() => setAbierto("inventario")} etiqueta="Inventario">
          <Linea rotulo="Inventario a la venta" c={plata.venta} grande />
          <Linea rotulo="Inventario al costo" c={plata.costo} />
          {plata.venta.estado === "ok" && plata.ventaDisponible != null && (() => {
            const t = apartadoTexto(plata.venta.valor, plata.ventaDisponible, montoCorto);
            return t ? <p className="text-sm tabular-nums text-gray-500">{t}</p> : null;
          })()}
          {plata.meses != null && <p className="text-sm tabular-nums text-gray-500">{mesesTexto(plata.meses)}</p>}
        </Renglon>
      )}
      {plata.cxc.estado !== "no-maneja" && (
        <Renglon onTocar={() => setAbierto("cxc")} etiqueta="Por cobrar">
          <Linea rotulo="Por cobrar" c={plata.cxc} />
          {plata.dias != null && <p className="text-sm tabular-nums text-gray-500">{diasTexto(plata.dias)}</p>}
        </Renglon>
      )}
      {plata.cxp.estado !== "no-maneja" && (
        <Renglon onTocar={() => setAbierto("cxp")} etiqueta="Por pagar">
          <Linea rotulo="Por pagar" c={plata.cxp} negativo />
        </Renglon>
      )}
      {plata.capital != null && (
        <div className="mt-1 border-t-[1.5px] border-gray-900 pt-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-base font-bold text-gray-900">Capital de trabajo</span>
            <span className={`text-2xl font-extrabold tabular-nums ${plata.capital < 0 ? "text-red-700" : "text-gray-900"}`}>{montoCorto(plata.capital)}</span>
          </div>
          <p className="text-sm text-gray-500">Inventario al costo + por cobrar − por pagar</p>
        </div>
      )}

      <BottomSheet open={abierto === "inventario"} onClose={cerrar} abreCompleta>
        <Encabezado titulo={`Inventario por ${rotuloCampo(keys).toLowerCase()}`} subtitulo={`${nombreEmpresa} · existencia de hoy`} onCerrar={cerrar} />
        {tipos && tipos.length > 0 && inv ? (
          <table data-inventario-por-tipo className="w-full border-collapse text-[15px] tabular-nums">
            <thead>
              <tr className="text-[12px] font-semibold text-gray-500">
                <th className="py-2 text-left">{rotuloCampo(keys)}</th>
                <th className="py-2 text-right">Unidades</th>
                <th className="py-2 text-right">Valor de venta</th>
              </tr>
            </thead>
            <tbody>
              {tipos.map((t) => (
                <tr key={t.tipo} className="border-t border-gray-100 align-top">
                  <td className="py-2 pr-2 text-gray-900">{t.tipo}</td>
                  <td className="py-2 text-right text-gray-900">{unidades(t.unidades)}</td>
                  <td className="py-2 text-right">
                    <span className="block font-semibold text-gray-900">{monto(t.venta)}</span>
                    <span className="block text-[12px] text-gray-500">{monto(t.costo)} al costo</span>
                  </td>
                </tr>
              ))}
              <tr className="border-t-[1.5px] border-gray-900 align-top font-bold">
                <td className="py-2">Total</td>
                <td className="py-2 text-right">{unidades(tipos.reduce((s, t) => s + t.unidades, 0))}</td>
                <td className="py-2 text-right">
                  <span className="block">{monto(tipos.reduce((s, t) => s + t.venta, 0))}</span>
                  <span className="block text-[12px] font-normal text-gray-500">{monto(tipos.reduce((s, t) => s + t.costo, 0))} al costo</span>
                </td>
              </tr>
            </tbody>
          </table>
        ) : (
          <p className="py-2 text-sm text-gray-500">No se pudo medir el desglose del inventario.</p>
        )}
        {inv?.antiguedad && (
          <Tramos
            izq={{ v: inv.antiguedad.nuevo, r: `Hasta ${DIAS_INVENTARIO_NUEVO} días` }}
            der={{ v: inv.antiguedad.viejo, r: `Más de ${DIAS_INVENTARIO_NUEVO} días` }}
            nota={Math.round(inv.antiguedad.sinFecha) > 0 ? `Sin fecha de llegada: ${montoCorto(inv.antiguedad.sinFecha)}` : null}
          />
        )}
        <Ir href={enlaceInventario} rotulo="Abrir Consulta de artículos" />
      </BottomSheet>

      <BottomSheet open={abierto === "cxc"} onClose={cerrar}>
        <Encabezado titulo="Por cobrar" subtitulo={nombreEmpresa} onCerrar={cerrar} />
        {r.cxc.estado === "ok" && (
          <Tramos
            izq={{ v: r.cxc.valor.total - r.cxc.valor.mas120, r: "Hasta 120 días" }}
            der={{ v: r.cxc.valor.mas120, r: "Más de 120 días", rojo: r.cxc.valor.mas120 > 0 }}
          />
        )}
        {r.cobros.estado === "ok" && (
          <Tramos
            izq={{ v: r.cobros.valor, r: `Cobrado en ${rotuloMes}` }}
            der={r.cobrosAnio.estado === "ok" ? { v: r.cobrosAnio.valor, r: `Cobrado en ${anio}` } : null}
          />
        )}
        <Ir href={enlaceCxc} rotulo="Abrir Cuentas por cobrar" />
      </BottomSheet>

      <BottomSheet open={abierto === "cxp"} onClose={cerrar}>
        <Encabezado titulo="Por pagar" subtitulo={nombreEmpresa} onCerrar={cerrar} />
        {r.cxp.estado === "ok" && (
          <Tramos izq={{ v: r.cxp.valor.total - r.cxp.valor.mas120, r: "Hasta 120 días" }} der={{ v: r.cxp.valor.mas120, r: "Más de 120 días" }} />
        )}
        <Ir href={enlaceCxp} rotulo="Abrir Proveedores" />
      </BottomSheet>
    </section>
  );
}

/** Un bloque de la tarjeta sin tocar: Inventario · Por cobrar · Por pagar (columnas en la computadora). */
function Bloque({ children }: { children: ReactNode }) {
  return <div className="mt-2 border-t border-gray-100 pt-2 first:mt-1 first:border-t-0 first:pt-0 lg:mt-1 lg:border-t-0 lg:pt-0">{children}</div>;
}

/** El renglón principal: rótulo (con › a su módulo) y la cifra a la derecha. */
function Cabeza({ rotulo, c, href = null, grande = false, negativo = false }: { rotulo: string; c: Celda<number>; href?: string | null; grande?: boolean; negativo?: boolean }) {
  const valor = c.estado === "ok" ? (negativo ? `−${montoCorto(c.valor)}` : montoCorto(c.valor)) : "—";
  return (
    <div className="flex min-h-[36px] items-baseline justify-between gap-3 py-0.5">
      {href ? (
        <Link href={href} className="text-base text-gray-900 transition active:opacity-60">
          {rotulo}
          <span aria-hidden className="ml-1 text-gray-400">›</span>
        </Link>
      ) : (
        <span className="text-base text-gray-900">{rotulo}</span>
      )}
      <span className={`tabular-nums ${grande ? "text-2xl font-extrabold" : "text-lg font-semibold"} ${negativo && c.estado === "ok" ? "text-red-700" : "text-gray-900"}`}>{valor}</span>
    </div>
  );
}

/** Un tramo bajo su renglón: rótulo gris con sangría y la cifra alineada con la de arriba. */
function Sub({ rotulo, v, rojo = false }: { rotulo: string; v: number; rojo?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5 pl-3 text-[15px]">
      <span className="text-gray-600">{rotulo}</span>
      <span className={`tabular-nums font-medium ${rojo ? "text-red-700" : "text-gray-900"}`}>{montoCorto(v)}</span>
    </div>
  );
}

/** Rótulo · Unidades · Venta · Costo: el mismo desglose de la hoja, en la tarjeta. */
const COLS_INV = "grid grid-cols-[minmax(0,1fr)_4rem_4rem_4rem] lg:grid-cols-[minmax(0,1fr)_8rem_8rem_8rem] items-baseline gap-x-2";

function InventarioPorTipo({ tipos, rotulo, className = "" }: { tipos: TipoInventario[]; rotulo: string; className?: string }) {
  const tot = tipos.reduce((a, t) => ({ unidades: a.unidades + t.unidades, venta: a.venta + t.venta, costo: a.costo + t.costo }), { unidades: 0, venta: 0, costo: 0 });
  const fila = (t: { tipo: string; unidades: number; venta: number; costo: number }, total = false) => (
    <div key={t.tipo} className={`${COLS_INV} py-1 ${total ? "border-t border-gray-200 font-semibold text-gray-900" : "border-t border-gray-100"}`}>
      <span className={`min-w-0 break-words leading-snug ${!total && (t.tipo.startsWith("Sin ") || t.tipo.startsWith("+")) ? "text-gray-500" : "text-gray-900"}`}>{t.tipo.replace(/-/g, "\u2011")}</span>
      <span className="text-right text-gray-600">{unidades(t.unidades)}</span>
      <span className="text-right font-semibold text-gray-900">{monto(t.venta)}</span>
      <span className="text-right text-gray-600">{monto(t.costo)}</span>
    </div>
  );
  return (
    <div data-inventario-por-tipo className={`mt-2 text-sm tabular-nums ${className}`}>
      <div className={`${COLS_INV} pb-1 text-[12px] font-semibold text-gray-500`}>
        <span className="min-w-0 break-words leading-tight">{rotulo}</span>
        <span className="text-right">Unidades</span>
        <span className="text-right">Venta</span>
        <span className="text-right">Costo</span>
      </div>
      {tipos.map((t) => fila(t))}
      {fila({ tipo: "Total", ...tot }, true)}
    </div>
  );
}

function Renglon({ onTocar, etiqueta, children }: { onTocar: () => void; etiqueta: string; children: ReactNode }) {
  return (
    <button
      type="button"
      data-renglon-plata={etiqueta}
      aria-label={`${etiqueta}: ver detalle`}
      onClick={onTocar}
      className="-mx-2 block w-[calc(100%+1rem)] rounded-lg px-2 py-1.5 text-left transition hover:bg-gray-50 active:scale-[0.99]"
    >
      {children}
    </button>
  );
}

function Linea({ rotulo, c, grande = false, negativo = false }: { rotulo: string; c: Celda<number>; grande?: boolean; negativo?: boolean }) {
  const valor = c.estado === "ok" ? (negativo ? `−${montoCorto(c.valor)}` : montoCorto(c.valor)) : "—";
  return (
    <span className="flex items-baseline justify-between gap-3 py-0.5">
      <span className="text-base text-gray-900">
        {rotulo}
        <span aria-hidden className="ml-1 text-gray-400">›</span>
      </span>
      <span className={`tabular-nums ${grande ? "text-2xl font-extrabold" : "text-lg font-semibold"} ${negativo && c.estado === "ok" ? "text-red-700" : "text-gray-900"}`}>
        {valor}
      </span>
    </span>
  );
}

function Encabezado({ titulo, subtitulo, onCerrar }: { titulo: string; subtitulo: string; onCerrar: () => void }) {
  return (
    <div className="flex items-center justify-between px-1 pb-2">
      <div className="min-w-0">
        <h2 className="text-[17px] font-semibold text-gray-900">{titulo}</h2>
        <p className="text-sm text-gray-500">{subtitulo}</p>
      </div>
      <button type="button" onClick={onCerrar} className="min-h-[44px] px-2 text-[16px] text-blue-600">
        Listo
      </button>
    </div>
  );
}

type Celdita = { v: number; r: string; rojo?: boolean };

function Tramos({ izq, der, nota = null }: { izq: Celdita; der: Celdita | null; nota?: string | null }) {
  const celda = (c: Celdita) => (
    <div className="min-w-0">
      <p className={`text-lg font-semibold tabular-nums ${c.rojo ? "text-red-700" : "text-gray-900"}`}>{montoCorto(c.v)}</p>
      <p className="text-sm text-gray-500">{c.r}</p>
    </div>
  );
  return (
    <div className="mt-3 border-t border-gray-100 pt-3">
      <div className="grid grid-cols-2 gap-2">
        {celda(izq)}
        {der && celda(der)}
      </div>
      {nota && <p className="mt-2 text-sm tabular-nums text-gray-500">{nota}</p>}
    </div>
  );
}

function Ir({ href, rotulo }: { href: string | null; rotulo: string }) {
  if (!href) return null;
  return (
    <Link href={href} className="mt-4 block min-h-[44px] rounded-md border border-gray-200 px-4 py-3 text-center text-sm font-medium text-gray-900 transition hover:bg-gray-50 active:scale-[0.97]">
      {rotulo}
    </Link>
  );
}
