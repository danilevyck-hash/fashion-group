// @vitest-environment node
//
// 🔴 CANDADO — EL ADMIN NO MARCA (29-nov-2026). Un admin atado a una ficha
// (Daniel, 52) sale «sin código»: sin botón de marcar y el POST lo rechaza.
// Quien marca de verdad sigue con su código.

import { describe, it, expect, vi } from "vitest";

let fila: { empleado_codigo: string | null; role: string } | null = null;
vi.mock("@/lib/supabase-server", () => {
  const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: fila, error: null }) };
  return { supabaseServer: { from: () => q } };
});

import { leerEmpleadoCodigo } from "@/lib/marcacion/acceso";
import { MARCACION_ADMIN_NO_MARCA } from "@/lib/ui/marcacion-admin-no-marca-2026-11";

describe("el admin no marca", () => {
  it("el interruptor está prendido", () => expect(MARCACION_ADMIN_NO_MARCA).toBe(true));

  it("admin con ficha → sin código", async () => {
    fila = { empleado_codigo: "52", role: "admin" };
    expect(await leerEmpleadoCodigo("u-daniel")).toBeNull();
  });

  it("quien marca conserva su código", async () => {
    fila = { empleado_codigo: "306", role: "marcacion" };
    expect(await leerEmpleadoCodigo("u-1")).toBe("306");
    fila = { empleado_codigo: " 7 ", role: "bodega" };
    expect(await leerEmpleadoCodigo("u-2")).toBe("7");
  });
});
