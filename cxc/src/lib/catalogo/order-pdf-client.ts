// PDF de pedido de catálogo — wrapper BROWSER del core isomorfo (order-pdf-core).
// Carga las imágenes con <img> + canvas y las reduce a ~200px (JPEG) antes de
// embeberlas, y descarga el PDF con doc.save(). Lo usan el detalle de pedido
// interno (Reebok/Joybees) y las páginas públicas /pedido-reebok y
// /pedido-joybees. Importar SIEMPRE con dynamic import desde componentes.

import { buildOrderPdfDoc, type OrderPdfOpts } from "@/lib/catalogo/order-pdf-core";
import { loadImageDownscaled } from "@/lib/catalogo/foto-reducida";

// La misma reducción la usa el Excel del pedido (`order-excel.ts`).
export { loadImageDownscaled };

async function armarDoc(opts: Omit<OrderPdfOpts, "images">) {
  const urls = [...new Set(opts.items.filter((i) => i.image_url).map((i) => i.image_url))];
  const images: Record<string, string> = {};
  await Promise.all(urls.map(async (u) => {
    const data = await loadImageDownscaled(u);
    if (data) images[u] = data.dataUrl;
  }));
  return buildOrderPdfDoc({ ...opts, images });
}

export async function downloadCatalogoOrderPdf(
  opts: Omit<OrderPdfOpts, "images"> & { filename: string },
): Promise<void> {
  (await armarDoc(opts)).save(opts.filename);
}

/**
 * Varios comprobantes en UN solo PDF (3-dic-2026): cada uno sale del MISMO
 * generador que su «Ver PDF» y se pegan en orden, hoja tras hoja.
 */
export async function pdfDeVariosPedidos(
  lista: Omit<OrderPdfOpts, "images">[],
  filename: string,
): Promise<File> {
  const { PDFDocument } = await import("pdf-lib");
  const salida = await PDFDocument.create();
  for (const opts of lista) {
    const doc = await PDFDocument.load((await armarDoc(opts)).output("arraybuffer"));
    const hojas = await salida.copyPages(doc, doc.getPageIndices());
    hojas.forEach((h) => salida.addPage(h));
  }
  const bytes = await salida.save();
  return new File([bytes as BlobPart], filename, { type: "application/pdf" });
}
