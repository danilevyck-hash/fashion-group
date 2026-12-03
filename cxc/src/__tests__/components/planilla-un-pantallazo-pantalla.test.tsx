// Candado en la PANTALLA de `PLANILLA_UN_PANTALLAZO_2026_12` (1-dic-2026), con
// el interruptor prendido: sin «ver su asistencia ›», sin el sello amarillo de
// quien quedó al día, con el de quien sigue debiendo, columnas en cero ocultas
// y dichas, «Ver todas» las devuelve, y el neto siempre a la vista.
import { it, vi, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

vi.mock("@/lib/ui/planilla-un-pantallazo-2026-12", async (orig) => ({
  ...(await orig<object>()),
  PLANILLA_UN_PANTALLAZO_2026_12: true,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/asistencia",
  useSearchParams: () => new URLSearchParams("desde=2026-11-16&hasta=2026-11-30&tab=planilla"),
}));

import { ToastProvider } from "@/components/ToastSystem";
import { REGLAS_DEFAULT } from "@/lib/asistencia/config";
import { HORAS_CERO, TOTALES_CERO, MANUALES_CERO, quincena, periodoDeQuincena, type LineaPlanilla } from "@/lib/asistencia/planilla";
import PlanillaTab from "@/app/asistencia/PlanillaTab";

const Q = quincena(2026, 11, 2);
const dinero = (d: Record<string, number>) => ({
  rataHora: 3.02, valorMinuto: 0.05, salarioQuincenal: 261.74, extraDiurno: 0, extraNocturno: 0, excedente: 0,
  domingos: 0, feriados: 0, ausencias: 0, ausenciaPorTardanza: 0, ausenciaDeDiaCompleto: 0, vacacionesYaPagadas: 0,
  tardanzas: 0, salidaTemprana: 0, tiempoNoLaborado: 0, baseSeguros: null, seguroSocial: 0, seguroEducativo: 0,
  isr: 0, prestamo: 0, terceros: 0, mercancia: 0, totalDeducciones: 0, otrosServicios: 0, ...d,
});
const linea = (codigo: string, etiqueta: string, d: Record<string, number>, diaLibre: object): LineaPlanilla => ({
  codigo, etiqueta, nombre: etiqueta, empresa: "fashion_wear", empresaEtiqueta: "Fashion Wear",
  salarioMensual: 523.48, jornadaSemanal: 48, horas: { ...HORAS_CERO }, faltaConfigurar: [], fueraDePlanilla: false,
  pagaSeguros: false, decidirAMano: null, quincenalReferencia: null, manuales: { ...MANUALES_CERO },
  dinero: dinero(d) as never, ...({ diaLibre } as object),
});
const respuesta = {
  quincena: Q, periodo: periodoDeQuincena(Q), empresa: "fashion_wear", empresaEtiqueta: "Fashion Wear",
  lineas: [
    linea("37", "CARLOS BALTODANO", { extraDiurno: 8.91, totalBruto: 270.65, netoPagar: 270.65 }, { saldoAntes: 24.16, pagado: 24.16, queda: 0, consumido: {} }),
    linea("12", "ESMER CRUZ", { extraDiurno: 0, totalBruto: 261.74, netoPagar: 261.74 }, { saldoAntes: 24.16, pagado: 10, queda: 14.16, consumido: {} }),
  ],
  totales: { ...TOTALES_CERO, salarioQuincenal: 523.48, extraDiurno: 8.91, totalBruto: 532.39, netoPagar: 532.39, personas: 2 },
  reglas: REGLAS_DEFAULT,
  avisos: {
    faltaMigracionConfiguracion: null, faltaMigracionManual: null, faltaMigracionBajas: null,
    faltaMigracionServicioProfesional: null, fueraPorBaja: 0, marcoDespuesDeIrse: 0, sinHorario: 0,
    salidaAsumida: "17:00", horasAusenciaDefault: 8, conSabado: 0, periodoAbierto: null, sinFicha: [],
    avisoSinFicha: null, rangoLibre: false, factorBase: 1, diasCalendario: 15, correcciones: 0,
  },
  marcaciones: 100,
};

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("la tabla en un pantallazo: sin palabras de más y con el neto", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => respuesta }) as Response));
  render(<ToastProvider><PlanillaTab empresa="fashion_wear" /></ToastProvider>);
  fireEvent.click(screen.getAllByRole("button", { name: /^Generar$/ })[0]);
  await screen.findAllByText(/Baltodano/i);
  const tabla = document.querySelector("table")!;
  expect(tabla.textContent).not.toContain("ver su asistencia");
  expect(tabla.textContent).not.toContain("queda al día");
  expect(tabla.textContent).toContain("Día libre: debe $14.16");
  // Encabezados en una línea, abreviados; el neto siempre.
  const ths = [...tabla.querySelectorAll("thead th")].map((th) => th.textContent);
  expect(ths).toEqual(["Colaborador", "Salario", "Ext. 1.25", "Bruto", "Neto"]);
  expect(screen.getByTestId("columnas-ocultas").textContent).toMatch(/^16 columnas en cero ocultas: /);
  fireEvent.click(screen.getByRole("button", { name: "Ver todas" }));
  expect(tabla.querySelectorAll("thead th")).toHaveLength(21);
});

// Candado de `PLANILLA_ANCHO_COMPLETO_2026_12` (3-dic-2026, Contabilidad: «la
// pantalla debe estar reducida que se pueda ver todo»): la Planilla usa todo el
// ancho en la computadora y cada colaborador cabe en UN renglón.
it("planilla a todo el ancho: un renglón por colaborador", async () => {
  const { claseContenedorAsistencia } = await import("@/lib/ui/planilla-ancho-completo-2026-12");
  expect(claseContenedorAsistencia(true)).toContain("md:max-w-none");
  expect(claseContenedorAsistencia(false)).not.toContain("md:max-w-none");
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => respuesta }) as Response));
  render(<ToastProvider><PlanillaTab empresa="fashion_wear" /></ToastProvider>);
  fireEvent.click(screen.getAllByRole("button", { name: /^Generar$/ })[0]);
  await screen.findAllByText(/Esmer/i);
  const tabla = document.querySelector("table")!;
  // El sello va en la MISMA línea que el nombre, sin partirse.
  const nombres = tabla.querySelectorAll('[data-testid="nombre-un-renglon"]');
  expect(nombres).toHaveLength(2);
  const sello = nombres[1].querySelector('[data-testid="dia-libre-celda"]')!;
  expect(sello.textContent).toBe("Día libre: debe $14.16");
  expect(sello.className).toContain("whitespace-nowrap");
  // Las casillas, del alto de una línea.
  fireEvent.click(screen.getByRole("button", { name: "Ver todas" }));
  const casillas = tabla.querySelectorAll("tbody input");
  expect(casillas.length).toBeGreaterThan(0);
  casillas.forEach((c) => { expect(c.className).toContain("h-7"); expect(c.className).not.toContain("min-h-[44px]"); });
});
