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
import { agruparInventarioPorTipo, rotuloCampo } from "@/lib/vista-general/inventario-por-tipo";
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

  return (
    <section data-donde-esta-tu-plata className="col-span-2 rounded-[14px] border border-gray-200 bg-white px-4 pb-3 pt-4 lg:col-span-4">
      <h2 className="text-sm font-semibold text-gray-900">Dónde está tu plata</h2>

      {plata.costo.estado !== "no-maneja" && (
        <Renglon onTocar={() => setAbierto("inventario")} etiqueta="Inventario">
          <Linea rotulo="Inventario a la venta" c={plata.venta} grande />
          <Linea rotulo="Inventario al costo" c={plata.costo} />
          {VG_PLATA_SIN_TOCAR_2026_11 && inv?.antiguedad && <BarraTramos dias={DIAS_INVENTARIO_NUEVO} nuevo={inv.antiguedad.nuevo} viejo={inv.antiguedad.viejo} color="ambar" />}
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
          {VG_PLATA_SIN_TOCAR_2026_11 && r.cxc.estado === "ok" && <BarraTramos dias={120} nuevo={r.cxc.valor.total - r.cxc.valor.mas120} viejo={r.cxc.valor.mas120} color="rojo" />}
          {plata.dias != null && <p className="text-sm tabular-nums text-gray-500">{diasTexto(plata.dias)}</p>}
        </Renglon>
      )}
      {plata.cxp.estado !== "no-maneja" && (
        <Renglon onTocar={() => setAbierto("cxp")} etiqueta="Por pagar">
          <Linea rotulo="Por pagar" c={plata.cxp} negativo />
          {VG_PLATA_SIN_TOCAR_2026_11 && r.cxp.estado === "ok" && <BarraTramos dias={120} nuevo={r.cxp.valor.total - r.cxp.valor.mas120} viejo={r.cxp.valor.mas120} color="ambar" />}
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

const TONO_VIEJO = { rojo: "bg-red-600", ambar: "bg-amber-500" } as const;

/**
 * La barra de Almacenamiento del iPhone: una barra delgada partida en el tramo
 * nuevo (gris oscuro) y el viejo (rojo o ámbar), proporcional al monto, y debajo
 * los dos montos con su punto. Los mismos números de la hoja que abre al tocar.
 */
function BarraTramos({ dias, nuevo, viejo, color }: { dias: number; nuevo: number; viejo: number; color: keyof typeof TONO_VIEJO }) {
  const total = Math.max(nuevo, 0) + Math.max(viejo, 0);
  const pctViejo = total > 0 ? (Math.max(viejo, 0) / total) * 100 : 0;
  const rotulo = (tono: string, texto: string, v: number) => (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className={`inline-block h-2 w-2 rounded-full ${tono}`} />
      {texto} <span className="font-medium text-gray-900">{montoCorto(v)}</span>
    </span>
  );
  return (
    <span data-barra-tramos className="mb-1.5 mt-1.5 block">
      <span className="flex h-2 overflow-hidden rounded-full bg-gray-100">
        <span className="h-full bg-gray-700" style={{ width: `${100 - pctViejo}%` }} />
        <span className={`h-full ${TONO_VIEJO[color]}`} style={{ width: `${pctViejo}%` }} />
      </span>
      <span className="mt-1 flex justify-between gap-3 text-sm tabular-nums text-gray-500">
        {rotulo("bg-gray-700", `0-${dias} días`, nuevo)}
        {rotulo(TONO_VIEJO[color], `+${dias} días`, viejo)}
      </span>
    </span>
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
