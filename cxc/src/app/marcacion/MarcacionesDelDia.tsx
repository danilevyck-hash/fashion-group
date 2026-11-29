"use client";

// «Marcaciones del día» (29-nov-2026, solo admin): todas las marcas de un día,
// teléfono y relojes. Solo lee `GET /api/marcacion/dia`; el permiso lo decide
// el servidor. Ver `lib/ui/marcacion-todos-del-dia-2026-11.ts`.

import { useEffect, useState } from "react";
import SelectorDia, { useDiaMarcaciones } from "@/components/asistencia/SelectorDia";
import { capitalizarNombre } from "@/lib/nombre-en-pantalla";
import { horaAmPm } from "@/lib/marcacion/marcacion";
import { SIN_MARCAS_TODOS, TITULO_TODOS_DEL_DIA } from "@/lib/ui/marcacion-todos-del-dia-2026-11";

interface Fila {
  codigo: string;
  nombre: string;
  ocurrioEn: string;
  origen: string;
}

export default function MarcacionesDelDia() {
  const { dia } = useDiaMarcaciones();
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold">{TITULO_TODOS_DEL_DIA}</h2>
        <SelectorDia />
      </div>
      {error && <p className="py-4 text-[14px] text-gray-600">{error}</p>}
      {!error && filas === null && <p className="py-4 text-[14px] text-gray-500">Cargando…</p>}
      {!error && filas?.length === 0 && <p className="py-6 text-center text-[15px] text-gray-500">{SIN_MARCAS_TODOS}</p>}
      {!error && filas && filas.length > 0 && (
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
            {filas.map((f, i) => (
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
