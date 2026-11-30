// ============================================================================
// Marketing › Impulsadoras — «Empieza en» (30-nov-2026). Módulo PURO.
//
// El mes en que empieza una impulsadora. Se guarda SIEMPRE como día 1
// ("YYYY-MM-01"). Lo valida el servidor (POST/PUT) y lo usa la tarjeta para
// saber desde qué mes mostrar. Sin `new Date()`: recibe el hoy de Panamá.
// ============================================================================

/** Primer año que se acepta. Antes de esto es un error de tecleo. */
export const PRIMER_ANIO_EMPIEZA_EN = 2020;

/**
 * "YYYY-MM" o "YYYY-MM-01" → "YYYY-MM-01". Devuelve un error en palabras si no
 * sirve: formato, mes, año o un mes después del mes en curso.
 */
export function validarEmpiezaEn(
  valor: unknown,
  hoyPanamaISO: string,
): { ok: true; valor: string } | { ok: false; error: string } {
  const s = typeof valor === "string" ? valor.trim() : "";
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(s);
  if (!m) return { ok: false, error: "«Empieza en» debe tener mes y año" };
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  if (m[3] !== undefined && m[3] !== "01") return { ok: false, error: "«Empieza en» es un mes: va el día 1" };
  if (mes < 1 || mes > 12) return { ok: false, error: "«Empieza en» tiene un mes que no existe" };
  if (anio < PRIMER_ANIO_EMPIEZA_EN) return { ok: false, error: `«Empieza en» no puede ser antes de ${PRIMER_ANIO_EMPIEZA_EN}` };
  const normal = `${m[1]}-${m[2]}-01`;
  if (normal.slice(0, 7) > String(hoyPanamaISO).slice(0, 7)) {
    return { ok: false, error: "«Empieza en» no puede ser después del mes en curso" };
  }
  return { ok: true, valor: normal };
}

/**
 * Todos los meses «YYYY-MM» desde `empiezaEn` hasta el mes de hoy, el más viejo
 * primero. Tope de 600 (50 años), recortando los más viejos.
 */
export function mesesDesde(empiezaEn: string, hoyPanamaISO: string): string[] {
  const out: string[] = [];
  let y = Number(empiezaEn.slice(0, 4));
  let m = Number(empiezaEn.slice(5, 7));
  const hasta = String(hoyPanamaISO).slice(0, 7);
  while (`${y}-${String(m).padStart(2, "0")}` <= hasta) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    if (++m === 13) { m = 1; y++; }
  }
  return out.slice(-600);
}
