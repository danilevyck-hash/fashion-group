/**
 * `CXC_VER_CLIENTE_SIN_SALDO_2026_12` (2-dic-2026, Daniel: «aprobado») — en
 * Cuentas por cobrar, si la búsqueda no encuentra al cliente en la cartera y
 * existe en el directorio del grupo, debajo del vacío sale
 * «<Nombre> · <código> · Sin saldo — Ver cliente ›» (computadora y celular),
 * y el buscador también busca por CÓDIGO («D-45», «d45», «D 45»).
 * Solo admin y secretaria, nunca Boston (`lib/cxc/ver-cliente-sin-saldo.ts`).
 * `false` = lo de antes.
 */
export const CXC_VER_CLIENTE_SIN_SALDO_2026_12 = true;
