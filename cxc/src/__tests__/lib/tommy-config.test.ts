// ─────────────────────────────────────────────────────────────────────────────
// Config Tommy COMPLETA — tercera marca sobre el motor de catálogos.
// Patrón de los tests de config existentes (superficie/bulto-total): fija el
// contrato de MARCAS_CONFIG.tommy + MARCA_THEME.tommy + el registro de su cron
// en TODOS los sitios (vercel.json, cron-telemetry, sync-now). Si algo de esto
// se rompe, la marca queda a medias sin que se note en runtime.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "fs";
import path from "path";

// Clients Supabase eager de las libs importadas (cron-telemetry/sync-now):
// se mockean para que el import no exija env — acá solo se lee config.
vi.mock("@/lib/tommy-supabase-server", () => ({ tommyServer: {} }));
vi.mock("@/lib/supabase-server", () => ({ supabaseServer: {} }));

import { MARCAS_CONFIG, getMarcaConfig } from "@/lib/catalogo/marcas";
import { MARCA_THEME, MARCAS_UI, getMarcaTheme } from "@/lib/catalogo/marcas-ui";
import { SYNC_NOW_MODULOS, moduloConfig, rolesSyncNow } from "@/lib/switch-api/sync-now";
import {
  SWITCH_CRON_ENTRADAS,
  COLATERAL_RECOVER_AFTER_HOUR_UTC,
  SEED_TOLERANT_CRONS,
  CRONS_FAIL_CLOSED,
} from "@/lib/cron-telemetry";

describe("MARCAS_CONFIG.tommy — modelo Joybees, tablas tommy_*", () => {
  const cfg = MARCAS_CONFIG.tommy;

  it("existe y resuelve por getMarcaConfig", () => {
    expect(cfg).toBeTruthy();
    expect(getMarcaConfig("tommy")).toBe(cfg);
    expect(getMarcaConfig("tommyx")).toBeNull();
  });

  it("empresa Switch fashion_shoes y numeración TOM-", () => {
    expect(cfg.empresaKey).toBe("fashion_shoes");
    expect(cfg.numeroPrefijo).toBe("TOM");
    expect(cfg.cronName).toBe("tommy-catalogo");
    expect(cfg.switchDirectorioLabel).toBe("Fashion Shoes");
  });

  it("todas las tablas/vistas/RPCs con prefijo tommy_", () => {
    expect(cfg.ordersTable).toBe("tommy_orders");
    expect(cfg.itemsRelation).toBe("tommy_order_items");
    expect(cfg.enviosTable).toBe("tommy_switch_envios");
    expect(cfg.productsTable).toBe("tommy_products");
    expect(cfg.publicosTable).toBe("tommy_pedidos_publicos");
    expect(cfg.unificadoView).toBe("tommy_pedidos_unificado_vw");
    expect(cfg.createOrderRpc).toBe("tommy_create_order");
    expect(cfg.replaceItemsRpc).toBe("tommy_order_replace_items");
    expect(cfg.convertRpc).toBe("convert_tommy_pedido_publico");
  });

  it("bulto FIJO 12 (todo calzado) y total = qty × 12 × precio", () => {
    expect(cfg.bultoSize()).toBe(12);
    expect(cfg.bultoSize("sneakers")).toBe(12);
    expect(cfg.bultoSize(null)).toBe(12);
    expect(cfg.calcTotal([{ quantity: 2, unit_price: 10 }])).toBe(240);
    expect(cfg.calcTotal([])).toBe(0);
  });

  it("sin pre-orden, sin category lookup, sin fallback de piloto", () => {
    expect(cfg.itemsHasPreorder).toBe(false);
    expect(cfg.categoryLookup).toBeNull();
    expect(cfg.fallback).toBeNull();
    expect(cfg.ordersSelectExtra).toBe("");
    expect(cfg.sortEmailItems).toBeNull();
  });

  it("modelo Joybees: roles sin 'cliente' legacy (el filtro de borrados ya no es por marca)", () => {
    // `listaFiltraDeleted` se retiró el 25-ago-2026: la lista filtra los
    // borrados SIEMPRE, en las 4 marcas. Que no exista se exige en
    // `pedidos-una-sola-pantalla.test.ts`, que además lee la ruta.
    expect("listaFiltraDeleted" in cfg).toBe(false);
    expect(cfg.createRoles).toEqual(["admin", "secretaria", "vendedor"]);
    expect(cfg.products.authStyle).toBe("roles-modulo");
    expect(cfg.products.editVerb).toBe("POST");
    expect(cfg.products.idField).toBe("sku");
    expect(cfg.products.hasDelete).toBe(false);
  });

  it("name editable SOLO en Tommy (nombre_manual)", () => {
    expect(cfg.products.nombreEditable).toBe(true);
    expect(MARCAS_CONFIG.reebok.products.nombreEditable).toBeUndefined();
    expect(MARCAS_CONFIG.joybees.products.nombreEditable).toBeUndefined();
    // el select del admin round-trip incluye la columna del flag
    expect(cfg.products.cols).toContain("nombre_manual");
  });
});

describe("MARCA_THEME.tommy — theme completo y coherente", () => {
  const t = MARCA_THEME.tommy;

  it("existe, está en MARCAS_UI y resuelve por getMarcaTheme", () => {
    expect(t).toBeTruthy();
    expect(getMarcaTheme("tommy")).toBe(t);
    expect(MARCAS_UI).toContain("tommy");
  });

  it("rutas de la marca (API + páginas + link público)", () => {
    expect(t.api).toBe("/api/catalogo/tommy");
    expect(t.catalogoHref).toBe("/catalogo/tommy");
    expect(t.pedidosHref).toBe("/catalogo/tommy/pedidos");
    expect(t.checkoutHref).toBe("/catalogo/tommy/checkout");
    expect(t.publicoShareUrl).toBe("https://www.fashiongr.com/catalogo-publico/tommy");
    expect(t.pedidoPublicoBase).toBe("/pedido-tommy");
    expect(t.itemsField).toBe("tommy_order_items");
  });

  it("features: grid PLANA, sin pre-orden, CON categoryChips", () => {
    expect(t.features).toEqual({
      preorder: false,
      agrupacionPorModelo: false,
      inventarioPorTalla: false,
      categoryChips: true,
      // Únicos flags que hoy solo tiene Tommy (25-jul-2026): el chip
      // "2 bultos o más" y el select de rango de precio por pieza.
      // Contrato de paridad inversa en catalogo-filtros-tommy.test.ts.
      filtroBultos: true,
      filtroPrecio: true,
      roleClienteGuard: false,
      navInicioRequiereRol: false,
    });
  });

  // 25-jul-2026: Tommy habla el vocabulario de Switch — los 4 géneros son los
  // slugs de tommy_products (Boys y Girls SEPARADOS, no colapsados en "Niños")
  // y las categorías salen en inglés, coherentes con el nombre del producto.
  it("chips de filtros: género = los 4 slugs de Switch; categorías = slugs del sync", () => {
    expect(t.filtros.genderOptions).toEqual([
      { value: "", label: "Todos" },
      { value: "women", label: "Women" },
      { value: "men", label: "Men" },
      { value: "boys", label: "Boys" },
      { value: "girls", label: "Girls" },
    ]);
    expect(t.filtros.categoryOptions).toEqual([
      { value: "", label: "Todos" },
      { value: "sneakers", label: "Sneakers" },
      { value: "flip_flops", label: "Flip Flops" },
      { value: "sandals", label: "Sandals" },
      { value: "shoes", label: "Shoes" },
      { value: "slippers", label: "Slippers" },
      { value: "boots", label: "Boots" },
    ]);
  });

  it("los slugs de género de tommy_products caen en su propio chip", () => {
    for (const g of ["women", "men", "boys", "girls"]) {
      expect(t.genero.match(g, g)).toBe(true);
      expect(t.genero.match(g, "")).toBe(true); // "Todos"
      for (const otro of ["women", "men", "boys", "girls"].filter((x) => x !== g)) {
        expect(t.genero.match(g, otro)).toBe(false);
      }
    }
  });

  it("encabezado de sección con el vocabulario de Switch ('SLIPPERS — WOMEN')", () => {
    const catLabel = Object.fromEntries(
      t.filtros.categoryOptions.filter((o) => o.value).map((o) => [o.value, o.label]),
    );
    expect(`${catLabel.slippers} — ${t.genero.groupLabel("women")}`).toBe("Slippers — Women");
    expect(`${catLabel.flip_flops} — ${t.genero.groupLabel("men")}`).toBe("Flip Flops — Men");
    expect(t.genero.groupLabel(null)).toBe("Otros");
  });

  it("secciones del PDF: los 4 géneros + catch-all, en orden", () => {
    expect(t.genero.pdfSections.map((s) => s.key)).toEqual([
      "women", "men", "boys", "girls", "otros",
    ]);
  });

  // 🔄 6-sep-2026 — CAMBIÓ LA PANTALLA, NO LA CONFIGURACIÓN DEL SERVIDOR. Se
  // fueron del tema `productosStyle` (ya no hay dos dibujos de la misma lista),
  // `nombreEditable` y `badgeEditable` (0 usos en 1.120 productos: los dos
  // controles se retiraron) e `importarTab` (la importación por plantilla se
  // retiró). Lo que sí decide el SERVIDOR sigue medido abajo y en el bloque de
  // `marcas.ts`: `products.nombreEditable` y `products.cols` NO se tocaron, así
  // que el sync sigue respetando un nombre editado a mano si alguien lo tuviera.
  it("admin: sync manual catalogo-tommy, edición por sku", () => {
    expect(t.admin.productEdit).toEqual({ idField: "sku", verb: "POST" });
    expect(t.admin.syncModulo).toBe("catalogo-tommy");
    expect(t.admin.productsUrl).toBe("/api/catalogo/tommy/products");
  });

  it("🔴 la pantalla de administrar NO puede volver a ofrecer nombre ni etiqueta", () => {
    // 🔄 6-sep-2026: antes esto se leía del tema (`admin.nombreEditable`). El
    // campo se fue; lo que se vigila ahora es que NINGUNA marca vuelva a traer
    // esas palancas de vuelta al tema.
    for (const t of Object.values(MARCA_THEME)) {
      const admin = t.admin as Record<string, unknown>;
      expect(admin.nombreEditable).toBeUndefined();
      expect(admin.badgeEditable).toBeUndefined();
      expect(admin.importarTab).toBeUndefined();
      expect(admin.productosStyle).toBeUndefined();
    }
  });
});

describe("registro del cron tommy-catalogo en todos los sitios", () => {
  it("pg_cron: 6 jobs (14:35 · 16:24 · 17:45 · 19:30 · 19:59 · 21:55 UTC) y ninguno en vercel.json", () => {
    // 3-dic-2026 (Daniel: «Si»): de 4 a 6 pases y de vercel.json a pg_cron
    // (`20270217120000_crons_catalogos_a_pg_cron.sql`).
    const vercel = JSON.parse(
      readFileSync(path.join(process.cwd(), "vercel.json"), "utf8"),
    ) as { crons: { path: string; schedule: string }[] };
    expect(vercel.crons.filter((c) => c.path === "/api/cron/tommy-catalogo")).toEqual([]);
    const sql = readFileSync(path.join(process.cwd(), "supabase/migrations/20270217120000_crons_catalogos_a_pg_cron.sql"), "utf8");
    const jobs = [...sql.matchAll(/'fg-tommy-catalogo-(\d{4})'/g)].map((m) => m[1]);
    expect(jobs.sort()).toEqual(["1435", "1624", "1745", "1930", "1959", "2155"]);
  });

  it("SWITCH_CRON_ENTRADAS: 6 sobre fashion_shoes, por pg_cron", () => {
    const entradas = SWITCH_CRON_ENTRADAS.filter((e) => e.cron === "tommy-catalogo");
    expect(entradas.map((e) => e.hhmmUtc).sort()).toEqual(["1435", "1624", "1745", "1930", "1959", "2155"]);
    for (const e of entradas) expect(e.empresas).toEqual(["fashion_shoes"]);
    for (const e of entradas) expect(e.origen).toBe("pg_cron");
  });

  it("recuperación colateral desde las 15 UTC + vigilancia estricta en health", () => {
    // 13 → 15: su primer slot del día (14:30) cae DESPUÉS de la pasada de las
    // 14:00, así que solo la de las 18:00 puede recuperarlo. Ver el porqué en
    // COLATERAL_RECOVER_AFTER_HOUR_UTC.
    expect(COLATERAL_RECOVER_AFTER_HOUR_UTC["tommy-catalogo"]).toBe(15);
    // Promovido en el PR "encender Tommy": ya NO es seed-tolerante (la DDL corrió
    // y el heartbeat lleva días sembrado) → vigilancia fail-closed 26h. La lista
    // era EXPECTED_CRONS dentro de health-crons y se mudó a CRONS_FAIL_CLOSED
    // (cron-telemetry.ts) el 27-jul-2026, compartida por los DOS vigías.
    expect(SEED_TOLERANT_CRONS).not.toContain("tommy-catalogo");
    expect(CRONS_FAIL_CLOSED).toContain("tommy-catalogo");
  });

  it("sync manual: modulo catalogo-tommy con empresa fija y rol vendedor", () => {
    expect(SYNC_NOW_MODULOS).toContain("catalogo-tommy");
    const cfg = moduloConfig("catalogo-tommy");
    expect(cfg).toEqual({
      empresas: null,
      syncType: "catalogo_tommy",
      empresaFija: "fashion_shoes",
      tocaSwitch: true,
    });
    expect(rolesSyncNow("catalogo-tommy")).toContain("vendedor");
  });

  it("el route del cron existe", () => {
    expect(() =>
      readFileSync(path.join(process.cwd(), "src/app/api/cron/tommy-catalogo/route.ts"), "utf8"),
    ).not.toThrow();
  });
});
