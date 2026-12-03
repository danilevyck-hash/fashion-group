// Lo que el papel de un comprobante (PDF y Excel) lee del pedido completo.
// UNA sola fuente para el «Ver PDF» de la fila, su «Descargar Excel» y el PDF
// de varios comprobantes de la barra de selección (3-dic-2026).

import { palabraDelPapelDeFila } from "@/lib/catalogo/papel-de-la-fila";
import type { FilaComprobante } from "@/lib/catalogo/fila-comprobante";
import type { MarcaTheme } from "@/lib/catalogo/marcas-ui";

/** Lo que hace falta del pedido completo para dibujar su papel. */
export interface PedidoConItems {
  order_number?: string | null;
  client_name?: string | null;
  created_at?: string | null;
  client_email?: string | null;
  [k: string]: unknown;
}

interface ItemDelPedido {
  sku?: string | null;
  name?: string | null;
  quantity?: number | null;
  unit_price?: number | null;
  image_url?: string | null;
  category?: string | null;
  bulto_pzas?: number | null;
}

export function opcionesDelPapel(theme: MarcaTheme, pedido: FilaComprobante, full: PedidoConItems) {
  const items = ((full[theme.itemsField] as ItemDelPedido[] | null) || []).map((i) => ({
    sku: i.sku || "",
    name: i.name || "",
    quantity: Number(i.quantity) || 0,
    unit_price: Number(i.unit_price) || 0,
    image_url: i.image_url || "",
    category: i.category || theme.pdfFallbackCategory,
    bulto_pzas: i.bulto_pzas ?? null,
  }));
  return {
    marca: theme.marca,
    orderNumber: String(full.order_number ?? pedido.numero_pedido ?? ""),
    clientName: String(full.client_name ?? pedido.cliente ?? ""),
    createdAt: String(full.created_at ?? pedido.created_at),
    items,
    bultoSize: (c: string | null | undefined, bultoPzas?: number | null) => theme.bulto(c || theme.pdfFallbackCategory, bultoPzas),
    documentoLabel: palabraDelPapelDeFila(pedido),
  };
}
