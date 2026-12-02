import { normalizarBusqueda } from "@/lib/buscar-normalizado";
import { CXC_VER_CLIENTE_SIN_SALDO_2026_12 } from "@/lib/ui/cxc-ver-cliente-2026-12";

/**
 * CxC › «Ver cliente ›» para el cliente que no sale en la cartera
 * (2-dic-2026, Daniel: «aprobado»; mockup «Mockup CxC ver cliente»).
 *
 * CxC solo lista a quien debe: un cliente que pagó todo «no existía» al
 * buscarlo. Si la búsqueda no deja a nadie en la lista, debajo del vacío sale
 * el cliente del DIRECTORIO DEL GRUPO (`/api/clientes`, las 6, por CÓDIGO; los
 * ausentes no) con «Ver cliente ›» → `/clientes/<código>`.
 *
 * 🔴 «Sin saldo» lo decide la CARTERA de CxC (saldo de Switch), nunca el saldo
 * de la factura (D-45: $26.072 en factura, $0 en Switch). Si el código SÍ debe
 * en la cartera y un filtro lo esconde, la fila va sin «Sin saldo».
 * Solo admin y secretaria; nunca en la cartera de Boston.
 */
export const ROLES_VER_CLIENTE_SIN_SALDO = ["admin", "secretaria"] as const;

export function puedeVerClienteSinSaldo(
  role: string | null | undefined,
  cartera: "grupo" | "boston",
  prendido: boolean = CXC_VER_CLIENTE_SIN_SALDO_2026_12,
): boolean {
  return prendido && cartera === "grupo" && (ROLES_VER_CLIENTE_SIN_SALDO as readonly string[]).includes(role ?? "");
}

/**
 * Buscar por CÓDIGO en CxC: «D-45», «d45», «D 45» encuentran D-45. Solo si lo
 * escrito lleva un número (si no, «d» traería todos los D-…); se compara desde
 * el principio del código, sin espacios, guiones ni mayúsculas.
 */
export function coincideCodigo(
  busqueda: string,
  codigos: (string | null | undefined)[],
  prendido: boolean = CXC_VER_CLIENTE_SIN_SALDO_2026_12,
): boolean {
  if (!prendido) return false;
  const q = normalizarBusqueda(busqueda);
  if (!q || !/\d/.test(q)) return false;
  return codigos.some((c) => {
    const n = normalizarBusqueda(c);
    return !!n && n.startsWith(q);
  });
}

export type CandidatoDirectorio = { codigo: string | null; nombre: string | null; ausente_desde: string | null };
export type VerCliente = { codigo: string; nombre: string; sinSaldo: boolean };

/** Del directorio, los vivos con código; «Sin saldo» = su código no debe en la cartera. */
export function filasVerCliente(
  candidatos: CandidatoDirectorio[],
  codigosConSaldo: ReadonlySet<string>,
  max = 3,
): VerCliente[] {
  return candidatos
    .filter((c) => c.codigo && !c.ausente_desde)
    .slice(0, max)
    .map((c) => ({
      codigo: c.codigo as string,
      nombre: c.nombre || (c.codigo as string),
      sinSaldo: !codigosConSaldo.has(c.codigo as string),
    }));
}
