// Candado: «Enviar por WhatsApp» desde la hoja de cualquier cliente (PDF de Switch
// de la semana) y el resumen del lunes a info@ (una vez por semana).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ESTADO_CUENTA_EN_EL_CLIENTE_2026_11, diaCorto } from "@/lib/ui/estado-cuenta-en-el-cliente-2026-11";
import {
  ESTADO_CUENTA_RESUMEN_INFO_2026_11,
  asuntoResumen,
  esCorridaFinal,
  htmlResumen,
  type FilaResumen,
} from "@/lib/cxc/estado-cuenta-resumen-info";

const leer = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const cron = () => leer("src/app/api/cron/estado-cuenta-semanal/route.ts");

const fila = (o: Partial<FilaResumen>): FilaResumen => ({
  codigo: "D-1", nombre: "Cliente", empresas: ["vistana"], destinatario: null, estado: "enviado", saldo: 10, whatsappEn: null, detalle: null, ...o,
});

describe("WhatsApp desde la hoja del cliente", () => {
  it("publicado apagado", () => expect(ESTADO_CUENTA_EN_EL_CLIENTE_2026_11).toBe(false));
  it("«lun 30 nov» en hora de Panamá", () => {
    expect(diaCorto("2026-11-30")).toBe("lun 30 nov");
    expect(diaCorto("2026-12-01T03:00:00Z")).toBe("lun 30 nov");
  });
  it("comparte sin await de red en el toque y la lista aparte se esconde prendido", () => {
    const hoja = leer("src/app/cxc/components/HojaCobrar.tsx");
    const i = hoja.indexOf("function whatsappConPdf");
    expect(hoja.slice(i, hoja.indexOf("onClose();\n  }", i))).not.toMatch(/await /);
    expect(leer("src/app/cxc/page.tsx")).toMatch(/!ESTADO_CUENTA_EN_EL_CLIENTE_2026_11 && <EstadosPorWhatsApp/);
    expect(leer("src/app/cxc/components/PanelCxcCelular.tsx")).toMatch(/!ESTADO_CUENTA_EN_EL_CLIENTE_2026_11 && <EstadosPorWhatsApp/);
  });
  it("guardar el PDF del que salió por correo nunca frena el correo", () => {
    expect(cron()).toMatch(/if \(ESTADO_CUENTA_EN_EL_CLIENTE_2026_11\) \{\s*await guardarParaWhatsApp\(c, papeles, semana, fechaDelArchivo\(hoy\)\)\s*\.then[\s\S]{0,120}\.catch/);
  });
});

describe("resumen del lunes a info@", () => {
  it("publicado apagado", () => expect(ESTADO_CUENTA_RESUMEN_INFO_2026_11).toBe(false));
  it("sale con la lista final: el reintento siempre, antes solo si no queda nada", () => {
    expect(esCorridaFinal(11, 5, 2)).toBe(true);
    expect(esCorridaFinal(10, 0, 0)).toBe(true);
    expect(esCorridaFinal(10, 3, 0)).toBe(false);
    expect(esCorridaFinal(10, 0, 1)).toBe(false);
  });
  it("asunto con los tres números", () => {
    const f = [fila({}), fila({ estado: "sin_correo" }), fila({ estado: "error" })];
    expect(asuntoResumen("2026-11-30", f)).toBe("Estados de cuenta · semana del 30-nov · 1 enviados · 1 sin correo · 1 error");
  });
  it("el cuerpo escapa lo que escribieron personas y dice si los PDF no cupieron", () => {
    const h = htmlResumen("2026-11-30", [fila({ nombre: "<b>x</b>", destinatario: "a@b.com" })], { cantidad: 0, noCupieron: true });
    expect(h).not.toContain("<b>x</b>");
    expect(h).toContain("a@b.com");
    expect(h).toContain("no caben");
  });
  it("una vez por semana, sin tocar la fila (cliente, semana) ni la bitácora", () => {
    const s = cron();
    const i = s.indexOf("async function mandarResumenAInfo");
    const fn = s.slice(i, s.indexOf("\n}\n", i));
    expect(fn).toContain("`${CRON_NAME}/resumen/${semana}`");
    expect(fn).not.toMatch(/\.(insert|update|upsert)\(/);
    expect(fn).not.toContain("cxc_emails_enviados");
    // Solo la corrida completa, nunca una de `?codigos=` ni la prueba.
    expect(s).toMatch(/ESTADO_CUENTA_RESUMEN_INFO_2026_11 && !soloCodigos\?\.length && esCorridaFinal/);
  });
});
