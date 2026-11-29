// @vitest-environment node
//
// 🔴 CANDADO (29-nov-2026):
//   1. «Marcaciones del día» en Marcación: solo admin (403 al resto, en el
//      SERVIDOR), todas las marcas del día con su origen y la ficha manda el nombre.
//   2. La ubicación: solo un permiso negado de verdad (código 1) dice «permiso»;
//      un GPS lento reintenta sin GPS fino y avisa otra cosa; dos pedidos a la
//      vez comparten uno.

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("1 · Marcaciones del día, solo admin", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => {
    vi.doUnmock("@/lib/marcacion/acceso");
    vi.doUnmock("@/lib/asistencia/quien-marco-server");
    vi.doUnmock("@/lib/supabase-server");
  });

  async function llamar(role: string) {
    const leer = vi.fn(async () => [
      { empleado_codigo: "306", empleado_nombre: "OTRA", ocurrio_en: "2026-11-27T13:58:00.000Z", dispositivo: "reloj acs" },
      { empleado_codigo: "12", empleado_nombre: "ANA", ocurrio_en: "2026-11-27T13:01:00.000Z", dispositivo: "telefono" },
      { empleado_codigo: "5", empleado_nombre: null, ocurrio_en: "2026-11-27T14:00:00.000Z" },
    ]);
    vi.doMock("@/lib/marcacion/acceso", () => ({ requireMarcacion: () => ({ role, userId: "u", userName: "x" }) }));
    vi.doMock("@/lib/asistencia/quien-marco-server", () => ({ leerMarcasEfectivas: leer }));
    vi.doMock("@/lib/supabase-server", () => ({
      supabaseServer: {
        from: () => ({ select: async () => ({ data: [{ empleado_codigo: "306", nombre: "Yeisibeth" }] }) }),
      },
    }));
    const { GET } = await import("@/app/api/marcacion/dia/route");
    const { NextRequest } = await import("next/server");
    const res = await GET(new NextRequest("http://x/api/marcacion/dia?dia=2026-11-27"));
    return { res, leer };
  }

  it("un colaborador recibe 403 y no se lee nada", async () => {
    for (const role of ["marcacion", "bodega", "secretaria"]) {
      vi.resetModules();
      const { res, leer } = await llamar(role);
      expect(res.status).toBe(403);
      expect(leer).not.toHaveBeenCalled();
    }
  });

  it("admin: todas las marcas del día, en orden, con origen y el nombre de la ficha", async () => {
    const { res, leer } = await llamar("admin");
    expect(res.status).toBe(200);
    expect(leer).toHaveBeenCalledWith("2026-11-27", "2026-11-27");
    const j = await res.json();
    expect(j.filas.map((f: { nombre: string; origen: string }) => [f.nombre, f.origen])).toEqual([
      ["ANA", "Teléfono"],
      ["Yeisibeth", "Reloj Multifashion"],
      ["5", "Corrección"],
    ]);
  });

  it("los orígenes", async () => {
    const { origenDeLaMarca, MARCACION_TODOS_DEL_DIA } = await import("@/lib/ui/marcacion-todos-del-dia-2026-11");
    expect(MARCACION_TODOS_DEL_DIA).toBe(true);
    expect(origenDeLaMarca("reloj cboston")).toBe("Reloj Boston");
    expect(origenDeLaMarca("reloj acs")).toBe("Reloj Multifashion");
    expect(origenDeLaMarca("telefono")).toBe("Teléfono");
  });
});

describe("2 · la ubicación", () => {
  let respuestas: Array<{ code: number } | "ok">;
  let opciones: PositionOptions[];

  beforeEach(() => {
    vi.resetModules();
    opciones = [];
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        geolocation: {
          getCurrentPosition: (ok: (p: unknown) => void, err: (e: unknown) => void, o: PositionOptions) => {
            opciones.push(o);
            const r = respuestas.shift();
            setTimeout(() => (r === "ok" ? ok({ coords: { latitude: 1, longitude: 2, accuracy: 5 } }) : err(r)), 0);
          },
        },
      },
    });
  });

  it("negado (código 1): dice permiso y no reintenta", async () => {
    respuestas = [{ code: 1 }];
    const { pedirUbicacionDelTelefono } = await import("@/lib/marcacion/ubicacion");
    const { AVISO_UBICACION_NEGADA } = await import("@/lib/marcacion/un-toque");
    const r = await pedirUbicacionDelTelefono();
    expect(r).toEqual({ ok: false, permisoNegado: true, aviso: AVISO_UBICACION_NEGADA });
    expect(opciones).toHaveLength(1);
  });

  it("🩸 tiempo agotado con permiso dado: reintenta sin GPS fino y nunca dice «permiso»", async () => {
    respuestas = [{ code: 3 }, "ok"];
    const { pedirUbicacionDelTelefono } = await import("@/lib/marcacion/ubicacion");
    const r = await pedirUbicacionDelTelefono();
    expect(r.ok).toBe(true);
    expect(opciones.map((o) => o.enableHighAccuracy)).toEqual([true, false]);

    respuestas = [{ code: 2 }, { code: 3 }];
    const r2 = await pedirUbicacionDelTelefono();
    expect(r2.ok).toBe(false);
    if (!r2.ok) {
      expect(r2.permisoNegado).toBe(false);
      expect(r2.aviso).not.toMatch(/permiso/i);
    }
  });

  it("dos pedidos a la vez son UNO", async () => {
    respuestas = ["ok"];
    const { pedirUbicacionDelTelefono } = await import("@/lib/marcacion/ubicacion");
    const [a, b] = await Promise.all([pedirUbicacionDelTelefono(), pedirUbicacionDelTelefono()]);
    expect(a).toBe(b);
    expect(opciones).toHaveLength(1);
  });
});
