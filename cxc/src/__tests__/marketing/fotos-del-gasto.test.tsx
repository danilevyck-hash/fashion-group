/**
 * 🔴 CANDADO — LAS FOTOS DEL GASTO (1-dic-2026, `MKT_FOTOS_DEL_GASTO_2026_12`).
 * Daniel: «Cada factura o gasto debe de tener foto; impulsadora no».
 *
 *   · «＋ Gasto» (factura) y «Editar factura» llevan el campo «Fotos».
 *   · Las fotos quedan COLGADAS DE SU FACTURA (`foto_instalacion`): Editar las
 *     vuelve a mostrar y el ZIP las lleva en la carpeta del gasto. 🩸 Angela,
 *     factura 0000008065: quedaron como foto de «General» sin factura ni
 *     período, Editar no las mostraba y no salían en el ZIP.
 *   · El pago de impulsadora NO lleva fotos.
 *   · Factura de proveedor NUEVA sin foto no se guarda (`MKT_FOTOS_OBLIGATORIAS_2026_12`).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/components/ToastSystem";
import type { MkMarca } from "@/lib/marketing/types";

const sw = vi.hoisted(() => ({ obligatorias: true }));
vi.mock("@/lib/ui/marketing-2026-12", async (original) => ({
  ...(await original<typeof import("@/lib/ui/marketing-2026-12")>()),
  get MKT_FOTOS_OBLIGATORIAS_2026_12() {
    return sw.obligatorias;
  },
}));
vi.mock("@/lib/marketing/solo-cobrable-2026-10", async (original) => ({
  ...(await original<typeof import("@/lib/marketing/solo-cobrable-2026-10")>()),
  MKT_SOLO_COBRABLE_2026_10: true,
}));
vi.mock("@/app/reclamos/components/fotoUpload", async (original) => ({
  ...(await original<typeof import("@/app/reclamos/components/fotoUpload")>()),
  validateFotoFile: () => null,
  compressImage: async (f: File) => f,
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/marketing",
  useSearchParams: () => new URLSearchParams(""),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
}));

const { default: RegistrarGastoModal } = await import("@/app/marketing/components/RegistrarGastoModal");
const { default: FichaTiendaAcciones } = await import("@/app/marketing/tienda/[codigo]/FichaTiendaAcciones");
const { SoloCobrableContexto } = await import("@/lib/marketing/solo-cobrable-contexto");

const CALVIN = { id: "m-ck", codigo: "CK", nombre: "Calvin Klein", activo: true } as MkMarca;
const IA = {
  numero_factura: "0000062700",
  fecha_factura: "2026-10-03",
  proveedor: "Impresora Comercial",
  concepto: "Caja de luz",
  subtotal: 100,
  itbms_pct: 7 as const,
};

interface Llamada {
  url: string;
  metodo: string;
  cuerpo: Record<string, unknown> | null;
}
let llamadas: Llamada[] = [];
let facturaEnEdicion: Record<string, unknown> = {};

beforeEach(() => {
  llamadas = [];
  sw.obligatorias = true; // como está en producción desde el 1-dic-2026
  const mem = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  });
  facturaEnEdicion = {
    id: "f-9",
    numero_factura: "123",
    fecha_factura: "2026-11-20",
    proveedor: "X",
    concepto: "Y",
    subtotal: 10,
    itbms_pct: 7,
    tienda_codigo: "D-170",
    adjuntos: [],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = String(input);
      const metodo = (init?.method ?? "GET").toUpperCase();
      const cuerpo = typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : null;
      llamadas.push({ url, metodo, cuerpo });
      const json = (b: unknown) => ({ ok: true, status: 200, json: async () => b });
      if (url.includes("check-duplicate")) return json({ existe: false, facturas: [] });
      if (url.includes("/upload-url")) return json({ uploadUrl: "https://storage.local/x", path: "tienda/D-170/1_x.jpg" });
      if (url.includes("/api/marketing/adjuntos")) return json({ id: "adj-1" });
      if (url.includes("/api/marketing/ia/leer-factura")) return json(IA);
      if (url.includes("/api/marketing/facturas/proveedores")) return json({ proveedores: [] });
      if (/\/api\/marketing\/facturas\/f-9\/marcas/.test(url)) return json([{ marca: CALVIN, porcentaje: 100 }]);
      if (/\/api\/marketing\/facturas\/f-9/.test(url)) return json(facturaEnEdicion);
      if (url.includes("/api/marketing/facturas")) return json({ id: "f-1" });
      return json({});
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const registrosDeFoto = () =>
  llamadas.filter((l) => l.metodo === "POST" && l.url.endsWith("/api/marketing/adjuntos") && l.cuerpo?.tipo === "foto_instalacion");

const foto = (n: string) => new File([new Uint8Array(9000)], n, { type: "image/jpeg" });

function abrirRegistro() {
  render(
    <ToastProvider>
      <RegistrarGastoModal
        marcas={[CALVIN]}
        marcaInicial={CALVIN}
        tiendaCodigo="D-170"
        tiendaNombre="Nova Lux, S.A."
        onClose={() => {}}
        onSaved={() => {}}
      />
    </ToastProvider>,
  );
  fireEvent.click(screen.getByText("Factura de un proveedor"));
}

describe("las fotos del gasto · «＋ Gasto»", () => {
  it("la factura tiene el campo «Fotos» (varias, solo imágenes, sin forzar la cámara)", () => {
    abrirRegistro();
    expect(screen.getByTestId("fotos-del-gasto")).toBeTruthy();
    const input = screen.getByTestId("fotos-del-gasto-input") as HTMLInputElement;
    expect(input.multiple).toBe(true);
    expect(input.accept).toBe("image/*");
    expect(input.hasAttribute("capture")).toBe(false);
    // El comprobante sigue ahí, aparte.
    expect(screen.getByTestId("adjuntar-cargo")).toBeTruthy();
  });

  it("al guardar, las fotos van a la tienda del gasto con el id de su factura", async () => {
    abrirRegistro();
    const pdf = new File(["%PDF"], "factura.pdf", { type: "application/pdf" });
    fireEvent.change(document.querySelector<HTMLInputElement>('[data-testid="registro-del-cargo"] > input[type="file"]')!, {
      target: { files: [pdf] },
    });
    await waitFor(() => expect((document.getElementById("factura-numero") as HTMLInputElement).value).toBe("0000062700"));
    fireEvent.change(screen.getByTestId("fotos-del-gasto-input"), { target: { files: [foto("a.jpg"), foto("b.jpg")] } });
    expect(screen.getByText("a.jpg")).toBeTruthy();
    expect(screen.getByText("b.jpg")).toBeTruthy();
    fireEvent.click(screen.getByText("Guardar factura"));
    await waitFor(() => expect(registrosDeFoto()).toHaveLength(2));
    expect(registrosDeFoto()[0].cuerpo).toMatchObject({ facturaId: "f-1", tipo: "foto_instalacion", url: "tienda/D-170/1_x.jpg" });
    // Nada por la puerta de fotos de la TIENDA (sin factura): ahí se perdían.
    expect(llamadas.some((l) => l.url.includes("/tienda/"))).toBe(false);
    // La factura viajó CON sus fotos (ya en el cajón), para que el servidor pueda exigirlas.
    const post = llamadas.find((l) => l.metodo === "POST" && l.url.endsWith("/api/marketing/facturas"))!;
    expect(post.cuerpo?.fotos).toEqual(["tienda/D-170/1_x.jpg", "tienda/D-170/1_x.jpg"]);
    // Las fotos subieron ANTES de crear la factura.
    expect(llamadas.findIndex((l) => l.url.includes("/upload-url"))).toBeLessThan(llamadas.indexOf(post));
  });

  it("la foto es obligatoria desde el 1-dic-2026: sin foto, «Falta: la foto» y no se crea nada", async () => {
    const real = await vi.importActual<typeof import("@/lib/ui/marketing-2026-12")>("@/lib/ui/marketing-2026-12");
    expect(real.MKT_FOTOS_OBLIGATORIAS_2026_12).toBe(true);
    abrirRegistro();
    fireEvent.click(screen.getByText("Guardar factura"));
    expect(screen.getByTestId("falta-para-guardar").textContent).toContain("la foto");
    expect(llamadas.some((l) => l.metodo === "POST" && l.url.endsWith("/api/marketing/facturas"))).toBe(false);
  });

  it("con el interruptor apagado, la foto vuelve a ser opcional", () => {
    sw.obligatorias = false;
    abrirRegistro();
    fireEvent.click(screen.getByText("Guardar factura"));
    expect(screen.getByTestId("falta-para-guardar").textContent).not.toContain("la foto");
  });
});

function abrirEdicion() {
  render(
    <ToastProvider>
      <SoloCobrableContexto.Provider value>
        <FichaTiendaAcciones
          accion={{ tipo: "editar", fila: { id: "f-9", tipo: "factura", numero: "123" } as never }}
          marcas={[CALVIN]}
          tiendaNombre="Nova Lux"
          onCerrar={() => {}}
          onCambio={() => {}}
        />
      </SoloCobrableContexto.Provider>
    </ToastProvider>,
  );
}

describe("las fotos del gasto · «Editar factura»", () => {
  it("la ficha de edición tiene «Fotos» y las sube a la tienda de la factura", async () => {
    abrirEdicion();
    await waitFor(() => expect(screen.getByTestId("fotos-del-gasto")).toBeTruthy());
    fireEvent.change(screen.getByTestId("fotos-del-gasto-input"), { target: { files: [foto("vitrina.jpg")] } });
    fireEvent.click(screen.getByText("Guardar factura"));
    await waitFor(() => expect(registrosDeFoto()).toHaveLength(1));
    expect(registrosDeFoto()[0].cuerpo).toMatchObject({ facturaId: "f-9", tipo: "foto_instalacion" });
  });

  it("editar una factura vieja SIN fotos se guarda igual (la foto no es obligatoria al editar)", async () => {
    abrirEdicion();
    await waitFor(() => expect(screen.getByTestId("fotos-del-gasto")).toBeTruthy());
    fireEvent.click(screen.getByText("Guardar factura"));
    await waitFor(() => expect(llamadas.some((l) => l.metodo === "PATCH" && l.url.includes("/facturas/f-9"))).toBe(true));
    expect(registrosDeFoto()).toHaveLength(0);
  });

  it("🩸 Editar MUESTRA las fotos que ya tiene la factura; tocar abre, «Quitar» espera 5 s con «Deshacer»", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    facturaEnEdicion = {
      ...facturaEnEdicion,
      adjuntos: [
        { id: "a-pdf", tipo: "pdf_factura", url: "https://s/f.pdf", nombre_original: "f.pdf" },
        { id: "a-1", tipo: "foto_instalacion", url: "https://s/habaldor.jpg", nombre_original: "habaldor.jpeg" },
      ],
    };
    abrirEdicion();
    const img = await screen.findByAltText("habaldor.jpeg");
    expect(screen.getByTestId("fotos-guardadas").querySelectorAll("img")).toHaveLength(1); // el PDF no es foto
    fireEvent.click(img.closest("button")!);
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(screen.getByRole("dialog"));
    // Quitar y deshacer: no se borra nada.
    fireEvent.click(screen.getByText("Quitar"));
    expect(screen.queryByAltText("habaldor.jpeg")).toBeNull();
    fireEvent.click(screen.getByText("Deshacer"));
    expect(screen.getByAltText("habaldor.jpeg")).toBeTruthy();
    await vi.advanceTimersByTimeAsync(6000);
    expect(llamadas.some((l) => l.metodo === "DELETE")).toBe(false);
    // Quitar sin deshacer: a los 5 s se borra ESA foto.
    fireEvent.click(screen.getByText("Quitar"));
    await vi.advanceTimersByTimeAsync(4000);
    expect(llamadas.some((l) => l.metodo === "DELETE")).toBe(false);
    await vi.advanceTimersByTimeAsync(1500);
    expect(llamadas.find((l) => l.metodo === "DELETE")?.url).toBe("/api/marketing/adjuntos/a-1");
    vi.useRealTimers();
  });

  it("el pago de impulsadora NO lleva fotos", async () => {
    facturaEnEdicion = { ...facturaEnEdicion, impulsadora_id: "imp-1" };
    abrirEdicion();
    await waitFor(() => expect(screen.getByText("Guardar factura")).toBeTruthy());
    expect(screen.queryByTestId("fotos-del-gasto")).toBeNull();
  });
});
