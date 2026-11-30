// Candado `filtro-fashion-group` (29-nov-2026): «Fashion Group» en el selector
// de Asistencia y el filtro de empresa en Marcaciones del día.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  EMPRESAS_DEL_GRUPO, GRUPO, empresaCoincide, etiquetaDeFiltro, filtrarPorEmpresa, nombreArchivoPorEmpresa, opcionesDeEmpresa,
} from "@/lib/asistencia/empresa-para-todo";
import { FILTRO_FASHION_GROUP_2026_11 } from "@/lib/ui/filtro-fashion-group-2026-11";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("Fashion Group en el filtro de empresa", () => {
  it("prendido; el grupo son Vistana y Fashion Wear (sin Boston ni Multifashion)", () => {
    expect(FILTRO_FASHION_GROUP_2026_11).toBe(true);
    expect([...EMPRESAS_DEL_GRUPO].sort()).toEqual(["fashion_wear", "vistana"]);
  });

  it("solo se ofrece cuando dice algo distinto de «Todas» y de una sola", () => {
    expect(opcionesDeEmpresa("admin").map((o) => o.clave)).toContain(GRUPO);
    expect(opcionesDeEmpresa("gerente_boston").map((o) => o.clave)).not.toContain(GRUPO);
    expect(opcionesDeEmpresa("bodega", ["fashion_wear", "vistana"]).map((o) => o.clave)).not.toContain(GRUPO);
    expect(opcionesDeEmpresa("contabilidad", ["vistana", "confecciones_boston"]).map((o) => o.clave)).not.toContain(GRUPO);
  });

  it("filtra por las del grupo; sin ficha no entra", () => {
    const l = [{ empresa: "vistana" }, { empresa: "fashion_wear" }, { empresa: "confecciones_boston" }, { empresa: "american_classic" }, { empresa: null }];
    expect(filtrarPorEmpresa(l, GRUPO).map((x) => x.empresa)).toEqual(["vistana", "fashion_wear"]);
    expect(empresaCoincide("vistana", "vistana")).toBe(true);
    expect(empresaCoincide("vistana", null)).toBe(true);
    expect(etiquetaDeFiltro(GRUPO)).toBe("Fashion Group");
    expect(nombreArchivoPorEmpresa("Asistencia", GRUPO, "2026-11-16", "2026-11-30", "xlsx")).toBe("Asistencia-Fashion-Group-2026-11-16_2026-11-30.xlsx");
  });

  it("lo que pide UNA empresa no recibe «Fashion Group»", () => {
    // Planilla: como «Todas», el tablero de cierre (solo las líneas del grupo).
    expect(src("src/app/asistencia/PlanillaTab.tsx")).toMatch(/esTodas\(empresa\) \|\| esGrupo\(empresa\)/);
    expect(src("src/app/asistencia/PlanillaTab.tsx")).toMatch(/soloDelGrupo=\{esGrupo\(empresa\)\}/);
    // Portada: «¿quincena cerrada?» solo con UNA empresa.
    expect(src("src/app/asistencia/PortadaCelular.tsx")).toMatch(/if \(emp && !esGrupo\(emp\)\)/);
    // Aprobar con el grupo elegido: el servidor rechaza a quien no es del grupo.
    expect(src("src/app/api/asistencia/aprobaciones/route.ts")).toMatch(/!empresaCoincide\(empresaDe\.get\(d\.codigo\), empresaFiltro\)/);
    // La planilla (lectura de Aprobaciones) acota al grupo.
    expect(src("src/app/api/asistencia/planilla/route.ts")).toMatch(/esGrupo\(empresaRaw\)/);
  });

  it("Marcaciones del día: el MISMO ChipSelector y la empresa de la ficha", () => {
    const c = src("src/app/marcacion/MarcacionesDelDia.tsx");
    expect(c).toMatch(/<ChipSelector rotulo="Empresa"/);
    expect(c).toMatch(/filtrarPorEmpresa\(filas, empresa\)/);
    expect(src("src/app/api/marcacion/dia/route.ts")).toMatch(/empresa: empresaDe\.get\(codigo\) \?\? null/);
  });
});
