// «Se me borraba el pedido» (3-dic-2026). Dos causas, dos candados.
//
// 1) `LINEAS_MENOS_NO_BORRA_2026_12`: «−» en 1 bulto BORRABA el artículo sin
//    aviso y el de abajo subía a su lugar (4 toques: de 4 artículos a 2).
//    Ahora «−» se queda en 1 y «Quitar» trae «Deshacer» de 5 s. Vale para las
//    4 marcas: la lista es UNA (revisar del cliente y checkout del vendedor).
// 2) `PEDIDO_PUBLICO_SIN_AVISO_AL_SALIR_2026_12`: el aviso «¿Deseas abandonar
//    el sitio?» seguía puesto cuando el pedido YA estaba confirmado y la
//    pantalla saltaba a su página; con «Cancelar» el carrito quedaba vacío.

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, act } from "@testing-library/react";
import { readFileSync } from "fs";
import path from "path";
import { useState } from "react";
import LineasPedidoEditables, { type LineaEnPantalla } from "@/components/catalogo/LineasPedidoEditables";
import { useQuitarConDeshacer } from "@/components/catalogo/useQuitarConDeshacer";

afterEach(() => { cleanup(); vi.useRealTimers(); });

const linea = (id: string, quantity: number): LineaEnPantalla => ({
  product_id: id, sku: id, name: `Art ${id}`, image_url: "", quantity,
  unit_price: 10, bulto: 12, piezas: 12 * quantity, subtotal: 120 * quantity,
});

describe("«−» nunca borra el artículo", () => {
  it("en 1 bulto «−» está apagado y no llama a nadie", () => {
    const onQty = vi.fn();
    render(<LineasPedidoEditables lineas={[linea("a", 1), linea("b", 1)]} onQty={onQty} />);
    const menos = screen.getAllByLabelText("Menos");
    for (let i = 0; i < 4; i++) fireEvent.click(menos[0]);
    expect(menos[0]).toHaveProperty("disabled", true);
    expect(onQty).not.toHaveBeenCalled();
  });

  it("en 2 bultos «−» baja a 1", () => {
    const onQty = vi.fn();
    render(<LineasPedidoEditables lineas={[linea("a", 2)]} onQty={onQty} />);
    fireEvent.click(screen.getByLabelText("Menos"));
    expect(onQty).toHaveBeenCalledWith("a", 1);
  });
});

function Carrito() {
  const [cart, setCart] = useState([{ product_id: "a" }, { product_id: "b" }, { product_id: "c" }]);
  const { quitar, aviso } = useQuitarConDeshacer(cart, setCart);
  return (
    <div>
      <p data-testid="orden">{cart.map((i) => i.product_id).join(",")}</p>
      <button onClick={() => quitar("b")}>quitar b</button>
      {aviso}
    </div>
  );
}

describe("«Quitar» con «Deshacer» de 5 s", () => {
  it("quita al instante y «Deshacer» lo devuelve a su lugar", () => {
    render(<Carrito />);
    fireEvent.click(screen.getByText("quitar b"));
    expect(screen.getByTestId("orden").textContent).toBe("a,c");
    fireEvent.click(screen.getByText("Deshacer"));
    expect(screen.getByTestId("orden").textContent).toBe("a,b,c");
    expect(screen.queryByText("Deshacer")).toBeNull();
  });

  it("a los 5 s el aviso se va y queda quitado", () => {
    vi.useFakeTimers();
    render(<Carrito />);
    fireEvent.click(screen.getByText("quitar b"));
    act(() => { vi.advanceTimersByTime(5001); });
    expect(screen.queryByText("Deshacer")).toBeNull();
    expect(screen.getByTestId("orden").textContent).toBe("a,c");
  });
});

describe("las pantallas usan «Quitar con Deshacer»", () => {
  const src = (rel: string) => readFileSync(path.join(process.cwd(), rel), "utf8");
  it("revisar del cliente y checkout del vendedor", () => {
    for (const f of ["src/components/catalogo/RevisarPedidoPublico.tsx", "src/components/catalogo/CheckoutClient.tsx"]) {
      const s = src(f);
      expect(s, f).toContain("useQuitarConDeshacer(");
      expect(s, f).toContain("{avisoQuitado}");
    }
    expect(src("src/components/catalogo/ConfirmarPedidoAgrupado.tsx")).toContain("menosApagado(l.quantity)");
  });
});

describe("pedido confirmado: el aviso de salir se apaga ANTES de saltar", () => {
  const s = readFileSync(path.join(process.cwd(), "src/components/catalogo/RevisarPedidoPublico.tsx"), "utf8");
  it("el aviso respeta `saliendoRef` y se prende justo antes de window.location", () => {
    expect(s).toContain("if (PEDIDO_PUBLICO_SIN_AVISO_AL_SALIR_2026_12 && saliendoRef.current) return;");
    const marca = s.indexOf("saliendoRef.current = true;");
    const salto = s.indexOf("window.location.href = `${theme.pedidoPublicoBase}");
    expect(marca).toBeGreaterThan(0);
    expect(salto).toBeGreaterThan(marca);
    expect(s.slice(marca, salto)).not.toContain("await");
  });
});
