/**
 * 🩸 1-dic-2026: #946 puso `bajo` como `screens: { bajo: { raw } }` y Tailwind,
 * con un `screens` que tiene objetos, APAGA EN SILENCIO todos los `max-sm:`,
 * `min-[…]:` y `max-[…]:` del sistema (30 usos). `bajo` va como variante
 * (`addVariant`) y gana a `sm:` por especificidad (`:root &`).
 */
import { describe, it, expect } from "vitest";
import postcss from "postcss";
import tailwind from "tailwindcss";
import config from "../../../tailwind.config";

async function css(clases: string): Promise<string> {
  const out = await postcss([
    tailwind({ ...config, content: [{ raw: `<div class="${clases}"></div>`, extension: "html" }] }),
  ]).process("@tailwind utilities;", { from: undefined });
  return out.css;
}

describe("tailwind: las variantes min-/max- siguen vivas", () => {
  it("max-sm:, min-[…]: y max-[…]: generan CSS", async () => {
    const c = await css("max-sm:hidden min-[1440px]:block max-[379px]:hidden");
    expect(c).toContain(".max-sm\\:hidden");
    expect(c).toContain(".min-\\[1440px\\]\\:block");
    expect(c).toContain(".max-\\[379px\\]\\:hidden");
  });

  it("bajo: sale en pantalla ancha y baja y le gana a sm:", async () => {
    const c = await css("sm:max-w-2xl bajo:max-w-5xl");
    expect(c).toMatch(/@media \(min-width: 1024px\) and \(max-height: 820px\)\s*\{\s*:root \.bajo\\:max-w-5xl/);
  });

  it("ningún `screens` con objetos en la configuración", () => {
    const screens = (config.theme?.extend as Record<string, unknown> | undefined)?.screens ?? config.theme?.screens;
    const conObjeto = Object.values((screens ?? {}) as Record<string, unknown>).some((v) => typeof v === "object");
    expect(conObjeto).toBe(false);
  });
});
