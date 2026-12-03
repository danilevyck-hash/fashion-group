"use client";

// Checkout ÚNICO de los catálogos (las 4 marcas) — mockup aprobado:
// carrito → esta pantalla → confirmación. Items editables, cliente del
// directorio Switch, vendedor con el del login PUESTO por defecto y cambiable
// (12-ago-2026 — antes era automático y sin salida), total y las DOS salidas a
// Switch —"Pedido" y "Cotización"— ofrecidas directo, sin ventana en el medio
// (25-ago-2026). SIN validación de stock aquí (decisión de Daniel 5-jul: el
// stock del sync <24h basta; flujo rápido).
// El carrito vive en la SESIÓN de la pestaña (lib/catalogo/carrito.ts) y NUNCA
// se limpia antes de que el pedido quede guardado en DB.
//
// 🔴 EL CLIENTE ARRANCA VACÍO Y EL BOTÓN APAGADO (14-ago-2026).
// Hasta hoy esta pantalla nacía con `Contado` PUESTO y "Enviar a Switch" no
// exigía tocar nada: se armaba el pedido, se apretaba, y salía a nombre de
// Contado. Medido contra producción: 18 de 33 pedidos vivos sin cliente real,
// 15 ya en Switch por $53.124 — ninguno era venta de mostrador. Daniel,
// textual: *"Que arranque vacío y el botón apagado hasta elegir cliente."*
// La regla vive en `lib/catalogo/cliente-elegido.ts`, compartida con el detalle
// del pedido; acá NO se vuelve a escribir el `if`.
//
// 🔴 Y EL SELECTOR TAMBIÉN ES UNO SOLO (17-ago-2026).
// Esta pantalla tenía su PROPIA lista de clientes —su propia ruta, su propio
// buscador, su propia forma de resolver el mostrador— sobre el MISMO universo
// de Switch que `ClienteSwitchPicker`, el control que ya usaban el detalle del
// pedido y "Duplicar". Dos controles para la misma pregunta se separan solos: el
// que gana una mejora deja al otro viejo, y acá el otro es el que manda plata a
// Switch. Daniel, textual: *"si unificalo"*.
// Quedó `ClienteSwitchPicker`. Lo único propio que tenía el checkout —convertir
// lo elegido en el cuerpo del POST— se mudó a `cliente-elegido.ts`, que ya era
// el módulo compartido. Ver `src/__tests__/un-solo-selector-de-cliente.test.ts`.

import { useCallback, useEffect, useMemo, useState } from "react";
import { resolverLineas } from "@/lib/catalogo/lineas-pedido";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { fmt } from "@/lib/format";
import ConfirmarPedidoAgrupado from "./ConfirmarPedidoAgrupado";
import { capitalizarNombre } from "@/lib/nombre-en-pantalla";
import LineasPedidoEditables, { type LineaEnPantalla } from "@/components/catalogo/LineasPedidoEditables";
import { getMarcaTheme, type MarcaTheme, type MarcaUiKey } from "@/lib/catalogo/marcas-ui";
import { leerCarrito, guardarCarrito, limpiarCarrito } from "@/lib/catalogo/carrito";
import VendedorSwitchPicker from "@/components/catalogo/VendedorSwitchPicker";
import { nombreDeVendedor } from "@/lib/catalogo/vendedor-switch";
import ClienteSwitchPicker, {
  type ClienteSwitchOpcion,
  nombreDeCliente,
} from "@/components/catalogo/ClienteSwitchPicker";
import EnviarDocumentoSwitch from "@/components/catalogo/EnviarDocumentoSwitch";
import { type DocumentoSwitch } from "@/lib/catalogo/documento-switch";
import {
  FALTA_EL_CLIENTE,
  SIN_CLIENTE_ELEGIDO,
  clienteParaCheckout,
  esClienteDeMostrador,
  faltaParaEnviar,
  textoFaltaEnviar,
} from "@/lib/catalogo/cliente-elegido";
import { CATALOGO_ORDEN_CELULAR } from "@/lib/catalogo/orden-celular";
import { useQuitarConDeshacer } from "./useQuitarConDeshacer";
import { LINEAS_MENOS_NO_BORRA_2026_12 } from "@/lib/ui/pedido-revisar-2026-12";
import { Aviso } from "@/components/ui/Aviso";
import { PRECIO_CAPSULA_2026_11, listaSiCambio } from "@/lib/catalogo/reebok-catalogo-2026-11";

/** catalogo-mas-02b: el precio como cápsula gris, igual que «− N bultos +».
 *  Cambiado: el monto en azul y «Lista $X» tachado debajo. */
function CapsulaPrecio({ precio, lista, onTocar }: { precio: number; lista: number | null; onTocar: () => void }) {
  return (
    <span className="inline-flex flex-col items-center">
      <button
        type="button"
        onClick={onTocar}
        title="Tocar para cambiar el precio"
        className="inline-flex h-11 items-center gap-1 rounded-lg bg-gray-100 px-3 text-sm tabular-nums active:scale-[0.97] transition"
      >
        <span data-precio-cambiado={lista !== null ? "si" : undefined} className={lista !== null ? "font-medium text-blue-600" : "font-medium text-gray-900"}>${fmt(precio)}</span>
        <span className="text-gray-400">/u</span>
      </button>
      {lista !== null && <span className="mt-0.5 text-[11px] leading-none tabular-nums text-gray-400 line-through">Lista ${fmt(lista)}</span>}
    </span>
  );
}

export interface CheckoutCartItem {
  product_id: string;
  sku: string;
  name: string;
  image_url: string;
  quantity: number; // bultos
  unit_price: number;
  category?: string;
  /** Tommy: piezas por bulto del estilo (copiadas del producto). Vacío = 12. */
  bulto_pzas?: number | null;
  is_preorder?: boolean;
  /** El precio con que entró al carrito; se anota al cambiarlo la PRIMERA vez
   *  (catalogo-mas-02b). Solo pantalla: viaja en el carrito pero el servidor
   *  arma cada renglón campo por campo y lo ignora. */
  precio_lista?: number;
}

// Config por marca vía MARCA_THEME (PR-2): label, rutas, storage keys del
// carrito, bulto y acento vienen del tema — cero switches por marca aquí.
interface BrandCfg {
  label: string;
  catalogHref: string;
  confirmBase: string;
  /** clave del carrito (vive en la SESIÓN de la pestaña — ver lib/catalogo/carrito) */
  cartKey: string;
  bulto: (category?: string | null, bultoPzas?: number | null) => number;
  accent: string;
}

function brandCfg(theme: MarcaTheme): BrandCfg {
  return {
    label: theme.labelUpper,
    catalogHref: theme.catalogoHref,
    confirmBase: theme.confirmacionBase,
    cartKey: theme.cartKey,
    bulto: theme.bulto,
    accent: theme.checkoutAccent,
  };
}

/** `tituloEnLaBarra`: el título y «← Catálogo» ya los dibuja la barra de
 *  arriba (lo decide la página, no este archivo); aquí queda el `<h1>` solo
 *  para el lector de pantalla. Nada del pedido depende de esto. */
export default function CheckoutClient({ marca, tituloEnLaBarra = false, listaAgrupada = false, v2 = false, vendedorInicial }: {
  marca: MarcaUiKey;
  /** El vendedor del login ya resuelto en el servidor (reebok-cat-03).
   *  `undefined` = no se sabe: se pregunta desde el navegador, como antes. */
  vendedorInicial?: { id: number; nombre: string | null } | null;
  tituloEnLaBarra?: boolean;
  /** El interruptor V2 de Catálogos: lo decide la página (este archivo no importa
   *  el diseño). Solo mueve «Datos del pedido» y pasa los avisos a `<Aviso>`. */
  v2?: boolean;
  /** «Confirmar pedido» como lista agrupada de iOS (`ConfirmarPedidoAgrupado`).
   *  Lo decide la página; las dos salidas y el payload son los mismos. */
  listaAgrupada?: boolean;
}) {
  const theme = getMarcaTheme(marca)!;
  const cfg = brandCfg(theme);
  const router = useRouter();

  const [cart, setCart] = useState<CheckoutCartItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  // 🔴 ARRANCA VACÍO. `undefined` = todavía no eligió, y sin elección no hay
  // envío. Ver la cabecera del archivo: el default puesto costó $53.124.
  const [cliente, setCliente] = useState<ClienteSwitchOpcion | undefined>(undefined);
  const [clientePickerOpen, setClientePickerOpen] = useState(false);
  const [vendedor, setVendedor] = useState<{ id: number; nombre: string | null } | null | undefined>(vendedorInicial);
  // El que mapea tu login: es el DEFAULT y el que se rotula "tu vendedor".
  // Se guarda aparte de `vendedor` para poder decir cuándo se cambió.
  const [vendedorDelLogin, setVendedorDelLogin] = useState<{ id: number; nombre: string | null } | null>(vendedorInicial ?? null);
  const [vendedorPickerOpen, setVendedorPickerOpen] = useState(false);
  const [sending, setSending] = useState(false);
  // Línea con el precio en edición (tap sobre el precio → input numérico).
  const [editingPrice, setEditingPrice] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [erroresDetalle, setErroresDetalle] = useState<string[]>([]);

  // ── Carrito desde la sesión de la pestaña ──
  useEffect(() => {
    setCart(leerCarrito<CheckoutCartItem>(cfg.cartKey));
    setLoaded(true);
  }, [cfg.cartKey]);

  const persistCart = useCallback((next: CheckoutCartItem[]) => {
    setCart(next);
    guardarCarrito(cfg.cartKey, next);
  }, [cfg.cartKey]);

  // ── Vendedor: el del login viene PUESTO (default), cambiarlo es opcional ──
  useEffect(() => {
    // Ya vino puesto desde el servidor: no se vuelve a preguntar.
    if (vendedorInicial !== undefined) return;
    const empresa = theme.empresaKey;
    fetch(`/api/catalogo/mi-vendedor?empresa=${empresa}`)
      .then((r) => (r.ok ? r.json() : { vendedor: null }))
      .then((d) => { setVendedor(d.vendedor ?? null); setVendedorDelLogin(d.vendedor ?? null); })
      .catch(() => { setVendedor(null); setVendedorDelLogin(null); });
  }, [marca]);

  // (El directorio de clientes de Switch lo lee `ClienteSwitchPicker` — la
  // MISMA pieza que usan el detalle del pedido y "Duplicar". Dos buscadores
  // sobre el mismo universo se separan solos.)

  // ── Derivados ──
  const lineas: LineaEnPantalla[] = useMemo(() => cart.map((i) => {
    // Línea resuelta: piezas y subtotal ya vienen del único lugar que multiplica.
    const l = resolverLineas([i], { bultoSize: cfg.bulto })[0];
    return { ...i, bulto: l.bulto_pzas, piezas: l.piezas, subtotal: l.subtotal };
  }), [cart, cfg]);
  const total = lineas.reduce((s, l) => s + l.subtotal, 0);
  const totalPiezas = lineas.reduce((s, l) => s + l.piezas, 0);
  const preorders = lineas.filter((l) => l.is_preorder === true);
  // Qué falta, en el orden en que se lee la pantalla. Sale del módulo puro
  // compartido: el botón se apaga Y dice qué falta, como en Guías.
  const falta = faltaParaEnviar({
    clienteElegido: cliente !== undefined,
    vendedorElegido: vendedor != null,
    hayItems: cart.length > 0,
    preordersEnCarrito: preorders.length,
  });
  const puedeConfirmar = loaded && falta.length === 0 && !sending;

  // Quitar lleva «Deshacer» de 5 s (3-dic-2026, `LINEAS_MENOS_NO_BORRA_2026_12`).
  const { quitar, aviso: avisoQuitado } = useQuitarConDeshacer(cart, persistCart);
  const setQty = (productId: string, qty: number) => {
    if (LINEAS_MENOS_NO_BORRA_2026_12 && qty <= 0) quitar(productId);
    else if (qty <= 0) persistCart(cart.filter((i) => i.product_id !== productId));
    else persistCart(cart.map((i) => (i.product_id === productId ? { ...i, quantity: qty } : i)));
  };

  // Precio editable por línea (decisión Daniel 5-jul). Default = precio del
  // sync de Switch; el payload a /apipedido/terminar manda el editado y el
  // pedido local lo guarda igual. Commit al salir del input o Enter.
  const commitPrice = (productId: string) => {
    const v = Math.round((parseFloat(priceDraft) || 0) * 100) / 100;
    setEditingPrice(null);
    if (v > 0) persistCart(cart.map((i) => (i.product_id === productId ? { ...i, precio_lista: i.precio_lista ?? i.unit_price, unit_price: v } : i)));
  };

  // ── Enviar a Switch: las dos salidas, DIRECTO ──
  //
  // 25-ago-2026: ya no hay ventana en el medio. Se toca "Pedido" o "Cotización"
  // y sale. La diferencia material —la cotización no aparta mercancía— viaja
  // como etiqueta pegada a la opción (ver `EnviarDocumentoSwitch`).
  async function confirmar(documento: DocumentoSwitch) {
    // Segunda capa contra un cambio futuro del `disabled`. ⚠️ NO es el candado
    // y no se puede verificar por mutación: React no despacha el click de un
    // botón deshabilitado (medido). El candado que no se puede saltear vive en
    // el SERVIDOR (`enviar-switch-route`) y en el 400 de `/api/catalogo/checkout`.
    //
    // 🔴 Vale IGUAL para la cotización: la elección de salida no es una puerta
    // de atrás al envío sin cliente.
    if (!puedeConfirmar || cliente === undefined) return;
    setSending(true);
    setError(null);
    setErroresDetalle([]);
    // Token idempotente: sobrevive reintentos de red sin duplicar pedidos.
    let token = "";
    try {
      token = sessionStorage.getItem(`${marca}_checkout_token`) || crypto.randomUUID();
      sessionStorage.setItem(`${marca}_checkout_token`, token);
    } catch { token = crypto.randomUUID(); }

    try {
      const res = await fetch("/api/catalogo/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // `cliente`: el MISMO `{ id, nombre }` de siempre. Lo arma el módulo
        // compartido (`clienteParaCheckout`) para que el selector único no
        // cambie ni un valor de lo que se manda.
        // `vendedor_id`: el elegido en pantalla. El server igual lo valida
        // contra Switch y, si no viene, cae al mapeo del login como siempre.
        // `documento`: pedido o cotización, lo que se acaba de elegir. El
        // servidor lo normaliza igual (nunca confía en el navegador).
        body: JSON.stringify({ marca, cliente: clienteParaCheckout(cliente), vendedor_id: vendedor?.id ?? null, items: cart, idempotency_key: token, documento }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || "No se pudo crear el pedido. Intenta de nuevo.");
        if (Array.isArray(data?.errores)) setErroresDetalle(data.errores);
        return; // carrito intacto
      }
      // Pedido guardado en DB (con o sin Switch ok) → limpiar carrito y token.
      limpiarCarrito(cfg.cartKey);
      try { sessionStorage.removeItem(`${marca}_checkout_token`); } catch { /* */ }
      // `enviando=1`: el envío a Switch sigue en segundo plano (velocidad-2026-11);
      // la confirmación lo dice y espera el resultado.
      router.push(`${cfg.confirmBase}/${data.order_id}${data?.switch?.enCola ? "?enviando=1" : ""}`);
    } catch {
      setError("Sin conexión — el carrito sigue guardado, intenta de nuevo.");
    } finally {
      setSending(false);
    }
  }

  // 🔴 MIENTRAS SE LEE EL CARRITO NO SE DEVUELVE UN BLANCO (19-sep-2026).
  // 🩸 Acá decía `if (!loaded) return null`: el vendedor, en la calle y con
  // señal mala, veía la pantalla vacía y un instante después todo de golpe.
  // Ahora el título y el enlace al catálogo —que no dependen de ningún dato— se
  // dibujan desde el primer cuadro, y solo los renglones esperan, ocupando su
  // lugar. Lo mismo se hizo en `RevisarPedidoPublico`, la pantalla gemela del
  // cliente.
  if (!loaded) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-6">
        {tituloEnLaBarra ? <h1 className="sr-only">Confirmar pedido</h1> : (
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Confirmar pedido</h1>
            <p className="text-sm text-gray-500">{cfg.label}</p>
          </div>
          <Link href={cfg.catalogHref} className="text-sm text-gray-500 hover:text-black transition">← Catálogo</Link>
        </div>
        )}
        <div className="space-y-2" aria-hidden="true" data-esqueleto="checkout">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 w-full animate-pulse rounded-lg bg-gray-100" />
          ))}
        </div>
      </div>
    );
  }

  const renderPrecio = (l: LineaEnPantalla) => (
              /* Precio: campo tocable OBVIO (borde + fondo + lápiz), no un link
                 sutil — cualquiera debe intuir que se puede cambiar sin
                 explicárselo. */
              editingPrice === l.product_id ? (
                <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                  $
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    autoFocus
                    value={priceDraft}
                    onChange={(e) => setPriceDraft(e.target.value)}
                    onBlur={() => commitPrice(l.product_id)}
                    onKeyDown={(e) => { if (e.key === "Enter") commitPrice(l.product_id); if (e.key === "Escape") setEditingPrice(null); }}
                    className="w-24 rounded-md border-2 border-black bg-white px-2 min-h-[40px] text-sm font-medium tabular-nums outline-none"
                  />
                  /u
                </span>
              ) : PRECIO_CAPSULA_2026_11 ? (
                <CapsulaPrecio
                  precio={l.unit_price}
                  lista={listaSiCambio(l.unit_price, cart.find((i) => i.product_id === l.product_id)?.precio_lista)}
                  onTocar={() => { setEditingPrice(l.product_id); setPriceDraft(String(l.unit_price)); }}
                />
              ) : (
                <button
                  onClick={() => { setEditingPrice(l.product_id); setPriceDraft(String(l.unit_price)); }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-gray-50 px-2.5 min-h-[40px] text-sm font-medium tabular-nums text-gray-800 hover:border-gray-400 hover:bg-gray-100 active:scale-[0.97] transition"
                  title="Tocar para cambiar el precio"
                >
                  ${fmt(l.unit_price)}<span className="text-xs font-normal text-gray-400">/u</span>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-400">
                    <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                  </svg>
                </button>
              )
  );

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      {avisoQuitado}
      {tituloEnLaBarra ? <h1 className="sr-only">Confirmar pedido</h1> : (
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Confirmar pedido</h1>
          {/* Antes seguía "· revisa, elige cliente y envía a Switch": narraba los
              tres bloques que la propia pantalla tiene a la vista (los items, el
              selector de cliente y el botón "Enviar a Switch").
              Queda la marca, que sí dice de qué catálogo es este pedido. */}
          <p className="text-sm text-gray-500">{cfg.label}</p>
        </div>
        <Link href={cfg.catalogHref} className="text-sm text-gray-500 hover:text-black transition">← Catálogo</Link>
      </div>
      )}

      {cart.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white p-10 text-center">
          <p className="text-sm text-gray-500">El carrito está vacío.</p>
          <Link href={cfg.catalogHref} className="mt-3 inline-block bg-black text-white text-sm px-4 py-2 rounded-md hover:bg-gray-800 transition">
            Ir al catálogo
          </Link>
        </div>
      ) : listaAgrupada ? (
        <ConfirmarPedidoAgrupado
          lineas={lineas}
          onQty={setQty}
          renderPrecio={renderPrecio}
          cliente={cliente === undefined ? null : `${nombreDeCliente(cliente)}${cliente.codigo && !esClienteDeMostrador(cliente) ? ` · ${cliente.codigo}` : ""}`}
          clienteAbierto={clientePickerOpen}
          onCliente={() => setClientePickerOpen((v) => !v)}
          selectorCliente={
            <ClienteSwitchPicker
              api={theme.api}
              directorioLabel={theme.switchDirectorioLabel}
              valor={cliente}
              onElegir={(c) => { setCliente(c); setClientePickerOpen(false); }}
              disabled={sending}
            />
          }
          vendedor={vendedor === undefined ? "Cargando…" : vendedor === null ? "Seleccionar" : capitalizarNombre(nombreDeVendedor(vendedor))}
          vendedorAbierto={vendedorPickerOpen || vendedor === null}
          onVendedor={() => setVendedorPickerOpen((v) => !v)}
          selectorVendedor={
            <VendedorSwitchPicker
              empresa={theme.empresaKey}
              directorioLabel={theme.switchDirectorioLabel}
              valor={vendedor ?? null}
              onElegir={(v) => { setVendedor(v); setVendedorPickerOpen(false); }}
              disabled={sending}
            />
          }
          v2={v2}
          avisos={(preorders.length > 0 || error) ? v2 ? (
            <div className="space-y-2">
              {preorders.length > 0 && (
                <Aviso tono="error">
                  {preorders.length === 1 ? "1 producto en preventa" : `${preorders.length} productos en preventa`}: quítalo para enviar a Switch (se pide aparte).
                </Aviso>
              )}
              {error && (
                <Aviso tono="error">
                  {error}
                  {erroresDetalle.length > 0 && (
                    <ul className="mt-1 list-disc pl-4 text-xs">{erroresDetalle.map((e, i) => <li key={i}>{e}</li>)}</ul>
                  )}
                </Aviso>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {preorders.length > 0 && (
                <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                  {preorders.length === 1 ? "1 producto en preventa" : `${preorders.length} productos en preventa`}: quítalo para enviar a Switch (se pide aparte).
                </p>
              )}
              {error && (
                <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                  {error}
                  {erroresDetalle.length > 0 && (
                    <ul className="mt-1 list-disc pl-4 text-xs">{erroresDetalle.map((e, i) => <li key={i}>{e}</li>)}</ul>
                  )}
                </div>
              )}
            </div>
          ) : null}
          total={total}
          totalPiezas={totalPiezas}
          faltaTexto={falta.length > 0 ? textoFaltaEnviar(falta) : null}
          enviando={sending}
          onElegir={(d) => { void confirmar(d); }}
        />
      ) : (
        <div className="space-y-4">
          {/* Items — la MISMA lista que revisa el cliente en el catálogo
              público (`LineasPedidoEditables`, 7-sep-2026). Estas ~70 líneas
              vivían acá; se MUDARON para que las dos pantallas se vean y se
              toquen igual. Lo único propio del checkout es que el precio se
              puede cambiar, y por eso viaja como `renderPrecio`. */}
          <LineasPedidoEditables
            lineas={lineas}
            onQty={setQty}
            renderPrecio={renderPrecio}
          />

          {/* Cliente — ARRANCA VACÍO. Mientras no se elija, el borde va en
              ámbar: es lo único que falta para poder mandar el pedido y tiene
              que verse sin leer. */}
          <section data-medir="cliente-checkout"
            className={`rounded-lg border bg-white p-4 ${cliente === undefined ? "border-amber-300 bg-amber-50/40" : "border-gray-200"}`}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs uppercase tracking-[0.05em] text-gray-400">Cliente</div>
                {cliente === undefined ? (
                  <div className="mt-0.5 text-sm font-medium text-amber-800">{SIN_CLIENTE_ELEGIDO}</div>
                ) : (
                  <div className="mt-0.5 text-sm font-medium">
                    {/* El mostrador se dice SIEMPRE con la misma frase, aunque
                        en Switch cada empresa lo llame distinto. Sale de la
                        MISMA función que rotula el detalle del pedido. */}
                    {nombreDeCliente(cliente)}
                    {cliente.codigo && !esClienteDeMostrador(cliente) ? <span className="ml-1.5 text-xs text-gray-400">{cliente.codigo}</span> : null}
                  </div>
                )}
              </div>
              <button onClick={() => setClientePickerOpen((v) => !v)}
                className={`shrink-0 rounded-md border px-3 min-h-[44px] text-sm transition ${
                  cliente === undefined
                    ? "border-amber-400 bg-white text-amber-900 hover:border-amber-500"
                    : "border-gray-200 text-gray-700 hover:border-gray-300"
                }`}>
                {clientePickerOpen ? "Cerrar" : cliente === undefined ? "Seleccionar" : "Cambiar"}
              </button>
            </div>
            {/* 🔴 EL AVISO, PEGADO A LA CAJA DEL QUE HABLA (24-sep-2026). Medido:
                estaba **301 px** más abajo, debajo del total y con la caja del
                VENDEDOR en medio. Es el MISMO texto de siempre —sale de
                `textoFaltaEnviar`, no de una frase nueva— y solo hasta `sm`:
                en la computadora sigue saliendo donde salía. */}
            {CATALOGO_ORDEN_CELULAR && cliente === undefined && !clientePickerOpen && (
              <p data-medir="falta-cliente-en-la-caja" className="mt-2 text-xs font-medium text-amber-800 sm:hidden">
                {textoFaltaEnviar([FALTA_EL_CLIENTE])}
              </p>
            )}
            {clientePickerOpen && (
              <div className="mt-3 border-t border-gray-100 pt-3">
                {/* 🔴 EL SELECTOR ÚNICO. Contado SIGUE EXISTIENDO y sigue
                    primero en la lista para que la venta de mostrador cueste un
                    solo toque, con su id REAL (TCKCTA) — pero hay que TOCARLO.
                    ⚠️ `valor` va `undefined` cuando no se eligió: pasarle el
                    mostrador marcaría "Contado" como si ya se hubiera elegido,
                    que es el mismo default silencioso disfrazado de estado. */}
                <ClienteSwitchPicker
                  api={theme.api}
                  directorioLabel={theme.switchDirectorioLabel}
                  valor={cliente}
                  onElegir={(c) => { setCliente(c); setClientePickerOpen(false); }}
                  disabled={sending}
                />
              </div>
            )}
          </section>

          {/* Vendedor — viene puesto el de tu login y se puede cambiar
              (12-ago-2026). 🔴 De este nombre depende la COMISIÓN, por eso se
              ve siempre, con o sin selector abierto. */}
          <section data-medir="vendedor-checkout" className="rounded-lg border border-gray-200 bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs uppercase tracking-[0.05em] text-gray-400">Vendedor</div>
                {vendedor === undefined ? (
                  <div className="mt-0.5 text-sm text-gray-400">Cargando…</div>
                ) : vendedor === null ? (
                  <div className="mt-0.5 text-sm text-gray-500">Sin vendedor — elígelo abajo</div>
                ) : (
                  <div className="mt-0.5 text-sm font-medium">
                    {nombreDeVendedor(vendedor)}
                    {vendedor.id === vendedorDelLogin?.id && (
                      <span className="text-xs text-gray-400"> · tu vendedor</span>
                    )}
                  </div>
                )}
                {/* Se podó "La venta se le acredita a esta persona."
                    (25-ago-2026, aprobado por Daniel): el rótulo dice
                    "Vendedor" y debajo está el nombre. Lo que el texto agregaba
                    era la definición de la palabra vendedor. Lo que SÍ se queda
                    es el aviso de "sin vendedor asignado", que frena una acción.
                    Candado: poda-textos-cxc-multifashion.test.ts. */}
              </div>
              <button onClick={() => setVendedorPickerOpen((v) => !v)} className="rounded-md border border-gray-200 px-3 min-h-[44px] text-sm text-gray-700 hover:border-gray-300 transition">
                {vendedorPickerOpen ? "Cerrar" : "Cambiar"}
              </button>
            </div>
            {/* Sin mapeo el checkout respondía 422 y no había salida. Ahora se
                puede elegir uno — y el aviso al admin SE CONSERVA, porque el
                mapeo sigue siendo lo que corresponde arreglar. */}
            {vendedor === null && (
              <Aviso
                className="mt-2"
              >
                No tienes vendedor de Switch asignado. Selecciona uno para este pedido, o pídele al admin asignarlo en Sistema → Usuarios.
              </Aviso>
            )}
            {(vendedorPickerOpen || vendedor === null) && (
              <div className="mt-3 border-t border-gray-100 pt-3">
                <VendedorSwitchPicker
                  empresa={theme.empresaKey}
                  directorioLabel={theme.switchDirectorioLabel}
                  valor={vendedor ?? null}
                  onElegir={(v) => { setVendedor(v); setVendedorPickerOpen(false); }}
                  disabled={sending}
                />
              </div>
            )}
          </section>

          {/* Preventa bloquea */}
          {preorders.length > 0 && (
            <Aviso
              tono="error"
            >
              {preorders.length === 1 ? "1 producto" : `${preorders.length} productos`} en preventa. Quítalos para enviar a Switch: se piden aparte.
            </Aviso>
          )}

          {error && (
            <Aviso
              tono="error"
            >
              {error}
              {erroresDetalle.length > 0 && (
                <ul className="mt-1 list-disc pl-4 text-xs">{erroresDetalle.map((e, i) => <li key={i}>{e}</li>)}</ul>
              )}
            </Aviso>
          )}

          {/* Total + confirmar */}
          <section className="rounded-lg border-2 p-4" style={{ borderColor: cfg.accent }}>
            <div>
              <div className="text-xs uppercase tracking-[0.05em] text-gray-400">Total del pedido</div>
              <div className="text-2xl font-semibold tabular-nums">${fmt(total)}</div>
              <div className="text-xs text-gray-400 tabular-nums">{cart.length} producto(s) · {totalPiezas} unidades</div>
            </div>
            {/* 🔴 Las dos salidas, directo. Antes acá había UN botón "Enviar a
                Switch" a la derecha del total que abría una ventana; en 390 px
                dos opciones no entran al lado del monto, así que bajan a un
                renglón propio a todo el ancho. */}
            <div className="mt-4">
              <EnviarDocumentoSwitch
                onElegir={(d) => { void confirmar(d); }}
                enviando={sending}
                deshabilitado={!puedeConfirmar}
                faltaTexto={falta.length > 0 ? textoFaltaEnviar(falta) : null}
                soloEnComputadora={CATALOGO_ORDEN_CELULAR && falta.length === 1 && falta[0] === FALTA_EL_CLIENTE}
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
