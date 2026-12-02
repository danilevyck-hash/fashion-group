// El autoguardado del pedido de los catálogos (2-dic-2026, Daniel: «Si»).
//
// `true` = el detalle del pedido solo manda el guardado automático si lo que
// está en pantalla (cliente + renglones) es distinto de lo que el servidor ya
// tiene. Abrir un pedido ya no lo reescribe ni lo marca «Editado después de
// confirmar». `false` = lo de antes (se saltaba solo la primera pasada).
// No cambia el servidor ni nada que se guarde.
export const PEDIDO_AUTOGUARDADO_SOLO_SI_CAMBIA_2026_12 = true;
