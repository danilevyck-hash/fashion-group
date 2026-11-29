// 🔴 Candado (Daniel, 29-nov-2026: «Sí»): «Ver anteriores (N)» en Despachos ›
// Pedidos › Facturados. Lo que pasó el corte de 5 días hábiles y sigue dentro
// de los 30 días sale APARTE, plegado, con su antigüedad en días hábiles en
// ámbar y «Quitar» para quien puede quitar. La lista y el número del paso no cambian.
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import FacturadosLista, { type Facturado } from "@/app/despachos/components/FacturadosLista";
import { FACTURADOS_ANTERIORES_2026_11, diasHabilesDesde, esAnterior, rotuloDiasHabiles } from "@/lib/ui/facturados-anteriores-2026-11";
import { primerDiaDeFacturados } from "@/lib/guias/facturados-sin-guia";

vi.mock("@/components/ui/OverflowMenu", () => ({ default: () => null }));

const leer = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
// Domingo 29-nov-2026: la lista muestra desde el viernes 20.
const HOY = "2026-11-29";
const dia = (d: string) => `${d}T05:00:00+00:00`;
const vieja: Facturado = {
  empresa_key: "vistana", secuencial: "11-000003219", fecha: dia("2026-11-18"),
  cliente_codigo: "D-143", cliente_nombre: "Boutique Demo", bultos: null,
};

describe("la cuenta: la MISMA del corte", () => {
  it("prendido", () => expect(FACTURADOS_ANTERIORES_2026_11).toBe(true));
  it("anterior = antes del primer día que se muestra", () => {
    expect(primerDiaDeFacturados(HOY)).toBe("2026-11-20");
    expect(esAnterior(dia("2026-11-20"), HOY)).toBe(false);
    expect(esAnterior(dia("2026-11-19"), HOY)).toBe(true);
  });
  it("días hábiles sin contar el de la factura ni los fines de semana", () => {
    expect(diasHabilesDesde(dia("2026-11-18"), HOY)).toBe(7);
    expect(diasHabilesDesde(dia("2026-11-20"), HOY)).toBe(5);
    expect(diasHabilesDesde(dia("2026-11-27"), "2026-11-30")).toBe(1);
    expect(rotuloDiasHabiles(dia("2026-11-27"), "2026-11-30")).toBe("1 día hábil");
  });
  it("lo primero que sale de la lista tiene MÁS de 5 días hábiles (control)", () => {
    expect(diasHabilesDesde(dia("2026-11-19"), HOY)).toBe(6);
  });
});

describe("la pantalla", () => {
  for (const celular of [false, true]) {
    it(`plegado, ámbar y «Quitar» (${celular ? "teléfono" : "computadora"})`, () => {
      const onQuitar = vi.fn();
      render(<FacturadosLista filas={[]} hoy={HOY} celular={celular} anteriores={[vieja]} onQuitar={onQuitar} />);
      expect(screen.queryByText("Boutique Demo")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Ver anteriores (1)" }));
      const edad = screen.getByText("7 días hábiles");
      expect(edad.className).toMatch(/text-amber-700/);
      fireEvent.click(screen.getByRole("button", { name: "Quitar" }));
      expect(onQuitar).toHaveBeenCalledWith(vieja);
    });
  }
  it("sin permiso no hay «Quitar»; sin anteriores no hay botón", () => {
    const { rerender } = render(<FacturadosLista filas={[]} hoy={HOY} anteriores={[vieja]} />);
    fireEvent.click(screen.getByRole("button", { name: "Ver anteriores (1)" }));
    expect(screen.queryByRole("button", { name: "Quitar" })).toBeNull();
    rerender(<FacturadosLista filas={[]} hoy={HOY} anteriores={[]} />);
    expect(screen.queryByRole("button", { name: /Ver anteriores/ })).toBeNull();
  });
});

describe("una sola lógica, la lista y el paso quietos", () => {
  it("el servidor parte UNA lectura con `esAnterior` y la ventana de `primerDiaDeFacturados`", () => {
    const s = leer("src/lib/guias/facturados-sin-guia-server.ts");
    expect(s).toMatch(/primerDiaDeFacturados\(hoy, false\)/);
    expect(s).toMatch(/facturados: partes\.visibles\.filter\(\(f\) => !esAnterior\(f\.fecha, hoy\)\)/);
    expect(s).toMatch(/anteriores: partes\.visibles\.filter\(\(f\) => esAnterior\(f\.fecha, hoy\)\)/);
  });
  it("la ruta es la misma y los montos pasan por `montoDelPedido`", () => {
    const s = leer("src/app/api/guias/pedidos/facturados/route.ts");
    expect(s).toMatch(/const anteriores = viejas\.map\(conMonto\)/);
    expect(s).toMatch(/montoDelPedido\(auth\.userName, subtotal\)/);
  });
  it("el número del paso cuenta solo la lista, nunca las anteriores", () => {
    const s = leer("src/app/despachos/components/PedidosView.tsx");
    expect(s).toMatch(/rotulo: "Facturados", cuenta: facturados \? facturadosVisibles\.length : null/);
    expect(s).toMatch(/filas=\{facturadosVisibles\}/);
  });
});
