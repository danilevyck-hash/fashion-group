// ═══════════════════════════════════════════════════════════════════════════
//   🔴 QUÉ SE PIERDE SI SE PIERDE — la clasificación de TODA la base.
//
//   Módulo PURO (ni Supabase ni red): lo lee el candado que pone el build
//   ROJO cuando nace una tabla que nadie clasificó, o cuando alguien saca del
//   respaldo una tabla que no se puede volver a conseguir.
// ═══════════════════════════════════════════════════════════════════════════
//
// ── EL HUECO QUE ESTO CIERRA (medido el 5-sep-2026) ─────────────────────────
// El respaldo tenía 56 tablas de las 136 que existen. Afuera quedaban, entre
// otras, **las 6.081 marcaciones del reloj de asistencia**: las manda el reloj,
// son append-only y NO se pueden volver a pedir a ninguna parte. Si se perdían,
// se perdía la asistencia de todos. Y con ellas el módulo Asistencia entero,
// los saldos de banco que escribe contabilidad a mano, la configuración de
// comisiones, los tres catálogos nuevos (Tommy, Calvin, Joybees) y hasta el
// catálogo de Reebok, que la documentación daba por respaldado y no lo estaba.
//
// 🔑 El hueco no existió por descuido: existió porque **nada avisaba**. Una
// tabla nueva nacía en una migración y el respaldo no se enteraba nunca. Este
// archivo, más `backup-nada-sin-copia.test.ts`, es el arreglo de verdad: una
// tabla nueva que nadie clasifique pone el build rojo ANTES de llegar a
// producción.
//
// ── LAS CINCO CLASES, y qué obliga cada una ─────────────────────────────────
//
//   `personas`   la escriben personas — o un aparato nuestro, como el reloj —,
//                o guarda una ventana que su fuente ya no sirve. Sin copia, la
//                pérdida es REAL y definitiva. 🔴 OBLIGATORIA en el respaldo.
//   `congelada`  ya nadie la escribe y su origen no existe más (un CSV viejo,
//                un módulo retirado). 🔴 OBLIGATORIA en el respaldo.
//   `switch`     la reescribe un sync desde Switch: se puede volver a bajar.
//                Respaldarla es una decisión de costo, no de riesgo.
//   `bitacora`   registro de operación (quién corrió qué, qué falló, quién
//                entró). Se regenera sola y envejece a propósito. Fuera.
//   `retirada`   tabla muerta: sin lectores ni escritores. Fuera.
//   `vista`      vista o materializada. NUNCA se respalda: se recalcula.
//
// ⚠️ La clase mira LO QUE SE PIERDE, no quién escribe. `egresos_varios` la baja
// un sync de Switch y aun así es `personas`: el reporte se reemplaza mes a mes
// (`egresos_reemplazar_mes`), así que acá solo vive la ventana cargada y los
// meses viejos no vuelven. Lo mismo los catálogos públicos: el PRECIO lo manda
// Switch, pero la foto, el badge y el nombre a mano no tienen otra fuente.

/** Lo que se pierde si se pierde. Ver el encabezado. */
export type ClaseDeTabla = "personas" | "congelada" | "switch" | "bitacora" | "retirada" | "vista";

/** Las clases que OBLIGAN a estar en el respaldo. */
export const CLASES_QUE_OBLIGAN: readonly ClaseDeTabla[] = ["personas", "congelada"];

// ─── `personas` — sin copia, la pérdida es real ─────────────────────────────
export const TABLAS_PERSONAS = [
  // ── Asistencia y planilla. El módulo ENTERO estuvo fuera del respaldo.
  // 🔴 `asistencia_marcaciones` es la peor de todas: la manda el reloj, es
  // append-only y el reloj NO reenvía el pasado.
  "asistencia_marcaciones",
  "asistencia_correcciones",
  // 🔴 La entrada autorizada por día (24-sep-2026): la escribe una persona,
  // con motivo y firma, y de ella sale hora extra que se paga.
  "asistencia_entradas_autorizadas",
  "asistencia_personas",
  "asistencia_horarios",
  "asistencia_horas_extra_aprobadas",
  "asistencia_justificaciones",
  "asistencia_vacaciones",
  "asistencia_feriados",
  // 🔴 Recordatorios de Marcación (16-nov-2026): los escribe cada persona
  // desde su teléfono; sin copia, cada quien tendría que volver a prenderlos.
  "marcacion_recordatorios",
  "marcacion_push_suscripciones",
  // Avisos push por usuario (25-nov-2026): «Muestras pedidas» a Rey y Edwin.
  "push_suscripciones_usuario",
  // El singleton con TODA la parametrización del cálculo (id = 1).
  "asistencia_reglas",
  "asistencia_planilla_manual",
  // 🔴 Los renglones de «Otros servicios» (15-sep-2026): plata que se SUMA al
  // neto y que NO se puede volver a conseguir de ningún lado — la escribe una
  // persona a mano, con su concepto.
  "asistencia_otros_servicios",
  // 🔴 EL DÍA LIBRE DE LA EMPRESA (17-sep-2026). Las dos: la DEUDA la escribe
  // una persona al cargar el día libre y su monto está CONGELADO —no se puede
  // recalcular desde ningún lado, porque la rata de hoy ya no es la de ese
  // día—; el PAGO lo escribe el cierre y es lo ÚNICO que impide que las mismas
  // horas extra paguen dos veces la misma deuda. Sin copia, la pérdida es real
  // y mueve plata en las dos direcciones.
  "asistencia_dia_libre_deuda",
  "asistencia_dia_libre_pago",
  "asistencia_prestamo_aprobado",
  // 🔴 LOS PUNTOS DE REFERENCIA DE LA MARCACIÓN (25-sep-2026). Son pocas filas,
  // pero ninguna se puede volver a conseguir sola: el NOMBRE («City Mall
  // David») y la coordenada los puso una persona, y no están en ningún otro
  // lado. Sin ella se pierde el «a N km» de las marcas lejanas.
  "asistencia_lugares_referencia",
  "asistencia_reparto_empresa",
  "asistencia_aprobador_empresa",
  "asistencia_planilla_guardada",
  "asistencia_planilla_guardada_linea",
  // 🔴 EL AMARRE ENTRE UN CIERRE Y EL PAGO DE PRÉSTAMO QUE ESE CIERRE ESCRIBIÓ.
  //
  // No la escribe una persona: la escribe el cierre. Va igual al respaldo, y
  // por una razón concreta — es lo ÚNICO que impide que cerrar dos veces cobre
  // dos veces. Sin ella, un `prestamos_movimientos` restaurado quedaría sin su
  // amarre y el próximo cierre volvería a descontarle a la gente una plata que
  // ya se le había descontado. No se puede volver a derivar de ningún lado:
  // sabe qué movimiento salió de qué cuadro, y eso no está escrito en otra
  // parte.
  "asistencia_planilla_prestamo",
  // 🔴 QUÉ CÓDIGOS DEL RELOJ SE ESCONDEN. Lo decide una PERSONA y no se puede
  // volver a derivar de ningún lado: el reloj nunca manda el nombre (0 de 1.000
  // marcaciones lo traen), así que un código sin ficha se ve igual que una
  // persona nueva. Si se pierde, la basura (39, 55, 9999) vuelve a contarse
  // como trabajo pendiente y hay que decidirlo todo otra vez.
  "asistencia_codigos_ignorados",
  // 🔴 QUÉ NÚMERO DE QUÉ RELOJ ES DE QUIÉN (11-nov-2026). Lo decide una persona
  // y no se deriva de nada: el 5 de Boston es Jorman y el 5 de Multifashion es
  // Silenys. Sin esto, las marcas de una vuelven a caer en los días del otro.
  "asistencia_codigo_por_reloj",
  "asistencia_dispositivos",

  // ── Gastos y banco
  // 🔴 Los saldos de banco los escribe contabilidad A MANO: no hay de dónde
  // volver a sacarlos.
  "bancos_saldos",
  // ⚠️ La baja un sync, pero se REEMPLAZA mes a mes: acá solo vive la ventana
  // cargada y los meses viejos ya no están en el reporte de Switch.
  "egresos_varios",
  // La bitácora de qué corrida trajo qué mes. Es lo único que distingue «este
  // mes no tuvo movimientos» de «no sabemos nada» — y eso no se re-deriva.
  "egresos_importaciones",
  "gastos_categorias",

  // ── Comisiones (la configuración que decide a quién se le paga)
  "comision_exclusion",
  // 11-nov-2026: la comisión de UNA factura pasada a otro vendedor, a mano.
  "comision_factura_vendedor",
  "comision_vendedor_alias",
  "comision_vendedor_tasa",
  // 24-nov-2026: la tasa de un vendedor en UNA empresa desde un mes. Escritas a mano.
  "comision_vendedor_tasa_excepcion",
  "comision_descuentos_fijos",
  "comision_descuento_excepciones",

  // ── Proveedores: qué filas de Switch son el MISMO proveedor. Lista escrita a
  // mano y revisada una por una por Daniel (6-sep-2026); Switch no tiene de
  // dónde volver a sacarla — de hecho es lo que Switch tiene mal.
  "proveedor_amarre",

  // ── Marketing: quién es quién entre los proveedores de las facturas
  // («Krysthel», «Kristel» y «Changalo» son uno solo). Lista escrita a mano por
  // Daniel el 6-oct-2026; de ninguna otra parte se puede volver a sacar.
  "mk_proveedor_alias",

  // ── Catálogos públicos: el precio lo manda Switch, pero la FOTO, el badge y
  // el nombre a mano no tienen otra fuente. `products` es el de Reebok — la
  // documentación lo daba por respaldado y no lo estaba.
  "products",
  "tommy_products",
  "calvin_products",
  "joybees_products",
  "fg_catalogo_publico_switch",
  // El mapa `rubro de Switch → categoría del catálogo Reebok` (17-sep-2026).
  // Lo escribe Daniel a mano en Catálogos › Reebok y NO se puede volver a
  // conseguir: Switch manda el rubro, no dice a qué cajón del catálogo va.
  "reebok_rubro_categoria",

  // ── Pedidos y cotizaciones (los arman clientes y vendedores)
  "reebok_orders",
  "reebok_order_items",
  "reebok_pedidos_publicos",
  "tommy_orders",
  "tommy_order_items",
  "tommy_pedidos_publicos",
  "calvin_orders",
  "calvin_order_items",
  "calvin_pedidos_publicos",
  "joybees_orders",
  "joybees_order_items",
  "joybees_pedidos_publicos",
  // El at-most-once del envío a Switch: es el registro de qué se mandó y qué no.
  "reebok_switch_envios",
  "tommy_switch_envios",
  "calvin_switch_envios",
  "joybees_switch_envios",

  // ── Depurador
  "depurador_descripciones",
  "carga_history",
  "tienda_marca_formulas",
  "tienda_rubro_formulas",
  "marca_formulas",
  "marca_rubro_formulas",

  // ── CXC, clientes y cobranza
  "cxc_uploads",
  "cxc_client_overrides",
  "cxc_favorites",
  "cxc_contact_log",
  "cxc_emails_enviados",
  "cxc_estado_cuenta_automatico",
  "clientes_master",

  // ── Cheques / Recordatorios
  "cheques",
  "cheque_vendedores",
  "recordatorios",

  // ── Reclamos
  "reclamos",
  "reclamo_items",
  "reclamo_settlements",
  "reclamo_contactos",
  "reclamo_fotos",
  "reclamo_seguimiento",

  // ── Guías
  "guia_transporte",
  "guia_items",
  "guias_destino_cliente",
  // «Pausar Switch» (26-nov-2026): la escribe Daniel, y la cola de pedidos
  // que esperaron la pausa no se puede volver a conseguir.
  "switch_pausas",
  "switch_pausa_pedidos",
  // La lista general de destinos que ofrece el campo Dirección (7-sep-2026).
  // La escriben personas —Angela y Andrea al armar una guía— y NO se puede
  // volver a conseguir: antes vivía en el localStorage de cada navegador.
  "guias_destino_lista",
  // 🔴 Las etiquetas de las cajas (18-sep-2026). Las escribe una persona al
  // etiquetar —cuántas cajas lleva CADA factura, con qué numeración y a qué
  // destino— y NO se pueden volver a conseguir de ningún lado: Switch no sabe
  // de cajas y `guia_items.bultos` es un número por renglón que nace después.
  "guias_etiquetas",
  // Guías › Pedidos (5-oct-2026): lo que marcó bodega, con quién y cuándo.
  "pedidos_bodega_estado",
  // 🔴 En qué bulto quedó cada línea del pedido (6-oct-2026). La escribe una
  // PERSONA —bodega, con las casillas y «Poner en bulto…»— y NO se puede volver
  // a conseguir de ningún lado: Switch manda las líneas, pero no sabe nada de
  // bultos. Las líneas (`pedidos_lineas`) sí vuelven a bajar: van en `switch`.
  "pedidos_linea_bulto",
  // 🔴 Las muestras por referencia (24-nov-2026): las pide bodega y las marca
  // el vendedor —quién y cuándo—. Switch no sabe nada de muestras.
  "pedidos_muestras",
  // 🔴 Facturas quitadas a mano de «Facturados» (27-nov-2026): quién y cuándo
  // las sacó o las devolvió. Lo decide una persona; no se puede reconstruir.
  "guias_facturas_quitadas",
  // 🔴 Las tallas y la curva de caja de los despachos del proveedor (13-nov-2026).
  // Salen de los correos de ASW, y el buzón solo guarda desde el 9-mar-2026: lo
  // que se cargó de un correo que ya no está no vuelve de ningún lado.
  "despacho_tallas",
  "transportistas",
  // 🔴 La lista de «Despachado por» (19-sep-2026). La escriben personas en
  // Guías › Configuración y NO se puede volver a conseguir: antes vivía mitad
  // en una constante del código y mitad en el localStorage de cada navegador.
  "guias_despachadores",

  // ── Caja menuda
  "caja_periodos",
  "caja_gastos",
  "caja_categorias",
  "caja_responsables",
  // La foto (o el PDF) del recibo: la sube una persona y NO se puede volver a
  // conseguir — el papel ya se tiró. El ARCHIVO vive en el bucket privado
  // `caja-recibos`, que entra a la réplica de Storage; esta fila es la que dice
  // de qué gasto es.
  "caja_gasto_fotos",

  // ── Préstamos
  "prestamos_empleados",
  "prestamos_movimientos",

  // ── Marketing
  "mk_facturas",
  "mk_marcas",
  "mk_proyectos",
  "mk_factura_marcas",
  "mk_entregas_muebles",
  "mk_entrega_items",
  "mk_inventario_productos",
  "mk_adjuntos",
  "mk_periodos",
  "mk_periodo_documentos",
  "mk_impulsadoras",
  "mk_impulsadora_marcas",
  "mk_mobiliario_notas_proveedor",
  "mk_comprobantes_pago",

  // ── Multifashion (las metas se escriben a mano)
  // 🔴 `multifashion_contactos` (16-sep-2026): a quién ya le escribió la
  // tienda. Lo escribe una PERSONA al apretar el botón de WhatsApp y NO se
  // puede volver a deducir de ningún lado — Switch no sabe nada de esto.
  // Perderla es perder el «no le vuelvas a escribir, ya le escribiste».
  "multifashion_contactos",
  "multifashion_metas",
  "multifashion_meta_participantes",
  // El amarre de las vendedoras con DOS códigos en Switch (6-sep-2026). Lo
  // escribe una PERSONA a mano (hoy, por migración): Switch no lo manda y no se
  // puede volver a deducir de ningún lado.
  "multifashion_vendedora_alias",

  // ── Ventas / vendedores
  "vendedores",
  "vendor_assignments",
  "ventas_metas",

  // ── Usuarios y configuración
  "fg_users",
  "role_permissions",
  "app_settings",
  "contactos_email",
  "fg_user_switch_vendedor",
  "fg_user_module_order",

  // ── Auditoría de acciones. No es una bitácora de máquina: es el único
  // registro de QUIÉN hizo qué, y no se regenera.
  "activity_logs",
] as const;

// ─── `congelada` — nadie la escribe y su origen ya no existe ────────────────
export const TABLAS_CONGELADAS = [
  // 🩸 Marketing › la marca POR PROYECTO del modelo viejo (22-sep-2026): sin
  // lectores ni escritores en `src/`, 5 filas que no se borran (patrón
  // `mayor_lineas`). La marca es del GASTO (`lib/marketing/gasto.ts`).
  "mk_proyecto_marcas",
  // El CSV viejo de ventas y de CXC. No re-derivables de Switch.
  "ventas_raw",
  "cxc_rows",
  // Multifashion antes de que su fuente pasara a `switch_facturas` (congelada el
  // 26-jul-2026). Mientras las 15.819 filas existan, el respaldo es la única
  // copia que las protege. Cuando se decida borrar la tabla, sale de acá y del
  // respaldo en el MISMO cambio — nunca antes.
  "multifashion_tickets",
  // El mayor contable se retiró el 13-ago-2026. Las tablas NO se borran (hay
  // test que pone el build rojo si una migración las dropea) y su sync ya no
  // existe: sin copia, no vuelven.
  "mayor_lineas",
  "mayor_importaciones",
  // La libreta de clientes escrita A MANO antes de que el directorio viniera de
  // Switch (33 fichas, la última del 28-may-2026). Se retiró de la app el
  // 5-sep-2026 —su último lector eran las sugerencias del pedido de catálogo—
  // y Daniel dijo «bórralo», pero son datos que tecleó una persona: la tabla se
  // queda, nadie la lee ni la escribe, y sigue en el respaldo.
  "directorio_clientes",
] as const;

// ─── `switch` — se puede volver a bajar ─────────────────────────────────────
// Respaldar una de estas es una decisión de COSTO. Cuál se respalda y cuál no
// está en `SWITCH_DATASETS` del route, con el motivo al lado.
export const TABLAS_SWITCH = [
  "switch_pedidos",
  // Las líneas de un pedido (6-oct-2026), de `/apipedido/info`. Se vuelven a
  // bajar al abrir el pedido, así que no obligan respaldo; lo que NO vuelve es
  // en qué bulto las puso bodega (`pedidos_linea_bulto`, en `personas`).
  "pedidos_lineas",
  "switch_facturas",
  "switch_factura_lineas",
  "switch_factura_utilidad",
  "switch_recibos",
  "switch_estadocuenta",
  // El `saldoTotal` que Switch manda con cada estado de cuenta y que hasta el
  // 9-sep-2026 se tiraba. Se vuelve a bajar con el sync: es de Switch.
  "switch_estadocuenta_saldo",
  "switch_proveedor_estadocuenta",
  "switch_clientes",
  "switch_articulo_diario",
  "switch_articulo_info",
  "switch_articulo_marca",
  "switch_costo_diario",
  "switch_ingresos_mercancia",
  // El diccionario de cuentas contables: lo reescribe entero el cron de egresos.
  "cuentas_contables",
  // Tallas y existencia del catálogo Reebok: las escribe el sync, campo por
  // campo. Igual viaja en el respaldo, pegada a `products`: restaurar el
  // catálogo sin las tallas deja media pantalla.
  "inventory",
  // Caché del arqueo de caja de Multifashion (para no gastar la sesión única).
  "multifashion_caja_diaria",
] as const;

// ─── `bitacora` — se regenera sola, envejece a propósito ────────────────────
export const TABLAS_BITACORA = [
  // Recordatorios de Marcación ya mandados (16-nov-2026): solo el anti-duplicado del día.
  "marcacion_avisos_enviados",
  // Cómo le fue a cada corrida de sync. Se PODA a propósito
  // (`podar_switch_sync_log`): respaldarla sería guardar lo que decidimos tirar.
  "switch_sync_log",
  "multifashion_sync_log",
  "cron_heartbeats",
  "cron_email_errors",
  "data_integrity_checks",
  // 🔴 `user_sessions` NO se respalda a propósito: son tokens de sesión vivos.
  // Sacarlos del proyecto es repartir credenciales, y una sesión perdida se
  // arregla volviendo a entrar.
  "user_sessions",
  "login_attempts",
  // 🔴 El conector de Claude (28-nov-2026): permisos de entrada vivos y las
  // apps que se registran solas. Igual que `user_sessions`: son credenciales,
  // no se reparten en un respaldo; si se pierden, se vuelve a conectar.
  "conector_claude_clientes",
  "conector_claude_tokens",
  // Quién ya cerró cada aviso de «qué cambió» (9-sep-2026). Es `bitacora` y no
  // `personas` a propósito: cerrar un aviso es UN CLIC, no un dato tecleado. Si
  // se perdiera, la tira vuelve a salir una vez y ya — nadie pierde trabajo. Y
  // a los 30 días la novedad caduca sola, así que la fila deja de significar
  // nada por su cuenta. Ver `src/lib/novedades/lista.ts`.
  "novedades_vistas",
  // 🔴 Quién abrió cada módulo, por día y aparato (25-sep-2026). Es `bitacora`
  // de manual: la escribe la propia app al navegar, se regenera sola en cuanto
  // la gente vuelve a usar el sistema y envejece a propósito —el cron
  // `cleanup-sessions` borra lo de más de 180 días—. Respaldarla sería guardar
  // lo que ya decidimos tirar. Ver `src/lib/visitas/registro.ts`.
  "visitas_modulo",
  // «Reportar un problema» (3-dic-2026). Es `bitacora` y no `personas`: cada
  // reporte ya le llega a Daniel por Telegram con su captura y su texto, y lo
  // guardado aquí es el rastro de operación de ese aviso. Si se perdiera, nadie
  // pierde trabajo. Ver `src/lib/reportar-problema/`.
  "reportes_problema",
] as const;

// ─── `retirada` — tabla muerta ──────────────────────────────────────────────
export const TABLAS_RETIRADAS = [
  // Los gastos por empresa/mes/categoría del módulo viejo. Vista General dejó
  // de leerla (0 filas) cuando `egresos_varios` pasó a ser la fuente única.
  "empresa_gastos_mensuales",
  // Carrito de Reebok del lado del servidor: hoy el carrito vive en el
  // navegador. 0 filas y ni un lector.
  "reebok_cart",
  // 🩸 Packing Lists — módulo RETIRADO el 10-sep-2026. Daniel, textual:
  // *«packing list no se usa, eliminar»*. Las dos tablas tienen **0 filas**
  // desde el 14-may-2026, cuando el cron viejo borró de verdad las 28 que
  // había; en toda su historia lo usó UNA persona (daniel), 7 cargas y 3
  // borrados entre el 18 y el 22-abr-2026. Estuvieron clasificadas `personas`
  // y dentro del respaldo hasta hoy: salen porque no hay una sola fila que
  // proteger y ya no existe pantalla que las escriba. 🔴 Las TABLAS NO se
  // dropean (patrón `mayor_lineas`) y hay candado que pone el build rojo si
  // una migración las borra: `packing-lists-retirado.test.ts`.
  "packing_lists",
  "pl_items",
  // 🩸 Los motivos personalizados de Reclamos — RETIRADOS el 20-sep-2026. La
  // tabla tiene **0 filas en toda su historia** y su ruta
  // (`GET/POST /api/reclamos/motivos`) no tenía un solo llamador desde `src/`:
  // los motivos son la lista cerrada de seis desde el rediseño del 10-sep. Una
  // puerta sin botón no es una puerta, es una dirección que alguien podría
  // saber. Estuvo clasificada `personas` y dentro del respaldo hasta hoy: sale
  // porque no hay una sola fila que proteger y ya no existe pantalla que la
  // escriba. 🔴 La TABLA NO se dropea (patrón `mayor_lineas`, `cxc_favorites`)
  // y hay candado que pone el build rojo si una migración la borra:
  // `reclamos-puertas-sin-boton.test.ts`.
  "reclamo_custom_motivos",
] as const;

// ─── `vista` — nunca se respalda ────────────────────────────────────────────
export const VISTAS = [
  "_multifashion_sf_vw",
  "calvin_pedidos_unificado_vw",
  "clientes_agregado_12m_vw",
  "clientes_empresa_12m_vw",
  "egresos_varios_mensual_v",
  "joybees_pedidos_unificado_vw",
  "mayor_gastos_mensual_v",
  "reebok_pedidos_unificado_vw",
  "switch_articulo_diario_tipos_sin_clasificar",
  "switch_costo_unificado_v2",
  "switch_costo_unificado_vw",
  "switch_estadocuenta_aging",
  "switch_estadocuenta_aging_boston",
  "switch_estadocuenta_aging_mv",
  "switch_estadocuenta_dias_anomalo",
  "switch_estadocuenta_tipos_sin_clasificar",
  "switch_facturas_cobertura_mensual",
  "switch_facturas_tipos_sin_clasificar",
  "switch_ultima_compra_cliente_v1",
  "switch_ultimo_pago_cliente_v2",
  "switch_ventas_unificado_vw",
  "tommy_pedidos_unificado_vw",
  "ventas_rollup_mensual_mv",
] as const;

/** Toda la base, clasificada. Foto de producción del 5-sep-2026: 136 tablas +
 *  23 vistas/materializadas = 159 relaciones. */
export const CLASIFICACION: Readonly<Record<string, ClaseDeTabla>> = Object.freeze({
  ...Object.fromEntries(TABLAS_PERSONAS.map((t) => [t, "personas" as const])),
  ...Object.fromEntries(TABLAS_CONGELADAS.map((t) => [t, "congelada" as const])),
  ...Object.fromEntries(TABLAS_SWITCH.map((t) => [t, "switch" as const])),
  ...Object.fromEntries(TABLAS_BITACORA.map((t) => [t, "bitacora" as const])),
  ...Object.fromEntries(TABLAS_RETIRADAS.map((t) => [t, "retirada" as const])),
  ...Object.fromEntries(VISTAS.map((t) => [t, "vista" as const])),
});

/** ¿Esta tabla TIENE que estar en el respaldo? */
export function obligaRespaldo(tabla: string): boolean {
  const clase = CLASIFICACION[tabla];
  return clase !== undefined && (CLASES_QUE_OBLIGAN as readonly string[]).includes(clase);
}

/** Las que obligan, en orden alfabético. */
export function tablasQueObliganRespaldo(): string[] {
  return Object.keys(CLASIFICACION).filter(obligaRespaldo).sort();
}

// ─── 🩸 LA PAGINACIÓN SILENCIOSA ────────────────────────────────────────────
//
// El respaldo pagina de a 1.000 con `.order()`, y PostgREST sin un orden
// determinista puede saltear filas entre página y página. El route ordena por
// la llave primaria REAL de cada tabla: `columnasDeOrden()`, que lee esta
// lista y si la tabla no está, usa `id`.
//
// 🔴 Hasta el 8-oct-2026 el route tenía su propia copia de esta lista
// (`ORDER_BY`) y una tabla nueva sin `id` que nadie anotaba en las dos rompía
// el respaldo: `mk_proveedor_alias` lo tumbó a 500 el 8-oct. Ahora hay una sola
// lista, y `backup-nada-sin-copia.test.ts` (parte D) lee las migraciones y pone
// el build ROJO si una tabla respaldada no tiene la columna por la que se ordena.
//
// Foto de producción del 5-sep-2026 (`pg_constraint`, contype='p'). Solo las
// que NO son `id`: todas las demás tienen `id` y les alcanza el default.
export const PK_QUE_NO_ES_ID: Readonly<Record<string, readonly string[]>> = Object.freeze({
  app_settings: ["key"],
  asistencia_aprobador_empresa: ["usuario", "empresa"],
  asistencia_codigos_ignorados: ["empleado_codigo"],
  asistencia_dispositivos: ["dispositivo"],
  asistencia_feriados: ["fecha"],
  marcacion_recordatorios: ["empleado_codigo", "marca"],
  marcacion_avisos_enviados: ["empleado_codigo", "fecha", "marca"],
  asistencia_horarios: ["empleado_codigo"],
  asistencia_horas_extra_aprobadas: ["empleado_codigo", "fecha"],
  asistencia_lugares_referencia: ["empresa_key"],
  asistencia_personas: ["empleado_codigo"],
  asistencia_planilla_manual: ["quincena", "empleado_codigo"],
  asistencia_prestamo_aprobado: ["quincena", "empleado_codigo"],
  asistencia_reparto_empresa: ["empleado_codigo", "empresa"],
  comision_vendedor_alias: ["nombre_switch"],
  comision_vendedor_tasa: ["vendedor_nombre"],
  comision_vendedor_tasa_excepcion: ["vendedor_nombre", "empresa_key", "vigente_desde"],
  cron_heartbeats: ["cron_name"],
  cuentas_contables: ["empresa_key", "cuenta"],
  fg_catalogo_publico_switch: ["empresa_key"],
  fg_user_switch_vendedor: ["user_id", "empresa_key"],
  login_attempts: ["ip"],
  // 8-oct-2026: entró al respaldo el 7-oct pidiendo `id`, que no tiene → el
  // respaldo de las 06:00 UTC del 8-oct salió con esta tabla afuera y 500.
  mk_proveedor_alias: ["alias_normalizado"],
  pedidos_bodega_estado: ["empresa_key", "pedido_switch_id"],
  pedidos_lineas: ["empresa_key", "pedido_switch_id", "codigo_barra_id"],
  pedidos_linea_bulto: ["empresa_key", "pedido_switch_id", "codigo_barra_id", "bulto"],
  multifashion_caja_diaria: ["fecha"],
  switch_articulo_info: ["empresa_key", "codigo"],
  switch_articulo_marca: ["empresa_key", "articulo_id"],
  switch_estadocuenta_saldo: ["empresa_key", "cliente_switch_id"],
  switch_ingresos_mercancia: ["empresa_key", "n_interno", "linea"],
  switch_pedidos: ["empresa_key", "pedido_switch_id"],
  vendedores: ["empresa_key", "nombre"],
  visitas_modulo: ["dia", "user_id", "modulo", "aparato"],
});

/** Las columnas por las que el respaldo ordena (y pagina) una tabla: su llave
 *  primaria real. Fuente ÚNICA — el route la usa, el candado la verifica. */
export function columnasDeOrden(tabla: string): readonly string[] {
  return PK_QUE_NO_ES_ID[tabla] ?? ["id"];
}

/**
 * Tablas que una migración crea pero que NUNCA llegaron a producción (se
 * renombraron, se reemplazaron o la migración quedó sin correr). No se
 * clasifican porque no existen; la lista es corta y cerrada a propósito.
 */
export const TABLAS_DE_MIGRACION_QUE_NO_EXISTEN: readonly string[] = [
  "comision_tasas",
  "fg_audit_log",
  "fg_user_modules",
  "mk_cobranzas",
  "mk_pagos",
];
