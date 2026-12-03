/* ─────────────────────────────────────────────────────────────────────────────
 * LOS VIDEOS DE AYUDA, por módulo (15-nov-2026).
 *
 * 🔴 «Cómo se usa» es el «?» del ENCABEZADO, junto al usuario (Daniel,
 * 15-nov-2026: «Confío»): el mismo lugar en todo módulo con videos, celular y
 * computadora (`components/estructura/BotonComoSeUsa.tsx`). Ningún «···» lo lleva.
 * Candados en `videos-ayuda.test.ts`.
 * 🔑 Agregar un módulo = subir sus archivos al bucket PRIVADO `videos-ayuda`
 * (carpeta = la key del módulo) y sumar sus renglones aquí. Nada más: el «?»
 * saca el módulo de la dirección.
 * 🔑 Cambiar un video = volver a subir el archivo a la MISMA ruta: este archivo
 * no se toca (salvo que cambie la duración).
 *
 * 🔑 FORMATO (15-nov-2026): la versión de COMPUTADORA (16:9) es la que abre en
 * todo aparato. Donde quedó la vieja de teléfono (9:16), sus renglones llevan
 * `formato: "celular"` y el panel ofrece «Ver en formato celular»: es una LISTA
 * aparte por módulo (Ventas tiene 12 clips en 16:9 y 11 en la de teléfono), no
 * una variante por clip. Sin `formato` = el mismo renglón en las dos.
 * Un módulo con UNA sola versión (Marcación: solo teléfono) abre en la que tiene
 * y no ofrece cambiar (16-nov-2026).
 *
 * `segundos` = los del archivo, redondeados hacia abajo (como los cuenta el reproductor).
 * `orden` 0 = «Introducción»; del 1 en adelante se muestran numerados.
 * `completo` = el video entero, el de «Ver todo»; no entra a la lista.
 * Las rutas son del bucket, nunca una URL: la URL se firma al pedirla.
 * ──────────────────────────────────────────────────────────────────────────── */

import { VIDEO_INSTALAR_APP_2026_11 } from "@/lib/ui/video-instalar-app-2026-11";

export const BUCKET_VIDEOS_AYUDA = "videos-ayuda";
/** Key de los videos de `/home`: no es un módulo de `modules.ts` (ver la ruta). */
export const VIDEOS_DEL_INICIO = "inicio";

export type FormatoVideos = "computadora" | "celular";
export const FORMATOS: readonly FormatoVideos[] = ["computadora", "celular"];

export interface VideoAyuda {
  modulo: string;
  orden: number;
  titulo: string;
  segundos: number;
  video: string;
  miniatura: string;
  completo?: boolean;
  /** Serie grabada en formato de teléfono (9:16): el panel no la mete en 16:9. */
  vertical?: boolean;
  /** El archivo que viaja al COMPARTIR, si no es `video`: el completo va en su
   *  versión liviana (< 28 MB, para WhatsApp). */
  compartir?: string;
  /** Solo en esa versión del módulo; sin él, en las dos (ver arriba). */
  formato?: FormatoVideos;
}

/** Un renglón: la carpeta del bucket es la key del módulo (`modules.ts`). */
const fila = (modulo: string, { vertical = false, carpeta = modulo, formato }: { vertical?: boolean; carpeta?: string; formato?: FormatoVideos } = {}) =>
  (orden: number, titulo: string, segundos: number, archivo: string, completo = false, esVertical = vertical): VideoAyuda => ({
    modulo,
    orden,
    titulo,
    segundos,
    video: `${carpeta}/${archivo}.mp4`,
    miniatura: `${carpeta}/${archivo}.jpg`,
    ...(completo ? { completo, compartir: `${carpeta}/00-completo-liviano.mp4` } : {}),
    ...(esVertical ? { vertical: true } : {}),
    ...(formato ? { formato } : {}),
  });
const caja = fila("caja");
const cxc = fila("cxc", { formato: "computadora" }); // 16:9, la que abre
const cxcCel = fila("cxc", { carpeta: "cxc-celular", vertical: true, formato: "celular" }); // la de teléfono (9:16), a un toque
const reclamos = fila("reclamos");
const marketing = fila("marketing");
const recordatorios = fila("cheques"); // Recordatorios: su key sigue siendo `cheques`.
const prestamos = fila("prestamos");
const catalogos = fila("catalogos", { carpeta: "catalogos-16x9", formato: "computadora" }); // 16:9, la que abre
const catalogosCel = fila("catalogos", { vertical: true, formato: "celular" }); // la de teléfono (9:16), a un toque
const asistencia = fila("asistencia"); // el 01 se regrabó en 16:9; su versión de teléfono queda a un toque
const asistencia169 = fila("asistencia", { carpeta: "asistencia-16x9", formato: "computadora" });
const asistenciaCel = fila("asistencia", { formato: "celular" });
const comisiones = fila("comisiones");
const clientes = fila("directorio"); // Clientes: la key del módulo es `directorio`
const proveedores = fila("proveedores", { carpeta: "proveedores-16x9", formato: "computadora" }); // 16:9, la que abre
const proveedoresCel = fila("proveedores", { vertical: true, formato: "celular" }); // la de teléfono (9:16), a un toque
const ventas = fila("ventas", { carpeta: "ventas-16x9", formato: "computadora" }); // 16:9, la que abre
const ventasCel = fila("ventas", { vertical: true, formato: "celular" }); // la de teléfono (9:16), a un toque
const multifashion = fila("multifashion", { formato: "computadora" }); // 16:9, la que abre
const multifashionCel = fila("multifashion", { carpeta: "multifashion-celular", vertical: true, formato: "celular" }); // la de teléfono (9:16), a un toque
const boston = fila("boston");
const referencia = fila("referencia", { carpeta: "referencia-16x9", formato: "computadora" }); // 16:9, la que abre
const referenciaCel = fila("referencia", { vertical: true, formato: "celular" }); // la de teléfono (9:16), a un toque
const usuarios = fila("usuarios", { carpeta: "usuarios-16x9", formato: "computadora" }); // 16:9, la que abre
const usuariosCel = fila("usuarios", { vertical: true, formato: "celular" }); // la de teléfono (9:16), a un toque
const gastos = fila("gastos-contabilidad");
const plantilla = fila("cargar"); // Plantilla Switch: la key del módulo es `cargar`
const vistaGeneral = fila("vista-general");
// Inicio (`/home`) no es un módulo: lo ve TODO rol con sesión, así que lleva solo
// los clips del Inicio (00–05) y sin el completo, que enseña la Vista general (admin).
const inicio = fila(VIDEOS_DEL_INICIO, { carpeta: "vista-general" });
const despachos = fila("guias", { formato: "computadora" }); // Despachos: la key del módulo sigue siendo `guias`
const despachosCel = fila("guias", { carpeta: "despachos-celular", vertical: true, formato: "celular" }); // la de teléfono (9:16), a un toque
// Marcación: SOLO versión de teléfono (es donde se marca); el panel abre en ella.
const marcacion = fila("marcacion", { carpeta: "marcacion-celular", vertical: true, formato: "celular" });

export const VIDEOS_AYUDA: VideoAyuda[] = [
  caja(0, "Caja menuda completa", 568, "00-completo", true),
  caja(0, "Introducción", 56, "00-que-es-caja-menuda"),
  caja(1, "Abrir un período", 48, "01-abrir-periodo"),
  caja(2, "Registrar un gasto", 55, "02-registrar-gasto"),
  caja(3, "Registrar varios gastos seguidos", 58, "03-varios-gastos"),
  caja(4, "Adjuntar el comprobante", 38, "04-adjuntar-comprobante"),
  caja(5, "Editar un gasto", 42, "05-editar-gasto"),
  caja(6, "Eliminar y restaurar un gasto", 42, "06-eliminar-y-restaurar"),
  caja(7, "Buscar y filtrar", 43, "07-buscar-y-filtrar"),
  caja(8, "Imprimir y descargar Excel", 42, "08-imprimir-y-excel"),
  caja(9, "Cerrar el período", 77, "09-cerrar-periodo"),
  caja(10, "Abrir el período siguiente", 47, "10-periodo-siguiente"),

  cxc(0, "Cuentas por cobrar completo", 565, "00-completo", true),
  cxc(0, "Introducción", 61, "00-que-es-cuentas-por-cobrar"),
  cxc(1, "Leer la lista", 62, "01-leer-la-lista"),
  cxc(2, "Buscar y filtrar", 49, "02-buscar-y-filtrar"),
  cxc(3, "El detalle de un cliente", 39, "03-detalle-del-cliente"),
  cxc(4, "El estado de cuenta", 49, "04-estado-de-cuenta"),
  cxc(5, "Enviar por correo", 52, "05-enviar-por-correo"),
  cxc(6, "WhatsApp y copiar mensaje", 47, "06-whatsapp-y-copiar"),
  cxc(7, "Descargar el PDF", 47, "07-descargar-pdf"),
  cxc(8, "Editar el mensaje", 39, "08-editar-mensaje"),
  cxc(9, "Enviar a varios", 48, "09-enviar-a-varios"),
  cxc(10, "Descargar y actualizar", 54, "10-descargar-y-actualizar"),
  cxcCel(0, "Cuentas por cobrar completo", 565, "00-completo", true),
  cxcCel(0, "Introducción", 62, "00-que-es-cuentas-por-cobrar"),
  cxcCel(1, "Leer la lista", 66, "01-leer-la-lista"),
  cxcCel(2, "Buscar y filtrar", 46, "02-buscar-y-filtrar"),
  cxcCel(3, "El detalle de un cliente", 44, "03-detalle-del-cliente"),
  cxcCel(4, "El estado de cuenta", 49, "04-estado-de-cuenta"),
  cxcCel(5, "Enviar por correo", 52, "05-enviar-por-correo"),
  cxcCel(6, "WhatsApp y copiar mensaje", 49, "06-whatsapp-y-copiar"),
  cxcCel(7, "Descargar el PDF", 47, "07-descargar-pdf"),
  cxcCel(8, "Editar el mensaje", 40, "08-editar-mensaje"),
  cxcCel(9, "Enviar a varios", 37, "09-enviar-a-varios"),
  cxcCel(10, "Descargar y actualizar", 55, "10-descargar-y-actualizar"),

  reclamos(0, "Reclamos completo", 572, "00-completo", true),
  reclamos(0, "Introducción", 60, "00-que-es-reclamos"),
  reclamos(1, "La lista de una empresa", 50, "01-lista-de-una-empresa"),
  reclamos(2, "Crear un reclamo: la factura", 48, "02-crear-la-factura"),
  reclamos(3, "Crear un reclamo: qué reclamas", 52, "03-crear-que-reclamas"),
  reclamos(4, "El reclamo por dentro", 69, "04-el-reclamo-por-dentro"),
  reclamos(5, "Enviar al proveedor", 57, "05-enviar-al-proveedor"),
  reclamos(6, "Descargar en Excel o PDF", 51, "06-descargar-excel-y-pdf"),
  reclamos(7, "Marcar como cobrado", 56, "07-marcar-como-cobrado"),
  reclamos(8, "Editar un reclamo", 39, "08-editar-un-reclamo"),
  reclamos(9, "Buscar un reclamo", 36, "09-buscar-un-reclamo"),
  reclamos(10, "Eliminar y deshacer", 33, "10-eliminar-y-deshacer"),

  marketing(0, "Marketing completo", 688, "00-completo", true),
  marketing(0, "Introducción", 54, "00-que-es-marketing"),
  marketing(1, "Por cobrar", 49, "01-por-cobrar"),
  marketing(2, "Registrar una factura", 63, "02-registrar-factura"),
  marketing(3, "Cuánto se le cobra a la marca", 59, "03-cuanto-se-cobra"),
  marketing(4, "Pago de impulsadora", 60, "04-pago-impulsadora"),
  marketing(5, "Entrega de mobiliario", 61, "05-entrega-mobiliario"),
  marketing(6, "El inventario de mobiliario", 40, "06-inventario-mobiliario"),
  marketing(7, "La lista de gastos", 47, "07-lista-de-gastos"),
  marketing(8, "Corregir un gasto", 43, "08-corregir-gasto"),
  marketing(9, "Fotos de la tienda", 43, "09-fotos-de-la-tienda"),
  marketing(10, "El cobro y el ZIP", 56, "10-cobro-y-zip"),
  marketing(11, "Cerrar el cobro", 58, "11-cerrar-cobro"),
  marketing(12, "Proveedores", 38, "12-proveedores"),

  recordatorios(0, "Recordatorios completo", 582, "00-completo", true),
  recordatorios(0, "Introducción", 45, "00-que-es-recordatorios"),
  recordatorios(1, "Leer la lista", 47, "01-la-lista"),
  recordatorios(2, "Registrar un cheque", 49, "02-registrar-cheque"),
  recordatorios(3, "Crear una nota", 50, "03-crear-nota"),
  recordatorios(4, "Notas que se repiten", 47, "04-notas-que-se-repiten"),
  recordatorios(5, "Confirmar un depósito", 33, "05-confirmar-deposito"),
  recordatorios(6, "Cheque devuelto", 42, "06-cheque-devuelto"),
  recordatorios(7, "Ver y corregir un cheque", 43, "07-ver-y-corregir-cheque"),
  recordatorios(8, "Corregir o eliminar una nota", 36, "08-corregir-o-eliminar-nota"),
  recordatorios(9, "Buscar un cheque", 37, "09-buscar"),
  recordatorios(10, "Ver el calendario", 42, "10-calendario"),
  recordatorios(11, "Solo el administrador", 49, "11-solo-administrador"),
  recordatorios(12, "El aviso de las 9:00", 45, "12-el-aviso-de-las-nueve"),

  prestamos(0, "Préstamos completo", 672, "00-completo", true),
  prestamos(0, "Introducción", 63, "00-que-es-prestamos"),
  prestamos(1, "Leer la lista de saldos", 63, "01-leer-la-lista"),
  prestamos(2, "Registrar un préstamo", 55, "02-nuevo-prestamo"),
  prestamos(3, "Daño de mercancía y descuento a terceros", 52, "03-dano-y-terceros"),
  prestamos(4, "El tope de un sueldo", 58, "04-el-tope"),
  prestamos(5, "Registrar un abono", 54, "05-registrar-abono"),
  prestamos(6, "La ficha del colaborador", 60, "06-la-ficha"),
  prestamos(7, "Cambiar la cuota", 42, "07-cambiar-la-cuota"),
  prestamos(8, "Unir un préstamo a su colaborador", 47, "08-unir-al-colaborador"),
  prestamos(9, "Corregir o eliminar un movimiento", 46, "09-corregir-o-eliminar"),
  prestamos(10, "La quincena y los movimientos", 60, "10-la-quincena"),
  prestamos(11, "Buscar, filtrar y descargar", 49, "11-buscar-filtrar-y-descargar"),

  catalogos(0, "Catálogos completo", 535, "00-completo", true),
  catalogos(0, "Introducción", 55, "00-que-es-catalogos"),
  catalogos(1, "Ver el catálogo y buscar", 59, "01-ver-y-buscar"),
  catalogos(2, "Armar un pedido", 50, "02-armar-pedido"),
  catalogos(3, "Cliente, vendedor y precio", 58, "03-cliente-vendedor-precio"),
  catalogos(4, "Pedido o cotización", 46, "04-pedido-o-cotizacion"),
  catalogos(5, "Comprobantes", 49, "05-comprobantes"),
  catalogos(6, "Abrir un comprobante", 47, "06-abrir-comprobante"),
  catalogos(7, "El enlace para el cliente", 47, "07-enlace-para-el-cliente"),
  catalogos(8, "Completar el pedido del cliente", 51, "08-completar-pedido-del-cliente"),
  catalogos(9, "Administrar el catálogo", 53, "09-administrar"),
  catalogosCel(0, "Catálogos completo", 536, "00-completo", true),
  catalogosCel(0, "Introducción", 55, "00-que-es-catalogos"),
  catalogosCel(1, "Ver el catálogo y buscar", 60, "01-ver-y-buscar"),
  catalogosCel(2, "Armar un pedido", 50, "02-armar-pedido"),
  catalogosCel(3, "Cliente, vendedor y precio", 58, "03-cliente-vendedor-precio"),
  catalogosCel(4, "Pedido o cotización", 46, "04-pedido-o-cotizacion"),
  catalogosCel(5, "Comprobantes", 49, "05-comprobantes"),
  catalogosCel(6, "Abrir un comprobante", 47, "06-abrir-comprobante"),
  catalogosCel(7, "El enlace para el cliente", 47, "07-enlace-para-el-cliente"),
  catalogosCel(8, "Completar el pedido del cliente", 51, "08-completar-pedido-del-cliente"),
  catalogosCel(9, "Administrar el catálogo", 53, "09-administrar"),
  asistencia(0, "Asistencia y planilla completo", 598, "00-completo", true),
  asistencia(0, "Introducción", 53, "00-que-es-asistencia"),
  asistencia169(1, "Marcar desde el teléfono", 61, "01-marcar-desde-el-telefono"),
  asistenciaCel(1, "Marcar desde el teléfono", 61, "01-marcar-desde-el-telefono", false, true),
  asistencia(2, "Revisar la quincena", 63, "02-revisar-la-quincena"),
  asistencia(3, "Corregir una marca", 53, "03-corregir-una-marca"),
  asistencia(4, "Justificar una ausencia", 53, "04-justificar-una-ausencia"),
  asistencia(5, "Aprobar horas extra", 59, "05-aprobar-horas-extra"),
  asistencia(6, "La ficha del colaborador", 59, "06-ficha-del-colaborador"),
  asistencia(7, "Cerrar la quincena", 62, "07-cerrar-la-quincena"),
  asistencia(8, "La planilla y los comprobantes", 59, "08-la-planilla-y-comprobantes"),
  asistencia(9, "Horarios, feriados y reglas", 56, "09-horarios-y-feriados"),
  comisiones(0, "Comisiones completo", 556, "00-completo", true),
  comisiones(0, "Introducción", 54, "00-que-es-comisiones"),
  comisiones(1, "Leer la pantalla", 49, "01-leer-la-pantalla"),
  comisiones(2, "Elegir el mes", 42, "02-elegir-el-mes"),
  comisiones(3, "Ver una sola empresa", 42, "03-ver-una-empresa"),
  comisiones(4, "El detalle de un vendedor", 43, "04-detalle-del-vendedor"),
  comisiones(5, "Apagar un descuento este mes", 41, "05-apagar-un-descuento"),
  comisiones(6, "Descargar y enviar", 44, "06-descargar-y-enviar"),
  comisiones(7, "Rango de fechas", 40, "07-rango-de-fechas"),
  comisiones(8, "No pagables, criterios y actualizar", 42, "08-no-pagables-y-actualizar"),
  comisiones(9, "Tasas por vendedor", 42, "09-tasas-por-vendedor"),
  comisiones(10, "Exclusiones de comisión", 51, "10-exclusiones"),
  comisiones(11, "Descuentos fijos", 48, "11-descuentos-fijos"),
  despachos(0, "Despachos completo", 1000, "00-completo", true),
  despachos(0, "Introducción", 64, "00-que-es-despachos"),
  despachos(1, "La lista de pedidos", 77, "01-lista-de-pedidos"),
  despachos(2, "Iniciar la preparación", 54, "02-iniciar-preparacion"),
  despachos(3, "En espera de muestra", 57, "03-espera-de-muestra"),
  despachos(4, "Marcar preparado", 67, "04-marcar-preparado"),
  despachos(5, "Recibir el pedido", 47, "05-recibir-pedido"),
  despachos(6, "Etiquetas de un pedido", 69, "06-etiquetas-de-un-pedido"),
  despachos(7, "Varias facturas en un envío", 57, "07-varias-facturas"),
  despachos(8, "Etiqueta de un traslado", 48, "08-etiqueta-de-traslado"),
  despachos(9, "La lista de etiquetas", 68, "09-lista-de-etiquetas"),
  despachos(10, "Nueva guía de despacho", 88, "10-nueva-guia"),
  despachos(11, "Despachar la guía", 71, "11-despachar-la-guia"),
  despachos(12, "Imprimir y compartir la guía", 48, "12-imprimir-y-compartir"),
  despachos(13, "La lista de guías", 52, "13-lista-de-guias"),
  despachos(14, "Corregir o eliminar una guía", 53, "14-corregir-o-eliminar"),
  despachos(15, "Configuración", 58, "15-configuracion"),
  despachosCel(0, "Despachos completo", 1000, "00-completo", true),
  despachosCel(0, "Introducción", 64, "00-que-es-despachos"),
  despachosCel(1, "La lista de pedidos", 77, "01-lista-de-pedidos"),
  despachosCel(2, "Iniciar la preparación", 53, "02-iniciar-preparacion"),
  despachosCel(3, "En espera de muestra", 56, "03-espera-de-muestra"),
  despachosCel(4, "Marcar preparado", 66, "04-marcar-preparado"),
  despachosCel(5, "Recibir el pedido", 46, "05-recibir-pedido"),
  despachosCel(6, "Etiquetas de un pedido", 71, "06-etiquetas-de-un-pedido"),
  despachosCel(7, "Varias facturas en un envío", 57, "07-varias-facturas"),
  despachosCel(8, "Etiqueta de un traslado", 48, "08-etiqueta-de-traslado"),
  despachosCel(9, "La lista de etiquetas", 67, "09-lista-de-etiquetas"),
  despachosCel(10, "Nueva guía de despacho", 87, "10-nueva-guia"),
  despachosCel(11, "Despachar la guía", 71, "11-despachar-la-guia"),
  despachosCel(12, "Imprimir y compartir la guía", 48, "12-imprimir-y-compartir"),
  despachosCel(13, "La lista de guías", 54, "13-lista-de-guias"),
  despachosCel(14, "Corregir o eliminar una guía", 53, "14-corregir-o-eliminar"),
  despachosCel(15, "Configuración", 60, "15-configuracion"),
  marcacion(0, "Marcación completo", 265, "00-completo", true),
  marcacion(0, "Introducción", 54, "00-que-es-marcacion"),
  marcacion(1, "Marcar la entrada", 51, "01-marcar-la-entrada"),
  marcacion(2, "El almuerzo y la salida", 51, "02-el-almuerzo-y-la-salida"),
  marcacion(3, "Sin señal", 43, "03-sin-senal"),
  marcacion(4, "Errores comunes", 53, "04-errores-comunes"),
  // Renglón propio, aparte de «Cómo se usa» (no entra al completo): `lib/ui/video-instalar-app-2026-11.ts`.
  ...(VIDEO_INSTALAR_APP_2026_11 ? [marcacion(5, "Instalar la app en tu teléfono", 92, "05-instalar-la-app")] : []),
  clientes(0, "Clientes completo", 438, "00-completo", true),
  clientes(0, "Introducción", 56, "00-que-es-clientes"),
  clientes(1, "Leer la lista", 46, "01-leer-la-lista"),
  clientes(2, "Buscar un cliente", 41, "02-buscar"),
  clientes(3, "Ver lo que falta", 45, "03-ver-lo-que-falta"),
  clientes(4, "Ordenar y actualizar", 41, "04-ordenar-y-actualizar"),
  clientes(5, "La ficha del cliente", 49, "05-la-ficha"),
  clientes(6, "Empresa por empresa", 42, "06-detalle-y-pagos"),
  clientes(7, "Completar los datos", 51, "07-completar-datos"),
  clientes(8, "Estado de cuenta y enlaces", 50, "08-estado-de-cuenta-y-enlaces"),
  proveedores(0, "Proveedores completo", 329, "00-completo", true),
  proveedores(0, "Introducción", 58, "00-que-es-proveedores"),
  proveedores(1, "Leer la pantalla", 54, "01-leer-la-pantalla"),
  proveedores(2, "Abrir una empresa", 64, "02-abrir-una-empresa"),
  proveedores(3, "La ficha del proveedor", 55, "03-ficha-del-proveedor"),
  proveedores(4, "Actualizar desde Switch", 42, "04-actualizar"),
  proveedores(5, "Descargar en Excel", 42, "05-descargar-excel"),
  proveedoresCel(0, "Proveedores completo", 323, "00-completo", true),
  proveedoresCel(0, "Introducción", 58, "00-que-es-proveedores"),
  proveedoresCel(1, "Leer la pantalla", 51, "01-leer-la-pantalla"),
  proveedoresCel(2, "Abrir una empresa", 63, "02-abrir-una-empresa"),
  proveedoresCel(3, "La ficha del proveedor", 54, "03-ficha-del-proveedor"),
  proveedoresCel(4, "Actualizar desde Switch", 43, "04-actualizar"),
  proveedoresCel(5, "Descargar en Excel", 42, "05-descargar-excel"),
  ventas(0, "Ventas completo", 580, "00-completo", true),
  ventas(0, "Introducción", 54, "00-que-es-ventas"),
  ventas(1, "Leer el Resumen", 56, "01-leer-el-resumen"),
  ventas(2, "Cambiar el período", 47, "02-cambiar-el-periodo"),
  ventas(3, "Rango de fechas", 46, "03-rango-de-fechas"),
  ventas(4, "Utilidad e histórico", 50, "04-utilidad-y-meses"),
  ventas(5, "Clientes: la lista", 48, "05-clientes-la-lista"),
  ventas(6, "Buscar y filtrar clientes", 43, "06-buscar-y-filtrar-clientes"),
  ventas(7, "Utilidad por cliente", 46, "07-utilidad-por-cliente"),
  ventas(8, "Un cliente", 38, "08-un-cliente"),
  ventas(9, "Productos: qué se vendió", 52, "09-productos"),
  ventas(10, "Filtrar productos", 44, "10-filtrar-productos"),
  ventas(11, "Descargar y actualizar", 37, "11-descargar-y-actualizar"),
  ventasCel(0, "Ventas completo", 546, "00-completo", true),
  ventasCel(0, "Introducción", 54, "00-que-es-ventas"),
  ventasCel(1, "Leer el Resumen", 51, "01-leer-el-resumen"),
  ventasCel(2, "Cambiar el período", 47, "02-cambiar-el-periodo"),
  ventasCel(3, "Rango de fechas", 46, "03-rango-de-fechas"),
  ventasCel(4, "Utilidad e histórico", 51, "04-utilidad-y-meses"),
  ventasCel(5, "Clientes: la lista", 51, "05-clientes-la-lista"),
  ventasCel(6, "Buscar y filtrar clientes", 42, "06-buscar-y-filtrar-clientes"),
  ventasCel(7, "La ficha del cliente", 46, "07-ficha-del-cliente"),
  ventasCel(8, "Productos: qué se vendió", 54, "08-productos"),
  ventasCel(9, "Filtrar productos", 45, "09-filtrar-productos"),
  ventasCel(10, "Descargar y actualizar", 41, "10-descargar-y-actualizar"),
  multifashion(0, "Multifashion completo", 547, "00-completo", true),
  multifashion(0, "Introducción", 55, "00-que-es-multifashion"),
  multifashion(1, "Leer el Resumen", 53, "01-leer-el-resumen"),
  multifashion(2, "Ventas día por día", 46, "02-ventas-diarias"),
  multifashion(3, "Ver otro mes o unos días", 49, "03-elegir-el-periodo"),
  multifashion(4, "La venta de hoy", 43, "04-venta-de-hoy"),
  multifashion(5, "Vendedoras y comisión", 57, "05-vendedoras"),
  multifashion(6, "Mes cerrado: bonos y Excel", 47, "06-mes-cerrado-bonos"),
  multifashion(7, "Metas del equipo", 72, "07-metas"),
  multifashion(8, "Productos", 52, "08-productos"),
  multifashion(9, "Clientes", 56, "09-clientes"),
  multifashionCel(0, "Multifashion completo", 544, "00-completo", true),
  multifashionCel(0, "Introducción", 62, "00-que-es-multifashion"),
  multifashionCel(1, "Leer el Resumen", 52, "01-leer-el-resumen"),
  multifashionCel(2, "Ventas día por día", 44, "02-ventas-diarias"),
  multifashionCel(3, "Ver otro mes o unos días", 50, "03-elegir-el-periodo"),
  multifashionCel(4, "La venta de hoy", 39, "04-venta-de-hoy"),
  multifashionCel(5, "Vendedoras y comisión", 55, "05-vendedoras"),
  multifashionCel(6, "Mes cerrado: bonos", 42, "06-mes-cerrado-bonos"),
  multifashionCel(7, "Metas del equipo", 72, "07-metas"),
  multifashionCel(8, "Productos", 55, "08-productos"),
  multifashionCel(9, "Clientes", 56, "09-clientes"),
  boston(0, "Ventas Boston completo", 257, "00-completo", true),
  boston(0, "Introducción", 51, "00-que-es-ventas-boston"),
  boston(1, "Las tarjetas del Inicio", 47, "01-las-tarjetas-del-inicio"),
  boston(2, "Antigüedad de saldos", 43, "02-antiguedad-de-saldos"),
  boston(3, "Ventas mes a mes", 55, "03-ventas-mes-a-mes"),
  boston(4, "Las tarjetas son puertas", 47, "04-las-tarjetas-son-puertas"),
  referencia(0, "Consulta de artículos completo", 387, "00-completo", true),
  referencia(0, "Introducción", 44, "00-que-es-consulta"),
  referencia(1, "Buscar un modelo", 41, "01-buscar-un-modelo"),
  referencia(2, "Existencias", 49, "02-existencias"),
  referencia(3, "Últimas recepciones", 41, "03-ultimas-recepciones"),
  referencia(4, "Precio, costo y detalle", 55, "04-precio-costo-y-detalle"),
  referencia(5, "Los colores", 40, "05-los-colores"),
  referencia(6, "Un color o varios códigos", 51, "06-un-color-o-varios"),
  referencia(7, "Actualizar y descargar", 48, "07-actualizar-y-excel"),
  referenciaCel(0, "Consulta de artículos completo", 388, "00-completo", true),
  referenciaCel(0, "Introducción", 44, "00-que-es-consulta"),
  referenciaCel(1, "Buscar un modelo", 41, "01-buscar-un-modelo"),
  referenciaCel(2, "Existencias", 49, "02-existencias"),
  referenciaCel(3, "Últimas recepciones", 41, "03-ultimas-recepciones"),
  referenciaCel(4, "Precio, costo y detalle", 55, "04-precio-costo-y-detalle"),
  referenciaCel(5, "Los colores", 41, "05-los-colores"),
  referenciaCel(6, "Un color o varios códigos", 51, "06-un-color-o-varios"),
  referenciaCel(7, "Actualizar y descargar", 48, "07-actualizar-y-excel"),
  usuarios(0, "Usuarios completo", 520, "00-completo", true),
  usuarios(0, "Introducción", 52, "00-que-es-usuarios"),
  usuarios(1, "Leer la lista", 47, "01-leer-la-lista"),
  usuarios(2, "Crear un usuario", 52, "02-nuevo-usuario"),
  usuarios(3, "Rol, empresa y permisos", 60, "03-rol-y-permisos"),
  usuarios(4, "Alguien que marca asistencia", 62, "04-marca-asistencia"),
  usuarios(5, "Contraseña y vendedor en Switch", 44, "05-editar-clave-y-vendedor"),
  usuarios(6, "Desactivar y dar de baja", 49, "06-desactivar-y-baja"),
  usuarios(7, "Sesiones activas", 48, "07-sesiones-activas"),
  usuarios(8, "Novedades", 43, "08-novedades"),
  usuarios(9, "Actividad", 46, "09-actividad"),
  usuariosCel(0, "Usuarios completo", 524, "00-completo", true),
  usuariosCel(0, "Introducción", 53, "00-que-es-usuarios"),
  usuariosCel(1, "Leer la lista", 47, "01-leer-la-lista"),
  usuariosCel(2, "Crear un usuario", 52, "02-nuevo-usuario"),
  usuariosCel(3, "Rol, empresa y permisos", 60, "03-rol-y-permisos"),
  usuariosCel(4, "Alguien que marca asistencia", 62, "04-marca-asistencia"),
  usuariosCel(5, "Contraseña y vendedor en Switch", 44, "05-editar-clave-y-vendedor"),
  usuariosCel(6, "Desactivar y dar de baja", 49, "06-desactivar-y-baja"),
  usuariosCel(7, "Sesiones activas", 48, "07-sesiones-activas"),
  usuariosCel(8, "Novedades", 45, "08-novedades"),
  usuariosCel(9, "Actividad", 47, "09-actividad"),
  gastos(0, "Gastos completo", 428, "00-completo", true),
  gastos(0, "Introducción", 49, "00-que-es-gastos"),
  gastos(1, "Leer la lista", 46, "01-leer-la-lista"),
  gastos(2, "Hasta dónde está cargada", 48, "02-hasta-donde-esta-cargada"),
  gastos(3, "Cambiar de mes", 37, "03-cambiar-de-mes"),
  gastos(4, "El detalle de una empresa", 51, "04-detalle-de-una-empresa"),
  gastos(5, "Buscar una cuenta", 38, "05-buscar-una-cuenta"),
  gastos(6, "Saldos de banco", 47, "06-saldos-de-banco"),
  gastos(7, "Cargar un saldo", 45, "07-cargar-un-saldo"),
  gastos(8, "Corregir un saldo", 54, "08-corregir-un-saldo"),
  plantilla(0, "Plantilla Switch completo", 709, "00-completo", true),
  plantilla(0, "Introducción", 55, "00-que-es"),
  plantilla(1, "Subir el archivo del proveedor", 73, "01-subir"),
  plantilla(2, "Descripciones nuevas y avisos", 74, "02-descripciones-avisos"),
  plantilla(3, "Calcular los precios", 73, "03-precios"),
  plantilla(4, "Temporada y descargar la plantilla", 62, "04-descargar"),
  plantilla(5, "Reebok", 78, "05-reebok"),
  plantilla(6, "Facturas de tienda", 64, "06-tienda"),
  plantilla(7, "El historial de descargas", 47, "07-historial"),
  plantilla(8, "Tallas por pedido", 57, "08-tallas-pedido"),
  plantilla(9, "Detalle por bulto desde un Excel", 45, "09-detalle-bulto"),
  plantilla(10, "Configuración", 62, "10-configuracion"),
  vistaGeneral(0, "Inicio y Vista general completo", 561, "00-completo", true),
  vistaGeneral(0, "Introducción", 44, "00-que-es"),
  vistaGeneral(1, "El Inicio", 48, "01-el-inicio"),
  vistaGeneral(2, "Abrir un módulo y volver", 44, "02-abrir-y-volver"),
  vistaGeneral(3, "La búsqueda global", 53, "03-buscar"),
  vistaGeneral(4, "Atajos de la búsqueda", 51, "04-atajos-de-busqueda"),
  vistaGeneral(5, "El Inicio en el celular", 49, "05-en-el-celular"),
  inicio(0, "Introducción", 44, "00-que-es"),
  inicio(1, "El Inicio", 48, "01-el-inicio"),
  inicio(2, "Abrir un módulo y volver", 44, "02-abrir-y-volver"),
  inicio(3, "La búsqueda global", 53, "03-buscar"),
  inicio(4, "Atajos de la búsqueda", 51, "04-atajos-de-busqueda"),
  inicio(5, "El Inicio en el celular", 49, "05-en-el-celular"),
  vistaGeneral(6, "La Vista general y el mes", 42, "06-vista-general-el-mes"),
  vistaGeneral(7, "Las seis tarjetas", 60, "07-las-seis-tarjetas"),
  vistaGeneral(8, "Inventario y gastos", 53, "08-inventario-y-gastos"),
  vistaGeneral(9, "Ventas y rentabilidad por empresa", 58, "09-ventas-y-rentabilidad"),
  vistaGeneral(10, "Alertas", 39, "10-alertas"),
];

// 🔑 «Reportar un problema» (3-dic-2026): UN solo archivo (`ayuda-general/`) que cierra
// la lista de todo módulo con videos, en cada formato que tenga; Inicio incluido.
// `vertical` va como los otros renglones de esa lista (el archivo es 16:9).
const REPORTAR_UN_PROBLEMA = { titulo: "Reportar un problema", segundos: 98, video: "ayuda-general/reportar-un-problema.mp4", miniatura: "ayuda-general/reportar-un-problema.jpg" };
for (const modulo of new Set(VIDEOS_AYUDA.map((v) => v.modulo))) {
  const delModulo = VIDEOS_AYUDA.filter((v) => v.modulo === modulo);
  const formatos = new Set(delModulo.flatMap((v) => (v.formato ? [v.formato] : [])));
  for (const formato of formatos.size ? formatos : [undefined]) {
    const lista = delModulo.filter((v) => !v.completo && (!formato || !v.formato || v.formato === formato));
    if (lista.length) VIDEOS_AYUDA.push({ modulo, ...(formato ? { formato } : {}), orden: Math.max(...lista.map((v) => v.orden)) + 1, ...REPORTAR_UN_PROBLEMA });
  }
}

/** Los videos de un módulo: la lista en orden y el completo aparte. */
export function videosDelModulo(
  modulo: string,
  formato: FormatoVideos = "computadora",
): { lista: VideoAyuda[]; completo: VideoAyuda | null; formato: FormatoVideos } {
  const delModulo = VIDEOS_AYUDA.filter((v) => v.modulo === modulo);
  // Un módulo con UNA sola versión (Marcación: solo teléfono) abre en la que tiene.
  if (!delModulo.some((v) => !v.formato || v.formato === formato)) {
    const otra = delModulo.find((v) => v.formato)?.formato;
    if (otra) formato = otra;
  }
  const del = delModulo.filter((v) => !v.formato || v.formato === formato);
  return {
    lista: del.filter((v) => !v.completo).sort((a, b) => a.orden - b.orden),
    completo: del.find((v) => v.completo) ?? null,
    formato,
  };
}

export const tieneVideos = (modulo: string): boolean => VIDEOS_AYUDA.some((v) => v.modulo === modulo && !v.completo);

/** ¿Tiene versión de teléfono Y otra de computadora? Solo ahí el panel ofrece
 *  cambiar de formato (Marcación tiene solo la de teléfono: no hay a qué cambiar). */
export const tieneFormatoCelular = (modulo: string): boolean =>
  VIDEOS_AYUDA.some((v) => v.modulo === modulo && v.formato === "celular") &&
  VIDEOS_AYUDA.some((v) => v.modulo === modulo && v.formato !== "celular");

/** 0:57 · 9:28 */
export function duracion(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** «Introducción» · «2. Registrar un gasto» */
export const tituloEnLista = (v: Pick<VideoAyuda, "orden" | "titulo">): string =>
  v.orden > 0 ? `${v.orden}. ${v.titulo}` : v.titulo;
