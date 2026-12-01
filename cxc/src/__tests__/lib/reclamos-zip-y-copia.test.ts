// Reclamos (1-dic-2026): el ZIP del reclamo y la copia fija al proveedor.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { nombreExcelDelZip, rutasDelZip, sinRepetir } from "@/lib/reclamos/zip-reclamo";
import { ccConCopiaFija, mensajePorDefecto, saludo } from "@/lib/reclamos/correo-proveedor";

describe("Saludo «Estimado» / «Estimados» (1-dic-2026)", () => {
  it("una persona: «Estimado»", () => {
    expect(saludo("Estela Rivera", "erivera@aswgr.com")).toBe("Estimado");
    expect(mensajePorDefecto(1, "Fashion Shoes", "Estela Rivera", "erivera@aswgr.com")).toMatch(/^Estimado Estela Rivera,/);
    expect(mensajePorDefecto(1, "X")).toMatch(/^Estimado equipo,/);
  });
  it("más de una persona: «Estimados»", () => {
    expect(mensajePorDefecto(2, "Fashion Wear", "Isaac Amar y Alexis Contreras", "iamar@aswgr.com, acontreras@aswgr.com")).toMatch(
      /^Estimados Isaac Amar y Alexis Contreras,/,
    );
    expect(saludo("Isaac Amar", "a@x.com, b@x.com")).toBe("Estimados");
    expect(saludo("Isaac Amar y Alexis Contreras", "a@x.com")).toBe("Estimados");
    // «y» dentro de una palabra no cuenta.
    expect(saludo("Yolanda Reyes", "a@x.com")).toBe("Estimado");
  });
});
import { nombreFactura } from "@/lib/reclamos/adjuntos-plan";
import { RECLAMOS_CC_FIJO_2026_12, RECLAMOS_ZIP_2026_12 } from "@/lib/ui/reclamos-2026-12";
import { rutaDelArchivo } from "@/app/reclamos/components/descargas";

const b = (s: string) => Buffer.from(s);

describe("ZIP del reclamo", () => {
  it("interruptor prendido", () => {
    expect(RECLAMOS_ZIP_2026_12).toBe(true);
    expect(rutaDelArchivo("Fashion Wear", "zip")).toBe("/api/reclamos/proveedor/Fashion%20Wear/descargar-zip");
    // Las otras dos no se movieron.
    expect(rutaDelArchivo("X", "excel")).toMatch(/export-zip$/);
    expect(rutaDelArchivo("X", "pdf")).toMatch(/export-pdf$/);
  });

  it("un reclamo: el Excel primero y todo suelto en la raíz", () => {
    const rutas = rutasDelZip([
      {
        nro: "FW-2026-0006",
        proveedor: "Tommy / PVH",
        excel: b("x"),
        sueltos: [
          { nombre: "FW-2026-0006-factura.pdf", contenido: b("f") },
          { nombre: "FW-2026-0006-foto-1.jpg", contenido: b("1") },
          { nombre: "FW-2026-0006-foto-1.jpg", contenido: b("2") },
        ],
      },
    ]).map((r) => r.ruta);
    expect(rutas).toEqual([
      "00 · Reclamo N.º FW-2026-0006 · Tommy - PVH.xlsx",
      "FW-2026-0006-factura.pdf",
      "FW-2026-0006-foto-1.jpg",
      "FW-2026-0006-foto-1 (2).jpg",
    ]);
    expect([...rutas].sort()[0]).toBe(rutas[0]);
    expect(rutas.every((r) => !r.includes("/"))).toBe(true);
  });

  it("varios: una carpeta por reclamo, sin subcarpetas", () => {
    const rutas = rutasDelZip([
      { nro: "A-1", proveedor: "Nike", excel: b("x"), sueltos: [{ nombre: "A-1-foto-1.jpg", contenido: b("1") }] },
      { nro: "A-2", proveedor: "", excel: b("y"), sueltos: [] },
    ]).map((r) => r.ruta);
    expect(rutas).toEqual([
      "Reclamo N.º A-1 · Nike/00 · Reclamo N.º A-1 · Nike.xlsx",
      "Reclamo N.º A-1 · Nike/A-1-foto-1.jpg",
      "Reclamo N.º A-2/00 · Reclamo N.º A-2.xlsx",
    ]);
    expect(rutas.every((r) => r.split("/").length <= 2)).toBe(true);
  });

  it("nombres", () => {
    expect(nombreExcelDelZip("R-9", null)).toBe("00 · Reclamo N.º R-9.xlsx");
    const u = new Set<string>();
    expect([sinRepetir("a", u), sinRepetir("A", u), sinRepetir("a", u)]).toEqual(["a", "A (2)", "a (3)"]);
    // La factura que es una FOTO no se llama «.pdf».
    expect(nombreFactura("R-9")).toBe("R-9-factura.pdf");
    expect(nombreFactura("R-9", "JPG")).toBe("R-9-factura.jpg");
  });
});

describe("Copia fija del correo al proveedor", () => {
  it("interruptor prendido y la ruta lo usa", () => {
    expect(RECLAMOS_CC_FIJO_2026_12).toBe(true);
    const ruta = fs.readFileSync(path.join(process.cwd(), "src/app/api/reclamos/proveedor/[empresa]/send-zip/route.ts"), "utf8");
    expect(ruta).toMatch(/ccConCopiaFija\(recipients, ccEscrito\)/);
  });

  it("suma daniel@ e info@ sin repetir", () => {
    expect(ccConCopiaFija(["prov@x.com"], [])).toEqual(["daniel@fashiongr.com", "info@fashiongr.com"]);
    expect(ccConCopiaFija(["prov@x.com"], ["ana@x.com", "INFO@fashiongr.com"])).toEqual([
      "ana@x.com",
      "INFO@fashiongr.com",
      "daniel@fashiongr.com",
    ]);
    expect(ccConCopiaFija(["Daniel@fashiongr.com"], [])).toEqual(["info@fashiongr.com"]);
  });
});
