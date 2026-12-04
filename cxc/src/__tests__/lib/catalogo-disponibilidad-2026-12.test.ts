// ─────────────────────────────────────────────────────────────────────────────
// 🔴 CATÁLOGOS: DISPONIBILIDAD, TOPE Y CATÁLOGO VIVO (3-dic-2026)
//
// Daniel: «te tienes que basar en disponibilidad no en existencia» · «Punto 3
// sí obvio» · «al entrar de una mandar a actualizarse para que se sienta que
// vive actualizado». Candados:
//   (1) nadie cae a existencia/stock/inventory;
//   (2) el tope se cumple en la pantalla Y en los dos servidores;
//   (3) abrir el catálogo dispara con el freno de 2 min y se une al sync que corre.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/supabase-server", () => ({ supabaseServer: {} }));
import fs from "node:fs";
import path from "node:path";
import { disponibleVendible } from "@/lib/catalogos/disponible";
import { estaALaVenta } from "@/lib/catalogo/a-la-venta";
import { cumpleBultosMinimos } from "@/lib/catalogo/filtros-extra";
import { cantidadInventario } from "@/lib/switch-api/sync-catalogo";
import {
  enElTope, limitarAlTope, lineasQuePasanDelDisponible, mensajeSobreDisponible,
  textoQuedan, topeDeProducto, topeEnBultos,
} from "@/lib/catalogo/tope-disponible";
import { decidir, MARCAS_CATALOGO_VIVO, permitidoPorIp, ultimaActualizacion } from "@/lib/catalogo/catalogo-vivo";
import { HEARTBEATS_NO_CRON } from "@/lib/cron-telemetry";
import {
  CATALOGO_VIVO_2026_12, FRENO_CATALOGO_VIVO_MIN, SOLO_DISPONIBILIDAD_2026_12, TOPE_DISPONIBLE_2026_12,
} from "@/lib/ui/disponibilidad-2026-12";

const SRC = path.join(__dirname, "..", "..");
const leer = (rel: string) => fs.readFileSync(path.join(SRC, rel), "utf8");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

describe("interruptores prendidos", () => {
  it("los tres en true y el freno en 2 min", () => {
    expect(SOLO_DISPONIBILIDAD_2026_12).toBe(true);
    expect(TOPE_DISPONIBLE_2026_12).toBe(true);
    expect(CATALOGO_VIVO_2026_12).toBe(true);
    expect(FRENO_CATALOGO_VIVO_MIN).toBe(2);
  });
});

describe("🔴 (1) nadie cae a existencia", () => {
  it("la regla única: sin disponibilidad = 0", () => {
    expect(disponibleVendible({ existencia: 50, stock: 50 })).toBe(0);
    expect(disponibleVendible({}, 99)).toBe(0);
    expect(disponibleVendible({ disponibilidad: 4, existencia: 50 })).toBe(4);
  });

  it("el inventario de Reebok guarda la disponibilidad", () => {
    expect(cantidadInventario(50, 4)).toBe(4);
  });

  it("los lectores pasan por la regla, sin leer existencia/stock/inventory por su cuenta", () => {
    for (const f of ["lib/catalogos/admin-lista.ts", "lib/catalogos/fotos-faltantes.ts"]) {
      expect(leer(f), f).toContain("SOLO_DISPONIBILIDAD_2026_12");
    }
    const confirmar = sinComentarios(leer("app/api/catalogo/[marca]/pedido-publico/[id]/confirmar/route.ts"));
    expect(confirmar).toContain('select("id, disponibilidad")');
  });
});

describe("🔴 (2) el tope", () => {
  // 🔴 3-dic-2026 (Daniel: «Debe de dejar aunque haya 1»): redondeo HACIA
  // ARRIBA. 11 piezas en bulto de 12 → 1 bulto; 13 → 2; 0 → no se puede.
  it("🔴 tope = disponibilidad ÷ bulto, redondeado hacia arriba (11/12 · 13/12 · 0)", () => {
    expect(topeEnBultos(11, 12)).toBe(1);
    expect(topeEnBultos(13, 12)).toBe(2);
    expect(topeEnBultos(0, 12)).toBe(0);
    expect(topeEnBultos(24, 12)).toBe(2);
    expect(topeEnBultos(-5, 12)).toBe(0);
    expect(topeEnBultos(null, 12)).toBeNull();
    expect(topeDeProducto({ disponibilidad: 11 }, 12, false)).toEqual({ bultos: 1, texto: "Quedan 11 piezas" });
    expect(topeDeProducto({ disponibilidad: 13 }, 12, false)).toEqual({ bultos: 2, texto: "Quedan 2 bultos · 13 piezas" });
    expect(topeDeProducto({ disponibilidad: 0 }, 12, false)).toEqual({ bultos: 0, texto: "No quedan bultos" });
    expect(topeDeProducto({ disponibilidad: 30 }, 12, true)).toBeNull(); // preventa
    expect(topeDeProducto({ existencia: 300 }, 12, false)).toBeNull(); // sin la columna: vale la línea
    expect(topeDeProducto({ disponibilidad: null, existencia: 300 }, 12, false)?.bultos).toBe(0);
    expect(limitarAlTope(5, 2)).toBe(2);
    expect(limitarAlTope(5, null)).toBe(5);
    expect(enElTope(1, 1)).toBe(true);
    expect(enElTope(0, 1)).toBe(false); // 11 piezas: se puede agregar 1
    expect(textoQuedan(24, 12)).toBe("Quedan 2 bultos");
    expect(textoQuedan(12, 12)).toBe("Quedan 1 bulto");
    expect(textoQuedan(1, 12)).toBe("Quedan 1 pieza");
  });

  it("🔴 el servidor usa la MISMA regla: 11/12 deja 1, 13/12 deja 2, 0 no deja", () => {
    const linea = (sku: string, bultos: number, disp: number) =>
      ({ sku, name: sku, pedido_bultos: bultos, pedido_pzas: bultos * 12, disponible_pzas: disp, bulto_pzas: 12 });
    const pasan = lineasQuePasanDelDisponible([
      linea("A11", 1, 11), linea("A11x2", 2, 11),
      linea("B13", 2, 13), linea("B13x3", 3, 13),
      linea("C0", 1, 0),
    ]);
    expect(pasan.map((l) => l.sku)).toEqual(["A11x2", "B13x3", "C0"]);
    expect(mensajeSobreDisponible(pasan).errores).toEqual([
      "A11x2: pediste 2 bultos · quedan 11 piezas",
      "B13x3: pediste 3 bultos · quedan 2 bultos · 13 piezas",
      "C0: pediste 1 bulto · no quedan bultos",
    ]);
  });

  it("1–11 piezas sigue a la venta y el filtro «2+ bultos» no cambió", () => {
    expect(estaALaVenta({ disponibilidad: 1 })).toBe(true);
    expect(estaALaVenta({ disponibilidad: 11 })).toBe(true);
    expect(estaALaVenta({ disponibilidad: 0 })).toBe(false);
    expect(cumpleBultosMinimos(11, 12)).toBe(false);
    expect(cumpleBultosMinimos(23, 12)).toBe(false);
    expect(cumpleBultosMinimos(24, 12)).toBe(true);
  });

  it("la pantalla frena: tarjetas, barra, listas y las dos páginas", () => {
    for (const f of ["CatalogoProductCard.tsx", "CatalogoGroupedCard.tsx", "CatalogoStickyCartBar.tsx", "LineasPedidoEditables.tsx", "ConfirmarPedidoAgrupado.tsx"]) {
      const s = leer(`components/catalogo/${f}`);
      expect(s, f).toMatch(/enElTope|masApagado/);
      expect(s, f).toMatch(/tope_texto|tp\.texto|AvisoQuedan/);
    }
    for (const f of ["CatalogoPublicoPage.tsx", "CatalogoVendedorPage.tsx"]) {
      expect(leer(`components/catalogo/${f}`), f).toContain("limitarAlTope(qty, tope)");
    }
    expect(leer("components/catalogo/RevisarPedidoPublico.tsx")).toContain("tope_bultos");
  });

  it("los DOS servidores rechazan con 409 (público e interno)", () => {
    expect(leer("lib/catalogo/confirmar-pedido.ts")).toContain("lineasQuePasanDelDisponible(stock)");
    const checkout = sinComentarios(leer("app/api/catalogo/checkout/route.ts"));
    expect(checkout).toContain("lineasQuePasanDelDisponible(lineas)");
    expect(checkout).toContain("status: 409");
    // El chequeo va ANTES de crear el pedido.
    expect(checkout.indexOf("lineasQuePasanDelDisponible")).toBeLessThan(checkout.indexOf("cfg.createOrderRpc"));
  });
});

describe("🔴 (3) abrir el catálogo dispara, con freno", () => {
  const T = Date.parse("2026-12-03T15:00:00Z");
  const hace = (min: number) => new Date(T - min * 60_000).toISOString();
  const base = { syncCompleto: hace(60), syncCompletoCorriendo: false, intento: null, ok: null };

  it("viejo → dispara; dato de menos de 15 min → no (4-dic-2026, DISPONIBILIDAD_DATO_FRESCO_MIN)", () => {
    expect(decidir(base, { pausa: false, ahora: T })).toBe("disparar");
    expect(decidir({ ...base, ok: hace(1) }, { pausa: false, ahora: T })).toBe("reciente");
    expect(decidir({ ...base, syncCompleto: hace(1.5) }, { pausa: false, ahora: T })).toBe("reciente");
    expect(decidir({ ...base, ok: hace(3) }, { pausa: false, ahora: T })).toBe("reciente");
    expect(decidir({ ...base, ok: hace(14) }, { pausa: false, ahora: T })).toBe("reciente");
    expect(decidir({ ...base, ok: hace(16) }, { pausa: false, ahora: T })).toBe("disparar");
  });

  it("«en curso» sigue siendo de 2 min: un intento muerto no frena 15", () => {
    expect(decidir({ ...base, intento: hace(1) }, { pausa: false, ahora: T })).toBe("en_curso");
    expect(decidir({ ...base, intento: hace(3) }, { pausa: false, ahora: T })).toBe("disparar");
  });

  it("se une al sync del catálogo que ya corre, y a un intento vivo", () => {
    expect(decidir({ ...base, syncCompletoCorriendo: true }, { pausa: false, ahora: T })).toBe("en_curso");
    expect(decidir({ ...base, intento: hace(0.5) }, { pausa: false, ahora: T })).toBe("en_curso");
  });

  it("«Pausar Switch» manda", () => {
    expect(decidir(base, { pausa: true, ahora: T })).toBe("pausa");
  });

  it("la hora que se muestra es la más nueva", () => {
    expect(ultimaActualizacion({ syncCompleto: hace(60), ok: hace(1) })).toBe(hace(1));
    expect(ultimaActualizacion({ syncCompleto: null, ok: null })).toBeNull();
  });

  it("límite por IP", () => {
    for (let i = 0; i < 20; i++) expect(permitidoPorIp("1.2.3.4", T)).toBe(true);
    expect(permitidoPorIp("1.2.3.4", T)).toBe(false);
    expect(permitidoPorIp("1.2.3.4", T + 61_000)).toBe(true);
  });

  it("las marcas del catálogo vivo están en HEARTBEATS_NO_CRON (no son crons)", () => {
    for (const m of MARCAS_CATALOGO_VIVO) expect(HEARTBEATS_NO_CRON as readonly string[], m).toContain(m);
  });

  it("las dos páginas llaman al catálogo vivo y la ruta nunca fuerza", () => {
    for (const f of ["CatalogoPublicoPage.tsx", "CatalogoVendedorPage.tsx"]) {
      expect(leer(`components/catalogo/${f}`), f).toContain("useCatalogoVivo(theme.api");
    }
    const ruta = sinComentarios(leer("app/api/catalogo/[marca]/public/refrescar/route.ts"));
    expect(ruta).toContain("permitidoPorIp");
    expect(ruta).not.toMatch(/forzar|force=/);
  });
});
