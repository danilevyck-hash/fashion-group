// 🔴 Candado (Daniel, 29-nov-2026: «Sí, pero el número de bultos al lado del
// dinero, al mismo nivel»): Despachos › Pedidos › Facturados POR CLIENTE.
// Una fila por cliente y empresa con «$X · N bultos» en la MISMA línea (el monto
// solo si el servidor lo mandó), N facturas y días HÁBILES de la más vieja
// («hoy» / día de la semana con 0); al tocarla, sus facturas con UN botón,
// «Etiquetar» (sin «Crear guía»). Bultos: etiqueta → pedido → «—», nunca 0.
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import FacturadosLista, { type Facturado } from "@/app/despachos/components/FacturadosLista";
import {
  FACTURADOS_POR_CLIENTE_2026_11, agruparPorCliente, bultosDe, bultosDelCliente, lineaMontoYBultos, rotuloHabiles,
} from "@/lib/ui/facturados-por-cliente-2026-11";

vi.mock("@/components/ui/OverflowMenu", () => ({ default: () => null }));

const leer = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const HOY = "2026-11-30"; // lunes
const dia = (d: string) => `${d}T15:00:00+00:00`;
const fac = (secuencial: string, fecha: string, extra: Partial<Facturado> = {}): Facturado => ({
  empresa_key: "vistana", secuencial, fecha: dia(fecha), cliente_codigo: "D-50", cliente_nombre: "City Mall Paso Canoa", bultos: null, ...extra,
});

describe("las reglas", () => {
  it("prendido", () => expect(FACTURADOS_POR_CLIENTE_2026_11).toBe(true));
  it("días hábiles; con 0, «hoy» o el día de la semana", () => {
    expect(rotuloHabiles(dia("2026-11-30"), HOY)).toBe("hoy");
    expect(rotuloHabiles(dia("2026-11-27"), "2026-11-29")).toBe("viernes");
    expect(rotuloHabiles(dia("2026-11-28"), "2026-11-29")).toBe("sábado");
    expect(rotuloHabiles(dia("2026-11-27"), HOY)).toBe("1 día hábil");
    expect(rotuloHabiles(dia("2026-11-20"), HOY)).toBe("6 días hábiles");
  });
  it("bultos: etiqueta, si no el pedido, si no nada (nunca 0)", () => {
    expect(bultosDe({ bultos: 3, bultos_pedido: 9 })).toBe(3);
    expect(bultosDe({ bultos: null, bultos_pedido: 12 })).toBe(12);
    expect(bultosDe({ bultos: null, bultos_pedido: 0 })).toBeNull();
    expect(bultosDelCliente([{ bultos: null }, { bultos: null }])).toBeNull();
    expect(bultosDelCliente([{ bultos: 2 }, { bultos: null, bultos_pedido: 4 }, { bultos: null }])).toBe(6);
  });
  it("«$X · N bultos» en una línea; sin monto, solo los bultos; sin dato, «—»", () => {
    expect(lineaMontoYBultos(14903.4, 11)).toBe("$14,903 · 11 bultos");
    expect(lineaMontoYBultos(undefined, 1)).toBe("1 bulto");
    expect(lineaMontoYBultos(null, null)).toBe("—");
    expect(lineaMontoYBultos(1064, null)).toBe("$1,064 · —");
  });
  it("una fila por cliente Y empresa, por código, de la más vieja a la más nueva", () => {
    const g = agruparPorCliente([
      fac("11-3", "2026-11-26", { monto: 10 }),
      fac("11-1", "2026-11-24", { monto: 5 }),
      fac("12-1", "2026-11-25", { empresa_key: "fashion_wear", monto: 1 }),
      fac("11-9", "2026-11-23", { cliente_codigo: "D-9", cliente_nombre: "City Mall Paso Canoa", monto: 2 }),
    ]);
    expect(g.map((c) => [c.clave, c.facturas.length, c.monto])).toEqual([
      ["vistana|D-9", 1, 2], ["vistana|D-50", 2, 15], ["fashion_wear|D-50", 1, 1],
    ]);
    expect(g[1].vieja).toBe(dia("2026-11-24"));
    // Si una no trae monto (no lo ve), el cliente no suma plata.
    expect(agruparPorCliente([fac("1", "2026-11-26", { monto: 3 }), fac("2", "2026-11-26")])[0].monto).toBeNull();
  });
});

describe("la pantalla", () => {
  const filas = [
    fac("11-000003249", "2026-11-26", { bultos: 2, monto: 2255 }),
    fac("11-000003254", "2026-11-27", { bultos_pedido: 12, monto: 3048 }),
  ];
  for (const celular of [false, true]) {
    it(`una fila por cliente que abre sus facturas, sin «Crear guía» (${celular ? "teléfono" : "computadora"})`, () => {
      render(<FacturadosLista filas={filas} hoy={HOY} celular={celular} onQuitar={() => {}} />);
      expect(screen.getByText("Vistana · 1 cliente")).toBeTruthy();
      expect(screen.getAllByText("City Mall Paso Canoa")).toHaveLength(1);
      const linea = document.querySelector("[data-monto-bultos]")!;
      expect(linea.textContent).toBe("$5,303 · 14 bultos");
      expect(screen.getByText(/2 facturas/)).toBeTruthy();
      expect(screen.getByText("2 días hábiles").className).not.toMatch(/amber/);
      expect(screen.queryByText("Factura 3249")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: /City Mall Paso Canoa/ }));
      expect(screen.getByText(/12 bultos del pedido/)).toBeTruthy();
      expect(screen.getByText("Etiquetada")).toBeTruthy();
      expect(screen.getAllByText("Etiquetar")).toHaveLength(1);
      expect(screen.queryByText("Crear guía")).toBeNull();
    });
  }
  it("sin monto (no es Daniel), los bultos ocupan su lugar solos", () => {
    render(<FacturadosLista filas={filas.map(({ monto: _m, ...f }) => f)} hoy={HOY} celular />);
    expect(document.querySelector("[data-monto-bultos]")!.textContent).toBe("14 bultos");
    expect(screen.queryByText(/\$/)).toBeNull();
  });
  it("ámbar desde 3 días hábiles", () => {
    render(<FacturadosLista filas={[fac("11-1", "2026-11-24")]} hoy={HOY} />);
    const fila = screen.getByRole("button", { name: /City Mall/ });
    expect(within(fila).getByText("4 días hábiles").className).toMatch(/text-amber-700/);
    expect(within(fila).getByText("—")).toBeTruthy();
  });
});

describe("solo lee; el paso quieto", () => {
  it("bultos del pedido por `pedido_referencia` exacto, misma empresa, falla abierta", () => {
    const s = leer("src/lib/guias/facturados-sin-guia-server.ts");
    expect(s).toMatch(/pedidoDeReferencia\(f\.pedido_referencia\)/);
    expect(s).toMatch(/\.in\("empresa_key", \[\.\.\.empresas\]\)\s*\.in\("pedido_switch_id", ids\)/);
    expect(s).not.toMatch(/\.(insert|update|upsert|delete)\(/);
  });
  it("la línea de arriba y «la más vieja» en hábiles; el número del paso sigue contando facturas", () => {
    const s = leer("src/app/despachos/components/PedidosView.tsx");
    expect(s).toMatch(/la más vieja, \$\{FACTURADOS_POR_CLIENTE_2026_11 \? rotuloHabiles\(masViejaFacturada, hoy\)/);
    expect(s).toMatch(/rotulo: "Facturados", cuenta: facturados \? facturadosVisibles\.length : null/);
  });
});
