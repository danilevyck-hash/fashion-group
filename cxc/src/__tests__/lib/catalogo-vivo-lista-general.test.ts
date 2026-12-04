// ─────────────────────────────────────────────────────────────────────────────
// 🔴 CATÁLOGO VIVO POR LA LISTA GENERAL (3-dic-2026, `DISPONIBILIDAD_POR_LISTA_2026_12`)
//
// Medido contra `/stock`, misma ventana, todos los activos: Tommy 365/365,
// Reebok 220/220, Joybees 81/81 iguales; Tommy 31 s → 10 s. Calvin se queda
// por artículo (la lista de Vistana no filtra por marca: 181 páginas).
// Candados: qué marcas van por la lista, que la barrida no escriba a medias y
// que solo se escriba la disponibilidad.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/supabase-server", () => ({ supabaseServer: {} }));
import fs from "node:fs";
import path from "node:path";
import { usaListaGeneral } from "@/lib/catalogo/catalogo-vivo-io";
import { DISPONIBILIDAD_POR_LISTA_2026_12, MARCAS_POR_LISTA } from "@/lib/ui/disponibilidad-2026-12";

const io = fs.readFileSync(path.join(__dirname, "..", "..", "lib/catalogo/catalogo-vivo-io.ts"), "utf8");
const bloque = (desde: string, hasta: string) => io.slice(io.indexOf(desde), io.indexOf(hasta, io.indexOf(desde)));

describe("qué marcas van por la lista general", () => {
  it("prendido: Tommy, Reebok y Joybees; Calvin por artículo", () => {
    expect(DISPONIBILIDAD_POR_LISTA_2026_12).toBe(true);
    expect([...MARCAS_POR_LISTA].sort()).toEqual(["joybees", "reebok", "tommy"]);
    expect(usaListaGeneral("tommy")).toBe(true);
    expect(usaListaGeneral("reebok")).toBe(true);
    expect(usaListaGeneral("joybees")).toBe(true);
    expect(usaListaGeneral("calvin")).toBe(false);
  });
});

describe("la barrida no escribe a medias ni toca otra cosa", () => {
  it("la lista se barre con `barrerPaginasArticulos` (lanza si no vio la última página)", () => {
    const lista = bloque("async function leerPorLista", "async function leerPorStock");
    expect(lista).toContain("barrerPaginasArticulos(");
    expect(lista).toContain("getArticulos(");
    expect(lista).not.toContain("getStock(");
  });
  it("la escritura sigue siendo solo `disponibilidad` (y el inventory UNICA de Reebok)", () => {
    const escribe = bloque("export async function refrescarDisponibilidad", "recordCronHeartbeat(marcaOk");
    expect(escribe).toContain(".update({ disponibilidad })");
    expect(escribe.match(/\.update\(/g)).toHaveLength(1);
    expect(escribe.match(/\.upsert\(/g)).toHaveLength(1);
  });
  it("sin existencia en la lista, Reebok vuelve a /stock si se apaga SOLO_DISPONIBILIDAD", () => {
    expect(bloque("export function usaListaGeneral", "type ProductoVivo")).toContain(
      'marca !== "reebok" || SOLO_DISPONIBILIDAD_2026_12',
    );
  });
});
