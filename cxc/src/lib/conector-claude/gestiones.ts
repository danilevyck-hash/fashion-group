import { z } from "zod";
import { supabaseServer } from "@/lib/supabase-server";
import { B2B_EMPRESA_KEYS } from "@/lib/empresa-mapping";
import { fechaPanama } from "@/lib/cheques-aviso-ventana";
import {
  ETIQUETA_DESTINO, ETIQUETA_REPETICION, FALTA_FECHA_PASADA, REPETICIONES,
  faltaParaGuardar, leerCuerpo, mensajeDeFalta, type RecordatorioNuevo,
} from "@/lib/recordatorios/recordatorio";
import { leerRecordatorio } from "@/lib/recordatorios/server";
import { esCodigoDelGrupo } from "@/lib/clientes/mundos";
import {
  ESTADOS_FLUJO_SIMPLE, ROTULO_ESTADO_FLUJO_SIMPLE, estadoFlujoSimpleLeido,
  puedeMoverFlujoSimple, validarCantidadBultos, type EstadoFlujoSimple,
} from "@/lib/guias/pedidos-flujo-simple";
import { puedeCambiarBultos } from "@/lib/ui/revision-110-61";
import { llamarRuta, type Llamada } from "./llamar-ruta";
import type { Usuario } from "./tokens";

import { POST as crearRecordatorioRuta } from "@/app/api/recordatorios/route";
import { PUT as editarRecordatorioRuta } from "@/app/api/recordatorios/[id]/route";
import { PATCH as editarClienteRuta } from "@/app/api/clientes/[codigo]/route";
import { PATCH as editarReclamoRuta } from "@/app/api/reclamos/[id]/route";
import { GET as pedidosRuta, PATCH as moverPedidoRuta } from "@/app/api/guias/pedidos/route";

// ═══════════════════════════════════════════════════════════════════════════
//   Las GESTIONES del conector — tanda 1 (28-nov-2026): sin plata y sin borrar.
//
//   🔑 Cada una escribe por la MISMA ruta de la pantalla (POST/PUT/PATCH), con
//   sus validaciones y su regla de rol. Aquí solo se LEE cómo está hoy, se
//   valida antes con las MISMAS funciones puras que usa la ruta (para avisar a
//   tiempo) y se arma el cuerpo. Nada de lógica paralela de escritura.
//
//   `preparar` corre DOS veces: al preparar (para describir y sellar) y al
//   confirmar (para volver a leer). Si lo leído o lo que se va a mandar cambió,
//   la huella no coincide y no se ejecuta.
//   Descripciones en español neutro, tuteo y sin voseo.
// ═══════════════════════════════════════════════════════════════════════════

export interface Contexto { usuario: Usuario; origen: string }

export interface Plan {
  /** Cómo está hoy (solo lo que se va a tocar). Entra a la huella. */
  antes: unknown;
  /** En palabras: qué va a pasar, antes → después. */
  resumen: string;
  /** La ruta de la pantalla que hace el trabajo. */
  llamada: Llamada;
}

export type Preparado = { ok: true; plan: Plan } | { ok: false; error: string };

export interface Gestion {
  nombre: string;
  titulo: string;
  descripcion: string;
  entrada: z.ZodRawShape;
  preparar: (a: Record<string, unknown>, ctx: Contexto) => Promise<Preparado>;
}

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato AAAA-MM-DD");
const uuid = z.string().uuid();
const codigoCliente = z.string().trim().min(1).max(30).regex(/^[A-Za-z0-9-]+$/, "Código de cliente como D-25");
const texto = (max: number) => z.string().max(max);
const empresa = z.enum(B2B_EMPRESA_KEYS);
const pedidoId = z.number().int().positive();

const no = (error: string): Preparado => ({ ok: false, error });
const comillas = (v: unknown) => (v === null || v === undefined || v === "" ? "(vacío)" : `«${String(v)}»`);

// ─── Recordatorios ───────────────────────────────────────────────────────────

function describirRecordatorio(r: RecordatorioNuevo): string {
  const partes = [
    `el ${r.fecha}`,
    ETIQUETA_REPETICION[r.repeticion].toLowerCase() + (r.hasta ? ` hasta el ${r.hasta}` : ""),
    ETIQUETA_DESTINO[r.destino].toLowerCase(),
  ];
  return `${comillas(r.texto)} · ${partes.join(" · ")}${r.cliente ? ` · cliente ${r.cliente}${r.clienteCodigo ? ` (${r.clienteCodigo})` : ""}` : ""}`;
}

const camposRecordatorio = {
  texto: texto(500).optional().describe("Qué hay que recordar."),
  fecha: fecha.optional().describe("Día del aviso (AAAA-MM-DD). El aviso sale a las 9:00 a.m. de Panamá: el primero disponible es mañana."),
  repeticion: z.enum(REPETICIONES).optional().describe("una_vez (por omisión), cada_dia, semanal o mensual."),
  hasta: fecha.or(z.literal("")).optional().describe("Último día de una repetición; vacío = sin fin."),
  destino: z.enum(["equipo", "privado"]).optional().describe("equipo = grupo de Telegram del equipo; privado = solo a Daniel."),
  cliente: texto(120).optional().describe("Nombre del cliente (opcional)."),
  cliente_codigo: texto(30).optional().describe("Código del cliente, ej. D-25 (opcional; vacío = sin vincular)."),
};

const crearRecordatorio: Gestion = {
  nombre: "crear_recordatorio",
  titulo: "Crear recordatorio",
  descripcion: "Recordatorios › nuevo recordatorio (no cheques). Pide «texto» y «fecha».",
  entrada: { ...camposRecordatorio, texto: texto(500).describe("Qué hay que recordar."), fecha: fecha.describe(camposRecordatorio.fecha.description ?? "") },
  async preparar(a) {
    const cuerpo = { ...a };
    const nuevo = leerCuerpo(cuerpo, "admin");
    const falta = faltaParaGuardar(nuevo, fechaPanama());
    if (falta.length) return no(mensajeDeFalta(falta));
    return { ok: true, plan: {
      antes: null,
      resumen: `Crear el recordatorio ${describirRecordatorio(nuevo)}.`,
      llamada: { handler: crearRecordatorioRuta, ruta: "/api/recordatorios", metodo: "POST", cuerpo },
    } };
  },
};

const editarRecordatorio: Gestion = {
  nombre: "editar_recordatorio",
  titulo: "Editar recordatorio",
  descripcion: "Recordatorios › editar uno existente (el «id» sale de la herramienta recordatorios). Solo cambia los campos que mandes; los demás quedan como están.",
  entrada: { id: uuid, ...camposRecordatorio },
  async preparar(a) {
    const id = String(a.id);
    const previo = await leerRecordatorio(id);
    if (!previo.ok) return no(previo.noEsta ? "Ese recordatorio ya no existe." : "No se pudo leer el recordatorio.");
    const r = previo.recordatorio;
    const toma = <T,>(k: string, actual: T) => (k in a && a[k] !== undefined ? a[k] : actual);
    const cuerpo = {
      texto: toma("texto", r.texto), fecha: toma("fecha", r.fecha), repeticion: toma("repeticion", r.repeticion),
      hasta: toma("hasta", r.hasta), destino: toma("destino", r.destino), cliente: toma("cliente", r.cliente),
      cliente_codigo: toma("cliente_codigo", r.clienteCodigo),
    };
    const nuevo = leerCuerpo(cuerpo, "admin");
    // La MISMA regla del PUT: la fecha pasada solo frena si cambió.
    const falta = faltaParaGuardar(nuevo, fechaPanama()).filter((f) => f !== FALTA_FECHA_PASADA || nuevo.fecha !== r.fecha);
    if (falta.length) return no(mensajeDeFalta(falta));
    const antesN = leerCuerpo({ ...r, cliente_codigo: r.clienteCodigo }, "admin");
    if (JSON.stringify(antesN) === JSON.stringify(nuevo)) return no("No hay nada que cambiar: el recordatorio ya está así.");
    return { ok: true, plan: {
      antes: r,
      resumen: `Editar el recordatorio. Antes: ${describirRecordatorio(antesN)}. Después: ${describirRecordatorio(nuevo)}.`,
      llamada: { handler: editarRecordatorioRuta, ruta: `/api/recordatorios/${id}`, params: { id }, metodo: "PUT", cuerpo },
    } };
  },
};

// ─── Clientes: contacto y notas (lo que se edita tocando el dato en la ficha) ──

const CAMPOS_CLIENTE = ["contacto", "telefono", "celular", "email", "notas"] as const;
const ROTULO_CLIENTE: Record<(typeof CAMPOS_CLIENTE)[number], string> = {
  contacto: "Contacto", telefono: "Teléfono", celular: "Celular", email: "Correo", notas: "Notas",
};

const editarCliente: Gestion = {
  nombre: "editar_cliente",
  titulo: "Editar contacto y notas del cliente",
  descripcion: "Clientes › ficha: edita contacto, teléfono, celular, correo o notas de un cliente del grupo (código como D-25). Solo cambia los campos que mandes; vacío los borra. Los datos de Switch (nombre, RUC) no se tocan.",
  entrada: {
    codigo: codigoCliente,
    contacto: texto(120).optional(), telefono: texto(60).optional(), celular: texto(60).optional(),
    email: texto(160).optional(), notas: texto(2000).optional(),
  },
  async preparar(a) {
    const codigo = String(a.codigo).trim();
    const cuerpo: Record<string, string> = {};
    for (const k of CAMPOS_CLIENTE) if (typeof a[k] === "string") cuerpo[k] = a[k] as string;
    if (!Object.keys(cuerpo).length) return no("Indica qué campo cambiar: contacto, teléfono, celular, correo o notas.");
    if (!(await esCodigoDelGrupo(codigo))) return no("Cliente no encontrado.");
    const { data, error } = await supabaseServer.from("clientes_master")
      .select("codigo, nombre, contacto, telefono, celular, email, notas").eq("codigo", codigo).eq("deleted", false).maybeSingle();
    if (error) return no("No se pudo leer el cliente.");
    if (!data) return no("Cliente no encontrado.");
    const fila = data as Record<string, string | null>;
    // Mismo recorte que la ruta, solo para decir bien el «después».
    const limpio = (v: string) => v.trim() || null;
    const cambios = Object.keys(cuerpo)
      .filter((k) => (fila[k] ?? null) !== limpio(cuerpo[k]))
      .map((k) => `${ROTULO_CLIENTE[k as keyof typeof ROTULO_CLIENTE]}: ${comillas(fila[k])} → ${comillas(limpio(cuerpo[k]))}`);
    if (!cambios.length) return no("No hay nada que cambiar: la ficha ya está así.");
    const antes = Object.fromEntries(Object.keys(cuerpo).map((k) => [k, fila[k] ?? null]));
    return { ok: true, plan: {
      antes,
      resumen: `Cliente ${fila.nombre ?? ""} (${codigo}). ${cambios.join(" · ")}.`,
      llamada: { handler: editarClienteRuta, ruta: `/api/clientes/${encodeURIComponent(codigo)}`, params: { codigo }, metodo: "PATCH", cuerpo },
    } };
  },
};

// ─── Reclamos: las observaciones ─────────────────────────────────────────────

const editarObservacionesReclamo: Gestion = {
  nombre: "editar_observaciones_reclamo",
  titulo: "Editar observaciones del reclamo",
  descripcion: "Reclamos › detalle: reemplaza las Observaciones de un reclamo (el «id» sale de la herramienta reclamos). Vacío las borra. No toca montos, estado ni facturas.",
  entrada: { id: uuid, observaciones: texto(2000) },
  async preparar(a) {
    const id = String(a.id);
    const { data, error } = await supabaseServer.from("reclamos")
      .select("id, nro_reclamo, empresa, proveedor, notas").eq("id", id).eq("deleted", false).maybeSingle();
    if (error) return no("No se pudo leer el reclamo.");
    if (!data) return no("Reclamo no encontrado.");
    const r = data as { nro_reclamo: unknown; empresa: string | null; proveedor: string | null; notas: string | null };
    const nuevas = String(a.observaciones).trim() || null;
    if ((r.notas ?? null) === nuevas) return no("No hay nada que cambiar: las observaciones ya están así.");
    return { ok: true, plan: {
      antes: { notas: r.notas ?? null },
      resumen: `Reclamo N.° ${r.nro_reclamo ?? "—"} (${r.proveedor ?? r.empresa ?? ""}). Observaciones: ${comillas(r.notas)} → ${comillas(nuevas)}.`,
      llamada: { handler: editarReclamoRuta, ruta: `/api/reclamos/${id}`, params: { id }, metodo: "PATCH", cuerpo: { notas: nuevas } },
    } };
  },
};

// ─── Despachos › Pedidos ─────────────────────────────────────────────────────

interface FilaPedido { empresa_key: string; pedido_switch_id: number; secuencial?: unknown; cliente_nombre?: string | null; estado?: unknown; bultos?: number | null; facturado?: boolean }

/** El pedido tal cual lo ve la pantalla (misma ruta GET, mismo recorte por empresa). */
async function leerPedido(empresaKey: string, id: number, ctx: Contexto): Promise<FilaPedido | null> {
  const r = (await llamarRuta({ handler: pedidosRuta, ruta: "/api/guias/pedidos" }, ctx.usuario, ctx.origen)) as { pedidos?: FilaPedido[] };
  return (r.pedidos ?? []).find((p) => p.empresa_key === empresaKey && p.pedido_switch_id === id) ?? null;
}

const nombrePedido = (p: FilaPedido) => `Pedido N.° ${p.secuencial ?? p.pedido_switch_id} de ${p.cliente_nombre ?? "cliente sin nombre"} (${p.empresa_key})`;
const nBultos = (n: number) => `${n} ${n === 1 ? "bulto" : "bultos"}`;

const moverPedido: Gestion = {
  nombre: "mover_pedido",
  titulo: "Mover pedido de estado",
  descripcion: "Despachos › Pedidos: avanza o regresa un pedido UN paso (Pendiente → En preparación → Preparado → Recibido, o «Volver a …»). Pasar de En preparación a Preparado exige «bultos». «empresa_key» y «pedido_switch_id» salen de la herramienta pedidos.",
  entrada: {
    empresa_key: empresa, pedido_switch_id: pedidoId,
    estado: z.enum(ESTADOS_FLUJO_SIMPLE).describe("El estado al que pasa: pendiente, en_preparacion, preparado o recibido."),
    bultos: z.number().int().optional().describe("Obligatorio al pasar de En preparación a Preparado (1 a 9999)."),
  },
  async preparar(a, ctx) {
    const empresaKey = String(a.empresa_key); const id = Number(a.pedido_switch_id);
    const hasta = a.estado as EstadoFlujoSimple;
    const p = await leerPedido(empresaKey, id, ctx);
    if (!p) return no("Ese pedido no existe.");
    const desde = estadoFlujoSimpleLeido(p.estado);
    const v = puedeMoverFlujoSimple({ desde, hasta, empresa_key: empresaKey }, { role: "admin", userName: ctx.usuario.name });
    if (!v.ok) return no(v.error ?? "Ese paso no se puede dar.");
    const cuerpo: Record<string, unknown> = { empresa_key: empresaKey, pedido_switch_id: id, estado: hasta };
    let conBultos = "";
    if (hasta === "preparado" && desde === "en_preparacion") {
      const b = validarCantidadBultos(a.bultos);
      if (!b.ok) return no(b.error ?? "Faltan los bultos.");
      cuerpo.bultos = b.valor;
      conBultos = `, con ${nBultos(b.valor!)}`;
    }
    return { ok: true, plan: {
      antes: { estado: desde, bultos: p.bultos ?? null },
      resumen: `${nombrePedido(p)}: ${ROTULO_ESTADO_FLUJO_SIMPLE[desde]} → ${ROTULO_ESTADO_FLUJO_SIMPLE[hasta]}${conBultos}. Queda firmado por ${ctx.usuario.name}.`,
      llamada: { handler: moverPedidoRuta, ruta: "/api/guias/pedidos", metodo: "PATCH", cuerpo },
    } };
  },
};

const cambiarBultosPedido: Gestion = {
  nombre: "cambiar_bultos_pedido",
  titulo: "Cambiar los bultos de un pedido",
  descripcion: "Despachos › Pedidos: cambia SOLO el número de bultos de un pedido Preparado (o Recibido sin factura). No mueve el estado ni la firma.",
  entrada: { empresa_key: empresa, pedido_switch_id: pedidoId, bultos: z.number().int() },
  async preparar(a, ctx) {
    const empresaKey = String(a.empresa_key); const id = Number(a.pedido_switch_id);
    const p = await leerPedido(empresaKey, id, ctx);
    if (!p) return no("Ese pedido no existe.");
    const estado = estadoFlujoSimpleLeido(p.estado);
    const v = puedeCambiarBultos("admin", estado, p.facturado === true, a.bultos);
    if (!v.ok) return no(v.error);
    if ((p.bultos ?? null) === v.bultos) return no("No hay nada que cambiar: el pedido ya tiene esos bultos.");
    return { ok: true, plan: {
      antes: { estado, bultos: p.bultos ?? null, facturado: p.facturado === true },
      resumen: `${nombrePedido(p)}, ${ROTULO_ESTADO_FLUJO_SIMPLE[estado]}: bultos ${p.bultos ?? "(sin número)"} → ${v.bultos}.`,
      llamada: { handler: moverPedidoRuta, ruta: "/api/guias/pedidos", metodo: "PATCH", cuerpo: { empresa_key: empresaKey, pedido_switch_id: id, solo_bultos: true, bultos: v.bultos } },
    } };
  },
};

export const GESTIONES: readonly Gestion[] = [
  crearRecordatorio, editarRecordatorio, editarCliente, editarObservacionesReclamo, moverPedido, cambiarBultosPedido,
];
