"use client";

// Tarjeta de producto del grid PLANO (marcas sin agrupación por modelo — hoy
// Reebok; una marca agrupada usa CatalogoGroupedCard). Parametrizada por
// MARCA_THEME: colores/clases del tema, badges y pre-orden por feature flag.
// La tarjeta plana muerta de Joybees (JoybeesProductCard, sin uso en JSX) se
// eliminó en PR-2; su tipo vive en groupByModel.ts.

import { useState, useEffect, useRef } from "react";
import { getMarcaTheme, type MarcaUiKey } from "@/lib/catalogo/marcas-ui";
import { useEscapeClose } from "@/lib/hooks/useModalDismiss";
import type { CatalogoProducto } from "./types";
import CatalogoProductName from "./CatalogoProductName";
import CatalogoStockLine from "./CatalogoStockLine";
import { CATALOGO_ORDEN_CELULAR } from "@/lib/catalogo/orden-celular";
import { supabaseThumb, estadoAlMontar } from "@/lib/image-thumb";
import { fmtPrecio } from "@/lib/catalogo/precio";
import VisorFoto from "./VisorFoto";
import { enElTope, limitarAlTope, textoQuedan, topeDeProducto } from "@/lib/catalogo/tope-disponible";
import { TECLADO_ENTERO } from "@/lib/ui/iphone-2026-11";
import { cabe, PANEL_CABE } from "@/lib/ui/modal-cabe-2026-11";

interface CatalogoProductCardProps {
  marca: MarcaUiKey;
  product: CatalogoProducto;
  qty: number;
  onQtyChange: (productId: string, qty: number, product: CatalogoProducto) => void;
  disabled?: boolean;
  showStock?: boolean;  // catálogo interno: muestra disponibilidad + existencia (NO en público)
  /** Cards del primer viewport: la foto se pide YA y con prioridad alta (LCP).
   *  El resto va lazy — es lo que evita bajar cientos de fotos al abrir. */
  priority?: boolean;
  /** 🔴 SOLO LECTURA (11-sep-2026): la ficha sin «Agregar» ni control de
   *  cantidad, para quien VE el catálogo pero no arma pedidos (bodega,
   *  gerente_boston — `puedeArmarPedido`). Antes llenaban el carrito y topaban
   *  con el 403 del checkout. Todo lo demás de la ficha se dibuja igual. */
  soloLectura?: boolean;
}

export default function CatalogoProductCard({
  marca, product, qty, onQtyChange, disabled, showStock, priority, soloLectura,
}: CatalogoProductCardProps) {
  const theme = getMarcaTheme(marca)!;
  const t = theme.card;
  const isPreOrder = theme.features.preorder && product.badge === "proximamente";
  const [imageStatus, setImageStatus] = useState<"loading" | "loaded" | "error">("loading");
  // Thumbnail (render transform); si falla, cae a la URL original una vez.
  const [useThumb, setUseThumb] = useState(true);
  // 1er fallo: reintenta con la URL original (por si el transform no soporta
  // ese archivo); 2do fallo: error real.
  const alFallarFoto = () => {
    if (useThumb) { setUseThumb(false); setImageStatus("loading"); }
    else setImageStatus("error");
  };
  const [justAdded, setJustAdded] = useState(false);
  const [showLightbox, setShowLightbox] = useState(false);
  const [showQtyInput, setShowQtyInput] = useState(false);
  const [qtyInputVal, setQtyInputVal] = useState("");
  const prevQtyRef = useRef(qty);

  useEffect(() => {
    if (prevQtyRef.current === 0 && qty === 1) {
      setJustAdded(true);
      const t = setTimeout(() => setJustAdded(false), 600);
      return () => clearTimeout(t);
    }
    prevQtyRef.current = qty;
  }, [qty]);

  // Escape cierra igual que el clic fuera (que ya existe en los dos overlays):
  // en la cantidad equivale a Cancelar — nunca guarda lo tecleado.
  useEscapeClose(showQtyInput, () => setShowQtyInput(false));
  useEscapeClose(showLightbox, () => setShowLightbox(false));

  function setQty(n: number) {
    onQtyChange(product.id, Math.max(0, n), product);
  }

  function openQtyInput() { setQtyInputVal(String(qty)); setShowQtyInput(true); }
  function submitQtyInput() {
    const n = parseInt(qtyInputVal);
    if (!isNaN(n) && n >= 0) setQty(limitarAlTope(n, tope));
    setShowQtyInput(false);
  }

  const inOrder = qty > 0;
  const bultoSize = theme.bulto(product.category, product.bulto_pzas);
  // 🔴 Tope = la disponibilidad en bultos completos (`TOPE_DISPONIBLE_2026_12`).
  const tope = topeDeProducto(product, bultoSize, isPreOrder);
  const lleno = enElTope(qty, tope);

  return (
    <>
      <div
        className={`bg-white overflow-hidden rounded-xl relative transition-all duration-300 shadow-sm hover:shadow-md ${
          justAdded ? t.ring : ""
        }`}
      >
        {/* Add checkmark animation */}
        {justAdded && (
          <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none" style={{ animation: "checkFade 0.6s ease-out forwards" }}>
            <div className={t.checkBubble}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={t.checkStroke} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
          </div>
        )}

        {/* Image */}
        <div
          className={t.imageBg}
          onClick={() => { if (product.image_url) setShowLightbox(true); }}
        >
          {/* Badge */}
          {product.badge === "oferta" && (
            <div className="absolute top-2 left-2 z-[5]">
              <span className="inline-block bg-[#E4002B] text-white text-xs font-bold uppercase tracking-wide px-2 py-[3px] rounded-md">
                Oferta
              </span>
            </div>
          )}
          {product.badge === "nuevo" && (
            <div className="absolute top-2 left-2 z-[5]">
              <span className="inline-block bg-[#1A2656] text-white text-xs font-bold uppercase tracking-wide px-2 py-[3px] rounded-md">
                Nuevo
              </span>
            </div>
          )}
          {product.badge === "proximamente" && (
            <div className="absolute top-2 left-2 z-[5]">
              <span className="inline-block bg-amber-500 text-white text-xs font-bold uppercase tracking-wide px-2 py-[3px] rounded-md">
                Próximamente
              </span>
            </div>
          )}

          {/* Bolita «Llegada reciente» (`DISTINTIVO_NUEVO`): el dato solo le llega
              al ADMIN (servidor) y solo se dibuja en el interno (showStock). */}
          {showStock && product.nuevo && !product.badge && (
            <div className="absolute top-3 left-3 z-[5]" data-distintivo-nuevo>
              <span role="img" title="Llegada reciente" aria-label="Llegada reciente"
                className="block h-2.5 w-2.5 rounded-full bg-[#B45309] ring-2 ring-white" />
            </div>
          )}

          {product.image_url ? (
            <>
              {imageStatus === "loading" && <div className="absolute inset-0 shimmer" />}
              {imageStatus === "error" ? (
                <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 gap-2">
                  <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <button
                    onClick={(e) => { e.stopPropagation(); setImageStatus("loading"); }}
                    className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                  >
                    Reintentar
                  </button>
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={`${imageStatus}-${useThumb}`}
                  src={useThumb ? (supabaseThumb(product.image_url, 600) ?? product.image_url) : product.image_url}
                  alt={product.name}
                  width={t.imageIntrinsic.ancho}
                  height={t.imageIntrinsic.alto}
                  loading={priority ? "eager" : "lazy"}
                  fetchPriority={priority ? "high" : "auto"}
                  decoding="async"
                  className={t.imageFit}
                  ref={(img) => {
                    // Cargó (o falló) antes de hidratar: los eventos no llegan.
                    const e = estadoAlMontar(img);
                    if (e === "cargada") setImageStatus("loaded");
                    else if (e === "fallo") alFallarFoto();
                  }}
                  onLoad={() => setImageStatus("loaded")}
                  onError={alFallarFoto}
                />
              )}
            </>
          ) : (
            t.placeholder
          )}
        </div>

        {/* Product info — ESQUELETO CANÓNICO (idéntico en CatalogoGroupedCard):
            foto · nombre · código (píldora) · precio · bulto · stock · Agregar.
            COMPACTA (Daniel, 25-jul-2026): p-2.5 y los márgenes entre bloques
            bajados un escalón — misma medida EXACTA en las 3 marcas. */}
        <div className="p-2.5">
          {/* Name — SIEMPRE una línea (alto fijo): ver CatalogoProductName.
              🔴 SOLO EN LAS MARCAS CUYO NOMBRE DICE EL MODELO (22-sep-2026):
              lo decide `card.nombreEnLaTarjeta` del tema, nunca un `if` con el
              nombre de la marca escrito acá. En Tommy y Calvin el nombre repite
              el encabezado de sección («Women-Sneakers» bajo «SNEAKERS —
              WOMEN»), así que la línea la encabeza el CÓDIGO. El nombre sigue
              viajando y sigue en el `title`. Ver la medición en marcas-ui. */}
          {t.nombreEnLaTarjeta && (
            <CatalogoProductName nombre={product.name} className={t.name} />
          )}

          {/* Código (píldora) — mt-1: nombre y código van juntos (Daniel,
              25-jul-2026; antes mt-2).

              🩸 EL PUNTITO DE COLOR SE PODÓ (22-sep-2026). Al lado del código
              vivía un círculo de color con el nombre del color al lado, con su
              propio mapa de 24 hex adivinados por `includes` del texto. Medido
              contra producción ese día: `color` está VACÍO en **391 de 391**
              productos de Reebok —390 en NULL y uno en cadena vacía— y **las
              otras tres marcas ni siquiera tienen la columna**. Nunca dibujó
              nada, en ninguna marca, en toda su historia.

              🔴 Y NO ES «está vacío por ahora»: NADIE puede llenarlo. La única
              puerta de edición a mano (`PUT/POST /api/catalogo/[marca]/products`)
              lo RECHAZA con 400 —no está en `EDITABLE_FIELDS`—, el sync de
              Switch no lo escribe en ninguna de las 4 marcas, y no hay script
              ni migración que lo toque. Switch sí trae un `color` en
              `/apiarticulos/lista`, y está medido vacío también.

              ⚠️ Lo que SÍ se queda: el `badge`. Está igual de vacío (NULL en
              los 1.140), pero esa misma ruta SÍ lo escribe y lo valida
              (`nuevo · oferta · proximamente`), y de él cuelgan la pre-orden,
              la regla de «a la venta» y los contadores del hub. Vacío por ahora
              no es lo mismo que muerto.

              🔑 La COLUMNA `products.color` NO se dropea (patrón `mayor_lineas`):
              queda sin lectores. */}
          {t.nombreEnLaTarjeta ? (
            product.sku && (
              <div className="flex flex-wrap items-center gap-1 mt-1">
                <span className={t.skuPill}>{product.sku}</span>
              </div>
            )
          ) : (
            /* Sin línea de nombre, el código ES el identificador de la tarjeta:
               misma geometría de una línea de alto fijo, con el color fuerte de
               la marca. `title` guarda el nombre completo. Si un día llegara un
               producto sin código, se dibuja el nombre: la tarjeta nunca queda
               anónima. */
            <p className={t.codigoTitulo} title={product.name}>
              {product.sku || product.name}
            </p>
          )}

          {/* Precio + stock en el MISMO renglón (Daniel, 25-jul-2026): a la
              izquierda el precio con "Bulto de N" debajo, a la derecha el stock
              interno. Sin línea divisoria entre ellos — el stock dejó de ser
              una franja aparte. Debajo de xl la card mide ~173px y el stock no
              cabe al lado de ningún tamaño legible, así que baja bajo el precio
              (ver la medición en CatalogoStockLine). */}
          <div className="mt-1.5 flex flex-col gap-y-1 xl:flex-row xl:items-start xl:justify-between xl:gap-x-2 xl:gap-y-0">
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className={product.badge === "oferta" ? "text-xl font-bold tabular-nums text-[#E4002B]" : t.priceNormal}>
                  {product.price ? fmtPrecio(product.price) : "Consultar"}
                </span>
                {/* El chip "Oferta" al lado del precio se PODÓ (12-ago-2026):
                    era la TERCERA vez que la misma card decía lo mismo — el
                    badge rojo sobre la foto (arriba, y se dibuja aunque la foto
                    no cargue) y el precio, que ya se pone rojo y más grande
                    cuando el producto está en oferta. El badge y el color se
                    quedan: son los que informan. */}
              </div>
              {product.price != null && (
                /* 🔴 EN EL CELULAR ESTE RENGLÓN SE CEDE (24-sep-2026): cuando la
                   tarjeta muestra stock, «Bulto de N» viaja a la línea única de
                   `CatalogoStockLine` («Bulto de 12 · Disponibilidad 1 ·
                   Existencia 1»). De `sm` para arriba se dibuja aquí, como
                   siempre; en el catálogo público (sin stock) tampoco cambia. */
                /* Solo "Bulto de N": el precio del bulto se quitó (Daniel,
                   25-jul-2026) — competía con el precio unitario, que es el que
                   el vendedor cotiza. El indicador "● N" (bultos en stock) también
                   se quitó: la línea de Disponibilidad/Existencia ya da el dato.
                   DISCRETA (Daniel, 25-jul-2026): 10px gris — es un dato de apoyo,
                   no puede competir con el precio. Clase LITERAL e idéntica en las
                   dos cards (no sale del tema: aquí no hay color de marca). */
                <div className={CATALOGO_ORDEN_CELULAR && showStock ? "hidden sm:block" : undefined}>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-[10px] leading-[14px] text-gray-500">Bulto de {bultoSize}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Stock interno (Switch) — componente COMPARTIDO con la card
                agrupada (CatalogoStockLine). Solo catálogo interno (showStock);
                NUNCA en el catálogo público. */}
            {showStock && (
              <CatalogoStockLine
                marca={marca}
                disponibilidad={product.disponibilidad}
                existencia={product.existencia}
                bulto={product.price != null ? String(bultoSize) : undefined}
              />
            )}
          </div>

          {/* Add/Qty button — 44px de alto (6-sep-2026) y márgenes apretados
              (Daniel, 25-jul-2026). El control de cantidad mide lo MISMO
              (h-11 + 1px de borde arriba y abajo = 46) para que la fila del
              grid no crezca cuando un producto entra al pedido.

              🔴 ANTES MEDÍA 38 (h-9). Medido el 6-sep-2026 en el iPhone y en
              el iPad: el «−», el «+» y el número quedaban en 36, 36 y 32 px de
              alto — justo el control MÁS TOCADO del módulo, mientras 57
              botones del mismo módulo sí cumplían los 44. Daniel eligió la
              opción A: subirlo a 44 y dejar que la tarjeta crezca. También se
              fue el `xl:min-h-[38px]` de «Agregar»: si el botón de agregar
              bajara a 38 en escritorio, la fila SÍ saltaría al entrar al
              pedido, que es lo que este bloque existe para evitar. */}
          {soloLectura ? null : inOrder ? (
            <div className="mt-1.5">
              <div className={t.qtyWrap}>
                <button
                  onClick={() => setQty(qty - 1)}
                  className={`h-11 shrink-0 flex items-center justify-center ${t.qtyBtn} text-lg font-medium rounded-lg transition ${
                    qty === 1 ? "px-2 gap-1" : "w-11"
                  }`}
                >
                  {qty === 1 ? (
                    <>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      </svg>
                      <span className="text-xs font-medium">Quitar</span>
                    </>
                  ) : (
                    <span className="text-xl leading-none">&minus;</span>
                  )}
                </button>
                <button
                  onClick={openQtyInput}
                  aria-label="Escribir la cantidad"
                  className="text-center min-w-[48px] min-h-[44px] py-1"
                >
                  <span className={t.qtyNum}>{qty}</span>
                  <span className={t.qtyUnit}>{qty === 1 ? "bulto" : "bultos"}</span>
                </button>
                {/* `shrink-0`: sin esto el flex del qtyWrap achicaba el "+" de los
                    44 px que pide `w-11` a 23 px reales en el iPhone — el "−" no
                    se encoge porque su contenido lo sostiene, y el "+" (un solo
                    carácter) se comía todo el ajuste. ⚠️ La altura ya NO es h-9:
                    subió a h-11 el 6-sep-2026 y la tarjeta crece, que es lo que
                    Daniel aprobó (ver el bloque de arriba). */}
                <button
                  onClick={() => { if (!lleno) setQty(qty + 1); }}
                  disabled={lleno}
                  aria-label={lleno && tope != null ? textoQuedan(tope) : undefined}
                  className={`w-11 h-11 shrink-0 flex items-center justify-center ${t.qtyBtn} text-xl font-medium rounded-lg transition disabled:opacity-30`}
                >
                  +
                </button>
              </div>
              {lleno && tope != null && (
                <p data-quedan className="mt-1 text-center text-xs text-amber-700 tabular-nums">{textoQuedan(tope)}</p>
              )}
            </div>
          ) : (
            <button
              onClick={() => { if (!disabled && tope !== 0) setQty(1); }}
              disabled={disabled || tope === 0}
              className={`w-full mt-1.5 py-[9px] rounded-lg text-sm leading-5 font-semibold transition min-h-[44px] ${
                disabled || tope === 0
                  ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                  : isPreOrder
                    ? "bg-amber-500 text-white hover:bg-amber-600 active:scale-[0.97]"
                    : t.addBtn
              }`}
            >
              {isPreOrder ? "Agregar a preventa" : "Agregar"}
            </button>
          )}
        </div>
      </div>

      {/* Qty input modal */}
      {showQtyInput && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[100]" onClick={() => setShowQtyInput(false)}>
          <div className={`bg-white rounded-xl p-5 w-56 shadow-2xl ${cabe(PANEL_CABE, "")}`} onClick={e => e.stopPropagation()}>
            <p className="text-sm text-gray-600 mb-3">Cantidad de bultos</p>
            {tope != null && <p data-quedan className="mb-3 text-xs text-amber-700 tabular-nums">{textoQuedan(tope)}</p>}
            <input {...TECLADO_ENTERO}
              type="number" min={0} autoFocus value={qtyInputVal}
              onChange={e => setQtyInputVal(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") submitQtyInput(); }}
              className="w-full border-b-2 border-[#1A2656] text-2xl text-center font-semibold py-2 outline-none tabular-nums"
            />
            <div className="flex gap-2 mt-4">
              <button onClick={() => setShowQtyInput(false)} className="flex-1 py-2 min-h-[44px] text-sm text-gray-500 hover:text-black transition">Cancelar</button>
              <button onClick={submitQtyInput} className="flex-1 py-2 min-h-[44px] text-sm bg-[#1A2656] text-white rounded-lg hover:bg-[#0f1a3d] transition">Listo</button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {showLightbox && product.image_url && (
        <VisorFoto src={product.image_url} alt={product.name} onClose={() => setShowLightbox(false)} />
      )}
    </>
  );
}
