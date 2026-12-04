// ─────────────────────────────────────────────────────────────────────────────
// POST /api/catalogo/checkout — Enviar a Switch en UN paso.
// Body: { marca, cliente: {id, nombre}, vendedor_id?, items: CartItem[],
//         idempotency_key, documento? }.
//
// `documento` = 'pedido' (default, lo de siempre) o 'cotizacion'. Es la elección
// que la persona hace en el checkout un toque antes de mandar, y lo único que
// cambia es a qué endpoint de Switch sale el POST — ver documento-switch.ts.
//
// Flujo: (1) crea el pedido en DB vía el RPC idempotente de la marca y lo marca
// confirmado con cliente/vendedor de Switch guardados (Reintentar los usa);
// (2) dispara el envío al ERP con el motor compartido. Si Switch falla, el
// pedido YA quedó guardado — la respuesta lo dice y la confirmación ofrece
// Reintentar; el carrito solo se limpia en el cliente cuando (1) fue ok.
//
// Vendedor: el mapeado al login (fg_user_switch_vendedor) viene por DEFECTO, y
// el body puede traer `vendedor_id` para cambiarlo (12-ago-2026). Sin ninguno
// de los dos → 422 SIN_VENDEDOR, con el mismo texto de siempre.
// ─────────────────────────────────────────────────────────────────────────────

import { bultoEnRenglon, sellarBultoReebok } from "@/lib/catalogo/bulto-renglon-reebok";
import { NextRequest, NextResponse } from "next/server";
import { requirePedido } from "@/lib/catalogo/require-pedido";
import {
  buscarVendedor,
  errorVendedorNoExiste,
  listarVendedores,
  parsearVendedorSwitchId,
  vendedorDelUsuario,
  vendedorAsignadoEnEmpresa,
} from "@/lib/catalogo/vendedor-switch";
import { resolverLineas, resumirDesdeItems } from "@/lib/catalogo/lineas-pedido";
import { disponibleVendible } from "@/lib/catalogos/disponible";
import { lineasQuePasanDelDisponible, mensajeSobreDisponible } from "@/lib/catalogo/tope-disponible";
import { TOPE_DISPONIBLE_2026_12 } from "@/lib/ui/disponibilidad-2026-12";
import { leerCategoriaYBulto } from "@/lib/catalogo/bulto-productos";
import { MARCAS_CONFIG } from "@/lib/catalogo/marcas";
import { enviarPedidoSwitch, type EnvioItem, type EnvioParams } from "@/lib/catalogo/switch-envio";
import { enviarEnSegundoPlano, entregarAWaitUntil } from "@/lib/catalogo/envio-en-segundo-plano";
import { PEDIDO_A_SWITCH_EN_SEGUNDO_PLANO } from "@/lib/ui/velocidad-2026-11";
import { normalizarDocumento } from "@/lib/catalogo/documento-switch";
import { logoutAllSwitchSessions } from "@/lib/switch-api/client";
import { esErrorDePausa, sinMarca } from "@/lib/switch-api/pausa";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const maxDuration = 300;

// Quién arma pedidos: UNA lista (`PEDIDO_ROLES`), la misma que lee el catálogo
// para esconderle «Agregar» a quien solo mira (11-sep-2026).

interface CheckoutItem extends EnvioItem {
  image_url?: string | null;
  category?: string | null;
}

async function handleCheckout(req: NextRequest, estado: { segundoPlano: boolean }): Promise<NextResponse> {
  const auth = requirePedido(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json().catch(() => null);
  const cfg = MARCAS_CONFIG[body?.marca || ""];
  if (!cfg) return NextResponse.json({ error: "marca inválida" }, { status: 400 });
  const db = await cfg.db();

  const clienteId = Number(body?.cliente?.id);
  const clienteNombre = typeof body?.cliente?.nombre === "string" ? body.cliente.nombre.trim() : "";
  let items: CheckoutItem[] = Array.isArray(body?.items) ? body.items : [];
  const idempotencyKey = typeof body?.idempotency_key === "string" ? body.idempotency_key : null;
  // Qué se crea en Switch: 'pedido' (lo de siempre) o 'cotizacion'. Lo eligió
  // la persona un toque antes de mandar; un body sin el campo sigue creando un
  // PEDIDO, exactamente como antes de que existiera la elección.
  const documento = normalizarDocumento(body?.documento);

  if (!Number.isInteger(clienteId) || clienteId <= 0 || !clienteNombre) {
    return NextResponse.json({ error: "Selecciona el cliente del pedido" }, { status: 400 });
  }
  if (!items.length) return NextResponse.json({ error: "El carrito está vacío" }, { status: 400 });
  for (const it of items) {
    if (!it.product_id || !(Number(it.quantity) > 0) || !(Number(it.unit_price) > 0)) {
      return NextResponse.json({ error: `Producto inválido en el carrito (${it.name || it.sku || "?"})` }, { status: 400 });
    }
  }
  if (items.some((i) => i.is_preorder === true)) {
    return NextResponse.json(
      { error: "El carrito tiene productos en preventa — quítalos para enviar a Switch (se piden aparte)" },
      { status: 422 },
    );
  }

  // ── Vendedor: el del login por defecto, o el ELEGIDO en pantalla ──
  //
  // El default sigue siendo `fg_user_switch_vendedor` (lo que hacía hasta hoy).
  // Lo nuevo es que el body puede traer `vendedor_id`: se valida contra la lista
  // EN VIVO de Switch de ESTA empresa (los ids son por empresa — uno de otra
  // empresa le acreditaría la venta, y la comisión, a otra persona).
  const mapeado = await vendedorDelUsuario(auth.userId, cfg.empresaKey);

  let vendedorId: number | null = mapeado?.id ?? null;
  let vendedorNombre: string | null = mapeado?.nombre ?? null;

  const elegido = parsearVendedorSwitchId(body?.vendedor_id);
  if (body?.vendedor_id != null) {
    if (!elegido.ok) return NextResponse.json({ error: elegido.error }, { status: 400 });
    if (elegido.id !== vendedorId) {
      try {
        const lista = await listarVendedores(cfg.empresaKey);
        const v = buscarVendedor(lista.vendedores, elegido.id);
        if (!v) return NextResponse.json({ error: errorVendedorNoExiste(cfg) }, { status: 404 });
        vendedorId = v.id;
        vendedorNombre = v.nombre;
      } catch (e) {
        // «Pausar Switch»: la lista viva no se puede leer. Vale un vendedor
        // ya ASIGNADO a un usuario en esta empresa (lista escrita en Usuarios);
        // otro cualquiera espera a que termine la pausa.
        const enPausa = esErrorDePausa(e) ? await vendedorAsignadoEnEmpresa(cfg.empresaKey, elegido.id) : null;
        if (enPausa) {
          vendedorId = enPausa.id;
          vendedorNombre = enPausa.nombre;
        } else {
          return NextResponse.json(
            {
              error: esErrorDePausa(e)
                ? `${sinMarca((e as Error).message)}: por ahora elige un vendedor asignado en Usuarios, o espera a que termine.`
                : "No se pudo leer la lista de vendedores de Switch. Intenta de nuevo en unos segundos.",
            },
            { status: 502 },
          );
        }
      }
    }
  }

  // Sin mapeo Y sin elección: es el 422 de siempre. El texto NO cambia — con
  // el selector ya hay salida, pero pedirle el mapeo al admin sigue siendo lo
  // que corresponde arreglar, y este es el único camino que queda sin ella.
  if (vendedorId == null) {
    return NextResponse.json(
      { error: "No tienes vendedor de Switch asignado — pídele al admin asignarlo en Sistema → Usuarios", code: "SIN_VENDEDOR" },
      { status: 422 },
    );
  }

  // ── Categoría + piezas por bulto + total server-side ──
  //
  // 🩸 El total se calcula ACÁ y se guarda: si el tamaño del bulto está mal, el
  // pedido queda mal escrito para siempre, no solo mal mostrado. Fue el bug de
  // TOM-003 (6-ago-2026): $456 = 12 × $38 en un estilo de 8, que debía ser $304.
  const { categoryByProduct, bultoPzasByProduct } = await leerCategoriaYBulto(
    db as never,
    cfg.productsTable,
    items.map((i) => i.product_id),
  );
  // Reebok: cada renglón lleva ESCRITO su bulto (regla de hoy, sobre la
  // categoría de la base; lo que mande el navegador no cuenta). Sin la
  // columna, el campo se quita y todo sale como siempre.
  if (cfg.marca === "reebok") {
    items = sellarBultoReebok(items, {
      vivo: await bultoEnRenglon(cfg),
      categoria: (pid) => categoryByProduct.get(pid),
    });
  }
  const resumen = resumirDesdeItems(items, {
    bultoSize: cfg.bultoSize,
    categoryByProduct,
    bultoPzasByProduct,
    fallbackCategory: cfg.fallbackCategory,
  });
  const total = resumen.total;

  // ── 0) El tope: no más de lo disponible (3-dic-2026, `TOPE_DISPONIBLE_2026_12`) ──
  // Se vuelve a leer la disponibilidad de la base y lo que pase se RECHAZA con
  // qué referencia y cuánto queda; nunca se recorta en silencio. Un reintento
  // del MISMO pedido (misma llave, ya creado) no se vuelve a frenar.
  if (TOPE_DISPONIBLE_2026_12) {
    const yaCreado = idempotencyKey
      ? await db.from(cfg.ordersTable).select("id").eq("idempotency_key", idempotencyKey).maybeSingle()
      : null;
    if (!yaCreado?.data) {
      const ids = [...new Set(items.map((i) => i.product_id))];
      const { data: filas, error: dispErr } = await db.from(cfg.productsTable).select("id, disponibilidad").in("id", ids);
      if (dispErr) {
        return NextResponse.json({ error: "No se pudo revisar la disponibilidad. Intenta de nuevo en unos segundos." }, { status: 503 });
      }
      const disp = new Map<string, number>((filas ?? []).map((f) => [String(f.id), disponibleVendible(f)]));
      const lineas = resolverLineas(items, {
        bultoSize: cfg.bultoSize,
        categoryByProduct,
        bultoPzasByProduct,
        fallbackCategory: cfg.fallbackCategory,
      }).map((l) => ({
        sku: l.sku,
        name: l.name,
        pedido_bultos: l.bultos,
        pedido_pzas: l.piezas,
        disponible_pzas: disp.get(l.product_id) ?? 0,
        bulto_pzas: l.bulto_pzas,
      }));
      const pasan = lineasQuePasanDelDisponible(lineas);
      if (pasan.length > 0) {
        return NextResponse.json({ ...mensajeSobreDisponible(pasan), code: "SIN_DISPONIBILIDAD" }, { status: 409 });
      }
    }
  }

  // ── 1) Crear pedido en DB (RPC idempotente de la marca) ──
  const { data: created, error: rpcErr } = await db.rpc(cfg.createOrderRpc, {
    p_client_name: clienteNombre,
    p_vendor_name: vendedorNombre || auth.userName || null,
    p_client_email: null,
    p_total: Math.round(total * 100) / 100,
    p_idempotency_key: idempotencyKey,
    p_items: items.map((i) => ({
      product_id: i.product_id,
      sku: i.sku || null,
      name: i.name || null,
      image_url: i.image_url || null,
      quantity: Number(i.quantity),
      unit_price: Number(i.unit_price),
      is_preorder: i.is_preorder === true,
      ...(cfg.marca === "reebok" && i.bulto_pzas != null ? { bulto_pzas: i.bulto_pzas } : {}),
    })),
  });
  if (rpcErr || !created) {
    return NextResponse.json({ error: `No se pudo guardar el pedido: ${rpcErr?.message || "?"}` }, { status: 500 });
  }
  // El RPC devuelve { order_id, order_number, already_created } — NO `id`.
  // (Bug del piloto 4-jul: leer .id daba "undefined" → redirect a
  // /confirmacion/undefined, update a 0 filas y envío nunca registrado.)
  const orderId = String((created as { order_id: string }).order_id ?? "");
  const orderNumber = String((created as { order_number: string }).order_number ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) {
    console.error(`[checkout] RPC ${cfg.createOrderRpc} devolvió order_id inválido:`, JSON.stringify(created));
    return NextResponse.json({ error: "No se pudo guardar el pedido (id inválido). Intenta de nuevo." }, { status: 500 });
  }

  // Confirmado + cliente/vendedor de Switch guardados (para el Reintentar).
  // Tolerante a DDL 20260705120000 pendiente: sin las columnas, el envío de
  // ESTE request igual usa los ids explícitos de abajo.
  const { error: updErr } = await db
    .from(cfg.ordersTable)
    .update({ status: "confirmado", cliente_switch_id: clienteId, vendedor_switch_id: vendedorId })
    .eq("id", orderId);
  if (updErr) {
    console.error(`[checkout] update cliente/vendedor falló (${updErr.message}) — reintento solo status`);
    const { error: updErr2 } = await db.from(cfg.ordersTable).update({ status: "confirmado" }).eq("id", orderId);
    if (updErr2) console.error(`[checkout] update status también falló: ${updErr2.message}`);
  }

  // ── 2) Envío a Switch (motor compartido) ──
  const params: EnvioParams = {
    empresaKey: cfg.empresaKey,
    enviosTable: cfg.enviosTable,
    db,
    orderId,
    orderNumber,
    marcaLabel: cfg.label,
    items,
    bultoSize: cfg.bultoSize,
    categoryByProduct,
    bultoPzasByProduct,
    clienteId,
    clienteNombre,
    vendedorId,
    vendedorNombre,
    // 🔴 Va DESPUÉS del 400 de "Selecciona el cliente del pedido": una cotización
    // pasa por el MISMO candado que un pedido. Sin cliente no sale ninguna de
    // las dos.
    documento,
  };
  const base = { ok: true as const, order_id: orderId, order_number: orderNumber };

  // 🔴 velocidad-2026-11: se contesta YA y el envío sigue en segundo plano,
  // con el mismo motor y el mismo candado at-most-once. Diseño entero en
  // `lib/catalogo/envio-en-segundo-plano.ts`. Sin `waitUntil` se espera como
  // antes (nunca queda suelto).
  if (PEDIDO_A_SWITCH_EN_SEGUNDO_PLANO) {
    const envio = enviarEnSegundoPlano(params); // cierra su propia sesión
    estado.segundoPlano = true;
    if (!entregarAWaitUntil(envio)) await envio;
    return NextResponse.json({ ...base, switch: { ok: null, enCola: true } });
  }

  const result = await enviarPedidoSwitch(params);
  switch (result.kind) {
    case "ok":
      return NextResponse.json({ ...base, switch: { ok: true, numeroInterno: result.numeroInterno, pedidoSwitchId: result.pedidoSwitchId, verificado: result.verificado, warnings: result.warnings, documento: result.documento } });
    case "ya_enviado": // reintento de un checkout que ya había pasado (idempotencia)
      return NextResponse.json({ ...base, switch: { ok: true, numeroInterno: result.detalle, verificado: false, warnings: [] } });
    case "prevalidacion":
      return NextResponse.json({ ...base, switch: { ok: false, error: "El pedido no pasa la pre-validación de Switch", errores: result.errores, warnings: result.warnings } });
    case "rechazado":
      return NextResponse.json({ ...base, switch: { ok: false, error: result.error, warnings: result.warnings } });
    case "ambiguo":
      return NextResponse.json({ ...base, switch: { ok: false, error: result.error, ambiguo: true } });
    case "switch_caido":
      return NextResponse.json({ ...base, switch: { ok: false, error: result.error } });
    case "en_pausa":
    case "en_espera":
      return NextResponse.json({ ...base, switch: { ok: null, enEspera: true, mensaje: result.mensaje } });
    case "preorders":
      return NextResponse.json({ ...base, switch: { ok: false, error: "Productos en preventa" } });
    case "carrera":
      return NextResponse.json({ ...base, switch: { ok: false, error: "Envío en curso — revisa la confirmación" } });
    default:
      return NextResponse.json({ ...base, switch: { ok: false, error: "Estado de envío desconocido" } });
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  // El envío en segundo plano cierra SU sesión al terminar: cerrarla aquí se
  // la cortaría a medio camino. Un objeto POR REQUEST (Fluid comparte el módulo).
  const estado = { segundoPlano: false };
  try {
    return await handleCheckout(req, estado);
  } finally {
    if (!estado.segundoPlano) await logoutAllSwitchSessions();
  }
}
