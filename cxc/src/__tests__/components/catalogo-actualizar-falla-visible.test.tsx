// ─────────────────────────────────────────────────────────────────────────────
// 🩸 3-dic-2026 (9:59 p. m., iPhone de Daniel): «Actualizar» del catálogo de
// Reebok falló con 401 «TOKEN INVALIDO» en la página 24 de la lista (otra
// sesión del mismo usuario entró a Active Shoes a mitad). Candados:
//   (1) si falla, la línea lo dice corto y el toque es «Reintentar»; nunca
//       gira para siempre (tope);
//   (2) la actualización al abrir: si la lista general se corta, cae a la
//       consulta por artículo sin escribir nada de la lista;
//   (3) el 401 a mitad sigue siendo «transitorio»: el cliente vuelve a entrar.
// ─────────────────────────────────────────────────────────────────────────────

import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, fireEvent, waitFor } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";

vi.mock("@/components/shared/syncNowClient", () => ({
  syncConEnganche: vi.fn(async () => ({ tipo: "error", mensaje: "/apiarticulos/lista → HTTP 401: TOKEN INVALIDO" })),
}));

import LineaDeFrescura, { TEXTO_FALLO } from "@/components/shared/LineaDeFrescura";
import CatalogoSyncNow, { conTope } from "@/components/shared/CatalogoSyncNow";

const SRC = path.join(__dirname, "..", "..");
const leer = (rel: string) => fs.readFileSync(path.join(SRC, rel), "utf8");

afterEach(cleanup);

describe("la línea de frescura dice la falla", () => {
  it("celular: «No se pudo actualizar · Reintentar», sin la hora vieja", () => {
    const r = render(<LineaDeFrescura actualizado="2026-12-04T02:27:00Z" forma="celular" onActualizar={() => {}} fallo />);
    expect(r.container.textContent).toContain(`${TEXTO_FALLO} · Reintentar`);
    expect(r.container.textContent).not.toContain("Actualizado");
  });
  it("computadora: el texto y el toque «Reintentar»", () => {
    const r = render(<LineaDeFrescura actualizado="2026-12-04T02:27:00Z" forma="computadora" onActualizar={() => {}} fallo />);
    expect(r.container.textContent).toContain(TEXTO_FALLO);
    expect(r.container.textContent).toContain("Reintentar");
  });
});

describe("Catálogo › Actualizar que falla", () => {
  it("deja de girar y dice la falla, sin el texto técnico de Switch", async () => {
    sessionStorage.setItem("cxc_role", "admin");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ lastSync: "2026-12-04T02:27:00Z" }), { status: 200 })));
    const r = render(<CatalogoSyncNow catalogo="reebok" forma="celular" />);
    const boton = await waitFor(() => r.getByRole("button"));
    fireEvent.click(boton);
    await waitFor(() => expect(r.container.textContent).toContain(`${TEXTO_FALLO} · Reintentar`));
    expect(r.container.textContent).not.toContain("TOKEN");
    expect(r.container.textContent).not.toContain("Actualizando");
    vi.unstubAllGlobals();
  });
  it("una espera sin respuesta termina en falla al tope", async () => {
    const r = await conTope(new Promise(() => {}), 10);
    expect(r).toMatchObject({ tipo: "error" });
  });
});

describe("la actualización al abrir y el cliente de Switch", () => {
  it("lista general cortada → consulta por artículo", () => {
    const io = leer("lib/catalogo/catalogo-vivo-io.ts");
    expect(io).toMatch(/leerPorLista\([^)]*\)\.catch\([\s\S]{0,300}leerPorStock\(/);
  });
  it("el 401 a mitad se reintenta con sesión nueva", () => {
    expect(leer("lib/switch-api/client.ts")).toContain("if (err.httpCode === 401 || err.httpCode === 403) return true;");
  });
});
