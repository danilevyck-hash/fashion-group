"use client";

// «Marcaciones del día» (29-nov-2026, solo admin): todas las marcas de un día,
// teléfono y relojes. Solo lee `GET /api/marcacion/dia`; el permiso lo decide
// el servidor. Ver `lib/ui/marcacion-todos-del-dia-2026-11.ts`.

import { useEffect, useState } from "react";
import SelectorDia, { useDiaMarcaciones } from "@/components/asistencia/SelectorDia";
import { capitalizarNombre } from "@/lib/nombre-en-pantalla";
import { horaAmPm } from "@/lib/marcacion/marcacion";
import { SIN_MARCAS_TODOS, TITULO_TODOS_DEL_DIA } from "@/lib/ui/marcacion-todos-del-dia-2026-11";
import { COLUMNAS_DEL_DIA, MARCACIONES_POR_PERSONA, porPersona } from "@/lib/ui/marcaciones-por-persona-2026-11";
import { ChipSelector } from "@/components/celular/BarraDeControles";
import { LineaBuscarYCapsulas } from "@/components/filtros/FiltroA";
import { VacioDeBusqueda } from "@/components/BuscadorDeLista";
import { LIMPIAR_BUSQUEDA, VACIO_BUSQUEDA, filtrarPorTexto } from "@/lib/buscar-en-lista";
import { MARCACIONES_BUSCADOR_2026_11 } from "@/lib/ui/marcaciones-buscador-2026-11";
import { useUrlState } from "@/lib/hooks/useUrlState";
import { PARAM_EMPRESA, TODAS, filtrarPorEmpresa, opcionesDeEmpresa } from "@/lib/asistencia/empresa-para-todo";
import { APARTE_EN_EL_SELECTOR, FILTRO_FASHION_GROUP_2026_11, ROTULO_OTRAS } from "@/lib/ui/filtro-fashion-group-2026-11";

// Las MISMAS opciones del selector de Asistencia (la pantalla es solo de admin),
// con Boston y Multifashion aparte, como en Vista general.
const OPCIONES_EMPRESA = opcionesDeEmpresa("admin").map((o) => ({
  valor: o.clave,
  etiqueta: o.etiqueta,
  ...(APARTE_EN_EL_SELECTOR.includes(o.clave) ? { grupo: ROTULO_OTRAS } : {}),
}));

interface Fila {
  codigo: string;
  nombre: string;
  ocurrioEn: string;
  origen: string;
  empresa?: string | null;
}

const REJILLA = "grid grid-cols-4 gap-x-2 gap-y-1 sm:grid-cols-[minmax(0,1fr)_repeat(4,96px)]";

export default function MarcacionesDelDia() {
  const { dia } = useDiaMarcaciones();
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [empresaUrl, setEmpresa] = useUrlState(PARAM_EMPRESA, TODAS);
  const empresa = OPCIONES_EMPRESA.some((o) => o.valor === empresaUrl) ? empresaUrl : TODAS;
  const [busqueda, setBusqueda] = useState("");
  const deLaEmpresa = filas && FILTRO_FASHION_GROUP_2026_11 ? filtrarPorEmpresa(filas, empresa) : filas;
  const vistas =
    deLaEmpresa && MARCACIONES_BUSCADOR_2026_11
      ? filtrarPorTexto(deLaEmpresa, busqueda, (f) => [f.nombre, f.codigo])
      : deLaEmpresa;
  const sinCoincidencias = !!deLaEmpresa?.length && vistas?.length === 0;
  const chipEmpresa = FILTRO_FASHION_GROUP_2026_11 && (
    <ChipSelector rotulo="Empresa" soloValor valor={empresa} opciones={OPCIONES_EMPRESA} onCambiar={setEmpresa} />
  );

  useEffect(() => {
    let vivo = true;
    setFilas(null);
    setError(null);
    fetch(`/api/marcacion/dia?dia=${dia}`, { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!vivo) return;
        if (!r.ok) setError(j.error || "No se pudieron leer las marcaciones. Intenta de nuevo.");
        else setFilas((j.filas ?? []) as Fila[]);
      })
      .catch(() => vivo && setError("Sin conexión. Intenta de nuevo cuando tengas señal."));
    return () => {
      vivo = false;
    };
  }, [dia]);

  return (
    <section data-marcaciones-del-dia className="mt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="text-[17px] font-semibold">{TITULO_TODOS_DEL_DIA}</h2>
        <div className="flex min-w-0 items-center gap-2">
          {!MARCACIONES_BUSCADOR_2026_11 && chipEmpresa}
          <SelectorDia />
        </div>
      </div>
      {/* El buscador «donde siempre»: el MISMO de Asistencia › Reporte, con la empresa a la derecha. */}
      {MARCACIONES_BUSCADOR_2026_11 && (
        <LineaBuscarYCapsulas className="mb-3 w-full" busqueda={busqueda} onBuscar={setBusqueda} placeholder="Buscar colaborador">
          {chipEmpresa}
        </LineaBuscarYCapsulas>
      )}
      {error && <p className="py-4 text-[14px] text-gray-600">{error}</p>}
      {!error && filas === null && <p className="py-4 text-[14px] text-gray-500">Cargando…</p>}
      {!error && sinCoincidencias && (
        <VacioDeBusqueda texto={VACIO_BUSQUEDA} onLimpiar={() => setBusqueda("")} rotulo={LIMPIAR_BUSQUEDA} />
      )}
      {!error && !sinCoincidencias && vistas?.length === 0 && <p className="py-6 text-center text-[15px] text-gray-500">{SIN_MARCAS_TODOS}</p>}
      {MARCACIONES_POR_PERSONA && !error && vistas && vistas.length > 0 && (
        <div data-por-persona className="text-[15px] tabular-nums">
          {/* Un renglón por persona: en el celular el nombre arriba y sus horas
              abajo; en la computadora todo en una línea. */}
          <div className={`${REJILLA} pb-2 text-[12px] font-semibold text-gray-500`}>
            <span className="hidden sm:block" />
            {COLUMNAS_DEL_DIA.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </div>
          {porPersona(vistas).map((p) => {
            const abierto = abierta === p.codigo;
            return (
              <div key={p.codigo} className="border-t border-gray-100">
                <button
                  type="button"
                  aria-expanded={abierto}
                  onClick={() => setAbierta(abierto ? null : p.codigo)}
                  className={`${REJILLA} min-h-[44px] w-full py-2.5 text-left active:bg-gray-50`}
                >
                  <span className="col-span-4 truncate font-medium sm:col-span-1">
                    {capitalizarNombre(p.nombre) || `Código ${p.codigo}`}
                  </span>
                  {COLUMNAS_DEL_DIA.map((c, i) => {
                    const m = p.marcas[i];
                    return (
                      <span key={c} className={`whitespace-nowrap ${m ? "" : "text-gray-400"}`}>
                        {m ? horaAmPm(m.ocurrioEn) : "—"}
                      </span>
                    );
                  })}
                </button>
                {abierto && (
                  <ul className="pb-3 text-[14px] text-gray-600">
                    {p.marcas.map((m, i) => (
                      <li key={`${m.ocurrioEn}-${i}`} className="flex justify-between py-1">
                        <span>{horaAmPm(m.ocurrioEn)}</span>
                        <span>{m.origen}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
      {!MARCACIONES_POR_PERSONA && !error && vistas && vistas.length > 0 && (
        <table className="w-full table-fixed border-collapse text-[15px] tabular-nums">
          <colgroup>
            <col className="w-[84px]" />
            <col />
            <col className="w-[120px]" />
          </colgroup>
          <thead>
            <tr>
              {["Hora", "Colaborador", "Origen"].map((c, i) => (
                <th key={c} className={`px-1 py-2.5 text-[12px] font-semibold text-gray-500 ${i === 2 ? "text-right" : "text-left"}`}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {vistas.map((f, i) => (
              <tr key={`${f.ocurrioEn}-${f.codigo}-${i}`} className="border-t border-gray-100">
                <td className="whitespace-nowrap px-1 py-2.5">{horaAmPm(f.ocurrioEn)}</td>
                <td className="truncate px-1 py-2.5">{capitalizarNombre(f.nombre) || `Código ${f.codigo}`}</td>
                <td className="truncate px-1 py-2.5 text-right text-gray-600">{f.origen}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
