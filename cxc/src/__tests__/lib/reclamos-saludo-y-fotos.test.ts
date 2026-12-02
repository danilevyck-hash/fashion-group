// 🔴 CANDADO (2-dic-2026) — el correo al proveedor sale con el saludo de
// `reclamo_contactos` aunque el navegador mande el texto viejo, y solo habla de
// «evidencia fotográfica» si viaja una foto. Postmortem reclamos › «2-dic-2026».
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { mensajeAlEnviar, mensajePorDefecto, ccConCopiaFija } from "@/lib/reclamos/correo-proveedor";
import { RECLAMOS_SALUDO_Y_FOTOS_2026_12 } from "@/lib/ui/reclamos-2026-12";

const VIEJO = `Estimado${"/a"} Isaac Amar,\n\nAdjuntamos 6 reclamos pendientes de Vistana International con su evidencia fotográfica y el detalle en Excel. Quedamos en espera de la nota de crédito correspondiente.`;
const ISAAC_Y_ALEXIS = "Isaac Amar y Alexis Contreras";

describe("mensajeAlEnviar", () => {
  it("interruptor prendido", () => expect(RECLAMOS_SALUDO_Y_FOTOS_2026_12).toBe(true));

  it("rehace el saludo viejo con el contacto (caso Vistana 1-dic-2026)", () => {
    const m = mensajeAlEnviar(VIEJO, { contactoNombre: ISAAC_Y_ALEXIS, para: ["acontreras@aswgr.com"], reclamos: ["VI-1"], conFoto: new Set() });
    expect(m.startsWith("Estimados Isaac Amar y Alexis Contreras,\n")).toBe(true);
    expect(m).not.toMatch(/\//);
  });

  it("una persona = «Estimado»", () => {
    const m = mensajeAlEnviar(VIEJO, { contactoNombre: "Ester Serrato", para: ["eserrato@x.com"], reclamos: ["AS-1"], conFoto: new Set(["AS-1"]) });
    expect(m.split("\n")[0]).toBe("Estimado Ester Serrato,");
  });

  it("sin fotos: no promete evidencia fotográfica", () => {
    const m = mensajeAlEnviar(VIEJO, { contactoNombre: ISAAC_Y_ALEXIS, para: [], reclamos: ["VI-1", "VI-2"], conFoto: new Set() });
    expect(m).not.toContain("fotográfica");
    expect(m).toContain("con el detalle en Excel");
    expect(m).not.toContain("Sin fotos");
  });

  it("algunos sin foto: los nombra; un solo reclamo con foto: nada extra", () => {
    const base = mensajePorDefecto(3, "Fashion Wear", ISAAC_Y_ALEXIS);
    const m = mensajeAlEnviar(base, { contactoNombre: ISAAC_Y_ALEXIS, para: [], reclamos: ["FW-1", "FW-2", "FW-3"], conFoto: new Set(["FW-2"]) });
    expect(m).toContain("evidencia fotográfica");
    expect(m.endsWith("Sin fotos: FW-1, FW-3.")).toBe(true);
    const uno = mensajeAlEnviar(mensajePorDefecto(1, "Fashion Wear", "Isaac"), { contactoNombre: "Isaac", para: [], reclamos: ["FW-9"], conFoto: new Set(["FW-9"]) });
    expect(uno).toBe(mensajePorDefecto(1, "Fashion Wear", "Isaac"));
  });

  it("un texto sin saludo no se toca", () => {
    expect(mensajeAlEnviar("Hola,\n\nVer adjunto.", { para: [], reclamos: ["X"], conFoto: new Set(["X"]) })).toBe("Hola,\n\nVer adjunto.");
  });

  it("info@ y daniel@ siempre en CC", () => {
    expect(ccConCopiaFija(["acontreras@aswgr.com"], [])).toEqual(["daniel@fashiongr.com", "info@fashiongr.com"]);
  });
});

describe("todo camino pasa por la misma función", () => {
  const src = (p: string) => fs.readFileSync(path.join(process.cwd(), "src", p), "utf8");
  it("send-zip (la única ruta que le escribe al proveedor) usa mensajeAlEnviar", () => {
    expect(src("app/api/reclamos/proveedor/[empresa]/send-zip/route.ts")).toMatch(/mensajeAlEnviar\(message/);
  });
  it("las pantallas arman el texto con mensajePorDefecto y nadie escribe el saludo a mano", () => {
    for (const p of ["app/reclamos/components/EnviarProveedorModal.tsx", "app/reclamos/components/celular/HojasReclamosCelular.tsx"]) {
      const s = src(p);
      expect(s).toContain("mensajePorDefecto(");
      expect(s).not.toMatch(/`Estimad/);
    }
  });
});
