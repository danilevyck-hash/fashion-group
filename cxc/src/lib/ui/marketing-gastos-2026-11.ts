// ─────────────────────────────────────────────────────────────────────────────
// MARKETING › GASTOS (27-nov-2026). Lo que Daniel y Angela aprobaron:
//
// 1a. «Sin tienda» al registrar un gasto cobrable: hoy la tienda era
//     obligatoria («Falta: la tienda»). Con «Sin tienda» se le cobra a la marca
//     y va al ZIP / Excel en la carpeta «General», igual que al editar. El
//     servidor ya lo aceptaba (`tienda_codigo` NULL).
// 3a. «Anular» en la lista de Gastos: en el teléfono, deslizar la fila a la
//     izquierda (con «Deshacer» 5 s); en la computadora, «···» → «Anular». La
//     MISMA ruta que la ficha de la tienda (`POST …/facturas/[id]/anular`,
//     soft delete firmado; DELETE sigue en 403). Solo admin y secretaria.
// 7.  En «Cobro · <Marca>» tocar la fila de un gasto abre el MISMO «Editar
//     factura» de Gastos (impulsadora y mobiliario abren el suyo); al guardar
//     se queda en el cobro y se vuelve a leer. «Excluir» no cambia.
//
// GENERAL (30-nov-2026, Daniel: «sí»). El gasto sin tienda (`tienda_codigo`
//     NULL) se llama «General» en toda pantalla, igual que su carpeta del ZIP y
//     la ficha `/marketing/tienda/general`; y el filtro «Tienda» de Gastos trae
//     la opción «General» (solo los sin tienda). Ningún dato cambia.
//     Y (30-nov, `MKT_GENERAL_SIN_IMPULSADORAS_2026_11`): «General» deja afuera
//     los pagos de impulsadora; siguen en su pestaña y con «Todas».
//
// `false` = lo de antes, cada uno por separado.
// ─────────────────────────────────────────────────────────────────────────────

import { TIENDA_GENERAL } from "@/lib/marketing/gasto";

export const MKT_SIN_TIENDA_AL_REGISTRAR_2026_11 = true;
export const MKT_ANULAR_EN_LA_LISTA_2026_11 = true;
export const MKT_EDITAR_DESDE_EL_COBRO_2026_11 = true;
export const MKT_GENERAL_2026_11 = true;
export const MKT_GENERAL_SIN_IMPULSADORAS_2026_11 = true;

/** El rótulo del gasto sin tienda: «General», como su carpeta (`TIENDA_GENERAL`). */
export const ROTULO_SIN_TIENDA = MKT_GENERAL_2026_11 ? TIENDA_GENERAL : "Sin tienda";

/** El motivo que viaja al anular desde la lista (la ruta lo exige). */
export const MOTIVO_ANULADO_DESDE_GASTOS = "Anulado desde la lista de Gastos";

/** La acción (botón rojo al deslizar y «···»): un verbo, como «Eliminar». */
export const ACCION_ANULAR = "Anular";
