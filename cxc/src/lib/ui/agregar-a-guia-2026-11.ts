/**
 * Despachos › etiquetas a una guía ABIERTA (30-nov-2026, «sí» de Daniel). `false` = lo de antes
 * (las etiquetas solo sirven para crear una guía nueva).
 *
 *  · En Despachos › Etiquetas, con envíos sin guía marcados, el botón dice
 *    «Agregar a GT-<n>» si hay UNA guía Pendiente Bodega viva; con varias abre
 *    un selector; sin ninguna, «Crear guía» como siempre.
 *  · Por debajo: `POST /api/guias/[id]/etiquetas` (admin · secretaria · bodega
 *    en el SERVIDOR) suma un renglón por envío con `marcarEnvio` (bultos = las
 *    cajas del envío, la regla del PUT) y ata con `importarEtiquetas`.
 *    Completada → 400; si la guía cambió en el medio → 409; lo que ya salió
 *    en otra guía se salta.
 *  · En «Editar guía» también aparece «Facturas etiquetadas pendientes», y el
 *    guardado ata lo marcado.
 */
export const AGREGAR_ETIQUETAS_A_GUIA_2026_11 = true;

/** Una guía Pendiente Bodega viva, como la ofrece el botón. */
export interface GuiaAbierta {
  id: string;
  numero: number;
  fecha: string | null;
  /** Cliente del primer renglón o, sin cliente, su destino. */
  quien: string;
}

/** Qué hace el botón con los envíos marcados: según cuántas guías abiertas haya. */
export function accionConMarcados(abiertas: readonly GuiaAbierta[]):
  | { tipo: "crear" }
  | { tipo: "agregar"; guia: GuiaAbierta }
  | { tipo: "elegir" } {
  if (abiertas.length === 0) return { tipo: "crear" };
  if (abiertas.length === 1) return { tipo: "agregar", guia: abiertas[0] };
  return { tipo: "elegir" };
}

/** De la lista de `/api/guias`: las Pendiente Bodega vivas, la más nueva primero. */
export function guiasAbiertas(
  guias: ReadonlyArray<{
    id: string;
    numero: number;
    fecha?: string | null;
    estado?: string | null;
    deleted?: boolean | null;
    guia_items?: ReadonlyArray<{ cliente?: string | null; direccion?: string | null }>;
  }>,
): GuiaAbierta[] {
  return guias
    .filter((g) => g.estado === "Pendiente Bodega" && !g.deleted)
    .sort((a, b) => b.numero - a.numero)
    .map((g) => {
      const r = g.guia_items?.[0];
      return { id: g.id, numero: g.numero, fecha: g.fecha ?? null, quien: (r?.cliente || r?.direccion || "").trim() };
    });
}
