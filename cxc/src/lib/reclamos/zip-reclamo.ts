// ─────────────────────────────────────────────────────────────────────────────
// RECLAMOS — LOS NOMBRES DEL ZIP (1-dic-2026, `RECLAMOS_ZIP_2026_12`).
//
// Como el ZIP de Marketing: el Excel PRIMERO («00 · …» ordena arriba) y sueltos
// al lado la factura y las fotos, sin subcarpetas. Varios reclamos = una
// carpeta por reclamo, con lo mismo adentro. Un nombre repetido en la misma
// carpeta lleva « (2)» antes de la extensión. Módulo PURO.
// ─────────────────────────────────────────────────────────────────────────────

/** Quita solo lo que rompe una ruta; conserva espacios, acentos y «·». */
export function limpio(s: string | null | undefined): string {
  return String(s ?? "")
    .replace(/[/\\:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/** «Reclamo N.º FW-2026-0006 · Nike» (sin proveedor, sin la cola). */
export function tituloDelReclamo(nro: string | null | undefined, proveedor: string | null | undefined): string {
  const p = limpio(proveedor);
  return `Reclamo N.º ${limpio(nro) || "s-n"}${p ? ` · ${p}` : ""}`;
}

/** «00 · Reclamo N.º FW-2026-0006 · Nike.xlsx» */
export function nombreExcelDelZip(nro: string | null | undefined, proveedor: string | null | undefined): string {
  return `00 · ${tituloDelReclamo(nro, proveedor)}.xlsx`;
}

/** Un nombre único en su carpeta: «foto.jpg», «foto (2).jpg», … */
export function sinRepetir(nombre: string, usados: Set<string>): string {
  const m = nombre.match(/^(.+?)(\.[A-Za-z0-9]{1,5})?$/);
  const base = m?.[1] ?? nombre;
  const ext = m?.[2] ?? "";
  let candidato = nombre;
  for (let n = 2; usados.has(candidato.toLowerCase()); n++) candidato = `${base} (${n})${ext}`;
  usados.add(candidato.toLowerCase());
  return candidato;
}

export interface ArchivoDeReclamo {
  nro: string | null | undefined;
  proveedor: string | null | undefined;
  excel: Buffer;
  /** Factura y fotos, ya con su nombre (los mismos del correo al proveedor). */
  sueltos: { nombre: string; contenido: Buffer }[];
}

/**
 * Las rutas dentro del ZIP. Un reclamo: todo en la raíz. Varios: una carpeta
 * por reclamo (nunca más de un nivel).
 */
export function rutasDelZip(reclamos: readonly ArchivoDeReclamo[]): { ruta: string; contenido: Buffer }[] {
  const salida: { ruta: string; contenido: Buffer }[] = [];
  const carpetas = new Set<string>();
  for (const r of reclamos) {
    const carpeta = reclamos.length > 1 ? `${sinRepetir(tituloDelReclamo(r.nro, r.proveedor), carpetas)}/` : "";
    const usados = new Set<string>();
    salida.push({ ruta: carpeta + sinRepetir(nombreExcelDelZip(r.nro, r.proveedor), usados), contenido: r.excel });
    for (const s of r.sueltos) {
      salida.push({ ruta: carpeta + sinRepetir(limpio(s.nombre) || "archivo", usados), contenido: s.contenido });
    }
  }
  return salida;
}
