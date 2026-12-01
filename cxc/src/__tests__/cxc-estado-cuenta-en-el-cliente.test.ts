// Candado: «Enviar por WhatsApp» desde la hoja de cualquier cliente (PDF de Switch
// de la semana) y el resumen del lunes a info@ (una vez por semana).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ESTADO_CUENTA_EN_EL_CLIENTE_2026_11, archivoVencido, diaCorto, semanasABorrar } from "@/lib/ui/estado-cuenta-en-el-cliente-2026-11";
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
  it("prendido (Daniel, 30-nov-2026)", () => expect(ESTADO_CUENTA_EN_EL_CLIENTE_2026_11).toBe(true));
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
  it("prendido (Daniel, 30-nov-2026)", () => expect(ESTADO_CUENTA_RESUMEN_INFO_2026_11).toBe(true));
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
  it("el cuerpo escapa lo que escribieron personas", () => {
    const h = htmlResumen("2026-11-30", [fila({ nombre: "<b>x</b>", destinatario: "a@b.com" })]);
    expect(h).not.toContain("<b>x</b>");
    expect(h).toContain("a@b.com");
  });
  it("una vez por semana, sin tocar la fila (cliente, semana) ni la bitácora", () => {
    const s = cron();
    const i = s.indexOf("async function mandarResumenAInfo");
    const fn = s.slice(i, s.indexOf("\n}\n", i));
    expect(fn).toContain("`${CRON_NAME}/resumen/${semana}`");
    expect(fn).not.toMatch(/\.(insert|update|upsert)\(/);
    expect(fn).not.toContain("cxc_emails_enviados");
    // SOLO la lista: sin PDF adjuntos (Daniel, 30-nov-2026).
    expect(fn).not.toMatch(/attachments|download\(/);
    // Solo la corrida completa, nunca una de `?codigos=` ni la prueba.
    expect(s).toMatch(/ESTADO_CUENTA_RESUMEN_INFO_2026_11 && !soloCodigos\?\.length && esCorridaFinal/);
  });
});

describe("los PDF se borran a los 7 días, nunca los de la semana vigente", () => {
  const lunes = new Date("2026-12-07T11:25:00Z"); // corrida del lunes siguiente
  it("borra la semana de hace 7 días y respeta la vigente, una posterior y nombres raros", () => {
    expect(semanasABorrar(["2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14", "x", "2026-12-07/../a"], "2026-12-07", lunes))
      .toEqual(["2026-11-23", "2026-11-30"]);
  });
  it("la vigente no se borra aunque el reloj diga que pasó mucho", () => {
    expect(semanasABorrar(["2026-11-30"], "2026-11-30", new Date("2027-06-01T00:00:00Z"))).toEqual([]);
  });
  it("una semana anterior con menos de 7 días no se toca", () => {
    expect(semanasABorrar(["2026-12-01"], "2026-12-07", new Date("2026-12-07T11:00:00Z"))).toEqual([]);
  });
  it("cada archivo, solo con MÁS de 7 días por su fecha de creación", () => {
    expect(archivoVencido("2026-11-30T10:53:00Z", lunes)).toBe(true);
    expect(archivoVencido("2026-12-07T10:53:00Z", lunes)).toBe(false);
    expect(archivoVencido(null, lunes)).toBe(false);
  });
  it("el cron borra DESPUÉS de guardar, solo en el bucket y solo si la vigente ya tiene sus PDF", () => {
    const s = cron();
    expect(s.indexOf("await borrarPdfsViejos(semana)")).toBeGreaterThan(s.indexOf("await guardarParaWhatsApp(c, papeles, semana, fechaDelArchivo(hoy))"));
    const i = s.indexOf("async function borrarPdfsViejos");
    const fn = s.slice(i, s.indexOf("\n}\n", i));
    expect(fn).toContain("storage.from(BUCKET_ESTADOS_CUENTA)");
    expect(fn).toMatch(/if \(!carpetas\.includes\(semanaVigente\)\) return 0;/);
    expect(fn).toContain("semanasABorrar(carpetas, semanaVigente, ahora)");
    expect(fn).toContain("archivoVencido(a.created_at, ahora)");
    expect(fn).not.toMatch(/\.from\(TABLA\)|\.delete\(|\.update\(/); // la fila de la base se queda
  });
  it("con el PDF ya borrado, la pantalla lo dice (410) en vez de fallar", () => {
    expect(leer("src/app/api/cxc/whatsapp/route.ts")).toContain("ya no está guardado (se guardan 7 días)");
    expect(leer("src/app/cxc/components/HojaCobrar.tsx")).toMatch(/semanalNoEsta \?/);
  });
});
