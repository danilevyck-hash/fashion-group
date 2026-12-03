"use client";

// «Quitar» un artículo del pedido con «Deshacer» de 5 s (3-dic-2026,
// `LINEAS_MENOS_NO_BORRA_2026_12`). Se quita AL INSTANTE del carrito —el total
// y lo que se manda nunca llevan una línea escondida— y «Deshacer» la vuelve a
// poner en su mismo lugar. Lo usan las pantallas que dibujan la lista del
// pedido: revisar del cliente y checkout del vendedor.

import { useEffect, useRef, useState } from "react";
import UndoToast from "@/components/UndoToast";

export function useQuitarConDeshacer<T extends { product_id: string }>(
  cart: T[],
  guardar: (siguiente: T[]) => void,
) {
  const [quitado, setQuitado] = useState<{ item: T; idx: number; startedAt: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function quitar(productId: string) {
    const idx = cart.findIndex((i) => i.product_id === productId);
    if (idx < 0) return;
    guardar(cart.filter((i) => i.product_id !== productId));
    if (timer.current) clearTimeout(timer.current);
    setQuitado({ item: cart[idx], idx, startedAt: Date.now() });
    timer.current = setTimeout(() => setQuitado(null), 5000);
  }

  function deshacer() {
    if (!quitado) return;
    if (timer.current) clearTimeout(timer.current);
    if (!cart.some((i) => i.product_id === quitado.item.product_id)) {
      const siguiente = [...cart];
      siguiente.splice(Math.min(quitado.idx, siguiente.length), 0, quitado.item);
      guardar(siguiente);
    }
    setQuitado(null);
  }

  const aviso = quitado ? (
    <UndoToast message="Artículo quitado" startedAt={quitado.startedAt} onUndo={deshacer} />
  ) : null;

  return { quitar, aviso };
}
