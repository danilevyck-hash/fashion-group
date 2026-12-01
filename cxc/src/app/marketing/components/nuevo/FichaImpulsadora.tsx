"use client";

// ============================================================================
// Marketing › Impulsadoras — «Nueva impulsadora» y «Editar» (30-nov-2026,
// `MKT_IMPULSADORAS_2026_11`). Tres campos: nombre, marca y monto mensual.
// Una impulsadora es de UNA marca y se cobra al 100 % a ella; una marca puede
// tener varias impulsadoras. Lo guarda el servidor de siempre
// (POST /api/marketing/impulsadoras · PUT /api/marketing/impulsadoras/[id]).
// ============================================================================

import { MKT_IMPULSADORA_POR_MARCA_2026_12 } from "@/lib/ui/marketing-2026-12";
import { useEffect, useState } from "react";
import VentanaCentrada from "@/components/ui/VentanaCentrada";
import { useToast } from "@/components/ToastSystem";
import type { ImpulsadoraConEstado, MkMarca } from "@/lib/marketing/types";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "./PorCobrarNuevo";
import { MKT_IMPULSADORAS_EMPIEZA_EN_2026_11 } from "@/lib/ui/mkt-impulsadoras-empieza-en-2026-11";
import { PRIMER_ANIO_EMPIEZA_EN } from "@/lib/marketing/empieza-en";
import { hoyPanama } from "@/lib/fecha-panama";
import { MESES_ES } from "@/lib/marketing/meses";

const CAMPO =
  "w-full min-h-[44px] rounded-md border border-gray-300 px-3 py-2 text-base sm:text-sm focus:border-black focus:outline-none";

/**
 * Lo que viaja al servidor: al crear, todo; al editar, solo lo que cambió.
 * `empiezaEn` ("YYYY-MM") viaja solo si se dio (interruptor
 * `MKT_IMPULSADORAS_EMPIEZA_EN_2026_11`); vacío = no se manda.
 */
export function cuerpoDeLaFicha(
  antes: { nombre: string; marcaId: string; monto: number; empiezaEn?: string } | null,
  ahora: { nombre: string; marcaId: string; monto: number; empiezaEn?: string },
): Record<string, unknown> {
  const marcas = [{ marcaId: ahora.marcaId, porcentaje: 100 }];
  if (!antes) {
    const c: Record<string, unknown> = { nombre: ahora.nombre.trim(), montoMensual: ahora.monto, marcas };
    if (ahora.empiezaEn) c.empiezaEn = ahora.empiezaEn;
    return c;
  }
  const cuerpo: Record<string, unknown> = {};
  if (ahora.empiezaEn && ahora.empiezaEn !== (antes.empiezaEn ?? "")) cuerpo.empiezaEn = ahora.empiezaEn;
  if (ahora.nombre.trim() !== antes.nombre) cuerpo.nombre = ahora.nombre.trim();
  if (ahora.monto !== antes.monto) cuerpo.montoMensual = ahora.monto;
  if (ahora.marcaId !== antes.marcaId) cuerpo.marcas = marcas;
  return cuerpo;
}

export default function FichaImpulsadora({
  impulsadora,
  onClose,
  onSaved,
}: {
  /** `null` = nueva. */
  impulsadora: ImpulsadoraConEstado | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const antes = impulsadora
    ? {
        nombre: impulsadora.nombre,
        marcaId: impulsadora.marcas[0]?.marca.id ?? "",
        monto: Number(impulsadora.monto_mensual),
        empiezaEn: impulsadora.empieza_en ? String(impulsadora.empieza_en).slice(0, 7) : "",
      }
    : null;
  const hoy = hoyPanama();
  const conEmpiezaEn = MKT_IMPULSADORAS_EMPIEZA_EN_2026_11;
  // Al crear, el mes en curso por defecto; al editar, el guardado (o vacío).
  const [empMes, setEmpMes] = useState(antes ? antes.empiezaEn.slice(5, 7) : hoy.slice(5, 7));
  const [empAnio, setEmpAnio] = useState(antes ? antes.empiezaEn.slice(0, 4) : hoy.slice(0, 4));
  const empiezaEn = empMes && empAnio ? `${empAnio}-${empMes}` : "";
  const anios: string[] = [];
  for (let a = Number(hoy.slice(0, 4)); a >= PRIMER_ANIO_EMPIEZA_EN; a--) anios.push(String(a));
  const [nombre, setNombre] = useState(antes?.nombre ?? "");
  const [marcaId, setMarcaId] = useState(antes?.marcaId ?? "");
  const [monto, setMonto] = useState(antes ? String(antes.monto) : "");
  const [marcas, setMarcas] = useState<MkMarca[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [intento, setIntento] = useState(false);

  useEffect(() => {
    fetch("/api/marketing/marcas", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d: MkMarca[]) => setMarcas(Array.isArray(d) ? d.filter((m) => m.empresa_codigo) : []))
      .catch(() => setMarcas([]));
  }, []);

  const montoNum = Number(monto);
  const falta = [
    !nombre.trim() ? "el nombre" : null,
    !marcaId ? "la marca" : null,
    !(montoNum > 0) ? "el monto mensual" : null,
    conEmpiezaEn && !impulsadora && !empiezaEn ? "el mes en que empieza" : null,
    conEmpiezaEn && empiezaEn > hoy.slice(0, 7) ? "un mes que no sea después del mes en curso" : null,
  ].filter(Boolean) as string[];

  const guardar = async () => {
    if (falta.length > 0) { setIntento(true); return; }
    const cuerpo = cuerpoDeLaFicha(antes, {
      nombre,
      marcaId,
      monto: Math.round(montoNum * 100) / 100,
      empiezaEn: conEmpiezaEn ? empiezaEn : undefined,
    });
    if (Object.keys(cuerpo).length === 0) { onClose(); return; }
    setGuardando(true);
    try {
      const r = await fetch(impulsadora ? `/api/marketing/impulsadoras/${impulsadora.id}` : "/api/marketing/impulsadoras", {
        method: impulsadora ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
      });
      if (!r.ok) {
        const e = await r.json().catch(() => null);
        throw new Error(e?.error ?? "No se pudo guardar la impulsadora. Revisa los datos e intenta de nuevo.");
      }
      toast(impulsadora ? "Impulsadora actualizada" : "Impulsadora creada", "success");
      onSaved();
    } catch (err) {
      toast(err instanceof Error ? err.message : "No se pudo guardar la impulsadora", "error");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <VentanaCentrada
      open
      onClose={guardando ? () => {} : onClose}
      title={impulsadora ? `Editar impulsadora — ${impulsadora.nombre}` : "Nueva impulsadora"}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-3">
          {intento && falta.length > 0 && (
            <p role="status" className="mr-auto text-sm text-amber-700">Falta: {falta.join(", ")}</p>
          )}
          <button type="button" onClick={onClose} disabled={guardando} className={BOTON_SECUNDARIO}>Cancelar</button>
          <button type="button" onClick={() => void guardar()} disabled={guardando} className={BOTON_PRINCIPAL} data-testid="guardar-impulsadora">
            {guardando ? "Guardando…" : "Guardar impulsadora"}
          </button>
        </div>
      }
    >
      <div className="space-y-4 px-5 py-4">
        <div>
          <label htmlFor="imp-nombre" className="mb-1 block text-sm font-medium text-gray-700">Nombre</label>
          <input id="imp-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} className={CAMPO} autoComplete="off" />
        </div>
        <div>
          <label htmlFor="imp-marca" className="mb-1 block text-sm font-medium text-gray-700">Marca</label>
          <select id="imp-marca" value={marcaId} onChange={(e) => setMarcaId(e.target.value)} className={CAMPO}>
            <option value="">Selecciona la marca</option>
            {marcas.map((m) => (
              <option key={m.id} value={m.id}>{m.nombre}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="imp-monto" className="mb-1 block text-sm font-medium text-gray-700">Monto mensual</label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">$</span>
            <input
              id="imp-monto"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              className={`${CAMPO} pl-7 tabular-nums`}
            />
          </div>
          {conEmpiezaEn && impulsadora && (
            <p className="mt-1 text-xs text-gray-500">Aplica a los pagos que registres desde ahora</p>
          )}
        </div>
        {conEmpiezaEn && (
          <fieldset>
            <legend className="mb-1 block text-sm font-medium text-gray-700">Empieza en</legend>
            <div className="grid grid-cols-2 gap-2">
              <select aria-label="Mes en que empieza" value={empMes} onChange={(e) => setEmpMes(e.target.value)} className={CAMPO} data-testid="empieza-mes">
                <option value="">Mes</option>
                {MESES_ES.map((n, i) => (
                  <option key={n} value={String(i + 1).padStart(2, "0")}>{n.charAt(0).toUpperCase() + n.slice(1)}</option>
                ))}
              </select>
              <select aria-label="Año en que empieza" value={empAnio} onChange={(e) => setEmpAnio(e.target.value)} className={CAMPO} data-testid="empieza-anio">
                <option value="">Año</option>
                {anios.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          </fieldset>
        )}
        <p className="text-sm text-gray-500">{MKT_IMPULSADORA_POR_MARCA_2026_12 ? "Se cobra al 100 % a su marca; Reebok, al 50 %." : "Se cobra al 100 % a su marca."}</p>
      </div>
    </VentanaCentrada>
  );
}
