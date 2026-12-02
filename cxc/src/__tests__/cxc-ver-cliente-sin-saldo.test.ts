// Candado `cxc-ver-cliente-sin-saldo` (2-dic-2026, Daniel: «aprobado»).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { coincideCodigo, filasVerCliente, puedeVerClienteSinSaldo } from "@/lib/cxc/ver-cliente-sin-saldo";
import { CXC_VER_CLIENTE_SIN_SALDO_2026_12 } from "@/lib/ui/cxc-ver-cliente-2026-12";

describe("CxC › buscar por código", () => {
  it("prendido", () => expect(CXC_VER_CLIENTE_SIN_SALDO_2026_12).toBe(true));
  it("«D-45», «d45», «D 45» encuentran D-45", () => {
    for (const q of ["D-45", "d45", "D 45"]) expect(coincideCodigo(q, ["D-45"])).toBe(true);
  });
  it("sin número no busca por código; apagado tampoco", () => {
    expect(coincideCodigo("d", ["D-45"])).toBe(false);
    expect(coincideCodigo("karen", ["D-45"])).toBe(false);
    expect(coincideCodigo("D-45", ["D-45"], false)).toBe(false);
    expect(coincideCodigo("D-46", ["D-45"])).toBe(false);
  });
});

describe("CxC › «Ver cliente ›»", () => {
  it("solo admin y secretaria, nunca Boston", () => {
    expect(puedeVerClienteSinSaldo("admin", "grupo")).toBe(true);
    expect(puedeVerClienteSinSaldo("secretaria", "grupo")).toBe(true);
    expect(puedeVerClienteSinSaldo("vendedor", "grupo")).toBe(false);
    expect(puedeVerClienteSinSaldo("gerente_boston", "grupo")).toBe(false);
    expect(puedeVerClienteSinSaldo("admin", "boston")).toBe(false);
    expect(puedeVerClienteSinSaldo("admin", "grupo", false)).toBe(false);
  });
  it("«Sin saldo» sale de la cartera de Switch; ausentes y sin código, fuera", () => {
    const filas = filasVerCliente(
      [
        { codigo: "D-45", nombre: "Distribuidora Karen Viva Panama", ausente_desde: null },
        { codigo: "D-25", nombre: "City Mall Paso Canoa", ausente_desde: null },
        { codigo: "D-9", nombre: "Ausente", ausente_desde: "2026-09-04" },
        { codigo: null, nombre: "Sin código", ausente_desde: null },
      ],
      new Set(["D-25"]),
    );
    expect(filas).toEqual([
      { codigo: "D-45", nombre: "Distribuidora Karen Viva Panama", sinSaldo: true },
      { codigo: "D-25", nombre: "City Mall Paso Canoa", sinSaldo: false },
    ]);
  });
  it("la pantalla lo monta en computadora y celular, y busca por código", () => {
    const page = readFileSync(join(__dirname, "../app/cxc/page.tsx"), "utf8");
    expect(page).toMatch(/coincideCodigo\(search/);
    expect(page).toMatch(/forma="celular"/);
    expect(page).toMatch(/forma="computadora"/);
    expect(page).toMatch(/puedeVerClienteSinSaldo\(userRole, esCarteraBoston/);
    const comp = readFileSync(join(__dirname, "../app/cxc/components/VerClienteSinSaldo.tsx"), "utf8");
    expect(comp).toMatch(/\/api\/clientes\?q=/);
    expect(comp).toContain("href={`/clientes/${encodeURIComponent(f.codigo)}`}");
    expect(comp).toMatch(/Ver cliente ›/);
  });
});
