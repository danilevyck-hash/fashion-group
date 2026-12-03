import { fmt } from "@/lib/format";

/** Mensaje de un pedido confirmado por el cliente (ver `aviso-pedido-cliente-2026-12.ts`). */
export function mensajeDelPedidoCliente(p: {
  marca: string;
  cliente: string | null;
  numero: string;
  total: number;
  piezas: number;
  cortas: number;
}): string {
  const lineas = [
    `🛒 ${p.marca} · ${p.cliente?.trim() || "Sin nombre"} · ${p.numero}`,
    `$${fmt(p.total)} · ${p.piezas.toLocaleString("en-US")} piezas`,
  ];
  if (p.cortas > 0) lineas.push(`⚠️ ${p.cortas} artículos con menos existencia`);
  return lineas.join("\n");
}
