// Candado: Marketing por EMPRESA (1-dic-2026, Daniel). Los códigos no cambian;
// cambia el nombre visible y nace Fashion Shoes (FS) con la regla de Fashion Wear.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase-server", () => ({ supabaseServer: {} }));
import { MKT_POR_EMPRESA_2026_12, aCobrarConProveedor, fraseCortaDelCobroImpulsadora } from "@/lib/ui/marketing-2026-12";
import { CODIGOS_DE_MARCA, clavesDeSello, nombreDeBloque } from "@/lib/marketing/bloques";
import { COBRA_SIN_ITBMS } from "@/lib/marketing/cobro-sin-itbms";
import { codigoDeNombreDeMarca, encabezadosC2 } from "@/lib/marketing/zip-marca";
import { bloqueDeSlug } from "@/lib/marketing/slugs";

describe("Marketing por empresa", () => {
  it("el interruptor está prendido", () => {
    expect(MKT_POR_EMPRESA_2026_12).toBe(true);
  });

  it("Fashion Shoes existe, sin sello viejo (no hereda el 'pvh' de mid 2026)", () => {
    expect(CODIGOS_DE_MARCA).toContain("FS");
    expect(clavesDeSello("FS")).toEqual(["FS"]);
    expect(nombreDeBloque("FS")).toBe("Fashion Shoes");
  });

  it("Fashion Shoes cobra igual que Fashion Wear y Vistana: 50 % sin ITBMS", () => {
    expect(COBRA_SIN_ITBMS).toEqual({ TH: 50, FS: 50, CK: 50 });
  });

  it("el Excel no dice «Fashion Wear · Fashion Wear»: la empresa que paga · «A cobrar» (2-dic-2026)", () => {
    expect(encabezadosC2("Fashion Wear", "Fashion Wear")).toEqual({
      columnaEmpresa: "Fashion Wear",
      etiquetaMonto: "A cobrar",
    });
    expect(encabezadosC2("Active Wear", "Active Wear").etiquetaMonto).toBe("A cobrar");
    expect(encabezadosC2("Active Shoes", "Active Shoes").columnaEmpresa).toBe("Active Shoes");
    expect(encabezadosC2("Vistana", "Vistana").columnaEmpresa).not.toBe("No recuperable");
    // Una unidad con nombre distinto a su empresa conserva el formato C2.
    expect(encabezadosC2("Active Wear", "Otra")).toEqual({ columnaEmpresa: "Active Wear", etiquetaMonto: "Otra" });
  });

  it("«A cobrar» dice el proveedor de Switch al que se cobra (2-dic-2026)", () => {
    expect(encabezadosC2("Active Shoes", "Active Shoes", "active_shoes")).toEqual({
      columnaEmpresa: "Active Shoes",
      etiquetaMonto: "Latin Fitness Group",
    });
    expect(aCobrarConProveedor("fashion_wear")).toBe("American Fashion Wear, SA");
    expect(aCobrarConProveedor("fashion_shoes")).toBe("American Fashion Wear, SA");
    expect(aCobrarConProveedor("vistana")).toBe("American Designer Fashion");
    expect(aCobrarConProveedor("active_wear")).toBe("American Unique Brands SA");
    expect(aCobrarConProveedor("joystep")).toBe("JCBBRANDS");
    // Falla abierto: sin entrada, «A cobrar».
    expect(aCobrarConProveedor("otra")).toBe("A cobrar");
    expect(aCobrarConProveedor(undefined)).toBe("A cobrar");
    expect(encabezadosC2("Vistana", "Vistana").etiquetaMonto).toBe("A cobrar");
  });

  it("los nombres viejos se siguen reconociendo (líneas congeladas y links guardados)", () => {
    expect(codigoDeNombreDeMarca("Tommy Hilfiger", [])).toBe("TH");
    expect(codigoDeNombreDeMarca("Reebok", [])).toBe("RBK");
    expect(codigoDeNombreDeMarca("Karl Lagerfeld", [])).toBe("KL");
    expect(nombreDeBloque("KL")).toBe("Active Wear");
    expect(codigoDeNombreDeMarca("Fashion Shoes", [])).toBe("FS");
    expect(bloqueDeSlug("tommy-hilfiger")).toBe("TH");
    expect(bloqueDeSlug("calvin-klein")).toBe("CK");
    expect(bloqueDeSlug("fashion-wear")).toBe("TH");
  });

  it("la impulsadora dice Active Shoes, no Reebok", () => {
    expect(fraseCortaDelCobroImpulsadora()).toContain("Active Shoes, al 50 %");
  });
});
