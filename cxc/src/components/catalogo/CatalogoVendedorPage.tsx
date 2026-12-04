"use client";

// Grid del catálogo VENDEDOR (con sesión) — página única para todas las marcas,
// parametrizada por MARCA_THEME. Pipelines de datos por feature:
//   · flat (Reebok): products + inventory por talla, secciones categoría+género.
//   · agrupado (Joybees): groupByModel + secciones por género (SECTION_ORDER).
// El carrito vive en la SESIÓN de la pestaña (lib/catalogo/carrito.ts) y el
// pedido nace en el CHECKOUT (rediseño 5-jul) — cero llamadas en vivo a Switch
// desde aquí.
//
// MODO PEDIDO (`?agregarA=<id>`, 12-ago-2026): la MISMA pantalla, con una barra
// arriba que dice a qué pedido se está agregando y con cada "Agregar" —y cada
// +/− y cada cantidad tecleada— escribiendo en ESE pedido vía PATCH /item. El
// carrito NO se lee ni se escribe mientras el modo está vivo, así que lo que el
// vendedor tuviera armado aparte queda intacto. Ver lib/catalogo/modo-pedido.ts.

import { filtroNuevo } from "@/lib/ui/catalogo-nuevo-2026-11";
import { FILTRO_A_2026_11 } from "@/lib/ui/revision-110-2026-11";
import { Suspense, useEffect, useMemo, useState, useCallback, useRef, type ReactNode } from "react";
import { resumirDesdeItems } from "@/lib/catalogo/lineas-pedido";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { getMarcaTheme, type MarcaUiKey } from "@/lib/catalogo/marcas-ui";
import { disponibleVendible } from "@/lib/catalogos/disponible";
import { compararCodigos } from "@/lib/catalogos/orden-codigo";
import { esOrdenNombreGenero } from "@/lib/ui/catalogo-orden-genero-2026-12";
import {
  cumpleBultosMinimos, precioEnFiltro, precioDeUrl, preciosDelCatalogo,
  PRECIO_VACIO, type FiltroPrecio,
} from "@/lib/catalogo/filtros-extra";
import type { CatalogoCartItem, CatalogoProducto } from "./types";
import { Toast } from "@/components/ui";
import CatalogoHeader from "./CatalogoHeader";
import CatalogoSyncNow from "@/components/shared/CatalogoSyncNow";
import { useCatalogoVivo } from "./useCatalogoVivo";
import { limitarAlTope, topeDeProducto } from "@/lib/catalogo/tope-disponible";
import { ACTUALIZADO_EN_FILTROS_2026_11 } from "@/lib/catalogo/reebok-catalogo-2026-11";
import { CATALOGO_ORDEN_CELULAR } from "@/lib/catalogo/orden-celular";
import { CATALOGOS_APPLE_2026_10, ID_ACCIONES_EN_LA_BARRA, CLASES_MENU_MAS } from "@/lib/catalogo/catalogos-2026-10";
import { CATALOGOS_APPLE_2026_10_B } from "@/lib/catalogo/catalogos-2026-10-b";
import { CATALOGOS_APPLE_V2_2026_10, lineaDelPedido } from "@/lib/catalogo/catalogos-2026-10-v2";
import { createPortal } from "react-dom";
import CatalogoFilters from "./CatalogoFilters";
import CatalogoProductCard from "./CatalogoProductCard";
import CatalogoGroupedCard from "./CatalogoGroupedCard";
import CatalogoStickyCartBar from "./CatalogoStickyCartBar";
import {
  groupByModel, getDisplaySection, type DisplaySection, SECTION_ORDER, SECTION_LABELS,
  type GroupedProduct, type JoybeesProduct,
} from "./groupByModel";
import { COMPROBANTES_ROLES, puedePedir, usuarioDelNavegador } from "@/lib/catalogo/roles";
import { precioTexto } from "@/lib/catalogo/precio";
import { opcionesConDatos } from "@/lib/catalogo/filtros-derivados";
import { leerCarrito, guardarCarrito, limpiarCarrito } from "@/lib/catalogo/carrito";
import { idAgregarA, querySinPerderModo, tituloPedido } from "@/lib/catalogo/modo-pedido";
import { useModoPedido } from "@/lib/hooks/useModoPedido";
import BarraModoPedido from "./BarraModoPedido";
import { useDescargarCatalogoPdf, SELECCIONAR_PARA_PDF_2026_11 } from "./useDescargarCatalogoPdf";

// Fotos que se piden YA (eager + fetchpriority=high) al abrir el catálogo: las
// del primer viewport. A 1440px el grid es de 5 columnas → 10 cards visibles;
// el resto va lazy y solo baja al hacer scroll (medido: la carga inicial pasa de
// cientos de fotos a ~10). Ver PR de la card unificada.
const FOTOS_PRIORITARIAS = 10;

export default function CatalogoVendedorPage({ marca }: { marca: MarcaUiKey }) {
  return <Suspense><CatalogoVendedor marca={marca} /></Suspense>;
}

function CatalogoVendedor({ marca }: { marca: MarcaUiKey }) {
  const theme = getMarcaTheme(marca)!;
  const agrupado = theme.features.agrupacionPorModelo;
  const searchParams = useSearchParams();
  const router = useRouter();
  const [products, setProducts] = useState<CatalogoProducto[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState(searchParams.get("search") || "");
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [gender, setGender] = useState(searchParams.get("gender") || "");
  const [category, setCategory] = useState(searchParams.get("category") || "");
  // Filtros extra (Tommy y Calvin). El valor del query es dato no confiable:
  // los dos precios se validan como número antes de entrar al estado.
  const [bultosFilter, setBultosFilter] = useState(
    theme.features.filtroBultos ? searchParams.get("bultos") === "1" : false,
  );
  const [nuevoFilter, setNuevoFilter] = useState(searchParams.get("llegada") === "1");
  const [precio, setPrecio] = useState<FiltroPrecio>(() =>
    theme.features.filtroPrecio
      ? {
        desde: precioDeUrl(searchParams.get("precio_desde")),
        hasta: precioDeUrl(searchParams.get("precio_hasta")),
      }
      : PRECIO_VACIO,
  );
  const [sortBy, setSortBy] = useState("relevancia");
  const [toast, setToast] = useState<string | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  // 🔴 EL ESPACIO DE ABAJO SALE DE LA MEDIDA DE LA BARRA, no de un número
  // escrito a mano (6-sep-2026). Era `pb-28` (112 px) fijo; la barra la MIDE
  // `CatalogoStickyCartBar` con un ResizeObserver y avisa acá. Del lado del
  // vendedor mide 93 px, así que ya alcanzaba — pero es la MISMA pantalla que
  // el público, donde la barra llega a 180 y tapaba el «Agregar» de la última
  // fila. Un solo mecanismo para las dos.
  const [altoBarra, setAltoBarra] = useState(0);

  // ── State: cart ──
  const [cart, setCart] = useState<CatalogoCartItem[]>([]);

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = resumirDesdeItems(cart, { bultoSize: theme.bulto }).total;

  // ── On mount: hidratar el carrito de la SESIÓN (y migrar el viejo una vez). ──
  useEffect(() => {
    const items = leerCarrito<CatalogoCartItem>(theme.cartKey);
    if (items.length > 0) setCart(items);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cartInitialized = useRef(false);
  useEffect(() => {
    if (!cartInitialized.current) { cartInitialized.current = true; return; }
    guardarCarrito(theme.cartKey, cart);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart]);

  // Stock: el del sync nocturno (<24h) — decisión de Daniel 5-jul: CERO
  // llamadas en vivo a Switch desde el catálogo.
  const handleQtyChange = useCallback((productId: string, qty: number, product: CatalogoProducto) => {
    setCart(prev => {
      if (qty <= 0) return prev.filter(i => i.product_id !== productId);
      const idx = prev.findIndex(i => i.product_id === productId);
      // 🔴 Tope = la disponibilidad en bultos, redondeo hacia arriba (`TOPE_DISPONIBLE_2026_12`).
      // Desde la barra el producto llega sin disponibilidad: vale la de la línea.
      const t = topeDeProducto(product, theme.bulto(product.category, product.bulto_pzas), !!theme.features.preorder && product.badge === "proximamente");
      const tope = t ? t.bultos : idx >= 0 ? prev[idx].tope_bultos ?? null : null;
      const topeTexto = t ? t.texto : idx >= 0 ? prev[idx].tope_texto ?? null : null;
      qty = limitarAlTope(qty, tope);
      if (qty <= 0) return prev;
      if (idx >= 0) return prev.map((item, i) => i === idx ? { ...item, quantity: qty, tope_bultos: tope, tope_texto: topeTexto } : item);
      const nuevo: CatalogoCartItem = {
        product_id: productId,
        sku: product.sku || "",
        name: product.name,
        image_url: product.image_url || "",
        quantity: qty,
        unit_price: product.price || 0,
        tope_bultos: tope,
        tope_texto: topeTexto,
      };
      if (!agrupado) {
        nuevo.category = product.category;
        // Tommy: se CONGELA en la línea. Si el estilo se re-marca de 12 a 8
        // mientras el cliente arma el pedido, lo que ya agregó sigue cotizando
        // como cuando lo vio.
        nuevo.bulto_pzas = product.bulto_pzas ?? null;
        // ⚠️ LA PREVENTA CUELGA DE `badge`, Y SE QUEDA — decisión NO tomada.
        // Al retirarse los chips de Oferta/Nuevo/Próximamente (14-ago-2026) se
        // fue el FILTRO, no la etiqueta: `badge` sigue en la base y el admin la
        // sigue escribiendo (ProductosTarjetas / ProductosBatch). O sea que un
        // producto marcado "Próximamente" en el admin SIGUE entrando al carrito
        // como pre-orden, exactamente igual que antes de este cambio.
        // Hoy no hay ninguno: medido contra producción, `badge` está en NULL en
        // los 944 productos de las 4 marcas, así que la preventa está viva pero
        // sin uso. Retirarla es una decisión de negocio de Daniel, aparte.
        if (theme.features.preorder) nuevo.is_preorder = product.badge === "proximamente";
      }
      return [...prev, nuevo];
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agrupado]);

  // ── Barra: al checkout (el pedido se crea y envía a Switch allá) ──
  function goCheckout() {
    if (cart.length === 0) return;
    router.push(theme.checkoutHref);
  }

  // ── MODO PEDIDO (`?agregarA=<id>`) ──
  // El rol sale de la sesión igual que en el resto del catálogo. Quien no puede
  // editar el pedido (bodega, el 'cliente' legacy de Reebok) ve el catálogo
  // NORMAL: el modo ni se enciende, en vez de ofrecer un botón que el server
  // rechazaría.
  const [role, setRole] = useState("");
  useEffect(() => { setRole(sessionStorage.getItem("cxc_role") || ""); }, []);
  // 🔴 VER ≠ PEDIR (11-sep-2026). Quien VE el catálogo pero no arma pedidos
  // (bodega, gerente_boston) recibe las fichas en SOLO LECTURA: sin «Agregar»,
  // sin carrito y sin «Ver pedido» — antes llenaba el carrito y topaba con el
  // 403 del checkout («No se pudo cargar el directorio», «Sin permiso»). La
  // regla se LEE de `PEDIDO_ROLES` (la misma del checkout), nunca se escribe
  // acá. Mientras el rol no se conoce (primer render, antes del efecto) la
  // ficha se dibuja como siempre: el vendedor no ve aparecer el botón.
  const soloLectura = role !== "" && !puedePedir({ role, userName: usuarioDelNavegador() });
  const agregarA = idAgregarA(searchParams);
  const avisar = useCallback((m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 4000);
  }, []);
  const modo = useModoPedido({ marca, theme, role, orderId: agregarA, onAviso: avisar });

  // ── Scroll, search, filters ──
  useEffect(() => {
    function onScroll() { setShowScrollTop(window.scrollY > 400); }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput); }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Sync filters to URL
  useEffect(() => {
    const params = new URLSearchParams();
    if (gender) params.set("gender", gender);
    if (category) params.set("category", category);
    if (search) params.set("search", search);
    if (theme.features.filtroBultos && bultosFilter) params.set("bultos", "1");
    if (nuevoFilter) params.set("llegada", "1");
    if (theme.features.filtroPrecio && precio.desde.trim()) params.set("precio_desde", precio.desde.trim());
    if (theme.features.filtroPrecio && precio.hasta.trim()) params.set("precio_hasta", precio.hasta.trim());
    // El modo pedido viaja en la URL y esta línea la reescribe entera: sin
    // conservarlo, tocar un filtro apagaba el modo y el "Agregar" siguiente se
    // iba al carrito — un pedido perdido sin que nadie se entere.
    const qs = querySinPerderModo(params, agregarA);
    const newUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, "", newUrl);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gender, category, search, bultosFilter, precio.desde, precio.hasta, agregarA, nuevoFilter]);

  // `loadError` separa "no cargó" de "no hay resultados" — la misma regla que
  // ya usaba el catálogo PÚBLICO desde jul-2026. Hasta hoy, los tres `catch` de
  // acá abajo dejaban `products=[]` y el vendedor veía "No encontramos
  // productos con estos filtros" con CERO filtros puestos, más un botón
  // "Limpiar filtros" que no arregla nada porque el problema era la red o un
  // 500. En 4G panameño el fetch se cae, y ese es justo el momento en que el
  // texto tiene que decir la verdad y ofrecer REINTENTAR.
  const [loadError, setLoadError] = useState(false);

  // loadProducts también lo reusa el botón "Actualizar ahora" (CatalogoSyncNow)
  // para refrescar la vista tras un sync manual exitoso.
  // `silencioso` (catálogo vivo, 3-dic-2026): relee sin la pantalla de carga y,
  // si falla, deja lo que ya se ve. El carrito no se toca.
  const loadProducts = useCallback(async (silencioso: boolean = false) => {
    if (!silencioso) {
      setLoading(true);
      setLoadError(false);
    }
    // En las 3 marcas `_stock` es DISPONIBILIDAD (lo vendible = saldo −
    // apartado), igual que en el catálogo público (26-jul-2026): antes esta
    // página decidía por EXISTENCIA (la columna `stock`, espejo del saldo
    // físico) y vendedor y cliente podían ver catálogos distintos —distinta
    // visibilidad y distinto orden— en los productos donde ambos números
    // difieren. Regla única en lib/catalogos/disponible (cae a existencia si el
    // sync todavía no escribió la columna, para no esconder producto por un
    // dato faltante).
    if (agrupado) {
      try {
        const res = await fetch(`${theme.api}/products?active=true`);
        if (!res.ok) throw new Error("fetch failed");
        const data: JoybeesProduct[] = await res.json();
        setProducts(data.filter(p => disponibleVendible(p) > 0 || p.is_regalia));
      } catch {
        if (!silencioso) { setProducts([]); setLoadError(true); }
      }
    } else if (theme.features.inventarioPorTalla) {
      try {
        const [pRes, iRes] = await Promise.all([
          fetch(`${theme.api}/products?active=true`),
          fetch(`${theme.api}/inventory`),
        ]);
        // 🩸 ACÁ SE PERDÍA EL ERROR (6-sep-2026). Las otras dos ramas —y el
        // catálogo público— hacen `if (!res.ok) throw`, así que un 500 o un
        // 403 llegaba a «No pudimos cargar el catálogo · Reintentar». Esta,
        // con su `pRes.ok ? … : []`, se lo tragaba y dejaba `products = []`:
        // Reebok era la ÚNICA de las cuatro marcas que decía «Por ahora no hay
        // productos disponibles» cuando lo que pasaba era que la lectura
        // falló. Mismo texto que las otras tres, no uno nuevo.
        if (!pRes.ok) throw new Error("fetch failed");
        const prods: CatalogoProducto[] = await pRes.json();
        // ⚠️ El inventario SÍ se sigue tolerando: es respaldo de existencia y
        // fuente de las tallas. Sin él el catálogo se ve igual (la
        // disponibilidad correcta vive en la fila del producto); sin
        // productos, no hay catálogo.
        const inv: { product_id: string; size: string; quantity: number }[] = iRes.ok ? await iRes.json() : [];
        const stockMap: Record<string, number> = {};
        const sizesMap: Record<string, Set<string>> = {};
        inv.forEach(i => {
          stockMap[i.product_id] = (stockMap[i.product_id] || 0) + i.quantity;
          if (i.quantity > 0 && i.size) {
            if (!sizesMap[i.product_id]) sizesMap[i.product_id] = new Set();
            sizesMap[i.product_id].add(i.size);
          }
        });
        // Reebok: `inventory.quantity` es EXISTENCIA (el sync escribe
        // quantity: existencia bajo la talla "UNICA"), así que solo sirve de
        // fallback y para las tallas; la disponibilidad correcta es la agregada
        // de la fila del producto.
        setProducts(
          prods
            .map(p => ({
              ...p,
              _stock: disponibleVendible(p, stockMap[p.id] ?? 0),
              _sizes: [...(sizesMap[p.id] || [])],
            }))
            .filter(p => (p._stock || 0) > 0 || p.badge === "proximamente")
        );
      } catch { if (!silencioso) { setProducts([]); setLoadError(true); } }
    } else {
      // Grid PLANA sin inventario por talla (Tommy): el stock vive en la fila
      // del producto (patrón Joybees) — sin endpoint /inventory.
      try {
        const res = await fetch(`${theme.api}/products?active=true`);
        if (!res.ok) throw new Error("fetch failed");
        const prods: CatalogoProducto[] = await res.json();
        setProducts(
          prods
            .map(p => ({ ...p, _stock: disponibleVendible(p), _sizes: [] as string[] }))
            .filter(p => (p._stock || 0) > 0 || p.badge === "proximamente")
        );
      } catch { if (!silencioso) { setProducts([]); setLoadError(true); } }
    }
    if (!silencioso) setLoading(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agrupado]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Catálogo vivo: al abrir se trae la disponibilidad de Switch y, cuando
  // llega, se relee en silencio (`CATALOGO_VIVO_2026_12`).
  const { lastSync: horaViva, estado: estadoVivo } = useCatalogoVivo(theme.api, () => { void loadProducts(true); });

  // ── Derived state — pipeline FLAT (categoría + género) ──
  // Orden y label de categoría desde el theme (chips de la marca): Reebok
  // conserva Calzado/Ropa/Accesorios; Tommy usa sus categorías parseadas.
  const catOrder: Record<string, number> = {};
  const catLabel: Record<string, string> = {};
  theme.filtros.categoryOptions.forEach((o, i) => {
    if (o.value) { catOrder[o.value] = i; catLabel[o.value] = o.label; }
  });

  // ── Píldoras de género/categoría DERIVADAS de lo que hay ──────────────────
  // Una opción sin ni un producto detrás no se dibuja (Daniel, 12-ago-2026:
  // "veo filtro de boots, pero no veo ninguna con boots") y vuelve sola el día
  // que entre el primero, por el cron o por "Actualizar ahora". El ORDEN y las
  // etiquetas los sigue mandando el tema; los datos solo deciden la presencia.
  //
  // 🔑 Se calcula sobre el catálogo COMPLETO, nunca sobre `filtered`: atado a
  // los otros filtros, las píldoras aparecerían y desaparecerían mientras se
  // usa la pantalla, y elegir un género dejaría la categoría en una sola opción.
  const gruposParaGenero = useMemo(
    () => (agrupado ? groupByModel(products as JoybeesProduct[]) : []),
    [agrupado, products],
  );
  const generoOptions = useMemo(
    () => opcionesConDatos({
      opciones: theme.filtros.genderOptions,
      valorElegido: gender,
      hayProductos: products.length > 0,
      // Cada marca pregunta COMO FILTRA: Joybees agrupa por modelo y su género
      // es la sección del grupo; las demás lo miran producto a producto con
      // `theme.genero.match`. Escribir acá una tercera regla propia sería la
      // deriva que el módulo de temas existe para evitar — y una píldora que
      // aparece pero no filtra nada es peor que una que sobra.
      tieneAlguno: agrupado
        ? (v) => gruposParaGenero.some(g => getDisplaySection(g) === v)
        : (v) => products.some(p => theme.genero.match(p.gender, v)),
    }),
    [theme, gender, products, agrupado, gruposParaGenero],
  );
  const categoryOptions = useMemo(
    () => opcionesConDatos({
      opciones: theme.filtros.categoryOptions,
      valorElegido: category,
      hayProductos: products.length > 0,
      tieneAlguno: (v) => products.some(p => p.category === v),
    }),
    [theme, category, products],
  );

  // Los precios que EXISTEN en este catálogo. Se DERIVAN de los productos que
  // ya están en memoria: ninguna consulta nueva, y los precios los sigue
  // mandando Switch (esta pantalla solo filtra lo que ya tiene).
  const preciosDisponibles = useMemo(
    () => (theme.features.filtroPrecio ? preciosDelCatalogo(products.map(p => p.price)) : []),
    [theme, products],
  );

  // «Llegada reciente» (22-nov-2026): solo le llega al admin (lo decide el
  // servidor) y solo se ofrece si el catálogo tiene al menos una.
  const nuevo = filtroNuevo(products, nuevoFilter);
  const filtered = agrupado ? [] : products
    .filter(p => !nuevo.activo || p.nuevo)
    .filter(p => !search || p.name.toLowerCase().includes(search.toLowerCase()) || (p.sku || "").toLowerCase().includes(search.toLowerCase()))
    .filter(p => theme.genero.match(p.gender, gender))
    .filter(p => !category || p.category === category)
    // Filtros extra (Tommy). Bultos: se mide contra la DISPONIBILIDAD (lo
    // vendible), nunca la existencia, y el tamaño de bulto sale del tema —
    // el 12 no se escribe a mano. Precio: por PIEZA, no por bulto.
    .filter(p => !bultosFilter || cumpleBultosMinimos(disponibleVendible(p), theme.bulto(p.category, p.bulto_pzas)))
    .filter(p => precioEnFiltro(p.price, precio.desde, precio.hasta))
    // 🔑 El CÓDIGO desempata SIEMPRE, al final de todo (ver `orden-codigo.ts`):
    // el nombre no distingue —Calvin: 81 productos, 5 nombres— y sin este último
    // criterio los cuatro `KCMEENA…` quedaban desperdigados entre los `HW0HW…` y
    // los `KCTO…` en el orden en que viniera la base. Va DESPUÉS de categoría,
    // género y nombre, así que no mueve nada que hoy no empate.
    .sort((a, b) => {
      if (sortBy === "precio-asc") return (a.price || 0) - (b.price || 0) || compararCodigos(a.sku, b.sku);
      if (sortBy === "precio-desc") return (b.price || 0) - (a.price || 0) || compararCodigos(a.sku, b.sku);
      if (sortBy === "nombre-az") return a.name.localeCompare(b.name) || compararCodigos(a.sku, b.sku);
      if (esOrdenNombreGenero(sortBy)) return a.name.localeCompare(b.name) || theme.genero.groupOrder(a.gender) - theme.genero.groupOrder(b.gender) || compararCodigos(a.sku, b.sku);
      const ca = catOrder[a.category || ""] ?? 9, cb = catOrder[b.category || ""] ?? 9;
      if (ca !== cb) return ca - cb;
      const ga = theme.genero.groupOrder(a.gender), gb = theme.genero.groupOrder(b.gender);
      if (ga !== gb) return ga - gb;
      return a.name.localeCompare(b.name) || compararCodigos(a.sku, b.sku);
    });

  const isGrouped = sortBy === "relevancia";
  // En modo pedido las tarjetas muestran lo que tiene EL PEDIDO y el +/− escribe
  // ahí; el carrito queda intacto y fuera de la pantalla.
  const cartMap = modo.activo ? modo.enPedido : new Map(cart.map(i => [i.product_id, i.quantity]));
  const onQtyChange = modo.activo ? modo.setQty : handleQtyChange;

  type Group = { label: string; items: typeof filtered };
  const groups: Group[] = [];
  if (!agrupado) {
    let lastKey = "";
    for (const p of filtered) {
      const key = `${p.category}|${theme.genero.groupKey(p.gender)}`;
      if (key !== lastKey) {
        groups.push({ label: `${catLabel[p.category || ""] || p.category} — ${theme.genero.groupLabel(p.gender)}`, items: [] });
        lastKey = key;
      }
      groups[groups.length - 1].items.push(p);
    }
  }

  // ── Derived state — pipeline AGRUPADO (groupByModel + secciones) ──
  const allGrouped = agrupado ? groupByModel(
    (products as JoybeesProduct[])
      .filter(p => !nuevo.activo || p.nuevo)
      .filter(p => !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.sku.toLowerCase().includes(search.toLowerCase()))
      .filter(p => !category || p.category === category)
      // Misma regla de precio que la lista plana. Hoy es un no-op (Joybees es
      // la única marca agrupada y no lleva `filtroPrecio`), pero si un día se
      // le enciende, el filtro tiene que cortar acá también: dos pipelines con
      // dos comportamientos de precio es el bug que nadie mira hasta que pasa.
      .filter(p => precioEnFiltro(p.price, precio.desde, precio.hasta))
  ) : [];

  const groupsWithSection = allGrouped.map(g => ({ group: g, section: getDisplaySection(g) }));
  const filteredGroups = groupsWithSection.filter(gs => !gender || gs.section === gender);
  // Mismo desempate por código que la lista plana, acá sobre el `baseSku` del
  // grupo — son DOS pipelines y tocar uno solo dejaba la vista agrupada
  // (Joybees) igual de desordenada.
  const sortedGroups = [...filteredGroups].sort((a, b) => {
    if (sortBy === "precio-asc") return (a.group.price || 0) - (b.group.price || 0) || compararCodigos(a.group.baseSku, b.group.baseSku);
    if (sortBy === "precio-desc") return (b.group.price || 0) - (a.group.price || 0) || compararCodigos(a.group.baseSku, b.group.baseSku);
    if (sortBy === "nombre-az") return a.group.name.localeCompare(b.group.name) || compararCodigos(a.group.baseSku, b.group.baseSku);
    if (esOrdenNombreGenero(sortBy)) return a.group.name.localeCompare(b.group.name) || (SECTION_ORDER[a.section] ?? 99) - (SECTION_ORDER[b.section] ?? 99) || compararCodigos(a.group.baseSku, b.group.baseSku);
    const sa = (SECTION_ORDER[a.section] ?? 99) - (SECTION_ORDER[b.section] ?? 99);
    if (sa !== 0) return sa;
    return a.group.name.localeCompare(b.group.name) || compararCodigos(a.group.baseSku, b.group.baseSku);
  });

  type SectionGroup = { label: string; section: DisplaySection; items: GroupedProduct[] };
  const sections: SectionGroup[] = [];
  if (agrupado && isGrouped) {
    for (const gs of sortedGroups) {
      const last = sections[sections.length - 1];
      if (last && last.section === gs.section) {
        last.items.push(gs.group);
      } else {
        sections.push({ label: SECTION_LABELS[gs.section], section: gs.section, items: [gs.group] });
      }
    }
  }

  const filteredCount = agrupado ? sortedGroups.length : filtered.length;

  // Precio de catálogo, igual en las 3 marcas: sin `.00` y sin redondear.
  const fmt = precioTexto;

  // ── Download catalog as PDF ──
  const { descargando: downloading, descargar: descargarPdf } = useDescargarCatalogoPdf();

  // ── «Seleccionar para PDF» (23-nov-2026) — como «Seleccionar» de Fotos ──
  // En modo selección tocar la tarjeta la MARCA (no abre la foto ni suma al
  // pedido). Solo existe en el catálogo interno: el público no cambia.
  const [seleccionando, setSeleccionando] = useState(false);
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const puedeSeleccionar = SELECCIONAR_PARA_PDF_2026_11 && !modo.activo && filteredCount > 0;
  function alternar(id: string) {
    setSeleccion(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }
  function salirDeSeleccion() { setSeleccionando(false); setSeleccion(new Set()); }
  function seleccionable(id: string, card: ReactNode) {
    if (!seleccionando) return card;
    const marcada = seleccion.has(id);
    return (
      <div key={id} className="relative" data-seleccionable>
        {card}
        <button type="button" aria-pressed={marcada} aria-label={marcada ? "Quitar de la selección" : "Seleccionar"}
          onClick={() => alternar(id)}
          className={`absolute inset-0 z-20 rounded-xl ${marcada ? "ring-[3px] ring-blue-600 bg-white/10" : "bg-white/30"}`}>
          <span className={`absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full border-2 ${marcada ? "border-white bg-blue-600 text-white" : "border-white bg-black/20"} shadow`}>
            {marcada && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}
          </span>
        </button>
      </div>
    );
  }

  // ── Share dropdown ──
  const [showShareMenu, setShowShareMenu] = useState(false);
  const shareRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (shareRef.current && !shareRef.current.contains(e.target as Node)) {
        setShowShareMenu(false);
      }
    }
    if (showShareMenu) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [showShareMenu]);

  // 🔴 EL ENLACE SALE SIEMPRE LIMPIO (6-sep-2026). Daniel, textual: *«quiero
  // que el cliente cuando abra el catálogo por el link se sienta como si fuese
  // el mismo catálogo»*.
  //
  // 🩸 Hasta hoy el enlace se llevaba los SEIS filtros de la pantalla (género,
  // categoría, búsqueda, bultos y los dos precios), así que el cliente recibía
  // el catálogo RECORTADO como lo tenía el vendedor en ese momento — y lo único
  // que decía la pantalla era «Link copiado». Medido el 6-sep-2026: con Calvin
  // › Niñas puesto, el cliente abría **1 producto de 84**; Tommy › Niñas, 27 de
  // 460; Reebok › Niños, 4 de 232.
  //
  // ⚠️ Era una decisión, no un descuido: el comentario que estaba acá la
  // defendía («si el vendedor comparte "2 bultos o más", el cliente abre el
  // catálogo ya filtrado igual que él»). Daniel la revirtió a propósito, así
  // que el comentario se fue con ella.
  //
  // ⚠️ Lo que SÍ sigue respetando los filtros es el **PDF** («Descargar PDF»),
  // y está bien: un PDF es la foto de lo que estás mirando y escribe los
  // filtros en su subtítulo. Un enlace es la puerta al catálogo entero. La
  // vista previa de WhatsApp tampoco depende de la query: sale de la metadata
  // del layout público (`theme.ogImage`, URL absoluta y fija por marca).
  function handleCopyLink() {
    navigator.clipboard.writeText(theme.publicoShareUrl).then(() => {
      setToast("Enlace copiado");
    }).catch(() => {
      setToast("No se pudo copiar el enlace");
    });
    setShowShareMenu(false);
  }

  // El PDF lo arma un hook COMPARTIDO con el catálogo público
  // (`useDescargarCatalogoPdf`): las ~90 líneas que vivían acá se MUDARON,
  // no se copiaron, para que las dos pantallas saquen el MISMO archivo.
  function handleDownloadCatalog(soloSeleccion?: ReadonlySet<string>) {
    return descargarPdf({
      marca, theme, agrupado, filtered, sortedGroups, filteredCount,
      gender, category, search, bultosFilter, precio, catLabel,
      avisar: setToast, seleccion: soloSeleccion,
    });
  }

  function handleClearAll() {
    setSearchInput(""); setSearch(""); setGender(""); setCategory("");
    setBultosFilter(false); setPrecio(PRECIO_VACIO); setNuevoFilter(false);
    setSortBy("relevancia");
  }

  function handleClearCart() {
    setCart([]);
    limpiarCarrito(theme.cartKey);
  }

  // Skeleton
  const skeletonGrid = (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
      {[...Array(12)].map((_, i) => (
        <div key={i} className="bg-white overflow-hidden rounded-xl">
          <div className="aspect-square shimmer" />
          <div className="p-3 space-y-2.5">
            <div className="h-4 shimmer rounded" style={{ width: "75%" }} />
            <div className="h-3 shimmer rounded" style={{ width: "40%" }} />
            <div className="h-3 shimmer rounded" style={{ width: "55%" }} />
            <div className="h-6 shimmer w-20 mt-1.5 rounded" />
            <div className="h-11 shimmer w-full mt-2 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );

  // ¿Hay ALGÚN filtro puesto? Decide cuál de los tres vacíos se muestra.
  const hayFiltros = !!(
    search || gender || category || bultosFilter || nuevo.activo || precio.desde.trim() || precio.hasta.trim()
  );

  // Tres estados distintos, porque las tres causas se arreglan distinto — copia
  // exacta de lo que el catálogo PÚBLICO ya hacía bien:
  //   1. no cargó (red o 500)            → Reintentar
  //   2. cargó y no hay nada             → no es culpa de nadie, no ofrecer filtros
  //   3. cargó y los filtros cortan todo → Limpiar filtros
  const emptyState = loadError ? (
    <div className="text-center py-20" role="alert">
      <div className={theme.grid.emptyIconWrap}>{theme.grid.emptyIcon}</div>
      <p className={theme.grid.emptyText}>No pudimos cargar el catálogo</p>
      <p className={`${theme.grid.emptyText} mt-1 font-normal`}>
        Revisa tu conexión a internet y vuelve a intentar.
      </p>
      <button onClick={() => loadProducts()} className={theme.grid.emptyClear}>
        Reintentar
      </button>
    </div>
  ) : !hayFiltros ? (
    <div className="text-center py-20">
      <div className={theme.grid.emptyIconWrap}>{theme.grid.emptyIcon}</div>
      <p className={theme.grid.emptyText}>Por ahora no hay productos disponibles</p>
      <p className={`${theme.grid.emptyText} mt-1 font-normal`}>
        Vuelve a entrar más tarde o toca «Actualizar».
      </p>
    </div>
  ) : (
    <div className="text-center py-20">
      <div className={theme.grid.emptyIconWrap}>{theme.grid.emptyIcon}</div>
      <p className={theme.grid.emptyText}>No encontramos productos con estos filtros</p>
      <button onClick={handleClearAll} className={theme.grid.emptyClear}>
        Limpiar filtros
      </button>
    </div>
  );

  // Con el carrito vacío la barra no existe y no se reserva nada (+16 px de
  // aire para que el último botón no quede pegado a la barra).
  const reservaAbajo = cartCount > 0 && altoBarra > 0 ? altoBarra + 16 : 0;

  // Grid
  const productGrid = (
    <div style={{ paddingBottom: reservaAbajo || undefined }}>
      {agrupado ? (
        isGrouped ? (
          <div className="space-y-8">
            {sections.map((s, si) => (
              <div key={s.section}>
                <div className="flex items-center gap-3 mb-4">
                  <h2 className={theme.grid.sectionTitle}>{s.label}</h2>
                  <div className={theme.grid.sectionRule} />
                  <span className={theme.grid.sectionCount}>{s.items.length}</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                  {s.items.map((g, i) => (
                    seleccionable(g.baseSku, <CatalogoGroupedCard
                      key={g.baseSku}
                      priority={si === 0 && i < FOTOS_PRIORITARIAS}
                      marca={marca}
                      group={g}
                      cartMap={cartMap}
                      onQtyChange={onQtyChange}
                      showStock
                      soloLectura={soloLectura}
                    />)
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {sortedGroups.map((gs, i) => (
              seleccionable(gs.group.baseSku, <CatalogoGroupedCard
                key={gs.group.baseSku}
                priority={i < FOTOS_PRIORITARIAS}
                marca={marca}
                group={gs.group}
                cartMap={cartMap}
                onQtyChange={onQtyChange}
                showStock
                soloLectura={soloLectura}
              />)
            ))}
          </div>
        )
      ) : isGrouped ? (
        <div className="space-y-8">
          {groups.map((g, gi) => (
            <div key={g.label}>
              <div className="flex items-center gap-3 mb-4">
                <h2 className={theme.grid.sectionTitle}>{g.label}</h2>
                <div className={theme.grid.sectionRule} />
                <span className={theme.grid.sectionCount}>{g.items.length}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
                {g.items.map((p, i) => (
                  seleccionable(p.id, <CatalogoProductCard
                    key={p.id}
                    priority={gi === 0 && i < FOTOS_PRIORITARIAS}
                    marca={marca}
                    product={p}
                    qty={cartMap.get(p.id) || 0}
                    onQtyChange={onQtyChange}
                    showStock
                    soloLectura={soloLectura}
                  />)
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {filtered.map((p, i) => (
            seleccionable(p.id, <CatalogoProductCard
              key={p.id}
              priority={i < FOTOS_PRIORITARIAS}
              marca={marca}
              product={p}
              qty={cartMap.get(p.id) || 0}
              onQtyChange={onQtyChange}
              showStock
              soloLectura={soloLectura}
            />)
          ))}
        </div>
      )}
    </div>
  );

  // Menú compartir (mismo dropdown, clases por tema — ver theme.vendorShare).
  // Copiar enlace + Descargar PDF: las MISMAS dos opciones en «Compartir» y,
  // con la propuesta, dentro del «···» del celular.
  const shareMenuItems = (
    <>
      <button onClick={handleCopyLink} className={theme.vendorShare.item}>
        <svg xmlns="http://www.w3.org/2000/svg" width={theme.vendorShare.iconSize} height={theme.vendorShare.iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        {theme.vendorShare.copyLabel}
      </button>
      <button onClick={() => { setShowShareMenu(false); handleDownloadCatalog(); }} disabled={downloading}
        className={`${theme.vendorShare.item} disabled:opacity-40 disabled:cursor-not-allowed`}>
        <svg xmlns="http://www.w3.org/2000/svg" width={theme.vendorShare.iconSize} height={theme.vendorShare.iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        {downloading ? "Generando..." : "Descargar PDF"}
      </button>
    </>
  );

  const shareMenu = (
    <div className="relative" ref={shareRef}>
      <button onClick={() => setShowShareMenu(prev => !prev)} className={theme.vendorShare.btn}>
        <svg xmlns="http://www.w3.org/2000/svg" width={theme.vendorShare.iconSize} height={theme.vendorShare.iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
        Compartir
      </button>
      {showShareMenu && (
        /* 🔴 EN EL CELULAR EL MENÚ NO TAPA LA LISTA (24-sep-2026). Medido sobre
           la captura de Daniel: el panel mide **190 × 104 px**, arranca en el
           píxel **411** y cae encima del rótulo «CALZADO — HOMBRE · 42» (429) y
           de los primeros **54 px** de las dos fotos (que empiezan en el 461).
           Con `static` hasta `sm` deja de flotar: se abre debajo del botón,
           empuja la lista 104 px y no tapa nada. Es el MISMO panel, con las
           mismas dos opciones — de `sm` para arriba flota como siempre. */
        <div className={`${theme.vendorShare.panel}${CATALOGO_ORDEN_CELULAR ? " max-sm:static" : ""}`}>
          {shareMenuItems}
        </div>
      )}
    </div>
  );

  // "Pedidos" — a la MISMA altura que Compartir (12-ago-2026). Los dos son
  // acciones del catálogo; tenerlos en dos filas distintas era el pedido de
  // Daniel.
  //
  // 🔴 EL GATE SALE DE `COMPROBANTES_ROLES` (25-ago-2026). Antes eran tres
  // `role === "…"` escritos a mano y había un candado que los buscaba con una
  // regex. Al entrar **bodega** (*"Dale acceso a bodega a la lista de
  // pedidos."*) esa copia habría quedado vieja sin que nada se rompiera hasta
  // que alguien lo notara. El 'cliente' legacy de Reebok sigue afuera: no está
  // en la lista.
  //
  // NO se esconde en modo pedido: es la salida a la lista, no compite con
  // "Listo, volver al pedido" (que vive en la barra pegajosa de arriba).
  const puedeVerPedidos = (COMPROBANTES_ROLES as readonly string[]).includes(role);
  // 🔴 EL RÓTULO ES «COMPROBANTES» (6-sep-2026). Daniel, textual: *«todo
  // Comprobantes, porque ahí también hay cotizaciones y borradores»*. La `key`
  // del módulo y de la pestaña sigue siendo `pedidos` —vive en
  // `role_permissions` y en enlaces guardados—: cambia el RÓTULO, nunca la
  // llave. El destino tampoco se toca (`theme.pedidosHref`).
  const pedidosBtn = puedeVerPedidos ? (
    <Link href={theme.pedidosHref} className={theme.vendorShare.pedidosBtn}>Comprobantes</Link>
  ) : null;

  // ── Propuesta estilo Apple: las acciones en la barra de «← Inicio» ──
  // Computadora: «hace X h» · Comprobantes · Compartir, como siempre.
  // Celular: un solo «···» con las mismas cuatro cosas adentro.
  // `undefined` = todavía no se buscó; `null` = no hay barra (se dibujan aquí).
  const [barraAcciones, setBarraAcciones] = useState<HTMLElement | null | undefined>(undefined);
  const [masAbierto, setMasAbierto] = useState(false);
  useEffect(() => {
    if (CATALOGOS_APPLE_2026_10) setBarraAcciones(document.getElementById(ID_ACCIONES_EN_LA_BARRA));
  }, []);
  // catalogo-mas-04: la hora va en la fila de filtros (solo existe con el
  // buscador en una fila); entonces sale de la barra de arriba.
  const frescuraEnFiltros = CATALOGOS_APPLE_2026_10 && CATALOGOS_APPLE_2026_10_B.buscadorEnUnaFila && ACTUALIZADO_EN_FILTROS_2026_11;
  const seleccionarBtn = puedeSeleccionar && !seleccionando ? (
    <button type="button" onClick={() => setSeleccionando(true)} className={theme.vendorShare.pedidosBtn}>Seleccionar para PDF</button>
  ) : null;
  const accionesEnLaBarra = (
    <>
      <div data-medir="acciones-catalogo" className={CLASES_MENU_MAS.computadora}>
        {!frescuraEnFiltros && <CatalogoSyncNow catalogo={marca} vivo={horaViva} vivoEstado={estadoVivo} onSuccess={loadProducts} forma="computadora" />}
        {seleccionarBtn}
        {pedidosBtn}
        {(theme.vendorShare.enHeader || filteredCount > 0) && shareMenu}
      </div>
      <div className={CLASES_MENU_MAS.celular}>
        <button
          type="button"
          aria-label="Más opciones"
          aria-expanded={masAbierto}
          onClick={() => setMasAbierto((v) => !v)}
          className={CLASES_MENU_MAS.boton}
        >
          ···
        </button>
        {masAbierto && (
          <>
            {/* modal-cabe: fondo invisible que cierra el menú «···»; no es un panel. */}
            <button type="button" aria-label="Cerrar" className="fixed inset-0 z-40 cursor-default" onClick={() => setMasAbierto(false)} />
            <div className={CLASES_MENU_MAS.panel}>
              {puedeVerPedidos && (
                <Link href={theme.pedidosHref} className={theme.vendorShare.item}>Comprobantes</Link>
              )}
              <div onClick={() => setMasAbierto(false)}>{shareMenuItems}</div>
              {puedeSeleccionar && !seleccionando && (
                <button type="button" onClick={() => { setMasAbierto(false); setSeleccionando(true); }} className={theme.vendorShare.item}>
                  <svg xmlns="http://www.w3.org/2000/svg" width={theme.vendorShare.iconSize} height={theme.vendorShare.iconSize} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="8 12 11 15 16 9"/></svg>
                  Seleccionar para PDF
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );

  return (
    <div className={theme.grid.pageBg}>
      <div className={CATALOGOS_APPLE_2026_10 ? "max-w-7xl mx-auto px-4 pt-3 pb-6" : "max-w-7xl mx-auto px-4 py-6"}>
        {/* Barra del modo pedido — pegada arriba, con la salida adentro. */}
        {modo.activo && (
          <BarraModoPedido
            titulo={tituloPedido(modo.pedido)}
            totalBultos={modo.totalBultos}
            hrefVolver={modo.hrefVolver}
            estado={modo.estado}
          />
        )}
        {CATALOGOS_APPLE_2026_10 ? (
          /* Propuesta estilo Apple (v2, 2-oct-2026): el logo y las acciones
             viven en la barra de «← Inicio» (ver `CatalogoNavbar`), así que
             aquí no se dibuja ninguna franja: lo primero es el buscador. Las
             acciones se montan en el hueco de la barra con un portal. */
          barraAcciones ? createPortal(accionesEnLaBarra, barraAcciones)
            : barraAcciones === null ? <div className="flex justify-end mb-3">{accionesEnLaBarra}</div>
            : null
        ) : theme.vendorShare.enHeader ? (
          /* Layout heredado Joybees: header + [Pedidos | Compartir].
             `flex-wrap` + `justify-end`: a 390 px el logo de Tommy es ancho y
             los botones no entran en la misma línea — el grupo baja ENTERO a
             la línea de abajo en vez de aplastarse. Los dos van a la misma
             altura.

             ⛔ ACÁ NO VA "Ver pedido". Estaba, y era el MISMO botón que el de
             la barra pegajosa de abajo: con el carrito lleno, Joybees, Tommy y
             Calvin mostraban dos "Ver pedido" a la vez, los dos llamando a
             `goCheckout()`. Reebok siempre tuvo uno solo —el de la barra— y esa
             es la forma buena: la barra aparece justo cuando hay algo que ver y
             viaja con la pantalla. Las 4 marcas quedan iguales. */
          <div className="flex flex-wrap items-start justify-between gap-2">
            <CatalogoHeader marca={marca} variant="vendor" />
            <div data-medir="acciones-catalogo" className="flex flex-wrap items-center justify-end gap-2 ml-auto">
              {pedidosBtn}
              {shareMenu}
            </div>
          </div>
        ) : (
          <CatalogoHeader marca={marca} variant="vendor" />
        )}

        {/* 🔴 4-oct-2026: en el celular «Actualizar» ya no vive en el «···»:
            es la línea de frescura, arriba del buscador. */}
        {CATALOGOS_APPLE_2026_10 && !FILTRO_A_2026_11 && (
          <div className="hidden max-sm:block mb-2">
            <CatalogoSyncNow catalogo={marca} vivo={horaViva} vivoEstado={estadoVivo} onSuccess={loadProducts} forma="celular" />
          </div>
        )}

        {/* ── Filters ── */}
        <CatalogoFilters
          marca={marca}
          searchInput={searchInput}
          onSearchChange={setSearchInput}
          gender={gender}
          onGenderChange={setGender}
          category={category}
          onCategoryChange={setCategory}
          bultosFilter={bultosFilter}
          onBultosFilterChange={theme.features.filtroBultos ? setBultosFilter : undefined}
          nuevoFilter={nuevo.activo}
          onNuevoFilterChange={nuevo.hay ? setNuevoFilter : undefined}
          precio={precio}
          onPrecioChange={theme.features.filtroPrecio ? setPrecio : undefined}
          preciosDisponibles={preciosDisponibles}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          filteredCount={filteredCount}
          onClearAll={handleClearAll}
          genderOptions={generoOptions}
          categoryOptions={categoryOptions}
          apple={CATALOGOS_APPLE_2026_10}
          unaFila={CATALOGOS_APPLE_2026_10_B.buscadorEnUnaFila}
          frescuraComputadora={frescuraEnFiltros ? <CatalogoSyncNow catalogo={marca} vivo={horaViva} vivoEstado={estadoVivo} onSuccess={loadProducts} forma="celular" /> : undefined}
          frescuraCelular={CATALOGOS_APPLE_2026_10 && FILTRO_A_2026_11 ? <CatalogoSyncNow catalogo={marca} vivo={horaViva} vivoEstado={estadoVivo} onSuccess={loadProducts} forma="celular" /> : undefined}
        />

        {/* ── Sync + Share/Download row ── */}
        {!CATALOGOS_APPLE_2026_10 && (
        <div className="flex items-center justify-between gap-2 mb-4">
          {/* "Actualizar ahora" del catálogo (solo con sesión admin/secretaria/
              vendedor — el catálogo público jamás lo ve). */}
          <CatalogoSyncNow catalogo={marca} vivo={horaViva} vivoEstado={estadoVivo} onSuccess={loadProducts} />
          {/* Reebok: Compartir vive acá, así que "Pedidos" viene con él. Ojo,
              Compartir se esconde sin resultados y "Pedidos" NO: llegar a la
              lista de pedidos no depende de que el filtro tenga productos. */}
          {!theme.vendorShare.enHeader && (
            <div data-medir="acciones-catalogo" className="flex flex-wrap items-center justify-end gap-2 ml-auto">
              {pedidosBtn}
              {filteredCount > 0 && shareMenu}
            </div>
          )}
        </div>
        )}

        {/* ── Grid ── */}
        {loading ? skeletonGrid : filteredCount === 0 ? emptyState : productGrid}

        {/* `onDismiss` es lo que lo cierra solo (11-sep-2026): sin él, «Link
            copiado» se quedaba pegado abajo tapando la barra del carrito. */}
        <Toast message={toast} onDismiss={() => setToast(null)} />

        {showScrollTop && (
          /* El botón de subir vive `bottom-24` (96 px) en el tema. Con la
             barra del carrito arriba se escondía detrás: el `bottom` en línea
             lo levanta por encima del alto REAL de la barra y, sin carrito,
             se queda con el del tema. */
          <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            style={reservaAbajo ? { bottom: reservaAbajo } : undefined}
            className={theme.grid.scrollTopBtn}>&uarr;</button>
        )}

        {/* ── Sticky cart bar ── (jamás en modo pedido: ahí no hay carrito, y
            jamás en solo lectura: no hay «Ver pedido» que ofrecer) */}
        {seleccionando && (
          <div className="fixed inset-x-0 z-50 flex justify-center px-4 bottom-4 max-sm:bottom-[calc(var(--fg-alto-tab-bar,0px)+12px)]">
            <div className="flex w-full max-w-xl items-center gap-2 sm:gap-3 rounded-2xl border border-gray-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur">
              <span className="flex-1 whitespace-nowrap text-sm font-medium text-gray-900 tabular-nums">
                {seleccion.size === 0 ? "Toca los artículos" : `${seleccion.size} ${seleccion.size === 1 ? "seleccionado" : "seleccionados"}`}
              </span>
              <button type="button" onClick={salirDeSeleccion} className="h-11 whitespace-nowrap rounded-md px-2 text-sm font-medium text-blue-600 hover:text-blue-800">Cancelar</button>
              <button type="button" disabled={seleccion.size === 0 || downloading}
                onClick={async () => { await handleDownloadCatalog(seleccion); salirDeSeleccion(); }}
                className="h-11 whitespace-nowrap rounded-md bg-black px-4 text-sm font-medium text-white hover:bg-gray-800 active:scale-[0.97] disabled:opacity-40">
                {downloading ? "Generando..." : <>Descargar PDF{seleccion.size > 0 && <span className="max-sm:hidden"> ({seleccion.size})</span>}</>}
              </button>
            </div>
          </div>
        )}

        {!seleccionando && !modo.activo && !soloLectura && cartCount > 0 && (
          <CatalogoStickyCartBar
            marca={marca}
            cart={cart}
            cartCount={cartCount}
            cartTotal={cartTotal}
            onQtyChange={handleQtyChange}
            onClearCart={handleClearCart}
            variant="vendor"
            onCreateOrder={goCheckout}
            saving={false}
            actionLabel="Ver pedido"
            actionColor={theme.vendorShare.stickyActionColor ?? undefined}
          onAltoChange={setAltoBarra}
            formatTotal={fmt}
            v2={CATALOGOS_APPLE_V2_2026_10 ? { linea: lineaDelPedido({ productos: cart.length, bultos: cartCount }) } : null}
          />
        )}
      </div>

      <style jsx global>{`
        @keyframes slideUp {
          from { transform: translateY(100%); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        @keyframes checkFade {
          0% { opacity: 0; transform: scale(0.5); }
          40% { opacity: 1; transform: scale(1.1); }
          100% { opacity: 0; transform: scale(1); }
        }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>
    </div>
  );
}
