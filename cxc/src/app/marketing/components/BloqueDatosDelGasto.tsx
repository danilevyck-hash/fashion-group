"use client";

// ============================================================================
// EL PASO «DE QUIÉN ES» de la puerta «＋ Gasto» (22-sep-2026, pieza A).
//
// Lo que Daniel definió, en este orden y sin más:
//   · MARCA — UNA, obligatoria, en un desplegable. Si la puerta se abrió
//     desde la página de una marca, viene puesta con «Cambiar» (no se pregunta
//     dos veces). En un pago de impulsadora la marca es LA DE ELLA y se
//     enseña fija: una impulsadora es de una marca (`impulsadoras.ts`).
//   · TIENDA — del directorio (`ClientePicker`, por CÓDIGO, sin salida a
//     mano) o «General». Daniel: *«si es de una tienda [la tienda] es
//     obligatoria»*. Si la puerta se abrió desde una tienda, viene puesta y no
//     se pregunta.
//   · «SE REPORTA A LA MARCA» — casilla PRENDIDA por defecto. Daniel: *«hay
//     gastos o muebles que son para tienda pero no quiero reportar como gastos
//     pero saber que existen»*.
//   · NOTA — qué fue («Apertura», «Remodelación»). Libre y opcional: es lo
//     que queda del proyecto que se fue.
//
// Este bloque solo DIBUJA y avisa (`onChange`); la regla de qué falta vive en
// `lib/marketing/puerta-gasto.ts` y la aplica la puerta al botón Continuar.
// ============================================================================

import { useState } from "react";
import ClientePicker from "@/components/ClientePicker";
import { CODIGOS_FUERA_DE_TIENDA_MARKETING, TIENDA_GENERAL } from "@/lib/marketing/gasto";
import type { DatosDelGasto } from "@/lib/marketing/puerta-gasto";
import type { MkMarca } from "@/lib/marketing/types";
import {
  ENLACE,
  MARKETING_APPLE_2026_10,
  observacionesAbiertas,
  seReportaAbierto,
} from "@/lib/marketing/marketing-2026-10";
import {
  MKT_PROVEEDORES_2026_10,
  ROTULO_SIN_TIENDA,
} from "@/lib/marketing/proveedores-2026-10";
import BloqueDestinoDelGasto, { type DestinoDelGasto } from "./BloqueDestinoDelGasto";

export interface TiendaElegida {
  codigo: string;
  nombre: string;
}

interface Props {
  datos: DatosDelGasto;
  onChange: (siguiente: DatosDelGasto) => void;
  /** Ya ordenadas por la puerta. */
  marcas: MkMarca[];
  /** La marca de la página desde la que se abrió (renglón fijo con «Cambiar»). */
  marcaInicial?: MkMarca | null;
  /** En un pago de impulsadora: la marca de ella, fija. `undefined` = no aplica. */
  marcaDeImpulsadora?: MkMarca | null;
  /** La tienda desde la que se abrió la puerta: viene puesta, no se pregunta. */
  tiendaInicial?: TiendaElegida | null;
  /**
   * 🔴 SIN EL RENGLÓN DE LA MARCA (22-sep-2026, los remates). Lo usa el
   * formulario de EDICIÓN, donde la marca ya tiene su propio control y
   * preguntarla dos veces en la misma pantalla es peor que no preguntarla.
   * Sin la prop, el bloque es EXACTAMENTE el de la puerta «＋ Gasto».
   */
  sinMarca?: boolean;
  /**
   * 🔴 PROVEEDORES (6-oct-2026, `MKT_PROVEEDORES_2026_10`). Con esto puesto, el
   * renglón de la MARCA lo dibuja `BloqueDestinoDelGasto`, que pregunta lo
   * mismo con tres respuestas (una marca completo · una marca la mitad ·
   * ninguna marca). Sin esto, el bloque es EXACTAMENTE el de hoy.
   */
  destino?: {
    valor: DestinoDelGasto;
    onChange: (v: DestinoDelGasto) => void;
    proveedor?: string;
  } | null;
  /**
   * 🔴 LA TIENDA ES UN BUSCADOR, NO UN PAR DE BOTONES (7-oct-2026, ficha de
   * edición). Daniel: el par «Tienda» / «Sin tienda» «no es la forma de decir
   * que un campo está vacío». Con esto puesto, el campo de buscar SIEMPRE se
   * dibuja —vacío = sin tienda, como «Se cobra a» con «A cargo de la
   * empresa»— y «Sin tienda» pasa a ser un enlace que lo vacía, no un botón
   * co-igual. Sin la prop, los dos botones de siempre.
   */
  tiendaComoBuscador?: boolean;
  /**
   * 🔴 SOLO LO COBRABLE (7-oct-2026, apagado): sin «Se reporta a la marca».
   * Lo dice «Se cobra › No recuperable». Sin la prop, como siempre.
   */
  sinSeReporta?: boolean;
}

const CAMPO =
  "w-full rounded-md border border-gray-300 px-3 py-2 min-h-[44px] text-base sm:text-sm focus:border-black focus:outline-none bg-white";

export default function BloqueDatosDelGasto({
  datos,
  onChange,
  marcas,
  marcaInicial = null,
  marcaDeImpulsadora,
  tiendaInicial = null,
  sinMarca = false,
  destino = null,
  tiendaComoBuscador = false,
  sinSeReporta = false,
}: Props) {
  const [cambiandoMarca, setCambiandoMarca] = useState(false);
  // 🔴 MARKETING_APPLE_2026_10: lo que casi nunca se toca va detrás de un
  // enlace (medido: «se reporta» prendido en 104 de 104; nota en 4 de 103).
  const [abrioSeReporta, setAbrioSeReporta] = useState(false);
  const [abrioObservaciones, setAbrioObservaciones] = useState(false);
  const verSeReporta =
    !sinSeReporta && (!MARKETING_APPLE_2026_10 || seReportaAbierto(datos.seReporta, abrioSeReporta));
  const verNota = !MARKETING_APPLE_2026_10 || observacionesAbiertas(datos.nota, abrioObservaciones);
  const esImpulsadora = marcaDeImpulsadora !== undefined;
  const marcaElegida = marcas.find((m) => m.id === datos.marcaId) ?? null;
  const marcaFijaVisible =
    !esImpulsadora && !!marcaInicial && !cambiandoMarca && !!marcaElegida;

  const cambiar = (parte: Partial<DatosDelGasto>) => onChange({ ...datos, ...parte });

  // 🔴 AL EDITAR, LA TIENDA QUE YA TIENE SE DICE. De la fila guardada solo
  // viene el CÓDIGO (`tienda_codigo`, D-25) — el nombre no está —, así que se
  // enseña el código tal cual en vez de dejar el campo en blanco, que se
  // leería como «no tiene tienda». 🔴 No se busca el nombre en el directorio:
  // acá no puede haber una segunda puerta al directorio; la única es el
  // `ClientePicker` de abajo (candado `un-solo-selector-de-cliente`).
  const codigoSinNombre =
    datos.esDeTienda && datos.tiendaCodigo.trim() !== "" && datos.tiendaNombre.trim() === ""
      ? datos.tiendaCodigo.trim().toUpperCase()
      : null;

  return (
    <div className="space-y-5">
      {/* 🔴 PROVEEDORES (6-oct-2026): la MARCA pasa a ser «a quién se le pasa»,
          con cuatro respuestas. Sin la prop o con el interruptor apagado, abajo
          se dibuja el renglón de la marca de siempre, intacto. */}
      {!sinMarca && MKT_PROVEEDORES_2026_10 && destino && !esImpulsadora && (
        <BloqueDestinoDelGasto
          valor={destino.valor}
          onChange={destino.onChange}
          marcaId={datos.marcaId}
          onMarcaId={(id) => cambiar({ marcaId: id })}
          marcas={marcas}
          marcaFija={marcaInicial && !cambiandoMarca ? marcaInicial : null}
          onCambiarMarcaFija={marcaInicial ? () => setCambiandoMarca(true) : undefined}
          proveedor={destino.proveedor ?? ""}
        />
      )}

      {/* ─── MARCA ─────────────────────────────────────────────────────── */}
      {!sinMarca && !(MKT_PROVEEDORES_2026_10 && destino && !esImpulsadora) && (
      <div>
        <label htmlFor="gasto-marca" className="block text-sm font-medium text-gray-700 mb-1">
          Marca{!MARKETING_APPLE_2026_10 && <span className="text-red-500 ml-0.5">*</span>}
        </label>
        {esImpulsadora ? (
          <div
            data-testid="marca-de-impulsadora"
            className="rounded-md border border-gray-200 bg-gray-50 px-3 min-h-[44px] py-2 text-sm flex items-center"
          >
            {marcaDeImpulsadora ? (
              <span className="text-gray-900 font-medium">{marcaDeImpulsadora.nombre}</span>
            ) : (
              <span className="text-gray-500">Selecciona la impulsadora: la marca es la de ella.</span>
            )}
          </div>
        ) : marcaFijaVisible ? (
          <div className="flex items-center justify-between gap-3 rounded-md border border-gray-200 bg-gray-50 px-3 min-h-[44px] py-2">
            <span className="text-sm text-gray-900 font-medium truncate">{marcaElegida!.nombre}</span>
            <button
              type="button"
              onClick={() => setCambiandoMarca(true)}
              className={`shrink-0 text-sm transition min-h-[44px] -my-2 inline-flex items-center ${MARKETING_APPLE_2026_10 ? ENLACE : "text-blue-600 hover:text-blue-800"}`}
            >
              Cambiar
            </button>
          </div>
        ) : marcas.length === 0 ? (
          <p className="text-sm text-gray-500">No hay marcas configuradas.</p>
        ) : (
          <select
            id="gasto-marca"
            name="marca"
            value={datos.marcaId}
            onChange={(e) => cambiar({ marcaId: e.target.value })}
            className={CAMPO}
          >
            {/* 🔴 MARKETING_APPLE_2026_10: el rótulo ya dice «Marca»; el
                desplegable no lo repite (docs/diseno.md › Detalles). */}
            <option value="">{MARKETING_APPLE_2026_10 ? "Seleccionar…" : "Seleccionar marca"}</option>
            {marcas.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombre}
              </option>
            ))}
          </select>
        )}
      </div>
      )}

      {/* ─── TIENDA o GENERAL ──────────────────────────────────────────── */}
      <div>
        <div className="block text-sm font-medium text-gray-700 mb-1">
          Tienda
          {!MARKETING_APPLE_2026_10 && datos.esDeTienda && !tiendaInicial && <span className="text-red-500 ml-0.5">*</span>}
        </div>
        {tiendaInicial ? (
          <div
            data-testid="tienda-fija"
            className="rounded-md border border-gray-200 bg-gray-50 px-3 min-h-[44px] py-2 text-sm flex items-center gap-2"
          >
            <span className="text-gray-900 font-medium truncate">{tiendaInicial.nombre}</span>
            <span className="text-gray-500 tabular-nums">{tiendaInicial.codigo}</span>
          </div>
        ) : tiendaComoBuscador ? (
          <>
            {codigoSinNombre && (
              <p className="text-sm text-gray-600 mb-2" data-testid="tienda-de-hoy">
                Hoy: <span className="tabular-nums text-gray-900">{codigoSinNombre}</span>
              </p>
            )}
            <ClientePicker
              value={datos.tiendaNombre}
              codigo={datos.tiendaCodigo}
              onChange={(nombre, codigo) =>
                cambiar({ esDeTienda: codigo.trim() !== "", tiendaNombre: nombre, tiendaCodigo: codigo })
              }
              permitirOtro={false}
              codigosOcultos={CODIGOS_FUERA_DE_TIENDA_MARKETING}
              placeholder={codigoSinNombre ? "Buscar otra…" : `${ROTULO_SIN_TIENDA} — buscar…`}
              inputClassName={`${CAMPO} pr-16`}
            />
            {datos.esDeTienda && datos.tiendaCodigo.trim() !== "" && (
              <button
                type="button"
                onClick={() => cambiar({ esDeTienda: false, tiendaNombre: "", tiendaCodigo: "" })}
                className={`mt-1 text-sm min-h-[44px] inline-flex items-center ${ENLACE}`}
              >
                {ROTULO_SIN_TIENDA}
              </button>
            )}
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 mb-2">
              <button
                type="button"
                data-tienda="tienda"
                aria-pressed={datos.esDeTienda}
                onClick={() => cambiar({ esDeTienda: true })}
                className={`rounded-md border-2 px-3 min-h-[44px] text-sm transition ${
                  datos.esDeTienda
                    ? "border-black bg-gray-50 font-medium"
                    : "border-gray-200 hover:border-gray-400"
                }`}
              >
                {/* 🔴 NOMBRES DE ERP: «Tienda», no «De una tienda». Ya lo
                    renombró origin/main sin interruptor, así que acá no queda
                    condicional. ⚠️ `TIENDA_GENERAL` («General») sigue nombrando
                    el cajón en los reportes y el ZIP: solo cambió el botón. */}
                Tienda
              </button>
              <button
                type="button"
                data-tienda="general"
                aria-pressed={!datos.esDeTienda}
                onClick={() => cambiar({ esDeTienda: false })}
                className={`rounded-md border-2 px-3 min-h-[44px] text-sm transition ${
                  !datos.esDeTienda
                    ? "border-black bg-gray-50 font-medium"
                    : "border-gray-200 hover:border-gray-400"
                }`}
              >
                {MKT_PROVEEDORES_2026_10 ? ROTULO_SIN_TIENDA : TIENDA_GENERAL}
              </button>
            </div>
            {codigoSinNombre && (
              <p className="text-sm text-gray-600 mb-2" data-testid="tienda-de-hoy">
                Hoy: <span className="tabular-nums text-gray-900">{codigoSinNombre}</span>
              </p>
            )}
            {datos.esDeTienda && (
              <ClientePicker
                value={datos.tiendaNombre}
                codigo={datos.tiendaCodigo}
                onChange={(nombre, codigo) => cambiar({ tiendaNombre: nombre, tiendaCodigo: codigo })}
                permitirOtro={false}
              codigosOcultos={CODIGOS_FUERA_DE_TIENDA_MARKETING}
                placeholder={
                  MARKETING_APPLE_2026_10
                    ? codigoSinNombre ? "Buscar otra…" : "Buscar…"
                    : codigoSinNombre ? "Busca otra tienda…" : "Busca la tienda…"
                }
                inputClassName={`${CAMPO} pr-16`}
              />
            )}
          </>
        )}
      </div>

      {/* ─── SE REPORTA ────────────────────────────────────────────────── */}
      {(!verSeReporta && !sinSeReporta) || !verNota ? (
        <div className="flex flex-wrap gap-x-5">
          {!verNota && (
            <button
              type="button"
              onClick={() => setAbrioObservaciones(true)}
              className={`text-sm min-h-[44px] inline-flex items-center ${ENLACE}`}
            >
              + Agregar observaciones
            </button>
          )}
          {!verSeReporta && !sinSeReporta && (
            <button
              type="button"
              onClick={() => setAbrioSeReporta(true)}
              className={`text-sm min-h-[44px] inline-flex items-center ${ENLACE}`}
            >
              {/* 🔴 NOMBRES DE ERP (6-oct-2026): un enlace que ABRE un campo se
                  nombra por el campo, no con una oración negada. */}
              {MKT_PROVEEDORES_2026_10 ? "Reporte a la marca" : "No se reporta a la marca…"}
            </button>
          )}
        </div>
      ) : null}
      {verSeReporta && (
      <div className="rounded-md border border-gray-200 bg-gray-50/60 px-3 py-1">
        <label className="flex items-center gap-2 cursor-pointer min-h-[44px]">
          <input
            type="checkbox"
            name="se-reporta"
            checked={datos.seReporta}
            onChange={(e) => cambiar({ seReporta: e.target.checked })}
            className="accent-black w-4 h-11"
          />
          <span className="text-sm text-gray-800">Se reporta a la marca</span>
        </label>
        {!datos.seReporta && (
          <p className="text-xs text-gray-500 pb-2" data-testid="aviso-no-se-reporta">
            {MKT_PROVEEDORES_2026_10
              ? "No suma en la marca ni entra al ZIP."
              : "Se guarda y se ve en la tienda, pero no suma ni va al ZIP de la marca."}
          </p>
        )}
      </div>
      )}

      {/* ─── NOTA ──────────────────────────────────────────────────────── */}
      {verNota && (
      <div>
        <label htmlFor="gasto-nota" className="block text-sm font-medium text-gray-700 mb-1">
          {MARKETING_APPLE_2026_10 ? (
            "Observaciones"
          ) : (
            <>
              Nota <span className="font-normal text-gray-400">(opcional)</span>
            </>
          )}
        </label>
        <input
          id="gasto-nota"
          name="nota"
          type="text"
          value={datos.nota}
          onChange={(e) => cambiar({ nota: e.target.value })}
          maxLength={120}
          className={CAMPO}
          autoFocus={MARKETING_APPLE_2026_10 && abrioObservaciones}
        />
      </div>
      )}
    </div>
  );
}
