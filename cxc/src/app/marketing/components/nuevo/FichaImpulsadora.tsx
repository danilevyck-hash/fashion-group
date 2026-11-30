"use client";

// ============================================================================
// Marketing › Impulsadoras — «Nueva impulsadora» y «Editar» (30-nov-2026,
// `MKT_IMPULSADORAS_2026_11`). Tres campos: nombre, marca y monto mensual.
// Una impulsadora es de UNA marca y se cobra al 100 % a ella; una marca puede
// tener varias impulsadoras. Lo guarda el servidor de siempre
// (POST /api/marketing/impulsadoras · PUT /api/marketing/impulsadoras/[id]).
// ============================================================================

import { useEffect, useState } from "react";
import VentanaCentrada from "@/components/ui/VentanaCentrada";
import { useToast } from "@/components/ToastSystem";
import type { ImpulsadoraConEstado, MkMarca } from "@/lib/marketing/types";
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "./PorCobrarNuevo";

const CAMPO =
  "w-full min-h-[44px] rounded-md border border-gray-300 px-3 py-2 text-base sm:text-sm focus:border-black focus:outline-none";

/** Lo que viaja al servidor: al crear, todo; al editar, solo lo que cambió. */
export function cuerpoDeLaFicha(
  antes: { nombre: string; marcaId: string; monto: number } | null,
  ahora: { nombre: string; marcaId: string; monto: number },
): Record<string, unknown> {
  const marcas = [{ marcaId: ahora.marcaId, porcentaje: 100 }];
  if (!antes) return { nombre: ahora.nombre.trim(), montoMensual: ahora.monto, marcas };
  const cuerpo: Record<string, unknown> = {};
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
    ? { nombre: impulsadora.nombre, marcaId: impulsadora.marcas[0]?.marca.id ?? "", monto: Number(impulsadora.monto_mensual) }
    : null;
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
  ].filter(Boolean) as string[];

  const guardar = async () => {
    if (falta.length > 0) { setIntento(true); return; }
    const cuerpo = cuerpoDeLaFicha(antes, { nombre, marcaId, monto: Math.round(montoNum * 100) / 100 });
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
        </div>
        <p className="text-sm text-gray-500">Se cobra al 100 % a su marca.</p>
      </div>
    </VentanaCentrada>
  );
}
