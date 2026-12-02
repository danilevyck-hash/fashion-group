// ─────────────────────────────────────────────────────────────────────────────
// EL CORREO AL PROVEEDOR — EL ASUNTO Y EL MENSAJE, EN UN SOLO LUGAR.
//
// 🔑 Por qué existe (24-sep-2026): en el celular el correo se manda desde una
// hoja corta (8b) donde el asunto y el mensaje van PLEGADOS detrás de «Ver el
// texto». Para que la hoja del teléfono y la ventana de la computadora manden
// EXACTAMENTE lo mismo, las dos leen estas dos funciones — antes el texto
// estaba escrito adentro de la ventana y copiarlo habría creado un segundo
// correo que se separa el día que alguien toque uno de los dos.
//
// 🔴 EL TEXTO NO CAMBIÓ NI UNA COMA respecto de lo que se mandaba: son las
// mismas frases de `EnviarProveedorModal`, movidas acá tal cual.
// ─────────────────────────────────────────────────────────────────────────────

/** «Reclamo FW-2026-0006 — Fashion Wear» o «Reclamos pendientes — … (11)». */
export function asuntoPorDefecto(
  count: number,
  empresa: string,
  defaultSubject?: string,
): string {
  return (
    defaultSubject ||
    (count === 1 ? `Reclamo pendiente — ${empresa}` : `Reclamos pendientes — ${empresa} (${count})`)
  );
}

/** El cuerpo de siempre. Sin contacto se saluda al «equipo», como antes. */
/**
 * «Estimados» cuando el contacto es más de una persona: el «Para» trae más de
 * una dirección o el nombre lleva « y » («Isaac Amar y Alexis Contreras»).
 * Si no, «Estimado». Daniel, 1-dic-2026.
 */
export function saludo(contactoNombre?: string | null, para?: string | null): string {
  const varios = / y /i.test(contactoNombre || "") || String(para || "").split(/[,;]/).filter((c) => c.trim()).length > 1;
  return varios ? "Estimados" : "Estimado";
}

export function mensajePorDefecto(count: number, empresa: string, contactoNombre?: string, para?: string): string {
  const nombre = (contactoNombre || "").trim() || "equipo";
  const plural = count === 1 ? "" : "s";
  return `${saludo(contactoNombre, para)} ${nombre},\n\nAdjuntamos ${count} reclamo${plural} pendiente${plural} de ${empresa} con su evidencia fotográfica y el detalle en Excel. Quedamos en espera de la nota de crédito correspondiente.`;
}

/**
 * 🔴 EL SERVIDOR DEJA EL MENSAJE COMO DEBE SALIR (2-dic-2026, Daniel,
 * `RECLAMOS_SALUDO_Y_FOTOS_2026_12`). El texto lo arma el navegador y una
 * pestaña abierta desde antes de publicar sigue mandando el saludo viejo
 * (con la barra «/a», 1-dic-2026). Por eso, al enviar:
 *  · el renglón del saludo se rehace con `saludo()` y el contacto de
 *    `reclamo_contactos` (el mismo de la pantalla);
 *  · «con su evidencia fotográfica» sale SOLO si viaja al menos una foto, y
 *    los reclamos que van sin foto se nombran («Sin fotos: …»).
 */
const RENGLON_SALUDO = /^\s*Estimad[oa]s?\b[^\n]*,[ \t]*(?=\n|$)/i;
const FRASE_FOTOS = / con su evidencia fotográfica y el detalle en Excel/;
/** La frase principal del cuerpo (`mensajePorDefecto`): el párrafo «Adjuntamos …». */
const FRASE_PRINCIPAL = /Adjuntamos[^\n]*/;
/** Daniel, 2-dic-2026 («a»): solo si el envío trae sobrante. */
export const LINEA_SOBRANTE = "También detallamos la mercancía recibida de más, para que nos emitan la factura correspondiente.";

export function mensajeAlEnviar(
  message: string,
  p: {
    contactoNombre?: string | null;
    para: readonly string[];
    reclamos: readonly string[];
    conFoto: ReadonlySet<string>;
    /** Hay sobrante en el envío: va UNA línea tras la frase principal (2-dic-2026). */
    conSobrante?: boolean;
  },
): string {
  const nombre = (p.contactoNombre || "").trim() || "equipo";
  let m = message.replace(RENGLON_SALUDO, `${saludo(p.contactoNombre, p.para.join(","))} ${nombre},`);
  if (p.conFoto.size === 0) m = m.replace(FRASE_FOTOS, " con el detalle en Excel");
  if (p.conSobrante && !m.includes(LINEA_SOBRANTE)) {
    m = FRASE_PRINCIPAL.test(m) ? m.replace(FRASE_PRINCIPAL, `$&\n${LINEA_SOBRANTE}`) : `${m}\n\n${LINEA_SOBRANTE}`;
  }
  const sinFoto = p.reclamos.filter((n) => n && !p.conFoto.has(n));
  if (p.conFoto.size > 0 && sinFoto.length > 0) m += `\n\nSin fotos: ${sinFoto.join(", ")}.`;
  return m;
}

/**
 * 🔴 LA COPIA FIJA (1-dic-2026, Daniel, `RECLAMOS_CC_FIJO_2026_12`): todo
 * correo al proveedor lleva en copia a daniel@ e info@. Se suman a lo que se
 * escribió en «CC» y no se repiten si ya van en «Para» o en «CC» (sin
 * importar mayúsculas).
 */
export const COPIA_FIJA_PROVEEDOR = ["daniel@fashiongr.com", "info@fashiongr.com"] as const;

export function ccConCopiaFija(para: readonly string[], cc: readonly string[]): string[] {
  const vistos = new Set(para.map((c) => c.trim().toLowerCase()));
  const salida: string[] = [];
  for (const c of [...cc, ...COPIA_FIJA_PROVEEDOR]) {
    const k = c.trim().toLowerCase();
    if (!k || vistos.has(k)) continue;
    vistos.add(k);
    salida.push(c.trim());
  }
  return salida;
}

/**
 * 🔴 LA HOJA DICE QUÉ VA ADJUNTO ANTES DE MANDAR (8b). Un adjunto que falta en
 * silencio es el proveedor pidiéndolo por WhatsApp dos días después.
 *
 * El Excel va SIEMPRE (lo arma el servidor). La factura y las fotos, solo si
 * existen: no se promete lo que no hay.
 */
export function loQueVaAdjunto(p: { facturas: number; fotos: number }): string {
  const piezas = ["Excel"];
  if (p.facturas > 0) piezas.push(`${p.facturas} factura${p.facturas === 1 ? "" : "s"}`);
  if (p.fotos > 0) piezas.push(`${p.fotos} foto${p.fotos === 1 ? "" : "s"}`);
  return piezas.join(" · ");
}
