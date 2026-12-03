// ─────────────────────────────────────────────────────────────────────────────
// LA CAPTURA DE LA PANTALLA (navegador), para «Reportar un problema».
//
// modern-screenshot 4.7.0 se carga SOLO al tocar el botón. Dibuja lo que se ve
// (no la página entera), sin ningún modal encima (`data-modal-overlay`) y sin
// el propio botón de reportar (`data-boton-reportar`, oculto pero ocupando su
// sitio para que nada se corra), y se achica a JPEG de ≤ 1600 px.
//
// 🩸 Por qué NO html2canvas (3-dic-2026, primer reporte real): html2canvas
// dibuja el texto a mano y no entiende `zoom` — la escala de la pantalla
// (`globals.css`, `html { zoom }` desde 1280 px) — así que medía mal cada
// palabra: espacios de más, subrayados larguísimos, «AUSEN .», «SAL . TEMP .».
// modern-screenshot deja que el NAVEGADOR pinte (SVG `foreignObject`), con su
// misma fuente, `zoom` y subrayado: sale como se ve. html2canvas sigue en el
// proyecto solo para `jsPDF` (`pdf-guia.ts`).
// 🔴 Falla ABIERTA: si algo sale mal devuelve null y el reporte va sin foto.
// ─────────────────────────────────────────────────────────────────────────────

import { LADO_MAYOR_CAPTURA } from "./reportar-problema";

/** ¿Este elemento queda del todo fuera de lo que se ve? (no se dibuja: ahorra tiempo) */
function fueraDeLaVista(el: Element): boolean {
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return false; // `display: contents`, etc.
  return r.right < 0 || r.bottom < 0 || r.left > window.innerWidth || r.top > window.innerHeight;
}

export async function capturarPantalla(): Promise<Blob | null> {
  try {
    const { domToCanvas } = await import("modern-screenshot");
    // Con la letra ya cargada: si no, la foto saldría con la de respaldo.
    await document.fonts?.ready;
    const raiz = document.documentElement;
    // `zoom` de <html> (la escala de la pantalla): el desplazamiento se mide en
    // píxeles ya escalados, y la raíz clonada los vuelve a escalar.
    const zoom = parseFloat(getComputedStyle(raiz).zoom) || 1;
    const lienzo = await domToCanvas(raiz, {
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: "#ffffff",
      scale: Math.min(window.devicePixelRatio || 1, 2),
      style: { transform: `translate(${-window.scrollX / zoom}px, ${-window.scrollY / zoom}px)` },
      filter: (nodo) =>
        !(nodo instanceof Element) ||
        (!nodo.hasAttribute("data-modal-overlay") && !fueraDeLaVista(nodo)),
      onCloneEachNode: (copia) => {
        if (copia instanceof HTMLElement && copia.hasAttribute("data-boton-reportar")) {
          copia.style.visibility = "hidden";
        }
      },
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
