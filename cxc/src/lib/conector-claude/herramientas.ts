import { z } from "zod";
import { B2B_EMPRESA_KEYS } from "@/lib/empresa-mapping";
import { hoyPanama } from "@/lib/fecha-panama";
import type { Llamada } from "./llamar-ruta";

import { GET as vistaGeneral } from "@/app/api/dashboard/vista-general/route";
import { GET as vistaGeneralHoy } from "@/app/api/dashboard/vista-general/hoy/route";
import { GET as vendidoPorTipo } from "@/app/api/dashboard/vista-general/vendido-por-tipo/route";
import { GET as cobrosMesAMes } from "@/app/api/dashboard/vista-general/cobros-mes-a-mes/route";
import { GET as ventasResumen } from "@/app/api/ventas/resumen/route";
import { GET as ventasResumenRango } from "@/app/api/ventas/resumen-rango/route";
import { GET as ventasClientes } from "@/app/api/ventas/clientes-12m/route";
import { GET as ventasProductos } from "@/app/api/ventas/productos/route";
import { GET as ventasArticulos } from "@/app/api/ventas/productos/articulos/route";
import { GET as cxcResumen } from "@/app/api/cxc-summary/route";
import { GET as estadoCuenta } from "@/app/api/cxc/estado-cuenta/[codigo]/route";
import { GET as ultimosPagos } from "@/app/api/cxc/ultimos-pagos/route";
import { GET as fichaCliente } from "@/app/api/clientes/[codigo]/route";
import { GET as buscarClientes } from "@/app/api/clientes/route";
import { GET as bostonInicio } from "@/app/api/boston/inicio/route";
import { GET as bostonEstadoCuenta } from "@/app/api/cxc/boston/estado-cuenta/route";
import { GET as proveedores } from "@/app/api/proveedores/route";
import { GET as proveedorDetalle } from "@/app/api/proveedores/[key]/route";
import { GET as referencia } from "@/app/api/ventas/referencia/route";
import { GET as pedidos } from "@/app/api/guias/pedidos/route";
import { GET as guias } from "@/app/api/guias/route";
import { GET as guiaDetalle } from "@/app/api/guias/[id]/route";
import { GET as comisiones } from "@/app/api/ventas/comisiones/route";
import { GET as comisionesDetalle } from "@/app/api/ventas/comisiones/detalle/route";
import { GET as comisionesBuscarCliente } from "@/app/api/ventas/comisiones/buscar-cliente/route";
import { GET as mfOverview } from "@/app/api/multifashion/overview/route";
import { GET as mfMetas } from "@/app/api/multifashion/metas/route";
import { GET as mfVendedoras } from "@/app/api/multifashion/vendedoras/route";
import { GET as mfVentaHoy } from "@/app/api/multifashion/venta-hoy/route";
import { GET as asistenciaReporte } from "@/app/api/asistencia/reporte/route";
import { GET as planillaGuardada } from "@/app/api/asistencia/planilla-guardada/route";
import { GET as prestamos } from "@/app/api/prestamos/empleados/route";
import { GET as prestamosMovimientos } from "@/app/api/prestamos/movimientos/route";
import { GET as recordatorios } from "@/app/api/recordatorios/route";
import { GET as cheques } from "@/app/api/cheques/route";
import { GET as reclamos } from "@/app/api/reclamos/route";
import { GET as reclamoDetalle } from "@/app/api/reclamos/[id]/route";

// ═══════════════════════════════════════════════════════════════════════════
//   Las herramientas de SOLO LECTURA del conector. Cada una es UNA (o dos)
//   rutas GET de las pantallas, con sus mismos parámetros. Ninguna recalcula
//   un número. 🔴 Ninguna toca Switch: las rutas de aquí leen solo la base, y
//   además `enSoloLectura` cierra la red mientras corren.
//   🔴 Boston va SOLO por sus dos herramientas; las del grupo son las 6.
//   Descripciones en español neutro, tuteo y sin voseo.
// ═══════════════════════════════════════════════════════════════════════════

const empresaB2B = z.enum(B2B_EMPRESA_KEYS);
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato AAAA-MM-DD");
const anio = z.number().int().min(2022).max(2100);
const mes = z.number().int().min(1).max(12);
const codigoCliente = z.string().trim().min(1).max(30).regex(/^[A-Za-z0-9-]+$/, "Código de cliente como D-25");
const uuid = z.string().uuid();
const EMPRESAS = `Empresas del grupo: ${B2B_EMPRESA_KEYS.join(", ")}.`;

export interface Herramienta {
  nombre: string;
  titulo: string;
  descripcion: string;
  entrada: z.ZodRawShape;
  llamadas: (a: Record<string, unknown>) => Llamada[];
  /** Filtra filas ya calculadas (nunca cambia un número). */
  despues?: (resultados: unknown[], a: Record<string, unknown>) => unknown;
}

const s = (v: unknown) => (v === undefined || v === null ? undefined : String(v));

function filtrarFilas(valor: unknown, texto: unknown): unknown {
  if (typeof texto !== "string" || !texto.trim()) return valor;
  const t = texto.trim().toLowerCase();
  const pasa = (fila: unknown) => JSON.stringify(fila).toLowerCase().includes(t);
  if (Array.isArray(valor)) return valor.filter(pasa);
  if (valor && typeof valor === "object") {
    return Object.fromEntries(Object.entries(valor as Record<string, unknown>).map(([k, v]) => [k, Array.isArray(v) ? v.filter(pasa) : v]));
  }
  return valor;
}

const uno = (r: unknown[]) => r[0];

export const HERRAMIENTAS: readonly Herramienta[] = [
  {
    nombre: "vista_general",
    titulo: "Vista general",
    descripcion: "La Vista general del mes: ventas, utilidad, margen, gastos, inventario (con antigüedad de 90 días), por cobrar, por pagar y reclamos, por empresa. Es lo mismo que muestra la pantalla Vista general.",
    entrada: { mes: z.string().regex(/^\d{4}-\d{2}$/).optional().describe("Mes AAAA-MM. Si no lo das, el mes en curso de Panamá.") },
    llamadas: (a) => [{ handler: vistaGeneral, ruta: "/api/dashboard/vista-general", query: { mes: s(a.mes) } }],
    despues: uno,
  },
  {
    nombre: "vista_general_hoy",
    titulo: "Vista general de hoy",
    descripcion: "Lo de hoy en la Vista general: cobrado hoy, pedidos y su atraso, por empresa (Boston y Multifashion van aparte).",
    entrada: {},
    llamadas: () => [{ handler: vistaGeneralHoy, ruta: "/api/dashboard/vista-general/hoy" }],
    despues: uno,
  },
  {
    nombre: "vendido_por_tipo",
    titulo: "Vendido por tipo",
    descripcion: `«Vendido por tipo» de la Vista general: venta, piezas y costo por artículo con su rubro / subrubro / marca de Switch. ${EMPRESAS} Usa «grupo» para las seis juntas.`,
    entrada: {
      empresa: z.string().max(30).optional().describe("«grupo» o una empresa."),
      periodo: z.string().regex(/^(anio|a\d{4}|mes|12m)$/).optional().describe("anio (año en curso), aAAAA (un año, ej. a2025), mes o 12m."),
      buscar: z.string().max(60).optional().describe("Filtra artículos (código, descripción, rubro, subrubro o marca)."),
    },
    llamadas: (a) => [{ handler: vendidoPorTipo, ruta: "/api/dashboard/vista-general/vendido-por-tipo", query: { empresa: s(a.empresa), periodo: s(a.periodo) } }],
    despues: (r, a) => filtrarFilas(r[0], a.buscar),
  },
  {
    nombre: "cobros_mes_a_mes",
    titulo: "Cobros mes a mes",
    descripcion: "Lo cobrado mes a mes contra el año pasado, como en la Vista general.",
    entrada: { empresa: z.string().max(30).optional().describe("«grupo» o una empresa.") },
    llamadas: (a) => [{ handler: cobrosMesAMes, ruta: "/api/dashboard/vista-general/cobros-mes-a-mes", query: { empresa: s(a.empresa) } }],
    despues: uno,
  },
  {
    nombre: "ventas_resumen",
    titulo: "Ventas — resumen",
    descripcion: "Ventas › Resumen: venta, costo y utilidad por mes y por empresa (las notas de crédito ya restan). Da un año, o un rango de fechas.",
    entrada: {
      year: anio.optional().describe("Año. Si no lo das, el año en curso."),
      desde: fecha.optional().describe("Inicio del rango (con «hasta»)."),
      hasta: fecha.optional().describe("Fin del rango, inclusive."),
    },
    llamadas: (a) => a.desde && a.hasta
      ? [{ handler: ventasResumenRango, ruta: "/api/ventas/resumen-rango", query: { desde: s(a.desde), hasta: s(a.hasta) } }]
      : [{ handler: ventasResumen, ruta: "/api/ventas/resumen", query: { year: s(a.year) } }],
    despues: uno,
  },
  {
    nombre: "ventas_por_cliente",
    titulo: "Ventas por cliente",
    descripcion: `Ventas › Clientes: lo que compró cada cliente y su comparación con el año pasado (mismos días). ${EMPRESAS} «buscar» filtra por nombre o código sin cambiar ningún número.`,
    entrada: {
      empresa: z.string().max(30).optional().describe("Una empresa, o vacío para todas."),
      year: anio.optional(),
      ventana: z.enum(["6", "12"]).optional().describe("Últimos 6 o 12 meses en lugar del año."),
      desde: fecha.optional(), hasta: fecha.optional(),
      buscar: z.string().max(60).optional().describe("Texto para filtrar clientes (nombre o código)."),
    },
    llamadas: (a) => [{ handler: ventasClientes, ruta: "/api/ventas/clientes-12m", query: { empresa: s(a.empresa), year: s(a.year), ventana: s(a.ventana), desde: s(a.desde), hasta: s(a.hasta) } }],
    despues: (r, a) => filtrarFilas(r[0], a.buscar),
  },
  {
    nombre: "ventas_por_producto",
    titulo: "Ventas por producto",
    descripcion: `Ventas › Productos: ranking de lo más vendido por descripción en una empresa. ${EMPRESAS}`,
    entrada: {
      empresa: empresaB2B, year: anio,
      mes: mes.optional().describe("Un mes; si no, el período."),
      periodo: z.string().max(10).optional().describe("ytd (por defecto) u otro período de la pantalla."),
    },
    llamadas: (a) => [{ handler: ventasProductos, ruta: "/api/ventas/productos", query: { empresa: s(a.empresa), year: s(a.year), mes: s(a.mes), periodo: s(a.periodo) } }],
    despues: uno,
  },
  {
    nombre: "ventas_por_articulo",
    titulo: "Ventas por artículo",
    descripcion: `Artículos vendidos (código por código) en un rango de fechas. ${EMPRESAS} «todas» para las seis. «buscar» filtra filas.`,
    entrada: {
      empresa: z.union([empresaB2B, z.literal("todas")]), desde: fecha, hasta: fecha,
      buscar: z.string().max(60).optional(),
    },
    llamadas: (a) => [{ handler: ventasArticulos, ruta: "/api/ventas/productos/articulos", query: { empresa: s(a.empresa), desde: s(a.desde), hasta: s(a.hasta) } }],
    despues: (r, a) => filtrarFilas(r[0], a.buscar),
  },
  {
    nombre: "cuentas_por_cobrar_resumen",
    titulo: "Cuentas por cobrar — total",
    descripcion: "El total por cobrar de Fashion Group (las seis empresas, sin Boston) por tramos, como arriba en Cuentas por cobrar.",
    entrada: {},
    llamadas: () => [{ handler: cxcResumen, ruta: "/api/cxc-summary" }],
    despues: uno,
  },
  {
    nombre: "buscar_cliente",
    titulo: "Buscar cliente",
    descripcion: "Busca clientes del directorio del grupo por nombre o código. Devuelve el código (ej. D-25) para usar en las demás herramientas.",
    entrada: { q: z.string().trim().min(2).max(60) },
    llamadas: (a) => [{ handler: buscarClientes, ruta: "/api/clientes", query: { q: s(a.q), limit: 50 } }],
    despues: uno,
  },
  {
    nombre: "ficha_cliente",
    titulo: "Ficha del cliente",
    descripcion: "La ficha del cliente: datos, compras del año, cobrado y saldo por empresa.",
    entrada: { codigo: codigoCliente },
    llamadas: (a) => [{ handler: fichaCliente, ruta: `/api/clientes/${encodeURIComponent(String(a.codigo))}`, params: { codigo: String(a.codigo) } }],
    despues: uno,
  },
  {
    nombre: "estado_de_cuenta_cliente",
    titulo: "Estado de cuenta del cliente",
    descripcion: "El estado de cuenta de un cliente del grupo: saldo por empresa y documentos abiertos (forma de Switch), más sus últimos pagos. No incluye Boston (usa boston_estado_de_cuenta).",
    entrada: { codigo: codigoCliente, empresa: empresaB2B.optional().describe("Una empresa; si no, todas.") },
    llamadas: (a) => [
      { handler: estadoCuenta, ruta: `/api/cxc/estado-cuenta/${encodeURIComponent(String(a.codigo))}`, params: { codigo: String(a.codigo) }, query: { empresa: s(a.empresa) } },
      { handler: ultimosPagos, ruta: "/api/cxc/ultimos-pagos", query: { codigo: s(a.codigo) } },
    ],
    despues: (r) => ({ estadoDeCuenta: r[0], ultimosPagos: r[1] }),
  },
  {
    nombre: "boston_inicio",
    titulo: "Confecciones Boston",
    descripcion: "Confecciones Boston, aparte del grupo: cartera, ventas, planilla y préstamos del Inicio de Boston.",
    entrada: {},
    llamadas: () => [{ handler: bostonInicio, ruta: "/api/boston/inicio" }],
    despues: uno,
  },
  {
    nombre: "boston_estado_de_cuenta",
    titulo: "Estado de cuenta en Boston",
    descripcion: "El estado de cuenta de un cliente de Confecciones Boston (su cartera va siempre aparte del grupo).",
    entrada: { codigo: z.string().trim().min(1).max(30) },
    llamadas: (a) => [{ handler: bostonEstadoCuenta, ruta: "/api/cxc/boston/estado-cuenta", query: { codigo: s(a.codigo) } }],
    despues: uno,
  },
  {
    nombre: "proveedores_por_pagar",
    titulo: "Proveedores por pagar",
    descripcion: "Proveedores: lo que se debe por empresa y por proveedor, en tramos de antigüedad (0-90, 91-120, 121-365, +1 año) y saldo a favor. Con «proveedor» trae la ficha de uno.",
    entrada: { proveedor: z.string().trim().max(80).optional().describe("La clave del proveedor (de la lista).") },
    llamadas: (a) => a.proveedor
      ? [{ handler: proveedorDetalle, ruta: `/api/proveedores/${encodeURIComponent(String(a.proveedor))}`, params: { key: String(a.proveedor) } }]
      : [{ handler: proveedores, ruta: "/api/proveedores" }],
    despues: uno,
  },
  {
    nombre: "consulta_articulos",
    titulo: "Consulta de artículos",
    descripcion: "Consulta de artículos: stock real, última llegada, vendido y FOB de un código (o varios separados por espacio) o de una descripción.",
    entrada: { q: z.string().trim().min(3).max(60).describe("Código(s) o descripción.") },
    llamadas: (a) => [{ handler: referencia, ruta: "/api/ventas/referencia", query: { q: s(a.q) } }],
    despues: uno,
  },
  {
    nombre: "pedidos",
    titulo: "Pedidos",
    descripcion: "Despachos › Pedidos: pedidos de clientes con su estado en bodega (Pendiente, En preparación, Preparado, Recibido) y bultos. «buscar» filtra por cliente, número o estado.",
    entrada: { buscar: z.string().max(60).optional() },
    llamadas: () => [{ handler: pedidos, ruta: "/api/guias/pedidos" }],
    despues: (r, a) => filtrarFilas(r[0], a.buscar),
  },
  {
    nombre: "guias_de_despacho",
    titulo: "Guías de despacho",
    descripcion: "Despachos › Guías de despacho. Sin «id» trae la lista (filtra con «buscar»); con «id» trae una guía con sus renglones.",
    entrada: { id: uuid.optional(), buscar: z.string().max(60).optional() },
    llamadas: (a) => a.id
      ? [{ handler: guiaDetalle, ruta: `/api/guias/${a.id}`, params: { id: String(a.id) } }]
      : [{ handler: guias, ruta: "/api/guias" }],
    despues: (r, a) => filtrarFilas(r[0], a.buscar),
  },
  {
    nombre: "comisiones",
    titulo: "Comisiones",
    descripcion: `Comisiones por vendedor de una empresa (0,5 % de la venta con utilidad > 20 %, ya con descuentos). ${EMPRESAS} mes 0 = año completo. Con «vendedor» y un mes trae el detalle por factura.`,
    entrada: {
      empresa: empresaB2B, year: anio, mes: z.number().int().min(0).max(12).optional(),
      vendedor: z.string().trim().max(80).optional(),
    },
    llamadas: (a) => a.vendedor && a.mes
      ? [{ handler: comisionesDetalle, ruta: "/api/ventas/comisiones/detalle", query: { empresa: s(a.empresa), year: s(a.year), mes: s(a.mes), vendedor: s(a.vendedor) } }]
      : [{ handler: comisiones, ruta: "/api/ventas/comisiones", query: { empresa: s(a.empresa), year: s(a.year), mes: s(a.mes ?? 0) } }],
    despues: uno,
  },
  {
    nombre: "comisiones_por_cliente",
    titulo: "Comisiones por cliente",
    descripcion: "Comisiones › Buscar cliente: qué facturas de un cliente comisionaron y por qué.",
    entrada: { q: z.string().trim().min(2).max(60), year: anio, mes: z.number().int().min(0).max(12).optional(), empresa: empresaB2B.optional() },
    llamadas: (a) => [{ handler: comisionesBuscarCliente, ruta: "/api/ventas/comisiones/buscar-cliente", query: { q: s(a.q), year: s(a.year), mes: s(a.mes ?? 0), empresa: s(a.empresa) } }],
    despues: uno,
  },
  {
    nombre: "multifashion_resumen",
    titulo: "Multifashion — resumen",
    descripcion: "Multifashion (tienda): resumen del mes o del año, contra el año pasado, y la venta de hoy.",
    entrada: { year: anio.optional(), mes: mes.optional() },
    llamadas: (a) => [
      { handler: mfOverview, ruta: "/api/multifashion/overview", query: { year: s(a.year), mes: s(a.mes) } },
      { handler: mfVentaHoy, ruta: "/api/multifashion/venta-hoy" },
    ],
    despues: (r) => ({ resumen: r[0], ventaDeHoy: r[1] }),
  },
  {
    nombre: "multifashion_metas",
    titulo: "Multifashion — metas",
    descripcion: "Las metas de Multifashion y sus vendedoras.",
    entrada: {},
    llamadas: () => [{ handler: mfMetas, ruta: "/api/multifashion/metas" }],
    despues: uno,
  },
  {
    nombre: "multifashion_vendedoras",
    titulo: "Multifashion — vendedoras",
    descripcion: "Venta por vendedora de Multifashion en un período.",
    entrada: {
      year: anio.optional(), periodo: z.enum(["mes", "trimestre", "ytd", "ultimos"]).optional(),
      mes: mes.optional(), trimestre: z.number().int().min(1).max(4).optional(),
    },
    llamadas: (a) => [{ handler: mfVendedoras, ruta: "/api/multifashion/vendedoras", query: {
      year: s(a.year), periodo: s(a.periodo), trimestre: s(a.trimestre),
      // La pantalla abre en el mes en curso de Panamá; sin mes, se pide ese.
      mes: s(a.mes ?? ((a.periodo ?? "mes") === "mes" ? Number(hoyPanama().slice(5, 7)) : undefined)),
    } }],
    despues: uno,
  },
  {
    nombre: "asistencia_reporte",
    titulo: "Asistencia — reporte",
    descripcion: "Asistencia › Reporte: marcas, tardanzas, ausencias y horas extra por colaborador y día en un rango.",
    entrada: {
      desde: fecha, hasta: fecha,
      empresa: z.string().max(30).optional(), codigo: z.string().max(20).optional().describe("Código del colaborador."),
    },
    llamadas: (a) => [{ handler: asistenciaReporte, ruta: "/api/asistencia/reporte", query: { desde: s(a.desde), hasta: s(a.hasta), empresa: s(a.empresa), codigo: s(a.codigo) } }],
    despues: uno,
  },
  {
    nombre: "planilla_cerrada",
    titulo: "Planilla cerrada",
    descripcion: "Planilla guardada (cerrada) de una quincena: con «empresa», «desde» y «hasta» trae el estado y el historial; con «id» trae la planilla con sus líneas.",
    entrada: { id: uuid.optional(), empresa: z.string().max(30).optional(), desde: fecha.optional(), hasta: fecha.optional() },
    llamadas: (a) => [{ handler: planillaGuardada, ruta: "/api/asistencia/planilla-guardada", query: { id: s(a.id), empresa: s(a.empresa), desde: s(a.desde), hasta: s(a.hasta) } }],
    despues: uno,
  },
  {
    nombre: "prestamos",
    titulo: "Préstamos",
    descripcion: "Préstamos a colaboradores: saldo, cuota y próximo descuento. Con «empleado_id» trae los movimientos de uno.",
    entrada: { empleado_id: uuid.optional() },
    llamadas: (a) => a.empleado_id
      ? [{ handler: prestamosMovimientos, ruta: "/api/prestamos/movimientos", query: { empleado_id: s(a.empleado_id) } }]
      : [{ handler: prestamos, ruta: "/api/prestamos/empleados" }],
    despues: uno,
  },
  {
    nombre: "recordatorios",
    titulo: "Recordatorios",
    descripcion: "Recordatorios y cheques abiertos (por depositar).",
    entrada: {},
    llamadas: () => [
      { handler: recordatorios, ruta: "/api/recordatorios" },
      { handler: cheques, ruta: "/api/cheques" },
    ],
    despues: (r) => ({ recordatorios: r[0], cheques: r[1] }),
  },
  {
    nombre: "reclamos",
    titulo: "Reclamos",
    descripcion: "Reclamos a proveedores. Sin «id» trae la lista (filtra con «buscar»); con «id» trae uno con sus renglones y cobros.",
    entrada: { id: uuid.optional(), buscar: z.string().max(60).optional() },
    llamadas: (a) => a.id
      ? [{ handler: reclamoDetalle, ruta: `/api/reclamos/${a.id}`, params: { id: String(a.id) } }]
      : [{ handler: reclamos, ruta: "/api/reclamos" }],
    despues: (r, a) => filtrarFilas(r[0], a.buscar),
  },
];
