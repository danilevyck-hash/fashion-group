// ─────────────────────────────────────────────────────────────────────────────
// Despachos más rápido y que no se pone lento con los años (4-dic-2026,
// aprobado por Daniel: «más óptimo, más perfecto, más duradero a largo plazo,
// sin fallas»). NADA de lo que se ve cambia: mismos pedidos, mismos números,
// mismas facturas (`scripts/_verif-despachos-rapido.ts` compara antes y después).
//
//   · Pedidos lee las líneas, el estado de bodega y las muestras SOLO de los
//     pedidos vivos de `switch_pedidos` (era toda la historia), y lo que no
//     depende de otra lectura va en paralelo.
//   · Facturados y «Nueva guía › etiquetas» leen las guías de los últimos
//     `DIAS_GUIAS_RECIENTES` días más las que se editaron en esos días
//     (bitácora), no toda la historia.
//   · Al entrar a Despachos, la lista de guías y los clientes frecuentes se
//     leen al abrir «Guías de despacho», no siempre.
//   · «Actualizar» pedidos baja las líneas de Switch de a `TANDA_LINEAS_SWITCH`
//     a la vez; si Switch rechaza (401 o 429), sigue de a uno. Y cada empresa
//     que termina se vuelve a leer y pintar: «Actualizando… faltan X y Y».
//
// `false` = lo de antes. Escape local para medir lo de antes:
// `DESPACHOS_RAPIDO_APAGADO=1` (no existe en Vercel).
// Candado: `src/__tests__/lib/despachos-rapido.test.ts`.
// ─────────────────────────────────────────────────────────────────────────────

export const DESPACHOS_RAPIDO_EN_CODIGO = true;

export const DESPACHOS_RAPIDO_2026_12: boolean =
  DESPACHOS_RAPIDO_EN_CODIGO && !(typeof process !== "undefined" && process.env?.DESPACHOS_RAPIDO_APAGADO === "1");

/**
 * Cuántos días de guías se miran para saber si una factura ya salió. La
 * ventana más larga que las usa es «Ver anteriores» de Facturados (30 días
 * corridos); 45 deja margen. Una guía más vieja que se EDITÓ en estos días
 * también entra (por la bitácora `activity_logs`).
 */
export const DIAS_GUIAS_RECIENTES = 45;

/** Las acciones de la bitácora que pueden cambiar los renglones de una guía vieja. */
export const ACCIONES_QUE_EDITAN_GUIA = [
  "guia_edit",
  "guia_dispatch",
  "guia_item_correccion",
  "guia_etiquetas_agregar",
  "guia_etiquetas_importar",
] as const;

/** Cuántas líneas de pedido se piden a Switch a la vez al «Actualizar». */
export const TANDA_LINEAS_SWITCH = 3;
