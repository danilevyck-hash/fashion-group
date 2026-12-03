// ─────────────────────────────────────────────────────────────────────────────
// LA CAPTURA DE LA PANTALLA (navegador), para «Reportar un problema».
//
// html2canvas 1.4.1 (la misma que ya traía jsPDF) se carga SOLO al tocar el
// botón. Se dibuja lo que se ve (no la página entera), sin ningún modal encima
// (`data-modal-overlay`), y se achica a JPEG de ≤ 1600 px.
// 🔴 Falla ABIERTA: si algo sale mal devuelve null y el reporte va sin foto.
// ─────────────────────────────────────────────────────────────────────────────

import { LADO_MAYOR_CAPTURA } from "./reportar-problema";

export async function capturarPantalla(): Promise<Blob | null> {
  try {
    const html2canvas = (await import("html2canvas")).default;
    const lienzo = await html2canvas(document.body, {
      logging: false,
      useCORS: true,
      backgroundColor: "#ffffff",
      x: window.scrollX,
      y: window.scrollY,
      width: window.innerWidth,
      height: window.innerHeight,
      scale: Math.min(window.devicePixelRatio || 1, 2),
      ignoreElements: (el) => el.hasAttribute?.("data-modal-overlay") ?? false,
    });
    const k = Math.min(1, LADO_MAYOR_CAPTURA / Math.max(lienzo.width, lienzo.height));
    const chico = document.createElement("canvas");
    chico.width = Math.round(lienzo.width * k);
    chico.height = Math.round(lienzo.height * k);
    chico.getContext("2d")?.drawImage(lienzo, 0, 0, chico.width, chico.height);
    return await new Promise<Blob | null>((ok) => chico.toBlob((b) => ok(b), "image/jpeg", 0.75));
  } catch (e) {
    console.warn("[reportar-problema] no se pudo tomar la captura", e);
    return null;
  }
}
