"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { filasVerCliente, type CandidatoDirectorio, type VerCliente } from "@/lib/cxc/ver-cliente-sin-saldo";

/**
 * «Ver cliente ›» debajo del vacío de CxC (2-dic-2026). Lee el directorio del
 * grupo por `/api/clientes` (solo lee) y abre `/clientes/<código>` (push).
 * Quien lo monta ya decidió rol y cartera (`puedeVerClienteSinSaldo`).
 */
export default function VerClienteSinSaldo({
  search,
  codigosConSaldo,
  forma,
}: {
  search: string;
  codigosConSaldo: ReadonlySet<string>;
  forma: "computadora" | "celular";
}) {
  const [candidatos, setCandidatos] = useState<CandidatoDirectorio[]>([]);
  const q = search.trim();

  useEffect(() => {
    setCandidatos([]);
    if (q.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/clientes?q=${encodeURIComponent(q)}&limit=10`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : { clientes: [] }))
        .then((d: { clientes?: CandidatoDirectorio[] }) => setCandidatos(d.clientes ?? []))
        .catch(() => {});
    }, 250);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  const filas: VerCliente[] = filasVerCliente(candidatos, codigosConSaldo);
  if (!filas.length) return null;

  if (forma === "celular") {
    return (
      <div data-ver-cliente-sin-saldo className="mx-4 mt-3 divide-y divide-gray-100 rounded-2xl bg-white">
        {filas.map((f) => (
          <Link key={f.codigo} href={`/clientes/${encodeURIComponent(f.codigo)}`}
            className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-[15px] font-medium text-gray-900">{f.nombre}</div>
              <div className="text-[13px] text-gray-500">{f.codigo}{f.sinSaldo ? " · Sin saldo" : ""}</div>
            </div>
            <span className="shrink-0 text-[15px] font-medium text-blue-600">Ver cliente ›</span>
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div data-ver-cliente-sin-saldo className="divide-y divide-gray-100 border-t border-gray-100">
      {filas.map((f) => (
        <Link key={f.codigo} href={`/clientes/${encodeURIComponent(f.codigo)}`}
          className="flex min-h-[44px] items-center justify-between gap-3 px-4 py-2 text-sm hover:bg-gray-50">
          <span className="min-w-0 truncate">
            <span className="font-medium text-gray-900">{f.nombre}</span>{" "}
            <span className="text-gray-500">· {f.codigo}{f.sinSaldo ? " · Sin saldo" : ""}</span>
          </span>
          <span className="shrink-0 font-medium text-blue-600">Ver cliente ›</span>
        </Link>
      ))}
    </div>
  );
}
