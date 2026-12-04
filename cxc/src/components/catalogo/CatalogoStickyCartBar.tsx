"use client";

// Barra sticky del carrito (catálogo vendedor y público), parametrizada por
// MARCA_THEME. Las secciones Pedido/Pre-orden del mini-carrito son feature
// (preorder, hoy solo Reebok).

import { ATRIBUTO_BARRA_FIJA, ATRIBUTO_SOBRE_LA_BARRA } from "@/lib/navegacion/barra-celular";
import { BARRA_EN_LISTAS_2026_11 } from "@/lib/ui/revision-110-2026-11";
import { BARRA_PEDIDO_SOLA_2026_11 } from "@/lib/catalogo/reebok-catalogo-2026-11";
import { useCallback, useEffect, useRef, useState } from "react";
import { resolverLineas } from "@/lib/catalogo/lineas-pedido";
import { getMarcaTheme, type MarcaUiKey } from "@/lib/catalogo/marcas-ui";
import { useEscapeClose } from "@/lib/hooks/useModalDismiss";
import { ConfirmDeleteModal } from "@/components/ui";
import { validarNombreCliente } from "@/lib/catalogo/nombre-cliente";
import { NOMBRE_SIN_ROJO_2026_12, NOMBRE_BOTON_PENDIENTE } from "@/lib/ui/nombre-sin-rojo-2026-12";
import type { CatalogoCartItem, CatalogoProducto } from "./types";
import { fmtPrecio } from "@/lib/catalogo/precio";
import { usePublicarAltoBarraFija } from "@/lib/navegacion/useBarraFijaAbajo";
import { aPxDeEstilo } from "@/lib/ui/escala-raiz";
import { VIDRIO } from "@/lib/ui/vidrio";
import { enElTope, textoQuedan } from "@/lib/catalogo/tope-disponible";

interface CatalogoStickyCartBarProps {
  marca: MarcaUiKey;
  cart: CatalogoCartItem[];
  cartCount: number;
  cartTotal: number;
  onQtyChange: (productId: string, qty: number, product: CatalogoProducto) => void;
  onClearCart: () => void;
  variant: "public" | "vendor";
  // Public variant: crea + confirma el pedido (WhatsApp ya no es el paso final;
  // queda como aviso opcional en la página del pedido).
  onSubmitOrder?: () => void;
  clientName?: string;
  onClientNameChange?: (v: string) => void;
  // Vendor variant
  onCreateOrder?: () => void;
  saving?: boolean;
  actionLabel?: string;
  actionColor?: string;
  // Mini cart link (vendor)
  miniCartLink?: React.ReactNode;
  // Format function
  formatTotal: (n: number) => string;
  /**
   * Alto REAL de la barra, en px, cada vez que cambia.
   *
   * 🩸 El grid reservaba abajo un `pb-28` (112 px) escrito a mano. Medido el
   * 6-sep-2026 en el catálogo PÚBLICO: la barra mide **180 px** —lleva encima
   * el bloque «Tu nombre *», que es obligatorio y siempre visible— así que
   * tapaba el «Agregar» de la última fila y el botón de subir. Del lado del
   * vendedor mide 93 y no se notaba. Un número escrito a mano no puede seguir
   * a una barra que crece: ahora el espacio sale de la MEDIDA.
   */
  onAltoChange?: (alto: number) => void;
  /**
   * El interruptor V2 de Catálogos (6-oct-2026), SOLO del vendedor: la barra de
   * vidrio del checkout, el total como número con UNA línea gris (`linea`,
   * «3 productos · 12 bultos») y el botón negro. Lo decide la página: este
   * archivo no importa el diseño (candado `catalogos-apple-2026-10`) y el
   * catálogo PÚBLICO no la pasa nunca. Mismo botón, mismo destino.
   */
  v2?: { linea: string } | null;
}

export default function CatalogoStickyCartBar({
  marca, cart, cartCount, cartTotal,
  onQtyChange, onClearCart,
  variant, onSubmitOrder, clientName, onClientNameChange, onCreateOrder,
  saving, actionLabel, actionColor,
  miniCartLink, formatTotal, onAltoChange, v2 = null,
}: CatalogoStickyCartBarProps) {
  const theme = getMarcaTheme(marca)!;
  const c = theme.cart;
  const [miniCartOpen, setMiniCartOpen] = useState(false);
  // "Vaciar" PREGUNTA. Antes borraba el pedido entero de un toque, sin aviso y
  // sin vuelta atrás: 30 líneas armadas en 20 minutos se iban con un dedo mal
  // puesto, y el carrito vive en la SESIÓN de la pestaña (no hay copia en el
  // servidor que recuperar). Es el patrón de la casa para lo destructivo —
  // ConfirmDeleteModal, con su segundo de espera que además frena el doble
  // toque. El botón queda donde estaba; lo único que cambia es que hay que
  // confirmar.
  const [confirmarVaciar, setConfirmarVaciar] = useState(false);
  // Rojo solo tras tocar confirmar o salir del campo con menos de 3 letras.
  const [nombreIntentado, setNombreIntentado] = useState(false);

  // Escape cierra el mini-carrito igual que el clic en el backdrop. El hook va
  // ANTES del early return de cartCount (reglas de hooks).
  useEscapeClose(miniCartOpen, () => setMiniCartOpen(false));

  // El alto de la barra se MIDE y se avisa. Cambia sola: el aviso de
  // «Guardando…», el error del nombre y el mini-carrito abierto la hacen
  // crecer, y el `env(safe-area-inset-bottom)` del iPhone le suma abajo. Un
  // ResizeObserver es lo único que sigue todo eso. Los hooks van antes del
  // early return de `cartCount` (reglas de hooks).
  const barraRef = useRef<HTMLDivElement | null>(null);
  // Con la escala de la pantalla, lo medido se divide antes de escribirlo (`escala-raiz.ts`).
  const avisarAlto = useCallback((alto: number) => { onAltoChange?.(aPxDeEstilo(alto)); }, [onAltoChange]);
  useEffect(() => {
    const el = barraRef.current;
    if (!el) { avisarAlto(0); return; }
    // Sin ResizeObserver (navegador viejo) se mide una vez: mejor un número
    // real de una sola lectura que volver al 112 escrito a mano.
    if (typeof ResizeObserver === "undefined") {
      avisarAlto(el.getBoundingClientRect().height);
      return;
    }
    const ro = new ResizeObserver(() => {
      if (barraRef.current) avisarAlto(barraRef.current.getBoundingClientRect().height);
    });
    ro.observe(el);
    avisarAlto(el.getBoundingClientRect().height);
    return () => ro.disconnect();
  }, [avisarAlto, cartCount, miniCartOpen, saving, clientName]);
  // 🔴 Y publica su alto en `--fg-alto-barra-fija` (2-oct-2026): el ☰ redondo
  // del celular se sienta ENCIMA del carrito, nunca sobre «Crear pedido».
  usePublicarAltoBarraFija(barraRef, cartCount > 0);

  if (cartCount === 0) return null;

  // ── Nombre del cliente (variante pública) ──
  // El campo es OBLIGATORIO y tiene que LEERSE como obligatorio: antes solo se
  // apagaba el botón (opacity-50) sin decir por qué y entraban pedidos con
  // nombres basura ("ff"). Regla única de las 3 marcas en lib/catalogo/
  // nombre-cliente; los colores del estado de error son semánticos (rojo), no
  // de marca, así que van literales igual que el ámbar de "Pre-orden".
  const pideNombre = variant === "public" && onClientNameChange !== undefined;
  const nombreCheck = validarNombreCliente(clientName || "");
  const nombreInvalido = pideNombre && !nombreCheck.ok;
  const verRojo = nombreInvalido && (!NOMBRE_SIN_ROJO_2026_12 || nombreIntentado);
  const motivoBloqueo = verRojo && !nombreCheck.ok ? nombreCheck.error : null;

  const defaultActionColor = variant === "public" ? c.actionPublic : c.actionVendor;
  const defaultActionLabel = variant === "public" ? "Confirmar pedido" : "Crear pedido";
  const btnColor = actionColor || defaultActionColor;
  const btnLabel = actionLabel || defaultActionLabel;
  const showCheck = c.checkIconAlways || variant === "public";
  const showArrow = c.vendorArrow && variant === "vendor";

  function handleAction() {
    if (NOMBRE_SIN_ROJO_2026_12 && nombreInvalido) { setNombreIntentado(true); return; }
    if (variant === "public" && onSubmitOrder) {
      onSubmitOrder();
    } else if (onCreateOrder) {
      onCreateOrder();
    } else if (onSubmitOrder) {
      onSubmitOrder();
    }
  }

  const renderItem = (item: CatalogoCartItem) => {
    // Fallback "footwear" heredado del StickyCartBar original de Reebok (solo
    // aplica a items viejos sin category en storage; Joybees ignora el arg).
    const l = resolverLineas([item], { bultoSize: theme.bulto, fallbackCategory: "footwear" })[0];
    const bs = l.bulto_pzas;
    const lineTotal = l.subtotal;
    const asProduct = (i: CatalogoCartItem): CatalogoProducto =>
      ({ id: i.product_id, name: i.name, sku: i.sku, price: i.unit_price, image_url: i.image_url });
    return (
      <div key={item.product_id} className="flex items-center justify-between py-2.5 border-b border-gray-50 last:border-0">
        <div className="flex-1 min-w-0 mr-3">
          <span className={c.itemName}>{item.name}</span>
          <span className={c.itemMeta}>x{item.quantity} bulto{item.quantity !== 1 ? "s" : ""} ({l.piezas} u)</span>
          {enElTope(item.quantity, item.tope_bultos) && item.tope_bultos != null && (
            <span data-quedan className="block text-xs text-amber-700 tabular-nums">{textoQuedan(item.tope_bultos)}</span>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-0.5">
            <button
              onClick={() => onQtyChange(item.product_id, item.quantity - 1, asProduct(item))}
              className={c.qtyBtn}
            >
              &minus;
            </button>
            <span className={c.qtyNum}>{item.quantity}</span>
            <button
              onClick={() => { if (!enElTope(item.quantity, item.tope_bultos)) onQtyChange(item.product_id, item.quantity + 1, asProduct(item)); }}
              disabled={enElTope(item.quantity, item.tope_bultos)}
              aria-label={enElTope(item.quantity, item.tope_bultos) && item.tope_bultos != null ? textoQuedan(item.tope_bultos) : undefined}
              className={`${c.qtyBtn} disabled:opacity-30`}
            >
              +
            </button>
          </div>
          <span className={c.lineTotal}>{fmtPrecio(lineTotal)}</span>
        </div>
      </div>
    );
  };

  const regular = theme.features.preorder ? cart.filter(i => !i.is_preorder) : cart;
  const preorders = theme.features.preorder ? cart.filter(i => i.is_preorder) : [];
  const hasPreorders = preorders.length > 0;

  return (
    <>
    {/* 🔴 15-nov-2026 (reebok-cat-02): armar un pedido es un formulario — con
        productos adentro, la barra de pestañas se esconde (globals.css) y
        queda solo esta. Con el pedido vacío esta barra no existe y vuelve. */}
    <div
      ref={barraRef}
      {...(BARRA_EN_LISTAS_2026_11
        ? BARRA_PEDIDO_SOLA_2026_11
          ? { [ATRIBUTO_BARRA_FIJA]: "" }
          : { [ATRIBUTO_BARRA_FIJA]: "", [ATRIBUTO_SOBRE_LA_BARRA]: "" }
        : {})}
      className="fixed bottom-0 left-0 right-0 z-40"
      style={{ animation: "slideUp 0.25s ease-out" }}
    >
      {/* Backdrop */}
      {miniCartOpen && (
        // modal-cabe: solo el fondo; el carrito de abajo ya tiene su tope de alto (320 px).
        <div className="fixed inset-0 bg-black/20 z-[-1]" onClick={() => setMiniCartOpen(false)} />
      )}

      {/* Mini cart panel */}
      <div
        className="bg-white border-t border-gray-200 overflow-hidden"
        style={{ maxHeight: miniCartOpen ? "320px" : "0px", transition: "max-height 250ms ease-out" }}
      >
        <div className="overflow-y-auto" style={{ maxHeight: "260px" }}>
          <div className="px-4 pt-3 pb-1">
            <div className="flex items-center justify-between mb-2">
              <span className={c.tituloMini}>Tu pedido</span>
              <button
                onClick={() => setMiniCartOpen(false)}
                className="text-gray-400 hover:text-black transition p-1 min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
            </div>
            {hasPreorders && regular.length > 0 && (
              <div className="px-1 pt-1 pb-0.5 text-xs font-bold uppercase tracking-wide text-[#1A2656]/40">Pedido</div>
            )}
            {regular.map(renderItem)}
            {hasPreorders && (
              <>
                <div className="px-1 pt-3 pb-0.5 text-xs font-bold uppercase tracking-wide text-amber-600">Preventa</div>
                {preorders.map(renderItem)}
              </>
            )}
          </div>
        </div>
        <div className="px-4 py-2.5 border-t border-gray-100 flex items-center justify-between">
          <span className={c.totalText}>Total: ${formatTotal(cartTotal)}</span>
          <div className="flex items-center gap-3">
            {miniCartLink}
            <button
              onClick={() => setConfirmarVaciar(true)}
              className={c.vaciarBtn}
            >
              Vaciar
            </button>
          </div>
        </div>
      </div>

      {/* Nombre del cliente (variante pública) — OBLIGATORIO y visible ANTES
          del botón de confirmar, con el motivo del bloqueo escrito. */}
      {pideNombre && onClientNameChange && (
        <div
          className={`px-3 pt-3 pb-2 border-t ${
            verRojo ? "bg-red-50 border-red-200" : "bg-white border-gray-100"
          }`}
        >
          <label htmlFor="catalogo-cliente-nombre" className={c.nameLabel}>
            Tu nombre
            {!NOMBRE_SIN_ROJO_2026_12 && <span className="text-red-600"> *</span>}
            {!NOMBRE_SIN_ROJO_2026_12 && (
              <span className="ml-1 font-normal normal-case tracking-normal text-red-600">
                obligatorio
              </span>
            )}
          </label>
          <input
            id="catalogo-cliente-nombre"
            type="text"
            value={clientName || ""}
            onChange={(e) => onClientNameChange(e.target.value)}
            onBlur={() => { if (NOMBRE_SIN_ROJO_2026_12 && nombreInvalido) setNombreIntentado(true); }}
            autoComplete="name"
            required
            aria-required="true"
            aria-invalid={verRojo}
            aria-describedby={verRojo ? "catalogo-cliente-nombre-error" : undefined}
            className={
              verRojo
                ? "w-full rounded-lg border-2 border-red-400 bg-white px-3 py-2 min-h-[44px] text-base sm:text-sm text-gray-900 placeholder:text-gray-400 focus:border-red-500 focus:outline-none transition"
                : c.nameInput
            }
          />
          {motivoBloqueo && (
            <p
              id="catalogo-cliente-nombre-error"
              role="alert"
              className="mt-1.5 flex items-start gap-1 text-xs font-semibold text-red-700"
            >
              <svg className="w-3.5 h-3.5 mt-px shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {motivoBloqueo}
            </p>
          )}
        </div>
      )}

      {/* Guardando: el cliente tiene que saber que NO cierre la pantalla.
          Confirmar desde el catálogo crea el pedido Y lo manda a Switch (~5 s);
          el aviso vivía solo en la página del pedido, que casi nadie ve porque
          este es el paso donde todo el mundo confirma. */}
      {saving && variant === "public" && (
        <div
          className="px-4 py-2.5 bg-emerald-50 border-t border-emerald-200"
          role="status"
          aria-live="assertive"
        >
          <p className="text-sm font-bold text-emerald-800">
            Guardando tu pedido, no cierres esta pantalla
          </p>
          <p className="text-xs text-emerald-700/80 mt-0.5">Puede tardar unos segundos.</p>
        </div>
      )}

      {/* Bottom bar */}
      {v2 && variant === "vendor" ? (
        <div data-medir="barra-armado-v2" className={`${VIDRIO} rounded-none border-x-0 border-b-0`}
          style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
          <div className="mx-auto flex w-full max-w-7xl items-center gap-3 px-4 pt-3">
            <button
              type="button"
              onClick={() => setMiniCartOpen(prev => !prev)}
              aria-expanded={miniCartOpen}
              className="flex min-h-[48px] min-w-0 items-center gap-1.5 text-left"
            >
              {BARRA_PEDIDO_SOLA_2026_11 ? (
                /* Una sola línea: «$120 · 1 producto · 2 bultos». */
                <span className="min-w-0 truncate tabular-nums leading-tight">
                  <span className="text-lg font-medium text-gray-900">${formatTotal(cartTotal)}</span>
                  <span className="text-sm text-gray-500"> · {v2.linea}</span>
                </span>
              ) : (
              <span className="min-w-0">
                <span className="block text-lg font-medium tabular-nums leading-tight text-gray-900">${formatTotal(cartTotal)}</span>
                <span className="block truncate text-xs text-gray-500 tabular-nums">{v2.linea}</span>
              </span>
              )}
              <span aria-hidden="true" className={`text-gray-400 transition ${miniCartOpen ? "rotate-90" : "-rotate-90"}`}>›</span>
            </button>
            <button
              type="button"
              onClick={handleAction}
              disabled={saving}
              className="ml-auto min-h-[48px] shrink-0 whitespace-nowrap rounded-lg bg-black px-5 text-sm font-medium text-white hover:bg-gray-800 active:scale-[0.97] transition disabled:opacity-50"
            >
              {saving ? "Guardando..." : btnLabel}
            </button>
          </div>
        </div>
      ) : (
      <div className="p-3 bg-white border-t border-gray-100 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] flex items-center gap-2" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
        {/* Cart summary button */}
        <button
          onClick={() => setMiniCartOpen(prev => !prev)}
          className={c.summaryBtn}
        >
          {/* Cart icon */}
          <div className="relative">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 002 1.61h9.72a2 2 0 002-1.61L23 6H6" />
            </svg>
            <span className={c.badge}>
              {cartCount > 9 ? "9+" : cartCount}
            </span>
          </div>
          <div className="flex flex-col items-start leading-tight">
            <span className={c.summaryMeta}>{cartCount} bulto{cartCount !== 1 ? "s" : ""}</span>
            <span className="font-bold text-sm">${formatTotal(cartTotal)}</span>
          </div>
          <svg
            xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
            className="transition-transform duration-200 ml-0.5"
            style={{ transform: miniCartOpen ? "rotate(180deg)" : "rotate(0deg)" }}
          >
            <polyline points="18 15 12 9 6 15" />
          </svg>
        </button>

        {/* Main action button */}
        <button
          onClick={handleAction}
          disabled={saving || (nombreInvalido && !NOMBRE_SIN_ROJO_2026_12)}
          aria-disabled={NOMBRE_SIN_ROJO_2026_12 && nombreInvalido ? true : undefined}
          title={motivoBloqueo || undefined}
          className={`flex-1 py-3.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition min-h-[56px] disabled:opacity-50 ${NOMBRE_SIN_ROJO_2026_12 && nombreInvalido ? "opacity-50" : ""} text-white ${btnColor} active:scale-[0.98]`}
        >
          {showCheck && !nombreInvalido && (
            <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          )}
          {/* El botón nunca queda "muerto" sin explicación: si falta el nombre
              lo dice el propio botón (y el detalle está arriba, en rojo). */}
          <span className="truncate">
            {saving ? "Guardando..." : nombreInvalido ? (NOMBRE_SIN_ROJO_2026_12 ? NOMBRE_BOTON_PENDIENTE : "Falta tu nombre") : btnLabel}
          </span>
          {showArrow && <span>&rarr;</span>}
        </button>
      </div>
      )}
    </div>

    {/* HERMANO de la barra, no hijo: la barra es `fixed z-40` y crea su propio
        contexto de apilado — un modal `fixed z-50` metido adentro quedaría
        atrapado ahí. */}
    <ConfirmDeleteModal
      open={confirmarVaciar}
      title="¿Vaciar el pedido?"
      description={`Se quitan ${cart.length} ${cart.length === 1 ? "producto" : "productos"} (${cartCount} ${cartCount === 1 ? "bulto" : "bultos"}, $${formatTotal(cartTotal)}). Hay que volver a agregarlos uno por uno.`}
      confirmLabel="Vaciar"
      loadingLabel="Vaciando..."
      onConfirm={() => { onClearCart(); setConfirmarVaciar(false); setMiniCartOpen(false); }}
      onCancel={() => setConfirmarVaciar(false)}
    />
    </>
  );
}
