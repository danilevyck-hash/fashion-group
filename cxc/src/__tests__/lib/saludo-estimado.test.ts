// 🔴 CANDADO — «Estimado», nunca «Estimado/a», «Estimado(a)» ni «Estimada»
// en ningún texto del sistema (Daniel, 1-dic-2026). Barre `src/**` menos los tests.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const RAIZ = path.join(process.cwd(), "src");
const PROHIBIDO = /\bEstimad[oa]\s*[/(]|\bEstimada\b/;

function archivos(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "__tests__" ? [] : archivos(p);
    return /\.(tsx?|jsx?|html)$/.test(e.name) ? [p] : [];
  });
}

describe("saludo «Estimado»", () => {
  it("ningún «Estimado/a», «Estimado(a)» ni «Estimada» en src", () => {
    const malos = archivos(RAIZ).flatMap((f) =>
      fs
        .readFileSync(f, "utf8")
        .split("\n")
        .map((l, i) => (PROHIBIDO.test(l) ? `${path.relative(process.cwd(), f)}:${i + 1}` : null))
        .filter(Boolean),
    );
    expect(malos).toEqual([]);
  });

  it("el patrón sí atrapa las formas prohibidas", () => {
    for (const t of ["Estimado/a cliente", "Estimado(a) cliente", "Estimada Ana", "Estimado /a"]) expect(PROHIBIDO.test(t)).toBe(true);
    for (const t of ["Estimado cliente", "totalEstimado", "margenEstimado", "fobEstimado(cif)"]) expect(PROHIBIDO.test(t)).toBe(false);
  });
});
