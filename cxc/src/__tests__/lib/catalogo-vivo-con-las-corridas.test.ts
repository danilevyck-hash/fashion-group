// Candado · la disponibilidad del catálogo se refresca sola (4-dic-2026, Daniel:
// «sí», opción a; `DISPONIBILIDAD_CON_LAS_CORRIDAS_2026_12`).
//  1. Al final de facturas y Pedidos, con la MISMA sesión del API, sin el panel,
//     y un fallo NUNCA toca su resultado, sus errores ni su latido.
//  2. Huecos libres en pg_cron por marca, ≥15 min (lo vigila cron-calendario).
//  3. Al abrir, Switch solo si el dato tiene más de 15 min; «en curso», 2 min.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase-server", () => ({ supabaseServer: { from: vi.fn() } }));
import { decidir } from "@/lib/catalogo/catalogo-vivo";
import {
  DISPONIBILIDAD_CON_LAS_CORRIDAS_2026_12,
  DISPONIBILIDAD_DATO_FRESCO_MIN,
  FRENO_CATALOGO_VIVO_MIN,
} from "@/lib/ui/disponibilidad-2026-12";
import { MARCAS_CONFIG } from "@/lib/catalogo/marcas";
import { SWITCH_CRON_ENTRADAS } from "@/lib/cron-telemetry";

const SRC = path.join(__dirname, "../..");
const leer = (p: string) => readFileSync(path.join(SRC, p), "utf8");

describe("🔴 la disponibilidad se refresca con las corridas", () => {
  it("interruptor prendido; fresco 15 min y «en curso» 2 min", () => {
    expect(DISPONIBILIDAD_CON_LAS_CORRIDAS_2026_12).toBe(true);
    expect(DISPONIBILIDAD_DATO_FRESCO_MIN).toBe(15);
    expect(FRENO_CATALOGO_VIVO_MIN).toBe(2);
    const T = Date.parse("2026-12-04T15:00:00Z");
    const hace = (m: number) => new Date(T - m * 60_000).toISOString();
    const base = { syncCompleto: null, syncCompletoCorriendo: false, intento: null, ok: null };
    expect(decidir({ ...base, ok: hace(10) }, { pausa: false, ahora: T })).toBe("reciente");
    expect(decidir({ ...base, ok: hace(20) }, { pausa: false, ahora: T })).toBe("disparar");
    expect(decidir({ ...base, ok: hace(20), intento: hace(1) }, { pausa: false, ahora: T })).toBe("en_curso");
    expect(decidir({ ...base, ok: hace(20), intento: hace(5) }, { pausa: false, ahora: T })).toBe("disparar");
    expect(decidir({ ...base, ok: hace(20) }, { pausa: true, ahora: T })).toBe("pausa");
  });

  it("facturas: después de escribir, sin entrar a `errors` ni al latido, y nunca lanza", () => {
    const t = leer("app/api/cron/switch-sync/route.ts");
    const i = t.indexOf("refrescarDisponibilidadDeEmpresas(");
    expect(i).toBeGreaterThan(t.indexOf("llenarPedidosGuardados(empresaKey)"));
    expect(i).toBeLessThan(t.indexOf("recordCronHeartbeat(CRON_NAME)"));
    const bloque = t.slice(i, t.indexOf("const slotParam"));
    expect(bloque).toContain(".catch(() => [])");
    expect(bloque).not.toContain("errors.push");
  });

  it("Pedidos: igual, después del latido y sin tocar `errors`", () => {
    const t = leer("app/api/cron/sync-pedidos/route.ts");
    const i = t.indexOf("refrescarDisponibilidadDeEmpresas(");
    expect(i).toBeGreaterThan(t.indexOf("recordCronHeartbeat(CRON_NAME)"));
    expect(t.slice(i)).toContain(".catch(() => [])");
  });

  it("de fondo: solo el API (sin login al panel), sin cerrar la sesión de la corrida, y atrapa todo", () => {
    const t = leer("lib/catalogo/catalogo-vivo-io.ts");
    expect(t).toContain("usaReporte(marca) && !opts.soloApi");
    expect(t).toContain("if (!opts.sinSalir)");
    const f = t.slice(t.indexOf("export async function refrescarDisponibilidadDeEmpresas"));
    expect(f).toContain("soloApi: true, sinSalir: true");
    expect(f).toContain("} catch (e) {");
    expect(f).toContain("if (!DISPONIBILIDAD_CON_LAS_CORRIDAS_2026_12) return [];");
  });

  it("solo las 4 marcas: Boston, Active Wear, Fashion Wear y Multifashion no tienen catálogo vivo", () => {
    const empresas = (["tommy", "calvin", "reebok", "joybees"] as const).map((m) => MARCAS_CONFIG[m].empresaKey);
    expect(empresas.sort()).toEqual(["active_shoes", "fashion_shoes", "joystep", "vistana"]);
    const vivos = SWITCH_CRON_ENTRADAS.filter((e) => e.cron.startsWith("catalogo-vivo-"));
    expect(vivos.length).toBe(16);
    expect(vivos.every((e) => e.empresas.length === 1 && empresas.includes(e.empresas[0]))).toBe(true);
  });
});
