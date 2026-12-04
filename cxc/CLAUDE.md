# Fashion Group — www.fashiongr.com

> 🔴 **Estado del proyecto y pendientes vivos: [docs/estado-actual.md](docs/estado-actual.md) — léelo al empezar cualquier sesión.**
>
> 🗺️ **El sistema módulo por módulo — qué es, quién lo usa, cuánto se usa y qué se puede mejorar: [docs/eficiencia/README.md](docs/eficiencia/README.md)** (4-sep-2026, medido contra producción). Cuatro archivos con el mapa interno de los 22 módulos; el README trae lo urgente y las decisiones que solo puede tomar Daniel.

## Cómo trabajar con Daniel

Tres reglas que valen para todo encargo en este repo. No están en la memoria de nadie: están aquí para que las herede cualquiera que abra el proyecto.

### 1. Español latinoamericano neutro, tuteo. Nunca voseo.

> «no soy argentino, ni a mí ni en el sistema pongas palabras argentinos, somos latinoamericanos normal… por ejemplo vi "elegi el periodo" es elige el periodo» — Daniel, 1-sep-2026

Vale al hablarle a él **y** en todo texto del sistema: pantalla, PDF, Excel, Telegram, correo y comentarios de código.
**selecciona · escribe · revisa · guarda · toca · mira · aquí · tienes · puedes · tú.**
Nunca *elegí · escribí · revisá · guardá · tocá · mirá · acá · tenés · podés · vos*.
Candado: `src/__tests__/lib/nada-de-voseo.test.ts` (barre `src/**` menos los tests, con los comentarios borrados). El encabezado de ese archivo explica qué se prohíbe y qué no.

### 2. Resumido, corto, ordenado y simple. Daniel es el dueño, no programador.

> «necesito que me hables lo más resumido posible siempre y de manera sencilla, que no soy experto ni programador»

> «siempre háblame diciendo dónde está lo que estamos tocando y el ahora y después para aprobar»

O sea: cada respuesta dice **qué módulo/pantalla se toca**, **cómo está hoy** y **cómo quedaría**. Sin nombres de tabla ni jerga cuando se puede decir con el nombre que él usa («Gastos», «la cartera de Boston», «la planilla»).

### 3. 🔴 Mapear → definir juntos → ejecutar. Nunca al revés.

> «mapea y recomienda. Cuando terminamos de definir de dónde sale cada cosa lo ejecutas. No antes. Porque a veces tú te equivocas porque no sabes lo que sé yo de mi negocio»

> «¿Te parece así? mapear → definir juntos → ejecutar. Cuando es necesario mockup de ahora vs después, sencillo, sin tantas palabras.»

- **Mapear** = medir contra producción antes de opinar, y contar lo que le importa al negocio, no lo que es fácil de contar. Ejemplo: artículos **con existencia** (5.040), no el catálogo histórico completo (16.619).
- **Definir juntos** = él decide de dónde sale cada dato. Si hace falta ver la diferencia, va un **mockup de ahora vs después**: dos cuadros lado a lado, el número o el texto que cambia, y nada más. **Visual, no ensayo** — sin párrafos explicativos alrededor de cada cuadro. Y **solo cuando es necesario**: si una tabla de dos líneas alcanza, con eso basta.
- **Ejecutar** = recién después. Escribir código antes de que él defina es el error, aunque el código esté bien.

## Stack
- **Framework:** Next.js 14 (App Router)
- **Database:** Supabase (project: rspocgqhtpveytgbtler), PostgreSQL
- **Hosting:** Vercel
- **Styling:** Tailwind CSS
- **Email:** Resend API
- **PDF:** jsPDF + jspdf-autotable
- **Excel:** xlsx-js-style

## Empresas del grupo
Vistana International, Fashion Wear, Fashion Shoes, Active Shoes, Active Wear, Joystep, Confecciones Boston, Multifashion

## Roles

> 📄 Las notas largas de cada rol, verbatim: [docs/postmortems/navegacion.md](docs/postmortems/navegacion.md) › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

| Rol | DB value | Acceso |
|-----|----------|--------|
| Admin | `admin` | Todo |
| Secretaria | `secretaria` | upload, guias, caja, reclamos, cheques, directorio, marketing, comisiones, **Cuentas por cobrar**, **catálogos incluido ADMINISTRAR**, KPIs dashboard |
| Bodega | `bodega` | guias (despacho), catálogos (**solo ver**), referencia, asistencia (solo aprobar), búsqueda global (guías+directorio). El directorio aparece solo en la búsqueda global, NO como módulo navegable. ⚠️ **No hay auto-redirect**: bodega tiene 4 módulos, no uno |
| Contabilidad | `contabilidad` | prestamos, proveedores, ventas, búsqueda global (ventas+prestamos). En API directorio solo lectura (GET), no edición |
| Vendedor | `vendedor` | catálogos (**solo ver** + armar pedidos), CXC, directorio, guías (solo lectura), búsqueda global (CXC+directorio) |
| Gerente ACS | `gerente_acs` | SOLO Multifashion (`/multifashion` + `/api/multifashion/*`), y **el módulo COMPLETO** — todo el histórico, igual que admin. Auto-redirect desde home (único módulo). Módulos vía `role_permissions` |
| Gerente Confecciones Boston | `gerente_boston` | **Ventas Boston** (`/boston`, key `boston`: Inicio · Ventas), **Cuentas por Cobrar viendo SOLO Boston** (`/cxc`, con la key `cxc` en `role_permissions`: migración `20261217130000`, aplicada), **Asistencia COMPLETA acotada a Boston por el servidor y sin «Cerrar»**, y **Catálogos solo para VER**. Aterriza en `/boston` por su CASA. **NO ve la búsqueda global, ni una fila del grupo, ni Ventas, ni Comisiones, ni Guías, ni comprobantes, ni administrar catálogos.** Interruptor `VENTAS_BOSTON` |
| Marcación | `marcacion` | SOLO `/marcacion` — marcar desde el teléfono, con selfie y ubicación. Auto-redirect desde home. ⚠️ **Rodrigo la tiene siendo `bodega`**: es el módulo POR PERSONA de `MODULOS_POR_PERSONA` |

> Roles reales del sistema = los 8 de arriba (`src/lib/modules.ts` → `SYSTEM_ROLES`). No existen roles `director` ni `cliente` (el catálogo Reebok es público, sin login).
> 📄 Marcación «un toque», cuatro marcas en el teléfono y la marca sin señal (24-sep-2026): verbatim en [docs/postmortems/asistencia-planilla.md](docs/postmortems/asistencia-planilla.md) › «Lo que decía CLAUDE.md hasta el 8-oct-2026».
## Módulos (src/lib/modules.ts)
Fuente única de navegación + permisos de UI. **3 grupos** (rediseño del home, jul-2026):
- **Ventas y clientes:** Vista general, Ventas, CXC (`/cxc` — era `/admin`; el rótulo es «Cuentas por cobrar» y `/admin` redirige), Multifashion, **Confecciones Boston** (`/boston`, key `boston`), Clientes/Directorio (`/clientes`), Proveedores, **Consulta de artículos** (`/referencia`, key `referencia`; era «Referencia»), Catálogos (**CUATRO** marcas ENCENDIDAS: Reebok, Joybees, Tommy Hilfiger y **Calvin Klein**, cada una con su tarjeta en el hub /catalogos/marcas, su catálogo público compartible y su pedido público `/pedido-<marca>/[id]` accesibles sin sesión)
- **Operación:** **Despachos** (`/despachos`, key `guias`; era «Guías de despacho»; adentro Pedidos · Guías de despacho · Etiquetas · Configuración; `/guias…` redirige 307), **Asistencia y planilla** (`/asistencia`, key `asistencia`), Reclamos, **Plantilla Switch** (`/productos/cargar`, key `cargar` — era *Depurador*; la key y la dirección NO cambiaron), Comisiones, Marketing, Caja menuda, **Gastos** (`/gastos-contabilidad`, key `gastos-contabilidad`; 2 pestañas: *Gastos* —Egresos Varios, fuente ÚNICA— y *Saldos de banco*), Préstamos, **Recordatorios** (`/recordatorios`, era `/cheques`; la `key` sigue siendo `cheques`)
- **Administración:** Usuarios. 🩸 **Data Health se fue de la pantalla el 11-sep-2026** (Daniel no lo usa) y **la medición se quedó ENTERA** — ver `docs/donde-vive-cada-dato.md` › `data_integrity_checks` y la skill `data-integrity`.

> **Nacidos después del 5-jul-2026**: los cuatro módulos navegables `asistencia` · `gastos-contabilidad` · `referencia` · `boston`, más dos PÁGINAS públicas que **no son módulos** y por eso no tienen ficha ni entrada en `role_permissions`: `/pedido-tommy/[id]` y `/pedido-calvin/[id]`.


## Pendientes vivos

🔴 **Lo que Daniel pidió y sigue sin hacerse vive en [docs/pendientes-vivos.md](docs/pendientes-vivos.md)** (24 puntos, **reauditados uno por uno el 18-sep-2026**: nueve estaban resueltos y el archivo no se había enterado). Ábrelo al empezar una sesión, junto con `docs/estado-actual.md` (🔴 lo del **7 al 9-oct-2026** —cerrado, decisiones y pendientes— está ahí, en su bloque). Daniel: *«no te olvides de las cosas porque yo me olvido y se pasan cosas»*. 🔴 **Lo que mueve plata y sigue abierto**: Multifashion con una sola quincena cerrada (1–15 sep, el 25-sep; y Fashion Wear 1–15 sep reabierta) · el cuadre del estado de cuenta que llega vacío. 🔑 **Antes de construir lo que ahí falte, compruébalo contra el código y la base.**

## Invariantes por módulo

Las reglas VIGENTES, en una o dos líneas cada una. 🔴 **Este archivo tiene que caber en 150.000 caracteres** (el harness lo corta ahí, en silencio): una regla nueva entra aquí en UNA línea, y su detalle —mediciones, citas de Daniel, candados, mutaciones— va al postmortem de su módulo (`docs/postmortems/`). Candado: `claude-md-bajo-el-tope.test.ts`.

⚠️ **Antes de tocar un módulo, lee los bloques «Lo que decía CLAUDE.md hasta el 14-sep-2026», «…hasta el 22-sep-2026» y «…hasta el 8-oct-2026» de su postmortem**: ahí está, verbatim, todo lo que aquí se resumió en esas dos podas —mediciones, citas de Daniel, listas de candados, mutaciones— y en particular las reglas de PANTALLA (qué se dibuja, dónde, rótulos, tamaños) que aquí ya no caben.

### Boston y CXC — [docs/postmortems/boston-cxc.md](docs/postmortems/boston-cxc.md)

> 📄 Mediciones, citas de Daniel, candados, mutaciones y las reglas de PANTALLA: el postmortem › «Lo que decía CLAUDE.md hasta el 22-sep-2026». Léelo antes de tocar una pantalla suya.

- 🔴 **Boston NUNCA se mezcla con el CXC del grupo** (ni fila, total ni export); 🔴 **el del grupo SÍ convive con el resto**: aislarlo de más también es error.
- **Fashion Group son SEIS empresas** (`B2B_EMPRESA_KEYS` = `empresasConCxc()`); Boston y ACS no. La vista **EXCLUYE, no enumera** (`switch_estadocuenta_aging`, `..._aging_mv` la materializa). Toda lectura acota por `empresa_key`.
- 🔴 **«VENTAS BOSTON» (23-sep-2026, `VENTAS_BOSTON` en `lib/boston/ventas-boston.ts`)**: `/boston` queda con Inicio · Ventas; David ve **`/cxc` con la MISMA pantalla del grupo y SOLO la cartera de Boston** (`carteraDelRolEnCxc`, `lib/cxc/boston-como-grupo.ts`, datos por `/api/cxc/boston`, papel `CASA_BOSTON`) y **Asistencia completa acotada a Boston en el SERVIDOR** (`lib/asistencia/alcance-boston*.ts`: listas por empresa de la FICHA, 403 a un código ajeno, `MIRAN_PERO_NO_CIERRAN`). 🔴 Sin la key `cxc` en `role_permissions` (migración **aplicada**) falla ABIERTA: «Por cobrar» sigue en `/boston`. `false` = lo de antes. Candado `boston-ventas-boston`.
- **Sueldos recortados en el SERVIDOR** (`VE_SUELDOS_DE_BOSTON`, hoy `true`); se ENUMERA lo que viaja (`CAMPOS_SIN_DINERO`).
- `ccte_id` de Boston lleva el AÑO adentro (`serie × 10.000.000 + (año − 2000) × 100.000 + correlativo`): sin fecha se **rechaza** y la corrida se corta. Sync: **upsert → reconcile**.
- 🔴 **SU PLATA SUMA; SUS CLIENTES NO SE VEN**: su venta sigue en Ventas › Resumen y Vista General; de las superficies del grupo salen sus CLIENTES, en ambas direcciones. 🩸 **Ni entra a `clientes_master`**.
- `/api/clientes/[codigo]` pregunta `esCodigoDelGrupo()` y contesta **404**, nunca 403.
- 🔴 **Su DIRECTORIO se refresca SEMANAL sin tocar al grupo**: `sync-clientes-boston` (domingos 07:10 UTC) escribe **SOLO `switch_clientes` de Boston**. Para marcar ausente: lista completa y sin encoger bajo el **70%**; vacía = error. Alerta B, **165 h**.
- 🔴 **La secretaria cobra y ve el módulo** (`ROLES_CXC`). ⚠️ **Boston sigue afuera**: otra lista.
- 🔴 **UN solo botón «Estado de cuenta» (7-oct-2026, `ESTADO_CUENTA_UN_BOTON_2026_10`, prendido)**: abre el documento del GRUPO si el cliente debe en más de una empresa; el PDF se llama por el cliente y en la computadora siempre se descarga; toda fecha del papel y del correo sale de `hoyPanama()`. 📄 Postmortem › 7-oct-2026.
- 🔴 **El estado de cuenta de los LUNES lleva el PDF DE SWITCH (27-nov-2026, `ESTADO_CUENTA_AUTOMATICO_2026_11`, prendido)**: `estado-cuenta-semanal` (10:50 y 11:20 UTC) imprime cada cliente del panel (Pendientes → «Imprimir») a PDF con Chromium; 🔴 cada papel debe ser del cliente y cuadrar AL CENTAVO y en documentos con el API de Switch, o no sale (error + Telegram privado); UN correo por cliente desde info@ (las 6, sin Boston/Multifashion/TCKCTA), una vez por (cliente, semana). `?prueba=<código>` → solo daniel@. 🔴 «Pendientes» va por RONDAS hasta `response:false` (30-nov: con una, 93 en error); si nadie sale, no hay latido. 📄 Postmortem › «El PDF de Switch» · «30-nov-2026».
- 🔴 **Los SIN CORREO van por WhatsApp, semiautomático (27-nov-2026, `ESTADO_CUENTA_WHATSAPP_2026_11`, prendido)**: el mismo cron imprime sus PDF (mismo candado, después de los de correo) al bucket privado `estados-cuenta` (`pdfs` en su fila 'sin_correo'); en `/cxc` la fila «Semana del … · N clientes sin correo · X de N» abre la lista con «Enviar»: teléfono = hoja de compartir con texto + PDF y ella elige el chat; computadora = descarga + WhatsApp Web. Queda quién y cuándo (`whatsapp_por/_en`), «Deshacer» 5 s. Solo admin y secretaria, sin Boston. 📄 Postmortem › «Estados de cuenta por WhatsApp».
- 🔴 **WhatsApp desde el cliente y resumen a info@ (30-nov-2026, `ESTADO_CUENTA_EN_EL_CLIENTE_2026_11` · `ESTADO_CUENTA_RESUMEN_INFO_2026_11`, prendidos)**: el lunes guarda el PDF de Switch de TODOS (correo y sin correo) y la hoja «Estado de cuenta» de cualquier cliente trae «Enviar por WhatsApp» con esos PDF (admin y secretaria; la fila aparte de los sin correo se retiró); al terminar, la MISMA corrida borra del bucket los PDF de más de 7 días (nunca la semana vigente; la fila se queda; ya borrado, la hoja lo dice) y manda UN correo a info@ con la lista (sin PDF), una vez por semana. 📄 Postmortem › «30-nov-2026».
- 🔴 **El cliente en el celular (12-nov-2026, `CXC_DESGLOSE_CELULAR_2026_11`, prendido)**: la hoja abre con el nombre, el total y «Desglose por empresa» (0-90 · 91-120 · +120 · Total sin centavos, «Últ. pago · Últ. compra» bajo cada una), sin lectura nueva; «Enviar estado de cuenta» despliega las cuatro salidas. La fila expandida de la computadora ya no lleva «Últimos pagos» (sigue en la página del cliente). 📄 Postmortem › 12-nov-2026.
- 🔴 **Historial por empresa (19-nov-2026, `HISTORIAL_CLIENTE_2026_11`, prendido)**: en «Por empresa» se toca la FILA de la empresa (› al final; `HISTORIAL_CLIENTE_FILA_2026_11`, prendido; `false` = «Últ. pago ›» y «Últ. compra ›» en azul) y abre su hoja «Compras · Pagos» con todo desde oct-2022, por mes, los pagos con el mismo formato que las compras; compra = facturas de la empresa en 7 días desde la primera, devoluciones aparte, la nota de débito fuera; pagos sin retenciones; sin centavos y nada menor de $1. `/api/cxc/historial` valida la empresa (solo las 6; vendedor, la suya). Candado `cxc-historial-cliente`. 📄 Postmortem › 19-nov-2026.
- 🔴 **«Últ. compra» = lo facturado en los 7 DÍAS CORRIDOS que terminan en la última factura (17-nov-2026, Daniel: «Todas son la misma», `ULTIMA_COMPRA_JUNTA_2026_11`, prendido)**: por empresa · cliente (`cliente_switch_id`), facturas menos NC de la ventana, anclada en la última factura y SIN encadenar hacia atrás; si da cero o negativo, la ventana anterior positiva; 🔴 la línea dice SOLO «Últ. compra $X · N d» (18-nov-2026, Daniel: «solamente el monto»; sin «N facturas», fechas ni NC) y tocar el monto abre la lista; igual en CXC y en la ficha (`lib/cxc/ultima-compra-junta*.ts`). Ni N.º de pedido ni vendedor separan compras.
- 🔴 **Tocar el monto de «Últ. pago» abre los ÚLTIMOS 5 PAGOS de esa empresa (18-nov-2026, Daniel)**: fecha · monto (Switch no da el N.º de recibo), leídos SOLO al tocar de `/api/cxc/ultimos-pagos` (`porEmpresa`, `PAGOS_AL_TOCAR`; sin retenciones ni recibos en cero, Boston afuera) y «Ver todos en la ficha ›»; en la hoja del celular y la fila de la computadora (`PagosDeEmpresa.tsx`).

- 🔴 **Mantener presionado, tramos y el número del ícono (27-nov-2026, `MANTENER_PRESIONADO_2026_11`)**: en el teléfono CxC lleva los tramos en dos renglones y sin rayita, y mantener presionado un cliente da sus PAGOS mes a mes vs el año pasado (sin retenciones ni recibos en cero; Boston por su ruta) con Llamar · WhatsApp · Copiar código; Proveedores da las COMPRAS a costo CIF en gris; Pedidos dice el vendedor una vez bajo la empresa; bodega ve el número de Pendientes en el ícono. 📄 Postmortem › 27-nov-2026.

**La planilla de David = la de Yulissa** (hoy abre `PlanillaTab` en Asistencia; `PlanillaBoston` queda para el interruptor apagado): columnas de dinero de UN lugar (`columnas-dinero-planilla.ts`, 19) · mismo corte que la contadora (`corteParaBoston`; `planilla-guardada` le fuerza Boston, `?id=` ajeno → 404) · Préstamos suma las tres cuentas (`calcularSaldoPrestamo`).

- 📄 **El rediseño de `/cxc`** (cobrar, envío, el celular — 20 al 24-sep-2026): verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 8-oct-2026».

**La FORMA DE SWITCH** — solo documentos ABIERTOS.

- 🔴 **NUEVE columnas, en el orden de Switch** (eran DIEZ hasta el 20-sep-2026): `Fecha · Comprobante · N. Interno · Débitos · Créditos · Saldo · Vence · Plazo · Días`; fechas **DD-MM-AAAA**.
- 🔑 **Los números no se recalculan**: `debito` y `credito` son los de Switch, `debito − credito` el saldo firmado y el corrido se acumula de ahí. 🔴 El orden `(fecha, ccte_id)` **no se mueve**.
- 🔴 **Los TRES tramos de la pantalla, no los ocho de Switch** (`cxc-aging`). ⚠️ Ante el CLIENTE van por **rango**: **«vencido» está prohibido** —`dias` es EDAD, no mora—.
- 🔴 **Nada se pliega por valer menos de $50**, en los DOS cajones; si vuelve, se agrupa **POR MONTO y NUNCA por tipo**. `documentos-chicos.ts` se conserva sin lectores.
- 🔴 **El nombre del cliente es el que escribe Switch**, no el `nombre_normalized` del PAREO; sin él se capitaliza. 🔴 **Y en TODAS las pantallas** (20-sep, `cxc/nombre-cliente.ts`); Boston aparte.
- 🔴 **«Vence» se DERIVA de la fecha + el `plazo_credito`**; con plazo 0 la celda va **VACÍA**.
- 🔴 **El cuadre**: `Saldos[]` y `saldoTotal` caen en `switch_estadocuenta_saldo` (`20261023120000`, aplicada). El cajón y «Cobrar» avisan con **un centavo** de tolerancia; sin dato de Switch no se afirma nada. ⚠️ El desfase **NO va en el papel del cliente**.
- 🔴 **SE LEE DESDE ADENTRO (18-sep-2026)**: vienen ANIDADOS en `data.estadocuenta` y los arma `filaDeCuadre` (las DOS grafías), que **falla ABIERTO a NULL — nunca un cero inventado**. ⚠️ `saldoConsecutivo` **NO construido**.
- 🔴 **«Comentario» bajó al PIE, en blanco** (20-sep).
- 🔴 **El rótulo de la ficha se mide CON la negrita**, y salen «Límite de crédito» y «Tiempo de Morosidad» (20-sep).
- ⚠️ **La empresa acreedora sale de una lista ESCRITA A MANO** (`empresa-fiscal.ts`), no del `numero_fiscal`; **las OCHO cargadas**, y la que falte sale con su nombre corto, **nunca con datos de otra**.
- 🔴 **AHÍ MISMO VIVE DÓNDE SE PAGA, CADA UNA EN SU CUENTA (20-sep-2026)**: las 8 salen por `lineasDePago`, en el PDF al pie de CADA hoja y en el correo con TODAS las del papel. **Falla ABIERTA**.
- 🔴 **Boston FIRMA COMO BOSTON.** La casa se pregunta por `empresa_key` (`casa-del-papel.ts`): su papel sale **sin el logo del grupo y sin `fashiongr.com` en el pie**. ⚠️ Su correo sale por Resend desde `fashiongr.com`: **un dominio propio sigue pendiente**.
### Despachos (era Guías) — [docs/postmortems/guias.md](docs/postmortems/guias.md)

> 📄 Mediciones, citas de Daniel, candados, mutaciones y las reglas de PANTALLA: el postmortem › «Lo que decía CLAUDE.md hasta el 22-sep-2026». Léelo antes de tocar una pantalla suya.

- **Completada = bloqueada**: el PUT la rechaza. **DOS excepciones que NO miran el estado**, una columna de una línea con `.eq("guia_id", id)`: `PATCH /api/guias/[id]/cliente` y `.../numero-transp`. 🔴 **Y «Eliminar guía» (13-nov-2026)**: admin · secretaria · bodega, en cualquier estado; suelta sus etiquetas y marca guía y renglones `deleted` (postmortem › «Eliminar guía»).
- Despachada se corrigen **TRES campos**: transportista · cliente · facturas; **los bultos NO** (`campos-editables.ts`).
- **El cliente vive en `guia_items.cliente_codigo`, uno por renglón**; `receptor_nombre` es quien FIRMA; elegirlo **no es obligatorio**. Las sugerencias **NUNCA atan solas**: pareo **exacto, nunca por parecido**.
- N° del transportista **POR LÍNEA** y **NO bloquea**; placa, «recibido por», cédula y **las dos firmas SÍ**. **Entrega directa**: sin placa ni transportista, `"0"` pelado se imprime vacío (`sinCeroPelado`).
- **La lista solo LEE**; 🔴 **entrar a Despachos NO llama a Switch** (7-oct-2026): solo crons o «Actualizar». 🔴 «Actualizar» (Pedidos y facturas de hoy) va a las 6 empresas A LA VEZ (15-nov-2026, `velocidad-2026-11.ts`): la sesión única es por usuario de UNA instancia y cada ruta cierra SOLO sus sesiones (`logoutSwitchSessions`). **Excepción (13-nov-2026, Daniel)**: abrir Etiquetas › Nuevo envío actualiza las facturas de hoy en segundo plano, con el freno de 10 min por empresa (`ETIQUETAS_BUSCADOR_UNICO_2026_11`, `{automatico:true}`); y una factura en una guía «Pendiente Bodega» SÍ se etiqueta (la despachada no, también en el servidor).
- 🔴 **El DESTINO se autollena con «el de siempre»**: UN destino por cliente (`guias_destino_cliente.el_de_siempre`); sin marcar, nada; sin definición, el **único** del histórico. Lo escrito no se pisa. `GUIAS_ATAJOS_NUEVOS`.
- **Al crear, el cliente se elige UNA vez y se marcan sus facturas**: por CÓDIGO (`switch_clientes`, nunca por nombre), 6 del grupo por inclusión, solo `Factura`; «ya salió en otra guía» es **aviso, nunca bloqueo**; el payload no cambia (`atajos-facturas.ts`; flag en `false` = pantalla de antes). No guarda si nada cambió (`cambios-form.ts`).
- 🔴 **DOS caminos y nada más: factura o «Envío sin factura»** (26-nov-2026, `GUIA_ENVIO_SIN_FACTURA_2026_11`, prendido; reemplaza «+ Agregar traslado»): «Qué lleva» obligatorio (6 sugerencias que se TOCAN) y empresa obligatoria («Ninguna» solo documentos); guarda `Sin factura · <qué lleva>` en `facturas` y así sale en el papel. 🔴 **«0000» se rechaza en renglones NUEVOS** (pantalla y POST); los viejos y los `Traslado` **no se tocan**. 📄 Postmortem › 26-nov-2026.
- **La dirección del renglón es el DESTINO del envío, no la del cliente**: texto libre; los botones **se tocan, nunca se aplican solos** (historia agrupada **exacta**).
- 🔴 **Destinos definidos en `guias_destino_cliente`**, administrados en Guías › Configuración (**admin y secretaria**; bodega y vendedor 403). **Precedencia en UNA función** (`destinosDefinidosPara`): **tabla → `DESTINOS_DEFINIDOS` (red histórica; `20260918120000` aplicada) → histórico**. Soft delete **firmado, NUNCA DELETE**; única entre activas; RLS service_role; **una sola** `el_de_siempre` por cliente. No toca `guia_items`.

**La limpieza del 5-sep-2026.**

- 🔴 La factura se guarda **COMPLETA** y se muestra **CORTA** (`facturasParaMostrar`); «ya salió en otra guía» compara los **ÚLTIMOS 4 DÍGITOS DENTRO DE LA MISMA EMPRESA** (`claveDeFactura`). ⚠️ Solo se recorta la forma `NN-NNNNNN…`; `Traslado` y el `0000` dan clave VACÍA a propósito.
- 🔴 **`D-201 American Classics` ya no se ofrece al armar una guía** (`CODIGOS_RETIRADOS_DE_GUIAS`); **no se borra nada**. ⚠️ El alias D-108 → «American Classics Store», solo en `nombre-display.ts`.
- 🔴 **Bodega corrige los BULTOS al despachar, solo con la guía PENDIENTE**; **firmada, no se tocan** (por `previous.estado`). **UNA columna de UNA línea** (`items_bultos`), **nunca por `items`** del PUT; rastro en `guia_items.bultos_original/_corregido_por/_corregido_en` (`20261004120000`, aplicada). En papel, PDF y Excel sale el número **FINAL**.
- 🔴 **Guardar no reescribe la guía entera**: sin cambios no llama al servidor (`hayCambios`); los renglones viajan solo si cambiaron (`renglonesCambiaron`). ⚠️ Bodega sigue cambiando el cliente de un renglón y agregando renglones.
- 🔴 **Compartir**: **SIEMPRE el PDF** (9-sep-2026), por la hoja de compartir del teléfono y en la computadora se descarga (`compartir-archivo.ts`, una sola puerta); el aparato se reconoce **por el dedo** (`aparato.ts`). El archivo se arma **sin un solo `await`**. `formatoParaCompartir` y `png-guia.ts` quedan retirados con su medición; imprimir no cambia.

- 📄 **Panel y defectos (11-sep), lista de destinos y varios clientes (7/10-sep), la lista y «Definir» (19-sep), el papel (25-sep), Etiquetas (18-sep), Pedidos con bultos (6-oct; el flujo cambió el 7-oct, ver abajo) y Nueva guía en una tabla (1-oct-2026)**: verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 8-oct-2026».
- 🔴 **Etiquetas: cada etiqueta lleva el N.° de pedido de SU factura** (13-nov-2026): lo pone el SERVIDOR desde `switch_facturas.pedido_referencia` (lo no leído se lee de Switch al guardar; si no contesta, sin pedido); **no se escribe a mano** y en pantalla se ve en solo lectura junto a cada factura. 📄 Postmortem › 13-nov-2026.
- 📄 **Despachos › Pedidos (7 al 9-oct-2026)**: verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 30-nov-2026».
- 🔴 **Bultos en el pedido (14-nov-2026, `BULTOS_EN_EL_PEDIDO`, `lib/ui/revision-110-61.ts`)**: en Preparado (y Recibido sin factura) «N bultos» / «+ Bultos» cambia SOLO el número (1–9999; estado, firma y hora quietos; rastro `cambiar_bultos` en `activity_logs`), solo bodega y admin en el SERVIDOR; las unidades se leen paginadas; Etiquetas dice «del pedido N.º …» y deja el campo vacío si el pedido se partiera en varias facturas.
- 🔴 **Quitar de «Facturados» (27-nov-2026, `FACTURADOS_QUITAR_2026_11`)**: admin y secretaria (403 al resto, en el SERVIDOR) sacan a mano una factura que se fue sin guía —deslizar «Quitar» en el teléfono, «···» en la computadora—, sin motivo y con «Deshacer» 5 s; no toca `switch_facturas`: anota en `guias_facturas_quitadas` (empresa + secuencial + día, una activa por factura) y «Ver quitadas (N)» la devuelve con soft delete firmado. 📄 Postmortem › «Quitar de Facturados».
- 🔴 **Bultos, pendientes y «Agregar a GT-n» (30-nov-2026)**: bultos de UNA función (`bultos-del-pedido.ts`: el pedido, si no las `cajas` vivas); Nueva guía no ofrece lo que ya está en una guía viva ni lo de +5 días hábiles, y «Quitar» = «Anular envío» con «Deshacer» 5 s; en Etiquetas los envíos marcados van a «Agregar a GT-n» / elegir / «Crear guía» (`POST /api/guias/[id]/etiquetas`: 3 roles, Completada 400, 409) y Editar guía también ata. 📄 Postmortem › «30-nov-2026».
- 🔴 **«Ver anteriores (N)» en Facturados (29-nov-2026, `FACTURADOS_ANTERIORES_2026_11`, prendido)**: junto a «Ver quitadas», plegado, las facturas que pasaron el corte de 5 días hábiles y siguen en los 30 días, con las MISMAS reglas (sin guía viva, sin TCKCTA ni D-108, sin quitadas), su antigüedad en días hábiles en ámbar y «Quitar» (admin y secretaria); UNA lectura de `/api/guias/pedidos/facturados` partida por `esAnterior`; la lista y el número del paso no cambian. Candado `facturados-anteriores`.
- 🔴 **Pedidos › conteos y montos (24-nov-2026, `PEDIDOS_CONTEOS_2026_11` en `lib/ui/pedidos-conteos-2026-11.ts`; las 4 tarjetas se retiraron)**: para TODOS cada pestaña lleva su cantidad (0 en gris, respeta empresa y el recorte de cada persona) y «N pendientes · unidades» va al lado del filtro de empresa, con «el más viejo» y «Actualizado» debajo; SOLO `daniel` recibe `monto` (subtotal sin ITBMS de `switch_pedidos`) desde `api/guias/pedidos`, primero la plata y después las unidades, en la línea y en cada pedido. Candado `pedidos-conteos-montos`.
- 🔴 **El pedido facturado se cierra solo (24-nov-2026, `PEDIDO_SE_CIERRA_CON_FACTURA`)**: al guardar el `pedido_referencia` de una Factura, su pedido de la misma empresa En preparación o Preparado pasa a Recibido firmado «Facturado en Switch · <factura>» (`activity_logs` `recibido_por_factura`); un Recibido nunca se pisa y un Pendiente sin fila no se toca (`lib/guias/pedido-cerrado-por-factura.ts`).
- 🔴 **Antigüedad desde la marca de bodega (24-nov-2026, `PEDIDOS_ANTIGUEDAD_DESDE_LA_MARCA` · `fechaDeAntiguedad` en `lib/guias/pedidos-bodega.ts`)**: En preparación y Preparado cuentan desde su firma (no desde la fecha de Switch, que Switch mueve al editar: AS 557 marcado 10-nov, Switch dice 22-nov), en fila, línea de arriba, orden, tarjetas, aviso ámbar y papel impreso; Pendiente y Recibido, la fecha de Switch.
- 📄 **Pedidos en el celular (24-nov-2026)**: postmortem › «…hasta el 4-dic-2026».
- 🔴 **Muestras (24-nov-2026, `MUESTRAS_2026_11`, `lib/guias/muestras.ts`)**: bodega (y admin) toca referencias del pedido abierto y «Pedir N muestras»; las manda el vendedor escrito a mano (Vistana → edwin, las otras 5 → rey; Daniel todo) desde la sección «Muestras N» de Despachos («Enviada» · «Enviar todas»); bodega ve «Falta muestra · esperando a…» → «Muestra enviada · hace N h» y puede reclamar «No llegó» (vuelve a la lista); no hay «Recibida». «En espera de muestra» es AUTOMÁTICA (solo En preparación, CHECK) y sin botones a mano; lo recibido o facturado sale solo de la lista al leer. Tabla `pedidos_muestras` (soft delete firmado), permisos en el SERVIDOR, rastro en `activity_logs`.
- 📄 **Avisos push de muestras y «Activa los avisos» (25-nov-2026)**: verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 30-nov-2026».
- 📄 **Facturas amarradas, buscador que etiqueta y Muestras como Pedidos (25-nov-2026)**: verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 30-nov-2026».
- 🔴 **El pedido abierto (25-nov-2026, `PEDIDO_CON_EXISTENCIA_2026_11` · `MUESTRA_TOCANDO_LA_FILA_2026_11`)**: «Existencia» a la izquierda de «Cantidad», del artículo en `switch_articulo_info` (empresa + código, el barrido de cada noche; sin llamar a Switch; sin dato «—», nunca 0; bodega la ve) y la muestra se marca tocando cualquier parte del renglón o con Enter.
- 🔴 **Pedidos como PIPELINE + «Facturados» (26-nov-2026, `PEDIDOS_PIPELINE_2026_11`)**: los 5 pasos como íconos unidos por una línea, con su cuenta y nombre (opción 11 de 20, Daniel; el MISMO diseño en celular y computadora), y en el celular los 5 pasos son tarjetas de dos líneas; «Facturados» = facturas (tipo Factura) de las 6 de los últimos 30 días que NO están en una guía viva (`claveDeFactura` por empresa; `guia_items.empresa` sucia se normaliza en `facturados-sin-guia.ts` y lo ambiguo cuenta en todas), sin TCKCTA ni **D-108 por CÓDIGO** (Daniel: «Multi Fashion Holding no»); solo lee (`/api/guias/pedidos/facturados`).
- 🔴 **«Facturados» se corta a los 5 DÍAS HÁBILES (26-nov-2026, `FACTURADOS_CORTE_DIAS_2026_11`, prendido; Daniel: «B», y subió de 3 a 5)**: la factura sale sola de la lista pasados `FACTURADOS_DIAS_HABILES` = 5 días hábiles (L-V) desde que se facturó —de 620 que sí salieron: mediana 1, p95 3; con 5 quedan fuera 14 (2,3 %), con 3 eran 31 (5 %)—; la ventana sale de UN lugar (`primerDiaDeFacturados`) y la cuenta del paso es la misma lista; nada se escribe; `false` = 30 días. 📄 Postmortem › «Facturados: el corte».
- 🔴 **Facturados POR CLIENTE (29-nov-2026, `FACTURADOS_POR_CLIENTE_2026_11`, prendido; Daniel: «bultos al lado del dinero, al mismo nivel»)**: una fila por cliente y empresa con «$X · N bultos» en la misma línea (el monto solo para `daniel` por `montoDelPedido`; los demás, solo bultos), N facturas y días HÁBILES de la más vieja (0 = «hoy» o el día de la semana; también «la más vieja»); al tocarla, sus facturas con UN botón, «Etiquetar» («Crear guía» salió), «Quitar» deslizando; bultos = etiqueta → pedido Preparado/Recibido por `pedido_referencia` exacto → «—». Solo lee; el paso no cambia. Candado `facturados-por-cliente`.
- 🔴 **La factura anulada con nota de crédito sale sola de Facturados (29-nov-2026, `FACTURADOS_SIN_ANULADAS_2026_11`, prendido; Daniel: «Sí»)**: de la lista, «Ver anteriores» y el número del paso, si una NC de la misma empresa y `cliente_switch_id`, mismo total al centavo, es POSTERIOR a la factura (al segundo) y cae hasta 7 días corridos después; uno a uno por fecha y secuencial (`facturasAnuladas`); Switch no trae la factura afectada en la NC. Solo lee. Caso D-169 (3226 y 3227 salen, la 3230 se queda). Candado `facturados-anuladas-nc`.
- 📄 **Etiquetas › N.° de pedido (12-nov-2026)**: verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 30-nov-2026».
- 🔴 **Despachos rápido (4-dic, `DESPACHOS_RAPIDO_2026_12`)**: nada lee toda la historia. 📄 Postmortem › 4-dic.
- 🔴 **La guía en UNA hoja (30-nov-2026, `GUIA_UNA_HOJA_2026_11` en `lib/ui/guia-una-hoja-2026-11.ts`)**: el PDF (imprimir y compartir) ordena destino → cliente → empresa → factura (el # sigue ese orden; lo guardado y la pantalla no cambian) y la tabla se aprieta hasta 6 pt para caber con las firmas; hasta 32 renglones = 1 hoja (máx. medido 22) y pasado eso las firmas van al final de la tabla, nunca solas. Candado `guia-una-hoja`. 📄 Postmortem › 30-nov-2026.
### Catálogos, pedidos y cotización — [docs/postmortems/catalogos-pedidos.md](docs/postmortems/catalogos-pedidos.md)

> 📄 Mediciones, citas de Daniel, candados, mutaciones y las reglas de PANTALLA: el postmortem › «Lo que decía CLAUDE.md hasta el 22-sep-2026». Léelo antes de tocar una pantalla suya.

- 4 marcas: Reebok (`active_shoes`) · Joybees (`joystep`) · Tommy (`fashion_shoes`) · Calvin (`vistana`). **Joybees es espejo exacto de Reebok.** 🔴 **Solo `disponibilidad`, con tope (409) y al abrir se actualiza** (3-dic-2026, `disponibilidad-2026-12.ts`).
- Roles (`catalogo/roles.ts`): `CATALOGO_ROLES` = ver · `CATALOGO_ADMIN_ROLES` (admin + secretaria) = administrar · `PEDIDO_ROLES` (admin · secretaria · vendedor) = pedir.
- 🔴 **VER ≠ PEDIR**: bodega y `gerente_boston` ven en **solo lectura**. De `PEDIDO_ROLES` salen los `createRoles` de las 4 marcas (Reebok suma su `cliente` legacy), el checkout, `send-order` y `COMPROBANTES_EDITAR_ROLES`.
- 🔴 **El cliente se elige, nunca viene puesto**: el servidor responde **422** si un pedido interno sale sin cliente. El mostrador es `TCKCTA` y hay que tocarlo.
- **Un solo selector de cliente** (`ClientePicker` · `ClienteSwitchPicker`); barrido que pone el build ROJO si aparece otro.
- **Pedido** (`/apipedido/terminar`) o **cotización** (`/apicotizacion/terminar`); **una cotización NO aparta mercancía**. `normalizarDocumento` cae a **pedido** ante un valor raro.
- **At-most-once**: único parcial `(order_id) WHERE estado <> 'error'`. Cotizar consume el envío; para vender se **duplica**. El papel dice cuál fue por el **envío activo**, no por el `status`.
- El panel «Comprobantes» conserva la key `pedidos` (`role_permissions`). 🔴 **Los pedidos viejos NO se borran, se muestran menos**: **90 días** (`catalogo/comprobantes-ventana.ts`).
- 🔴 **En el pedido público el precio NO se toca**: el servidor lo reescribe desde la base. ⚠️ La cartera sigue cerrada: el cliente teclea su nombre. ⚠️ Ese pedido **sigue sin salir solo a Switch**.
- 🔴 **Lo que viaja al navegador se resuelve en el SERVIDOR** (`catalogo/publico-payload.ts`, puro): UN número de disponibilidad. ⚠️ Las columnas se siguen LEYENDO: sin `existencia` no hay respaldo.
- 🔴 **El catálogo interno de Reebok exige sesión**: `products` e `inventory` salieron de `PUBLIC_PREFIXES`, `authStyle` = `scope-admin`. ⚠️ `/api/catalogo/reebok/public` se queda.
- 📄 **Los números del hub, las categorías de Reebok, «Sin mandar», la tarjeta podada, el logo de Tommy y el celular (14 al 24-sep-2026)**: verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 8-oct-2026».
- 🔴 **CONFIRMAR PEDIDO NO ESPERA A SWITCH (15-nov-2026, `PEDIDO_A_SWITCH_EN_SEGUNDO_PLANO` en `lib/ui/velocidad-2026-11.ts`)**: el checkout guarda, contesta y el MISMO motor sigue por `waitUntil` (sin él, espera como antes); lo que no crea nada queda `error` (Reintentar) + 🔧 SISTEMA, salvo el choque de SESIÓN al revisar artículos: espera en `switch_pausa_pedidos`, tope 3 (1-dic-2026, `reintento-por-sesion.ts`); el índice at-most-once no cambió. Diseño en `lib/catalogo/envio-en-segundo-plano.ts`.
- 🔴 **TOMMY Y CALVIN TOMAN LA MARCA POR SU NOMBRE, NO POR UN SOLO NÚMERO (27-oct-2026, `CATALOGO_MARCA_POR_NOMBRE`)**: Switch repite «TH FOOTWEAR» / «CK FOOTWEAR» en cada importación; igualdad EXACTA tras `trim`, una ficha por marcaId en la misma sesión, y **falla ABIERTA** al 3 / 8. Candado `catalogo-marca-por-nombre`; detalle en el postmortem › «La marca por su nombre».

- 🔴 **Disponibilidad sola (4-dic-2026, `DISPONIBILIDAD_CON_LAS_CORRIDAS_2026_12`)**: tras facturas y Pedidos (solo API) y en 16 huecos de pg_cron; Switch solo si el dato pasa de 15 min. 📄 Postmortem › M.
- 🔴 **CURVAS DE TALLAS EN EL «?» (16-nov-2026, `CURVAS_TALLAS_2026_11`)**: «Curvas de tallas por caja ›» en la hoja del «?»: cada catálogo de marca lleva SOLO su PDF, la lista de marcas el completo, Joybees ninguno (`curvasDeLaRuta`, PDF en `public/ayuda/`); celular = hoja de compartir, computadora = otra pestaña.
- 🔴 **LA FOTO DEL CATÁLOGO ENTRA POR UNA SOLA PUERTA (19-nov-2026)**: `guardarFotoConMiniaturas` (`lib/catalogo/miniaturas.ts`) guarda el original y dos WebP de 600 y 160 px al lado (`<ruta>__600.webp`); `supabaseThumb` las pide como archivo normal y el `onError` cae al original; la foto del ZIP (subida firmada) las recibe en `guardarFotoElegida`. Nada de `render/image` en `src/`. Candado `fotos-catalogo-una-puerta`. 📄 Postmortem › «19-nov-2026».
- 🔴 **«Filtrar» en el catálogo del celular (19-nov-2026, `CATALOGO_FILTRO_2026_11`)**: un botón con la palabra «Filtrar» junto al buscador; la hoja trae todo a la vista y tocar una categoría aplica y cierra (Sneakers en 2 toques); lo puesto se quita junto a la cantidad. Público e interno, las 4 marcas. 📄 Postmortem › «19-nov-2026».
- 🔴 **«LLEGADA RECIENTE», SOLO ADMIN (22-nov-2026, `DISTINTIVO_NUEVO` en `lib/ui/catalogo-nuevo-2026-11.ts`)**: bolita sin texto en la esquina de la foto si el código exacto (`sku`) tuvo ALGUNA llegada en `switch_ingresos_mercancia` en los últimos 30 días de Panamá (reposiciones incluidas); el filtro es un chip que es solo la bolita (`title` «Llegada reciente», `?llegada=1`; renglón con bolita en «Filtrar»). 🔴 **Lo decide el SERVIDOR**: el dato solo se agrega si la sesión es admin (`GET /api/catalogo/[marca]/products`, `lib/catalogo/distintivo-nuevo.ts`, falla ABIERTA); secretaria, vendedor, bodega, el catálogo público, el PDF y el enlace no lo reciben. Sin la palabra «Nuevo» a la vista; no es el `badge` manual. Candados `catalogo-distintivo-nuevo` · `catalogo-llegada-reciente-solo-admin`. 📄 Postmortem › «22-nov-2026».
- 🔴 **EXCEL DE TALLAS POR PEDIDO (13-nov-2026, `TALLAS_POR_PEDIDO_2026_11`)**: Plantilla Switch › Tallas por bulto cruza el pedido de Switch con `despacho_tallas` (despachos de ASW y de Reebok, un lector por formato; ropa y accesorios por la curva mínima del despacho; Multifashion NO entra), todas las curvas de todos los despachos; amarillo = sin datos, naranja = no llena cajas (pares vacíos), la misma curva es UNA opción; en el Excel cada «Total» es una fila vacía (también tras el amarillo) y la 1.ª fila de cada bloque va en negrita, la pantalla no cambia (16-nov-2026, `TALLAS_FILA_VACIA_2026_11`); cron `despachos-correo` APAGADO hasta autorizar Microsoft. 📄 Postmortem › «El Excel de tallas por pedido». 🔴 **La factura sin renglones (la de hoy) los trae de Switch al momento** con el lector del cron (`sincronizarLineasEmpresa` › `soloFactura`, 23-nov-2026); si Switch no contesta, «No se pudieron traer los artículos de Switch…». Candado `tallas-factura-trae-renglones`.
- 📄 **El comprobante en Excel (17-nov-2026)**: verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 1-dic-2026».
- 🔴 **«SELECCIONAR PARA PDF» (23-nov-2026, `SELECCIONAR_PARA_PDF_2026_11`, prendido)**: en el catálogo INTERNO de las 4 marcas, botón arriba (en el celular, dentro del «···»); tocar la tarjeta la marca y la barra baja «Descargar PDF (N)» con SOLO esas, mismo diseño, subtítulo «N artículos seleccionados»; lo marcado que el filtro esconde no sale; el catálogo público NO cambia. Candado `catalogo-seleccionar-para-pdf`. 📄 Postmortem › «Seleccionar para PDF».

- 🩸 **Cuatro reglas del 22-sep-2026 (Comprobantes cuadran · la tarjeta del hub · la foto manda en la tarjeta · cada hoja dice de quién es)** viven VERBATIM en [docs/postmortems/catalogos-pedidos.md](docs/postmortems/catalogos-pedidos.md) › «Lo que decía CLAUDE.md hasta el 25-sep-2026»; ninguna cambió.

**Sync, clasificación y puertas · Plantilla Switch (era el Depurador).** 🩸 Sus **37 reglas se podaron de aquí el 25-sep-2026** y viven VERBATIM en [docs/postmortems/catalogos-pedidos.md](docs/postmortems/catalogos-pedidos.md) › «Lo que decía CLAUDE.md hasta el 25-sep-2026» — ninguna cambió, solo se mudaron para que este archivo vuelva a caber. Ahí están: el género por marca (`tommy-gender` · `calvin-gender`, igualdad sobre alias y **nunca `includes`**), la cadena Depurador → Excel de 25 columnas → Switch → catálogo, `esVisibleEnCatalogo` y `foto_manual`, los guards SSR y las cinco rutas retiradas; y de la Plantilla: **UNA sola plantilla de 25 columnas** (`OUT_COLS`), los dos archivos de Reebok, el descuento de la preforma, `workbookBytes`/`filtroDesdeA1`, el divisor en los TRES caminos, los precios a mano pegados **por REFERENCIA**, el Historial de 90 días y `TRES_DETALLES`. 🔴 **Léelo antes de tocar el Depurador o el sync de un catálogo.**

### Reclamos — [docs/postmortems/reclamos.md](docs/postmortems/reclamos.md)

> 📄 Mediciones, citas, candados, mutaciones y las reglas de PANTALLA: el postmortem › «Lo que decía CLAUDE.md hasta el 22-sep-2026». Léelo antes de tocar una pantalla suya.
> 🩸 **Los tres bloques de aquí —«Los cinco defectos», «El rediseño» y «Lo del 20-sep-2026»— se podaron el 24-sep-2026**: estaban verbatim, con sus mediciones, en ese postmortem. Abajo, las reglas vigentes.

- 🔴 **El detalle se lee por UNA puerta** (`leer-detalle.ts`), que FIRMA cada archivo y falla **ABIERTA**; **un cobrado NO se vuelve a mandar** (ni el botón ni el servidor); **el orden lo elige quien mira** (`orden.ts`; sin fecha va al FINAL); **el formulario ofrece las MISMAS empresas que la portada**; **«Fecha de factura \*» es obligatoria**, en pantalla y en el servidor.
- 🔴 **«Reclamado» se marca solo** (`reclamado_en`) la PRIMERA vez que sale de la casa —correo confirmado por Resend, o su Excel o PDF— y nunca se pisa. La portada mide los días desde la **FECHA DE FACTURA**; **nada se da por perdido**: sin corte de días.
- 🔴 **Las facturas son una LISTA** (`facturas.ts`): UNA función la parte (`facturasDe`; `F-1000` no se parte) y UNA la arma. **La factura es obligatoria al CREAR**; de lo leído **no se editan** Estilo, Descripción, Cantidad ni Precio, y **la talla sale como viene**.
- 🔴 **«Volver a por cobrar» conserva comprobante y notas de crédito**; el borrado usa el `UndoToast` de **5 s**. **El bucket `reclamo-fotos` es PRIVADO** —fotos y comprobantes—, firmados **1 h**; la verdad son `storage_path` y `comprobante_path`.
- 🔴 **El correo lleva la factura y las fotos ADJUNTAS**, achicadas antes de viajar; **el tope es el del correo YA CODIFICADO** (`adjuntos-plan.ts`, crudo = 3/4 de 40 MB) y **lo que no cabe SE DICE**. El Excel es UNO y su único link es «Ver fotos (N)», firmado (`RECLAMOS_EXCEL_LINK_FOTOS_2026_12`).
- 🔴 **El papel (PDF y Excel) sale de UN solo módulo**, `papel.ts`: **Reclamo N° + fecha de la FACTURA** (sin ella, la del reclamo, **nunca «hoy»**) y **columnas vacías sin dibujar**. ⚠️ **El género viaja EN INGLÉS**, por el CHECK.
- 🔴 **UN SOLO CORTE DE «VIEJO»: 120 días** (`DIAS_RECLAMO_VIEJO`), que leen la portada **y** el **aviso SEMANAL por 📊 NEGOCIO** (`/api/cron/reclamos-viejos`, **lunes 14:00 UTC**); sin ninguno **no manda nada**.
- 🔴 **El cobro abre con el TOTAL puesto y editable** y el N° de nota de crédito **se pliega**; **el aire entre columnas sale de UNA constante** (`tabla-renglones.ts`) y **la talla se guarda RECORTADA**.
- 🩸 **Joystep salió de la portada Y del formulario** (`EMPRESAS_SIN_TARJETA`); Active Wear volvió el 2-dic-2026; `EMPRESAS_MAP` no se toca. 🩸 Retiradas `[id]/en-proceso` (el VALOR sigue en la base) y `/api/reclamos/motivos`.
- 🔑 **LA FECHA DE LA FACTURA ES LA QUE HAY, SIN ASTERISCOS**: el backfill ya no tiene trabajo y casi ningún vivo tiene PDF. ⚠️ Al crear, la factura y la fecha son obligatorias.

- 📄 **Lo del 24-sep-2026** («cobrado», la factura como foto, el celular): verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 8-oct-2026».

### Asistencia y planilla — [docs/postmortems/asistencia-planilla.md](docs/postmortems/asistencia-planilla.md)

> 📄 Mediciones, citas de Daniel, candados, mutaciones y las reglas de PANTALLA: el postmortem › «Lo que decía CLAUDE.md hasta el 22-sep-2026». Léelo antes de tocar una pantalla suya.

- 📄 **La pantalla del 24 y 25-sep-2026** (un selector de período, el corte del reloj, la planilla en pantalla, el celular, la gracia del almuerzo, la entrada autorizada, la fila de mandos, el reloj apagado de noche, el panel del día, arrastrar horas, marcaciones por día, «3a»): verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 8-oct-2026».
- 🔴 **Lo del 17 al 19-sep-2026, en una línea (verbatim en el postmortem):** el día completo se arregla EN LA FILA (`EDITAR_EL_DIA`) y editar ANULA la anterior · las horas extra se deciden desde el Reporte y **al aprobar manda el SERVIDOR** · los días hábiles y los DOS horarios son por persona (`horario-configurable.ts`; Multifashion lunes a SÁBADO, y **nunca lleva deuda de día libre**) · el día libre de la empresa se paga completo y **debe 8 h en dólares que solo pagan las horas extra**, con tope en el EXTRA y nunca en el neto.
- 🔴 **FERIADO O DÍA LIBRE (30-sep-2026)**: `asistencia_feriados.tipo`; el día libre no paga 1.50 ni es ausencia y su deuda nace sola al generar la planilla (`asegurarDeudasDeDiasLibres`, regla 8). Migración `20261222120000` **aplicada** (registrada en `schema_migrations`; medido 15-nov-2026). Detalle en el postmortem.
- 🔴 **Lo del 14-sep-2026, en una línea (verbatim en el postmortem):** las extras las apaga SOLO la casilla «Aplica horas extra» · los días afuera son «Trabajo de vendedor» por rango desde la ficha y el horario NO se guarda · «Compensatorio» es el sexto motivo y no descuenta · «Trabajo fuera de oficina» es una casilla de la ficha (`trabaja-afuera.ts`), NO `no_marca_reloj`.
- 🔴 Son **COLABORADORES**, no «personas», en todo texto del sistema. `/asistencia/personas/:codigo` redirige **307** con la query intacta; ⚠️ los identificadores NO cambian (`asistencia_personas`, `persona=<código>`).
- 🔴 Selector de empresa (`empresa-para-todo.ts`, `?empresa=`): opciones = rol ∩ `GET /api/asistencia/alcance` (`null` = las cuatro); hasta que conteste, lo del rol. Es filtro de LECTURA; `POST …/aprobaciones?empresa=` **rechaza (400) un código ajeno, todo o nada**.
- 🔴 **Horarios: la salida nunca antes de la entrada (16-nov-2026)**: el PUT contesta 400 (también el horario de afuera; vacío = el de adentro) y la pantalla no guarda y lo dice (`errorSalidaAntesDeEntrada`); cada guardado deja rastro `guardar_horario` en `activity_logs` con antes y después. 🩸 Ariel (65) a las 04:30 = 12 h de extra.
- 🔴 Almuerzo **por empresa** (`ALMUERZO_POR_EMPRESA`): **30 min**, **60 en Multifashion**; sin casilla, el PUT de Horarios escribe el de la empresa de la ficha y conserva la entrada.
- La quincena paga `salario ÷ 2`. 🔴 **SOLO SE CIERRAN QUINCENAS (18-sep-2026)**: el POST de `planilla-guardada` rechaza (400) cualquier otro rango ANTES de leer la base (`frenoSoloQuincenas`); «Otro rango» ya no está en la Planilla; la ruta que GENERA sigue aceptando rangos libres (`medirAjusteAnterior`).
- 🔴 **EL DÍA DEL CORTE LO ELIGE LA CONTADORA, NO EL SISTEMA.** `CORTE_SUGERIDO = { 1: 13, 2: 28 }` es **solo lo que se propone**; vacío = quincena entera. La quincena real (1-15 · 16-fin) **sí es fija**; lo que el corte mueve es hasta dónde se LEE EL RELOJ, y los días que quedan se ajustan en la siguiente.
- 🔴 **El día vale sueldo mensual ÷ 26** (`DIAS_PAGADOS_POR_MES`); quien entra o sale a mitad de quincena cobra **días hábiles trabajados** (`prorrateo-ingreso.ts`), congelado en el cierre.
- 🔴 Salir antes se descuenta **desde el minuto uno, sin tolerancia** (los 10 min de gracia son solo de la entrada) y tiene concepto propio en el cierre.
- Horas extra exactas del reloj (`brutoSeg / 60`, sin cuartos); ISR a mano. 🔴 Centavos: **manda el sistema y la contable se adapta**: 1–4 centavos no son defecto.
- Marcaciones al segundo, umbrales en minutos; Panamá **UTC−5 fijo**, tests con fechas fijas, y **los días que no pasaron no se cuentan** (`fecha >= diaEnCurso`). Aprobadores (`asistencia_aprobador_empresa`): daniel y Contabilidad en las cuatro; david solo Boston; Bodega en Fashion Wear y Vistana.
- 🔴 **La marcación del reloj nunca se edita ni se borra**: la corrección va encima, en `asistencia_correcciones` (firma, fecha, hora del reloj y hora corregida; deshacer = `anulada_en`; 🔴 **el motivo ya NO se pide desde el 9-oct-2026** —Daniel: «quita lo de poner motivo al cambiar la hora en asistencia»—, sin él se guarda la raya `SIN_MOTIVO` porque la columna sigue `NOT NULL`; «Justificar» SÍ lleva su motivo), con barrido que prohíbe `update`/`delete`/`upsert`.
- 🔑 Cuando el sistema no puede saber, **se abstiene**: servicio profesional, ingreso o salida a mitad de período y justificación de período completo van a «Pago por definir», sin número y fuera del total.
- 🔴 Aprobaciones decide **SÍ · NO · PENDIENTE** (`decision`); `aprobado` se conserva DERIVADO (`'si'` ⇔ `true`). Un `no` no se paga y **deja de ser pendiente**; los 30 min automáticos de ACS se pagan igual. **Pendiente = sin fila o `decision IS NULL`: lo ÚNICO que avisa y frena.**
- 🔴 Domingo y feriado trabajados **se aprueban** (`diasConExtra`, valuados con `recargoDomingoFeriado`); no aprobado no se paga, pero se ve. Al aprobar **manda el servidor**.
- 🔴 «Aplica horas extra» (`cobra_horas_extra NOT NULL DEFAULT true`; **solo un `false` explícito apaga**): con `false` no entra a Aprobaciones ni frena el cierre, pero **sigue en planilla** con tardanzas, ausencias y salida temprana.
- 🔴 **«Compensación de tardanza» (9-oct-2026, `repone_tardanza NOT NULL DEFAULT false`, `repone-tardanza.ts`)**: prendida en la ficha, el tiempo después de la salida borra tardanza del MISMO día minuto por minuto y no es extra; lo que sobra pasa por la puerta de 10 y Aprobaciones; la tolerancia decide al ENTRAR (9:15 → 18:05 descuenta 10). Apagada = lo de hoy (candado con septiembre real).
- 🔴 **EL MISMO NÚMERO EN DOS RELOJES ES DOS PERSONAS (11-nov-2026, `MARCAS_POR_RELOJ_Y_NUMERO` en `codigo-por-reloj.ts`, PRENDIDO)**: el motor agrupa por número y el 5 del reloj de Boston (Jorman) no es el 5 del de Multifashion (Silenys, 114 marcas mezcladas 1-oct → 2-nov). Mapeo escrito a mano `asistencia_codigo_por_reloj` (reloj, número) → colaborador, aplicado al LEER por `conCodigoPorReloj` en TODOS los lectores de marcas; sin fila, el número vale tal cual; la marca del reloj no se toca. Migración `20270111120000` **aplicada** el 11-nov-2026 con el mapeo (reloj acs · 5 → 308 Silenys · 4 → 306) y 59 correcciones del código 5 anuladas. 📄 Postmortem › «El mismo número en dos relojes».
- 🔴 **Quien marca se crea y se da de baja en USUARIOS (9-oct-2026)**: «Marca asistencia» en Nuevo y Editar usuario crea usuario + ficha + horario + vínculo juntos (nada queda a medias); «Desactivar» ofrece «Baja del colaborador»; una ficha de baja no marca. 🔴 **El día que no tiene exactamente 4 marcas sigue «a revisar», también el de 2** (decisión de Daniel: no se afloja). 📄 Postmortem › «Estado del módulo al 9-oct-2026».
- 🔴 **Marcación › «Mis marcaciones» y «Recordatorios» (16-nov-2026, `MARCACION_HISTORIAL_Y_AVISOS_2026_11`, prendido 16-nov; migraciones `20270119120000`/`20270120130000` aplicadas y `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` en Vercel)**: la tabla de la quincena con la hora CORREGIDA (`leerMarcasEfectivas`, código de la SESIÓN; el botón sigue con el reloj) y avisos web push que llama la BASE cada 5 min (`pg_cron`, no `vercel.json`). 📄 Postmortem › «Mis marcaciones y recordatorios».
- 🔴 **EL SÁBADO TRABAJADO SE APRUEBA Y SE PAGA COMO EL DOMINGO (11-nov-2026, Daniel: «1. A»; `SABADO_TRABAJADO_COMO_DOMINGO` en `sabado-trabajado.ts`, PRENDIDO)**: el sábado de quien NO trabaja los sábados va a `domingoMin` —misma columna, mismo recargo (× 1.50), misma aprobación; sin aprobar $0 con aviso—, sin tardanza ni hora extra; el Reporte muestra el día no laborable CON marcas (para arreglarlas) y esconde el que no tiene nada; la columna «Domingos» se rotula **«Descanso»** en pantalla, Excel, PDF y comprobante (solo el texto: `domingos`/`domingo_min` no cambian); el chip de Aprobaciones dice «sábado». Multifashion (lunes a sábado), feriados y día libre no cambian. `false` = lo de antes. Candado `asistencia-sabado-trabajado`. 📄 Postmortem › «El sábado trabajado (11-nov-2026)».
- 🔴 El descuento de préstamo **entra solo a la planilla; ya no se aprueba** (`prestamos-planilla.ts`): préstamo y terceros, cada cuota capeada a SU saldo; **lo escrito a mano manda, vacío = la cuota del módulo**; va a `dinero`, nunca a `manuales`. «Ya descontado» mira el ORIGEN del pago. `asistencia_prestamo_aprobado` **no se dropea**.
- 🔴 Las casillas de préstamo y terceros tienen **tres estados**: `NULL` = cuota automática · `0` = esta quincena **no se descuenta** y el cierre **no anota pago** · monto = ese monto (`casilla-sin-descontar.ts`, misma función para pantalla y guardado). ⚠️ `mercancia`, `isr` y `otros_servicios` siguen `NOT NULL DEFAULT 0`.
- 🔴 Las horas de una justificación **solo van con «Constancia»** (y «Permiso personal», que las exige) (`permiso-horas.ts`): la ruta rechaza con **400** un motivo de día completo que llegue con horas; el motor honra las horas guardadas sin mirar el motivo, **salvo «Permiso personal», que nunca perdona**.
- 🔴 **TIEMPO FUERA DURANTE LA JORNADA (9-oct-2026, `DESCUENTA_TIEMPO_FUERA` en `tiempo-fuera.ts`, **PRENDIDO**)**: lo que pasa del almuerzo permitido, con su gracia, se descuenta en **su columna, «Tiempo no laborado»** (planilla, Excel, PDF, comprobante, cierre `tiempo_no_laborado[_min]`, corte: **nueve** `CONCEPTOS_DEL_RELOJ`), nunca en «Salida temprana». **Solo días de 4 marcas**: el teléfono rechaza la 5.ª en el servidor (409, «Ya se registraron las 4 marcas del día»); un día del reloj con 5 o más queda a revisar y no descuenta. Constancia perdona, «Permiso personal» solo informa. Candado `asistencia-tiempo-fuera`.
- 🔴 La salida temprana entra al ajuste del corte (`CONCEPTOS_DEL_RELOJ` son **nueve** con «Tiempo no laborado») y **los seguros se calculan sobre el bruto CON el ajuste** (`aplicarAjusteEnLinea`, respeta `paga_seguros`).
- 🔴 El corte y el ajuste de los días sin medir entran **cada concepto en su columna — nunca una línea neta**, cada monto con SU rata (`corte-quincena.ts`). **El neto por persona no cambia.** 🔴 Y **los seguros SÍ se recalculan sobre el bruto CON el ajuste** desde el 11-sep-2026. ⚠️ No se tocan con `paga_seguros` apagado ni con base propia (`seguros_base_quincena`).
- 🔴 **Lo que sale de la pantalla nunca se recorta** (Excel, PDF, cierre, lotes), salvo un botón que DIGA a cuántos afecta. ⚠️ Asistencia, Clientes y ⌘K buscan contra el SERVIDOR.
- 🔴 **JUSTIFICAR SIGNIFICA QUE SE PAGA. No existe «justificado pero no se paga».** «Permiso personal» (9-oct-2026) no es eso: no justifica nada, solo registra que la salida se autorizó. La lista de motivos es **cerrada**: `MOTIVOS_JUSTIFICACION` en `motivos.ts` (no la copies aquí).
- 🔑 **Tres reglas de la planilla son de la CONTADORA (Yulissa), no de Daniel** — por eso no se renegocian con él: la información se configura en el perfil y de ahí se toma, nunca a mano; **terceros se maneja igual que un préstamo** (monto inicial + cuota quincenal); y **daño de mercancía permanece en blanco**, con la cantidad escrita quincena por quincena.
- **«Descuento por compras» y «Daño de mercancía» son LA MISMA línea**, no dos conceptos.
- ⚠️ **Un colaborador sin cédula ni salario no siempre es un dato olvidado** (puede no tener permiso de trabajo).
- La incapacidad justificada **se paga**; «Trabajo fuera de la oficina» **no es ausencia**; un sueldo repartido saca la rata del **sueldo COMPLETO** y las partes deben sumar el salario de la ficha o se rechaza entero.
- 🔴 **«Probar aviso» (17-nov-2026)** en Marcación › Recordatorios: manda al instante «Aviso de prueba · Así te llegará el recordatorio de marcación» a ESTE teléfono (`/api/marcacion/recordatorios/probar`, sesión de Marcación; con ficha guarda la suscripción a nombre del código de la SESIÓN, sin ficha —Daniel, admin— no guarda nada y ve solo esa parte); pide permiso y en iPhone sin instalar dice cómo. Candado `marcacion/probar-aviso`.
- 🔴 **Marcaciones, un día a la vez y solo admin (27-nov-2026, `MARCACIONES_UN_DIA`)**: `?dia=` (replace), hoy de Panamá, ‹ › de a un día, nunca después de hoy; la ruta da 403 a quien no es admin.
- 🔴 **La Planilla en un pantallazo (1-dic-2026, `PLANILLA_UN_PANTALLAZO_2026_12`, prendido; reemplaza «ninguna columna se pliega» del 24-sep)**: en la computadora se esconden las columnas en cero para todos, dicho abajo con «Ver todas» (Excel, PDF y cierre, todas); el aviso del día libre solo si queda debiendo; sin «ver su asistencia ›». Ningún número cambia. 📄 Postmortem › «Planilla en un pantallazo».
- 🔴 **«Fashion Group» en el filtro de empresa (29-nov-2026, `FILTRO_FASHION_GROUP_2026_11`)**: Asistencia y Marcaciones del día; = Vistana + Fashion Wear (`empresaCoincide`); solo lectura: la Planilla pide elegir empresa. Buscador: `MARCACIONES_BUSCADOR_2026_11`.
- 🔴 **El admin no marca (29-nov-2026, `MARCACION_ADMIN_NO_MARCA`)**: `leerEmpleadoCodigo` da `null` a un admin: sin botón de marcar, POST 409.
- 🔴 **Marcaciones del día por persona (29-nov-2026, `MARCACIONES_POR_PERSONA`)**: una fila con sus horas, «—» si falta, origen al tocar. Daniel sin ficha 52 (`20270208120000`).
- 🔴 **Marcación › «Marcaciones del día» para admin y la ubicación (29-nov-2026, `MARCACION_TODOS_DEL_DIA` en `lib/ui/marcacion-todos-del-dia-2026-11.ts`, prendido)**: el admin ve en `/marcacion` las marcas de TODOS en un día (teléfono, reloj Boston, reloj Multifashion, corrección) con hora corregida (`leerMarcasEfectivas`), `SelectorDia` y `/api/marcacion/dia` (403 a todo rol que no sea admin); la ubicación sale por UNA puerta (`lib/marcacion/ubicacion.ts`): solo el código 1 dice «permiso», el GPS lento reintenta sin GPS fino, dos pedidos a la vez son uno. Candado `todos-del-dia-y-ubicacion`.
- 📄 **La pestaña «Marcaciones», el lugar con nombre y el sello del teléfono (25-sep-2026)**: verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 8-oct-2026».

### La Planilla Unida — los dos interruptores, PRENDIDOS en producción (11-sep-2026)

> 📄 Los dos interruptores (prendidos desde el 11-sep-2026), lo aditivo por datos y sus ocho reglas (Préstamos una sola puerta, el comprobante, el cierre que escribe el pago, el corte, ACS): verbatim en [docs/postmortems/asistencia-planilla.md](docs/postmortems/asistencia-planilla.md) › «Lo que decía CLAUDE.md hasta el 8-oct-2026».
### Préstamos — [docs/postmortems/prestamos.md](docs/postmortems/prestamos.md)

> 📄 Mediciones, citas de Daniel, candados y las reglas de PANTALLA: el postmortem › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- 🔴 DOS cuentas con su cuota (Préstamo · Daño de mercancía) y el total es la suma; en la base son CINCO conceptos, «Daño de mercancía» es solo ETIQUETA de `Responsabilidad por daño`.
- Un **Pago baja UNA cuenta**; con las dos debiendo, «Baja de» viene puesto en la **más vieja** y se puede cambiar. Sin fechas el desempate es **estable** (préstamo), nunca el orden del array.
- 🔴 El saldo sale de UN solo lugar (`prestamos-saldo.ts`); los roles, de `prestamos-roles.ts`.
- 🔴 `activo` se retiró y la columna NO se borra: sin lectores, con `COMMENT` y build rojo si se dropea o si vuelven a filtrar por ella. Solo se lista a quien debe; el que ya no trabaja pero debe SÍ aparece, sin descuento.
- 🔴 La persona sale de Asistencia y la ficha nace con su `empleado_codigo`, editable. Nada se ata por parecido: lista a mano, y el UPDATE lo EXIGE.
- 🔴 NADIE APRUEBA UN PRÉSTAMO: nace `aprobado`. El tope de UN SUELDO MENSUAL sobre la deuda TOTAL (sin sueldo, $500) solo AVISA, en pantalla y Telegram privado; el daño nunca pasa por el tope.
- 🔴 El freno de duplicados mira concepto + origen + fecha, NUNCA la nota (`origen_pago` NULL = Quincena). Soft delete con `logActivity` hasta en «Eliminar todo el historial».
- 🔴 **LAS TRES CUOTAS ENTRAN SOLAS: préstamo, terceros y DAÑO DE MERCANCÍA** (14-sep-2026), cada una capeada a SU saldo y sin aprobar. El daño se registra en «+ Nuevo préstamo» **con su cuota, igual que un préstamo**. Las tres casillas tienen los MISMOS tres estados (`NULL` = va la cuota · `0` = no se descuenta esta quincena · monto = ese monto); la de mercancía por `20261122120000` (**aplicada**). 🔑 Lo ya anotado le gana a la cuota. Se editan en «Editar ficha» (un `0` apaga la cuota y **no borra la deuda**). 🔴 **Boston suma las TRES** en su «descuenta $X por quincena».
- 🔴 «No descontar esta quincena» = un 0 en la FILA: `asistencia_planilla_manual` tiene tres estados (`NULL` = cuota · `0` = no se descuenta · monto) en `lib/asistencia/casilla-sin-descontar.ts`, la MISMA para pantalla y `normalizarManuales`; con 0 el cierre no anota pago.
- 🔴 **LA CUOTA ES OBLIGATORIA al registrar Préstamo · Daño de mercancía · Descuento a terceros** (14-sep-2026); **un Pago no la pide**. 🩸 Sin cuota la deuda no se descontaba nunca sola. El botón apagado DICE qué falta («Falta: la cuota», visible). Regla en `lib/prestamos-registrar.ts`.
- 🔴 **EL DESCUENTO NUNCA DEJA EL NETO EN NEGATIVO** (14-sep-2026; red de seguridad). `recortarAlNeto` (`neto-no-negativo.ts`) corre **al FINAL de la ruta**, achica **solo lo AUTOMÁTICO** (lo escrito a mano manda), en el orden **daño → terceros → préstamo**. **El saldo no baja por lo que no se cobró**: el cierre anota solo lo que entró. Se DICE en la celda y en «Antes de cerrar». **El ISR sigue a mano.**
- 🔴 **Los movimientos de UNA quincena, en una pantalla y no en 31 fichas** (17-sep): vista «Movimientos» adentro de la pestaña, solo LECTURA, con «Origen» (Cierre de planilla o Manual).
- 🔴 **El chip «✓ Deducida / Pendiente» mira las TRES cuentas (16-nov-2026)**: lista y ficha usan `esDescuentoDeQuincena` (la misma de la planilla: Pago · Pago de responsabilidad · Pago de terceros, solo origen Quincena); ningún número cambia. Candado `prestamos-chip-tres-cuentas`.
- **Préstamos estilo Apple** (`PRESTAMOS_APPLE_2026_10`, prendido el 9-oct-2026): cambia la pantalla («Saldo total», «Próximo descuento»), ninguna regla de plata.
- 🔴 **Lo que `ORIGENES_PAGO` acepta, el CHECK de la base lo guarda** (16-nov-2026): «Abono» entró al CHECK con `20270121120000` (**aplicada**; faltaba desde el 8-sep) y el pago de $200 de Roxana pasó de «Efectivo» a «Abono» por `20270121120100` (1 fila, ningún número se mueve: todo lector pregunta solo «¿Quincena o vacío?»). Candado `prestamos-origen-pago-check`.
### Navegación, 404 y papel — lo que se arregló el 17-sep-2026

> 📄 Las once reglas (la casa del rol, el 404 propio, el PDF de Comisiones, el CSV retirado, `/catalogo`, los rubros de Reebok, «Alta automática», Movimientos, el Historial del depurador, el primer pintado, el rebote del Inicio): verbatim en [docs/postmortems/navegacion.md](docs/postmortems/navegacion.md) › «Lo que decía CLAUDE.md hasta el 8-oct-2026».
### Recordatorios (era Cheques) — [docs/postmortems/recordatorios.md](docs/postmortems/recordatorios.md)

> 📄 Mediciones, citas de Daniel, candados y las reglas de PANTALLA: el postmortem › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- `/recordatorios` (era `/cheques`, 307); la `key` sigue siendo `cheques` en `role_permissions` y `modulos_override`; entran admin y secretaria, nadie más.
- 🔴 Solo se lista lo ABIERTO: lo depositado aparece solo al buscarlo. 🔴 NINGÚN total sumado: `recordatorios/agenda.ts` no tiene una operación de suma.
- 🔴 «Hoy» NO existe ni hay selector de hora: UN mensaje diario a las 9:00 a.m. de Panamá y el primero disponible es MAÑANA; un día pasado se rechaza en pantalla y en el servidor. El «Hasta…» corta INCLUSIVE, solo con repetición.
- 🔴 `destino` = `equipo` o `privado`, y lo decide el ROL en el SERVIDOR (`destinoPermitido`): lo de una secretaria va SIEMPRE al equipo, y ante la duda, `equipo`. ⚠️ Hay UN solo chat privado y DOS admin: lo de Alberto le llega a Daniel.
- 🔴 Un recordatorio NO se marca como hecho y un cheque que no se cobrará SE BORRA: no hay estado de completado. 🔴 El vencido sin marcar avisa UNA SOLA VEZ (`cheques.aviso_vencido_en`), marcado DESPUÉS de que Telegram confirme; un rebotado no avisa.
- 🔴 A los 365 días un cheque DEPOSITADO se retira con soft delete (`deleted` + `deleted_at`), nunca un DELETE, y solo los depositados: lo que se debe se queda para siempre. Cuenta desde `fecha_depositado` (sin ella, `fecha_deposito`; nunca «hoy»).
- 🔴 **UNA SOLA PUERTA: «CHEQUE ES UN MOTIVO DE RECORDATORIO» (22-sep-2026, Daniel textual).** «Nuevo Cheque» y la caja «¿Qué te recuerdo?» eran DOS puertas que no se conocían; hoy es UNA, con el motivo (`recordatorios/motivos.ts`: `MOTIVOS = [cheque, nota]`, y `TABLA_DE_MOTIVO` decide en qué tabla se guarda). 🔴 **NADA se fusionó en la base**: `cheques` y `recordatorios` siguen tal cual, sin columna nueva ni migración; el cron de las 9:00 ve las dos. Medido: 19 cheques (los 19 depositados) y 2 recordatorios; ninguna fila se tocó. Candado `recordatorios-una-puerta`.
### Caja Menuda — [docs/postmortems/caja-menuda.md](docs/postmortems/caja-menuda.md)

> Sus reglas, enteras, en el postmortem.

### Gastos, mayor y banco — [docs/postmortems/gastos-mayor-banco.md](docs/postmortems/gastos-mayor-banco.md)

> 📄 Mediciones, citas de Daniel, candados y las reglas de PANTALLA: el postmortem › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- `gastos-contabilidad`: Egresos Varios (fuente ÚNICA) y Saldos de banco. 🔴 Las 8 empresas se ven, pero sus gastos NUNCA se suman entre sí: ni total de grupo, ni pie de tabla, ni export; hay candado.
- 🔴 **El registro de gastos está PAUSADO, no roto** (7-oct-2026, Daniel: «Apaga gasto»): sin cron `sync-egresos-varios` y sin sus alertas; cómo se reanuda, en [docs/gastos-pausado.md](docs/gastos-pausado.md).
- El mayor contable se retiró; `mayor_lineas` y `mayor_importaciones` no se borran; build rojo si una migración las dropea.
- `bancos_saldos` va con upsert `(empresa_key, fecha_dato)`: repetir la fecha corrige ESE día y nunca pisa otro. Cero `DELETE`.
- 🩸 Un renglón ilegible de Switch NO desaparece: queda en `switch_sync_log.skip_details`, se dice en pantalla y avisa por 🔧 SISTEMA, anti-loop de 7 días por N. INTERNO, nunca por línea.
- 🩸 La cuenta se lee por el PRINCIPIO: `codigoDeCuenta()` acepta el código seguido de cualquier cosa; `CUENTA_RE` conserva su `$` para el VALOR, seis tramos siguen siendo error, `esGasto` decide con el primero y el nombre sale de `cuentas_contables.nombre_switch`.
- ⚠️ Vista General SÍ suma gastos entre empresas: otro módulo, suma deliberada; si la regla vale ahí es decisión pendiente de Daniel.
### Proveedores — la lista son las EMPRESAS (20-sep-2026)

> 📄 Mediciones, citas de Daniel, candados y las reglas de PANTALLA: [docs/postmortems/proveedores.md](docs/postmortems/proveedores.md) › «Lo que decía CLAUDE.md hasta el 22-sep-2026». Léelo antes de tocar el módulo.

- 🔴 QUIÉN ES QUIÉN SALE DE UNA LISTA ESCRITA A MANO (`proveedor_amarre`), nunca del nombre ni de la cédula. Grano `(empresa_key, proveedor_switch_id)`; lo resuelve `aplicarAmarre` y nadie más. 🩸 Una lectura caída se dice, nunca «no hay nada».
- 🔴 **LA LISTA SON LAS SIETE EMPRESAS, DESPLEGABLES EN SUS PROVEEDORES** (`por-empresa.ts`): **Empresa · 0-90 d · 91-120 d · 121-365 d · +1 año · Por pagar**, total al pie; salen de `empresasConCxp()`, nunca de las filas, ⚠️ sin Boston, y todo total es SUMA de lo de abajo.
- 🔴 **CUATRO tramos, sumas de los OCHO de Switch, y ningún número cambia** (`tramos.ts`). 🔴 **Nunca «vencido», ni dicho ni pintado** —el dato es EDAD, no mora—: un tono (`tono.ts`). 🔴 **Lo A FAVOR se ve**: «Pendiente X · Saldo a favor Y · **Por pagar Z = X − Y**».
### Usuarios, Inicio y teclado — lo que se regalaba y no servía (11-sep-2026)

> 📄 Mediciones, citas de Daniel, candados y las reglas de PANTALLA: [docs/postmortems/usuarios-inicio-teclado.md](docs/postmortems/usuarios-inicio-teclado.md) › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- 🔴 NO SE PUEDE REGALAR UN MÓDULO QUE LA PANTALLA REBOTA: los ofrecibles de «permisos personalizados» se derivan (`src/lib/modulos-ofrecibles.ts`) —a un rol solo se le ofrece lo que `ALL_MODULES` le da— y el servidor lo rechaza igual (`/api/admin/users`).
- ⚠️ El override REEMPLAZA la lista del rol en vez de sumarla, y la pantalla no lo dice. Decisión pendiente de Daniel.
- **Inicio y Usuarios estilo Apple, prendidos el 9-oct-2026** (`INICIO_APPLE_2026_10`: celular en lista y buscador alineado, fichas de la computadora como estaban; `USUARIOS_APPLE_2026_10`: lista por rol, tocar el renglón edita). Recordatorios: el rediseño se DESCARTÓ y se retiró. Consulta de artículos: `REFERENCIA_APPLE_2026_10` apagado. 📄 El registro de overrides por usuario (Julio, Jorman) está en el postmortem.
- 🔴 El teclado y el Inicio dejaron de prometer lo que no existe: se retiraron `useKeyboardShortcuts`, `useBadges`, `useSmartSuggestions`, `SuggestionCard` y `/api/home-stats`, sin lectores; queda `useSessionCheck`, desenchufado a propósito.
### Crons, alertas e infraestructura — [docs/postmortems/crons-alertas.md](docs/postmortems/crons-alertas.md)

> 📄 Mediciones, citas de Daniel, candados y mutaciones: el postmortem › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- **Una entrada de cron = una ocurrencia al día.** Sub-diario = entradas separadas, NUNCA una lista de horas; biyección `vercel.json` ↔ registro.
- Crons de la MISMA empresa en Switch, **≥15 min** separados (`SEPARACION_MINIMA_MIN`): un solo token válido por USUARIO.
- 🔔 **Solo 3 (+2) alertas de SISTEMA, lista cerrada**: dato viejo (+24 h) · 2 fallos seguidos del par `(empresa, sync_type)` · base >80% de memoria · hueco del reloj de asistencia · (+1) el lector de facturas dejó de leer.
- **El silencio no cuenta como que está bien** (`silencio-de-datos.ts`, en la reconciliación 10/14/18 UTC, sin crons nuevos): **A** = sync con CERO y `status = success` donde siempre trae cientos; **B** = una tabla de negocio dejó de recibir escrituras. 🔴 Un mensaje por MÓDULO, anti-loop **7 días**.
- 🔴 A y B solo opinan sobre syncs de UNIVERSO COMPLETO (`SYNCS_DE_UNIVERSO_COMPLETO`): en uno selectivo o de mes en curso, el cero es dato del NEGOCIO.
- 🔴 Tres candados estadísticos por PAR: **≥10** corridas exitosas previas, **mediana ≥10** (no promedio), ni un cero. Sin historia no se vigila. Ante la duda, callar.
- 🔴 B mira cuándo se ESCRIBIÓ, nunca la fecha del dato; la tabla del DATO, no la del mecanismo (`egresos_varios`, no `egresos_importaciones`). Umbral **40 h**.
- **Cuadre mensual de costo** (`cuadre-costo.ts`, misma pasada): por (empresa, mes cerrado), el Resumen contra `switch_costo_diario`; solo días comparables (ni el último del mes, ni sin fila, ni leídos antes de cerrar), **>2 % Y >$100**, **≥10 días**, anti-loop **7 días** por (empresa, mes), un mensaje por pasada. 🔴 Telegram, no Data Health.
- 📊 NEGOCIO no tiene perilla de silenciar ni regla anti-ruido. Todo por `enviarNegocio`/`enviarNegocioPrivado`/`enviarSistema`; nadie llama `sendTelegramAlert` directo.
- 🔴 El resumen diario de ACS va al chat PRIVADO, sin prefijo de sistema (`enviarNegocioPrivado`), desde DOS lugares que no se separan: el cron de las 00:30 UTC = 7:30 p. m. de Panamá, 15 min tras el sync de cierre de las 00:15 (26-nov-2026, Daniel: acepta no contar ventas posteriores; del 1 al 26-nov fue 03:15 UTC; la carga de las 03:00 se queda) y la recuperación de `switch-reconciliacion`.
- 🔴 **Nada que no se pueda volver a conseguir se queda sin copia**: la base entera clasificada en `src/lib/backup/tablas.ts` (personas · congelada · switch · bitacora · retirada · vista), build ROJO si una tabla nueva queda sin clasificar o si se saca del respaldo algo que no vuelve. 🔴 Cada tabla se ordena por su llave REAL (`columnasDeOrden()`, lista única; ya no depende de una columna `id`) y un error de estructura avisa en el acto (8-oct-2026). `switch_factura_lineas`, afuera a propósito.
- 🩸 `db-max-rows` = **1000** y corta EN SILENCIO: lo que pueda pasarlo usa `leerTodoPaginado` con `.order()` estable y `count: "exact"`; la columna única, de desempate.
- Filtrar por año va por RANGO (`fecha >= … AND fecha < …`), nunca `EXTRACT(YEAR …)`: no es sargable.
- **Guard de montos imposibles** en las 8 tablas de plata: `max(piso de la familia, 20 × récord de esa empresa)`. Se rechaza la fila, nunca se escribe un 0, y se dice en pantalla.
- Un sync atascado se suelta solo a los **30 min** (`RUNNING_STALE_MIN`).
- 🔴 **Hay tareas cuyo producto ES el mensaje, y se vigilan**: cinco en UNA lista (`crons-que-avisan.ts`) — `cheques-alert` · `guias-pendientes` · `acs-resumen-diario` · `grupo-resumen-mensual` + `acs-fidelizacion`, que no manda mensaje y no registra su corrida. 🔴 Ninguno de la lista escribe en `switch_sync_log`. `cronIsStale` (**33 días** el mensual); anti-loop **7 días** por cron, sin entradas nuevas de cron.
- 🔴 **La regla 2 tiene anti-loop**: llave por (par, arranque de la racha), **48 h** entre repeticiones; el primero no se demora. Fallos seguidos según el RITMO del par: **3 desde 5 corridas/día**, **2** el resto, derivado del cronograma (`corridasPorDiaDelPar`), nunca a mano.
- 🔴 El dedup de A y B se marca DESPUÉS de que Telegram confirme; igual la regla 2 y los crons. ⚠️ La regla 1 (`datos-frescos.ts`) marca antes, ventana de 20 h: **pendiente de unificar**.
- ⚠️ `switch_recibos` y `switch_ingresos_mercancia` NO entran a la alerta B: recibos escribe solo lo que cambió y pasa las 40 h estando sano; ingresos reescribe **45 días** y la compra puede no ocurrir. No se agregan sin volver a medir.
- ⚠️ El resumen «Switch estuvo caído… sin impacto» NO va a Telegram, con candado.
- 🔴 **El aviso «no se puede leer el reloj» solo cuenta DÍAS HÁBILES (11-nov-2026, `VIGIA_SOLO_DIAS_HABILES`)**: suena si hoy es hábil del reloj y hubo ≥ 1 día hábil COMPLETO sin leer (Boston L-V, Multifashion L-S, sin domingos ni `asistencia_feriados`); feriados leídos fallan ABIERTO a las 24 h; `false` = las 24 h. 📄 Postmortem › «El reloj y los feriados».
- 🔴 **Infraestructura (7 y 8-oct-2026)**: las funciones corren en **Oregón** (`"regions": ["pdx1"]`, junto a la base) · **toda llamada a Switch sale con `cache: "no-store"`** (candado `switch-fetch-sin-cache`) · el chequeo de tipos corre en **«pruebas»**, no en el build de Vercel · las facturas del día se traen **cada hora** de 6:50 a 18:00 de Panamá (13 entradas). 📄 Postmortem › «Estado al 9-oct-2026».
- 🔴 **DOS relojes de cron (16-nov-2026)**: `vercel.json` (66 de 100) y **pg_cron en Supabase** — facturas ×15 (`20270118130100`) y catálogos 6 al día (`20270217120000`); Bearer de Vault, `origen: "pg_cron"`; candado registro ↔ (`vercel.json` ∪ migración), nunca en los dos. 📄 [docs/crons.md](docs/crons.md) y postmortem › «Crons en pg_cron».

- 📄 **El lector de facturas avisa por Telegram (11-sep-2026)**: tres causas y nada más, un solo punto de llamada a Anthropic (`src/lib/ia/anthropic.ts`); verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 8-oct-2026».

- Los Excel de todo el sistema empiezan en la **fila 1**, con filtro desde A1 y la fila de encabezados fija. Todo export sale por `workbookBytes`/`workbookBuffer`/`workbookBlob`.
### Ventas, Referencia y Comisiones — [docs/postmortems/ventas-referencia.md](docs/postmortems/ventas-referencia.md)

> 📄 Mediciones, citas de Daniel, candados, mutaciones y las reglas de PANTALLA: el postmortem › «Lo que decía CLAUDE.md hasta el 22-sep-2026». Léelo antes de tocar una pantalla suya.

- `switch_facturas` es la **fuente única de ventas**. Las **notas de crédito RESTAN**.
- Los tipos de comprobante viven en `lib/ventas/tipos-comprobante.ts`; uno sin clasificar **avisa** (regla 2) en vez de valer CERO en silencio.
- Las ventas las vigila `lib/datos-frescos.ts`, que **DERIVA** su lista de `empresasConFacturas()` y avisa a las **+24 h**.
- Referencia — los **TRES GRANDES son de la ÚLTIMA LLEGADA** (`medirTandas`); **Stock es SIEMPRE la existencia real de Switch** y el cuadre **no se fuerza**. **VENDIDO = `Vendí ÷ (Vendí + Stock)`** y el **FOB se calcula** (`CIF ÷ 1,10`, `fobEstimado()`). 🔴 **Nada de FIFO**: no se le atribuye una venta a una compra. «Actualizar datos de Switch» lo ve TODO el módulo (`REFERENCIA_ROLES`; el catálogo se trae **por empresa**).
- 🔴 **Solo la SALIDA QUE ANULA una entrada resta de las compras (1-dic-2026, `ANULAR_SALIDAS_QUE_ANULAN_2026_12` en `switch-api/ingresos-anulaciones.ts`)**: el sync de ingresos baja también Ajuste de inventario y una salida (mismo código, misma cantidad, 0–7 días después, una por renglón, la entrada más cercana) deja ese renglón en `cantidad = 0` (rastro en `switch_sync_log`); el documento anulado entero sale del cuadre y una cantidad ≥ 999.999.999 sin anular se rechaza. 📄 Postmortem › «Salidas que anulan».
- 📄 **Referencia, el rediseño y «el 80 % se vendió en N semanas» (25-sep-2026)**: verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 8-oct-2026».
- **Las 6 del grupo comisionan igual**: **0,5 % sobre la VENTA** de las facturas con `pct_utilidad > 20` — la utilidad es **criterio de entrada**, no base. Retenciones y `TCKCTA` fuera. `comision_b2b_v9` vía `lib/comisiones/rpc`, con red a las versiones previas.
- 🔴 **Tres vendedores, tres papeles**: `vendedor_nombre` de la factura → **VENTA**; `switch_recibos.vendedor_registro` (quien REGISTRÓ el pago) → **COBRO**; `vendedor_cartera` → **ninguna comisión**.
- 🔴 **DEFAULT y DANIEL LEVY se calculan y se muestran, pero NO se pagan** (`VENDEDORES_SIN_PAGO`, `lib/comisiones/sin-pago.ts`): el total suma solo lo pagable, pero **el Excel los sigue llevando**.
- 🩸 **Doce reglas de Comisiones se podaron de aquí el 25-sep-2026 y SIGUEN VIGENTES**, verbatim en [docs/postmortems/ventas-referencia.md](docs/postmortems/ventas-referencia.md) › «Lo que decía CLAUDE.md hasta el 22-sep-2026»: el canónico de vendedor (una persona, una fila, una tasa), los retirados, la columna «activo», `nombreVendedorEnPantalla`, las fechas del descuento y su administración, el mes con el que abre (🔴 el MES EN CURSO de Panamá desde el 4-oct-2026, como Ventas y Multifashion), el mes negativo, las exclusiones por cliente (VENTA vs COBRO, D-108 con comodín `*`) y «Todo el año» como suma de sus meses. 🔴 **Léelas antes de tocar Comisiones.**
- **Los descuentos se restan UNA sola vez, en el SERVIDOR** (`netearComisiones`); ninguna vista resta por su cuenta.
- 🔴 **LA COMISIÓN DE UNA FACTURA SE PUEDE PASAR A OTRO VENDEDOR (11-nov-2026, `COMISIONES_CAMBIAR_VENDEDOR_FACTURA`, PRENDIDO el 11-nov-2026 con la migración `20261111130000` aplicada)**: solo admin, desde el detalle («···» → «Cambiar vendedor» · «Devolver al de Switch»); vive en `comision_factura_vendedor` por `switch_factura_id` (el secuencial se repite entre eras), soft delete firmado, y la suma `comision_b2b_v10` con `COALESCE(cambio, Switch)`; las exclusiones van sobre el vendedor ya cambiado. ⚠️ **Pasa SOLO la VENTA: el cobro no se puede ligar a la factura** (Switch no dice qué factura pagó cada recibo). `switch_facturas` no se toca. Candado `comision-factura-vendedor-v10`. 📄 Postmortem › «11-nov-2026».
- 🔴 **LA TASA PUEDE SER POR EMPRESA Y CON FECHA (24-nov-2026, migración `20270122120000`)**: `comision_vendedor_tasa` sigue siendo la tasa general (la de «Tasas por vendedor»); `comision_vendedor_tasa_excepcion` (vendedor, empresa, `vigente_desde` día 1) le gana desde su mes, y la tasa la resuelve UNA función, `comision_tasa_vigente(vendedor, empresa, fecha)`, que leen la v10, el detalle y «Buscar cliente» (`tasaEnFecha`). Reynaldo Espinosa: 0,5 % en Active Shoes y Active Wear desde nov-2026, 1 % en el resto y en todo lo anterior. ⚠️ Cambiar la tasa general SÍ recalcula hacia atrás. Candado `comision-tasa-vigencia`. 📄 Postmortem › «24-nov-2026».
- 🔴 **«Buscar cliente» en Comisiones (3-nov-2026, `COMISIONES_BUSCAR_CLIENTE`)**: por nombre o código, **respeta la empresa elegida** (una del grupo o las 6 con «Todas»; el servidor rechaza Boston y ACS); el porqué de cada fila sale de las MISMAS reglas que `comision_b2b_detalle` (`lib/comisiones/buscar-cliente.ts`) y el total se redondea como ella, por vendedor; retenciones en una línea. Cuadre: `scripts/_verif-comisiones-buscar-cliente.ts`.
- 🔴 **El costo del Resumen incluye las notas de débito**: sale de `switch_factura_utilidad` (`switch_costo_unificado_v2` y las RPC del Resumen).
- 🔴 **Ninguna lectura de costo del Resumen sale de `switch_costo_diario`** (su último día de cada mes vale $0): solo alimenta el **cuadre mensual** (`cuadre-costo.ts`).
- ⚠️ **Multifashion es OTRO módulo de comisiones — NO fusionar**: paga 0,5 % solo sobre el CONTADO, sin filtro de utilidad; **nunca se suman en un número**. Su vista recibe el **AÑO ELEGIDO**.
- 🔴 **EL PAPEL DEL VENDEDOR LLEVA SOLO LO PAGABLE (22-sep-2026)**: la factura con utilidad ≤ 20 (aporte $0) y el recibo en cero **no salen** ni en el PDF ni en el Excel; UNA función (`papel-pagable.ts` › `renglonesDelPapel`) la leen los dos; **ningún total se mueve** (agosto 2026 = $5.978,55 medido antes y después). 🔴 **Multifashion en Comisiones abre y se mueve con el período del grupo** (`multifashion-periodo.ts`; sin papel: no se inventó descarga). 🔴 **Queda rastro** en `activity_logs` (`comisiones`: descargas y configuración, el servidor anota quién). 🔴 **En PANTALLA el no pagable (Oficina, Daniel Levy) se ve completo y solo la tasa 0 % esconde una sección** (3-nov-2026, `seccionesDePantalla` · `DETALLE_NO_PAGABLES_EN_PANTALLA`); el papel sigue con `seccionesDelPapel`. Interruptores `PAPEL_SOLO_PAGABLE` · `MULTIFASHION_CON_EL_PERIODO_DEL_GRUPO`; candado `comisiones-papel-pagable`.
- 🔴 **`clientes_master` es el directorio del GRUPO y SOLO del grupo**: el sync pide por **INCLUSIÓN** (`.in("empresa_key", EMPRESAS_DEL_GRUPO)`), nunca excluyendo: la tabla **no tiene `empresa_key`**.
- 🔴 **LA IDENTIDAD DEL CLIENTE ES EL CÓDIGO**: `switch_facturas (empresa_key, cliente_switch_id)` → `switch_clientes` → `codigo` → `clientes_master.codigo`, par **único por construcción**.
- 🔴 **Nadie une `clientes_master` por `nombre_normalized`, y NO hay fallback por nombre**: un JOIN por nombre contra homónimos **multiplica la factura**.
- ⚠️ **`TCKCTA` no es un cliente**: es el mostrador, se reconoce por CÓDIGO (`esMostrador`) y nunca por nombre; el grano de los rankings es **(cliente, EMPRESA)**.
- 🔴 **TODA comparación «vs año pasado» usa los MISMOS DÍAS** (`lib/ventas/clientes-corte-comparativo.ts`): corte = último día **CARGADO** del período en curso, nunca después de HOY en Panamá; 29-feb → 28-feb; un período cerrado va entero contra entero. «Compras \<año\>» no se recorta.
- ⚠️ **Productos** corta por `ultimoDiaArticuloDiario` (`switch_articulo_diario` llega hasta AYER), parámetro OBLIGATORIO de `productosRangoComparativo`. 🔴 **Multifashion › Vendedoras: vs mismo mes del año pasado** (5-oct-2026).
- 📄 **Una sola venta (23-sep), 2022 y 2023, Ventas «como Apple», Ventas y Comisiones en el celular, la hoja del cliente en el teléfono, las exclusiones en palabras y «Enviar» la comisión (25-sep-2026)**: verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 8-oct-2026».
### Vista General y Ventas — el mes es el de Panamá (11-sep-2026)

> 📄 Mediciones, citas de Daniel, candados y las reglas de PANTALLA: [docs/postmortems/ventas-referencia.md](docs/postmortems/ventas-referencia.md) › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- 🔴 **Vista general «HOY» (27-nov-2026, `VISTA_GENERAL_HOY_2026_11`, prendido)**: sin mes; arriba el selector («Fashion Group» = las 6; Boston y Multifashion aparte, nunca suman) y `LineaDeFrescura`; tarjetas «Dónde está tu plata» (tramos 90/120 días en barra) · Pedidos (punto ámbar con +3 días) · Vendido por subrubro/rubro/marca (Total = Ventas, ▲% vs mismos días; 29-nov-2026, `totalConFacturas`); cada número sale de la función de su módulo (`lib/vista-general/hoy*.ts`, cuadre `scripts/_cuadre-vista-general-hoy.ts`). 🩸 El inventario solo suma lo que vino en la última corrida buena de `sync-articulo-info`. Solo admin. 📄 Postmortem › 27-nov-2026.
- 🔴 **«Vendido por tipo» (29-nov-2026)**: por el valor de la ficha de Switch (`campoDe`; sin ficha, el de la factura) con venta · piezas · utilidad; «Fashion Group» sin filas de Boston ni Multifashion; ND+NC que se anulan, fuera (`VG_SIN_PAREJAS_ANULADAS_2026_11`). 📄 Postmortem › 29 y 30-nov.
- 🔴 **Vista General y Ventas deciden su mes con `hoyPanama()`**, nunca el reloj del navegador ni el del servidor (Vercel corre en UTC). ⚠️ Solo cambia con qué período abre cada pantalla.
- 🔴 **UN SOLO SELECTOR DE PERÍODO manda en las tres pestañas** (`lib/ventas/periodo.ts`): años, ventanas de 12 y 6 meses y rango de fechas (Resumen y Clientes, `rango-ventas.ts`), en la URL (`?periodo=`) y recordado (`fg_last_ventas_periodo`); **manda la URL, después la memoria, después el año en curso de Panamá**. 🔴 **El Resumen abre SIEMPRE en el mes en curso de Panamá** (Daniel, 11-oct-2026; `mesAlAbrir` · `memoriaAlAbrir` en `lib/ventas/resumen-mes.ts`, celular y computadora): sin `?mes=` ni `?periodo=` en la URL no mira la memoria; «Todo el año» queda a un toque (`?mes=0`) y un año cerrado abre en «Todo el año».
- 🔴 **Cada pestaña ofrece SOLO lo que sabe servir** y un período que no sirve cae al año en curso; en Clientes las ventanas salen **solo cuando la vista las trae** (`ventanasDisponibles`, lo dice el SERVIDOR).
- 🔴 **EL MARGEN DEL MES EN CURSO NO MEZCLA VENTA DE HOY CON COSTO DE AYER** (`lib/ventas/margen-mes-en-curso.ts`): utilidad y margen se calculan hasta el **ÚLTIMO DÍA CON COSTO**; **la VENTA del mes sigue siendo la de hoy**. El corte lo trae la RPC `ventas_mes_en_curso_corte_costo` (migración `20261120120000`, aplicada); sin ella la lectura **falla ABIERTA**.
- Cada descarga de Ventas se anota en `activity_logs` (`descarga_excel`) y baja **lo que está en pantalla**.
- 🔴 **«Todas las empresas» es el único nombre de «todas las empresas» en todo selector** (`ROTULO_TODAS`; Daniel, 14-nov-2026: la cápsula dice qué filtra, nunca «Todas ▾» a secas; era «Todas» desde el 5-oct).
- 🔴 **`clientes_empresa_12m_vw` es MATERIALIZADA aunque termine en `_vw`**, y la refresca `switch-sync tipo=facturas|all` cuando alguna de las 6 termina bien (tolerante). Los TRES caminos dejan la marca `clientes-vw-refrescada` en `cron_heartbeats` (`HEARTBEATS_NO_CRON`); sin marca, no se dice frescura.
- 🔴 **Nunca se rotula un período que no se sumó** (`rotuloCompras`). ⚠️ Las ventanas de Clientes salen de la migración **`20261121120000`** (**aplicada**, aditiva); sin ella el servidor sirve el año y lo dice (`ventana: null`).
- 🔴 **«Nuevo» en vez de «+0 %»** para el cliente sin base comparativa (`delta: null`), y va al final al ordenar por cambio.
- 🔴 **Multifashion fuera del selector de Ventas › Productos** (`PRODUCTOS_EMPRESAS` deriva de `B2B_EMPRESA_KEYS`): no tiene filas en `switch_factura_lineas`. **Boston NO entra.**
- 🔴 **La puerta de atrás se cerró**: las 6 rutas de datos de Ventas son **solo `admin`**; `/api/ventas/v2`, `/v2/status`, `/años`, `/ventas/reporte` y `/api/ventas/resumen-anual` se retiraron; la búsqueda global no le ofrece «Ventas» a contabilidad.
- ⚠️ **Pendiente de Daniel**: en Clientes › Utilidad el período sigue siendo el año (esa ruta no tiene ventanas).
### El módulo Clientes — la ficha y la lista (5-sep-2026)

> 📄 Detalle, mediciones y candados: [docs/postmortems/clientes.md](docs/postmortems/clientes.md) › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- 🔴 Una página del cliente (`/clientes/[codigo]`) y tres listas distintas: CXC y Ventas › Clientes no se tocan.
- 🔴 Ficha: cuatro tarjetas, «Detalle por empresa» y «Últimos pagos» por FECHA; sin «Cobrado» ni paginación, con el ITBMS; se edita tocando el dato.
- 🔴 Nunca `$0.00` en grande: «Sin compras en \<año\>», «Sin saldo», «Sin pagos» (`lib/clientes/ficha.ts`); el cero neto es correcto —las NC restan— y `estadoDeCompras` lo separa de «acreditado».
- 🔴 «Enviar estado de cuenta» y «Estado de cuenta (N)» (en CxC, desde el 7-oct-2026, un solo botón «Estado de cuenta») abren la MISMA `HojaCobrar` y `EstadoCuentaDrawer` del CXC (`CobrarEnFicha.tsx`): deshacer 5 s, 6 empresas en el servidor, 403 a bodega.
- 🔴 «Últimos pagos» reusa `lib/cxc/pagos-por-fecha.ts`: sin retenciones ni recibos en cero.
- 🔴 **El historial «Compras · Pagos» en la ficha (19-nov-2026, `HISTORIAL_EN_FICHA_2026_11`)**: cada fila de «Detalle por empresa» lleva › y abre la MISMA hoja de CxC, también con saldo 0; solo las 6 del grupo. 🔴 **Solo admin y secretaria** (`ROLES_HISTORIAL`): el vendedor no ve el › en la ficha ni en CxC y la ruta le da 403. 📄 [boston-cxc.md](docs/postmortems/boston-cxc.md) › «19-nov-2026».
- 🔴 Lista: el directorio entero con scroll, sin páginas ni corte por «activos»; chips calculados («Con saldo» = saldo ≠ 0) y faltantes en rojo. 🩸 Sin provincia.
- 🔴 El ausente (`ausente_desde`) no sale en la lista ni en la búsqueda global; ⚠️ su ficha SÍ abre por enlace directo, con «Ya no está en Switch».
- 🔴 `clientes_master.direccion_switch` (migración `20260930120000`, aplicada) se ve en la ficha y NO alimenta Guías; solo la escribe `sync-clientes-master`.
- 🔴 «Ver en Ventas ›» (solo admin) manda el CÓDIGO (`?tab=clientes&cliente=D-25`) y resalta esa fila sin esconder las demás.
- 🩸 «Compró \<año\>» moría a los 200 clientes: tope 1.000 y la lista va por POST; el GET sigue vivo, con el MISMO `comprasDelAnioPorCodigo`.
- 🔴 Bodega no entra al directorio por la dirección: los guards salen de `ROLES_CLIENTES` (`lib/clientes/roles.ts`); ⚠️ la búsqueda global le sigue dando clientes.
### Multifashion — [docs/postmortems/multifashion.md](docs/postmortems/multifashion.md)

> 📄 Mediciones, citas de Daniel, candados y las reglas de PANTALLA: el postmortem › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- Multifashion ES `american_classic`: constante del servidor, nunca de la URL; mes UTC−5 fijo (`hoyPanama`).
- `gerente_acs` ve el módulo COMPLETO y es su ÚNICO módulo (403 en el resto); queda la validación de parámetros.
- 🔴 Guard SSR y UNA lista de roles (`lib/multifashion/acceso.ts`) derivada de `modules.ts`: `ROLES_MULTIFASHION` = admin · `gerente_acs` · secretaria · contabilidad (las dos a MIRAR, 5-oct-2026), `ROLES_ADMIN_METAS` solo admin. ⚠️ Excepción: `vendedoras` y `bonos` del espejo de Comisiones.
- Comisiona con otra base: `SUM(subtotal firmado) × 0,5%`, sin filtro de utilidad; el «0,5%» igual al del grupo es coincidencia.
- Un mes empezado va contra los MISMOS DÍAS del año pasado, los CARGADOS en `switch_articulo_diario`, no «hasta hoy» (`clientes-corte-comparativo.ts`); Vendedoras igual (5-oct).
- Proyección por TEMPORADA, no por días; bajo el 5% no se proyecta y se dice, con cuántos días está hecha.
- Metas configurables; la grupal mide TODA la venta de la tienda y los participantes solo definen a quién se le muestra el aporte; nunca se reparte un objetivo solo.
- Telegram de ACS: UNA línea arriba/abajo del ritmo — `ritmo` = venta del año pasado al mismo corte × (objetivo ÷ venta del rango un año antes), % = vendido ÷ ritmo − 1; sin meta vigente no sale, falla abierto (`meta-ritmo.ts`). 🔴 11-oct-2026: el día equivalente sin venta dice «sin venta año pasado» con su fila en $0 (`diaEquivalenteSinVenta`; sin base sigue «s/d») y la línea de mayoreo ya no sale en el Telegram. 📄 Postmortem › «11-oct-2026».
- **Productos › «Stock»** (5-oct-2026): ACS en `switch_articulo_info`, cron 04:00 UTC.
- **Rediseño y gráfica de ventas diarias, prendidos el 9-oct-2026** (`MULTIFASHION_APPLE_2026_10` · `MULTIFASHION_GRAFICA_2026_10`, interruptores separados): Resumen sin «Ver meta», Clientes con «No vuelven» como número grande. 📄 Postmortem › «Estado al 9-oct-2026».
- 🔴 **El mes trae la venta de hoy, en el celular y en la computadora (11-oct-2026, `MULTIFASHION_BARRA_2026_10` · `MULTIFASHION_SUMA_HOY_2026_10`, una sola cuenta: `mesConHoy` · `anioConHoy`)**: el encabezado del celular es la barra compartida con la lista de secciones en el título; número del mes = días completos + hoy; el % contra el año pasado va hasta el mismo día y la misma hora; proyección, promedio diario y tickets siguen sobre días completos y lo dicen; «Últimos 12 meses» = los 365 días que terminan ayer, día de la semana por total y las 3 horas seguidas de mayor venta. ⚠️ Productos sigue hasta ayer. 📄 Postmortem › «El Resumen del celular…» y «La computadora también suma hoy».
- 🔴 **«vs 2025» en la gráfica del Resumen (16-nov-2026, `MULTIFASHION_VS_ANIO_PASADO`, PRENDIDO)**: una marca por día con lo vendido la MISMA FECHA del año pasado (`ventas_anio_anterior`, ya venía de `detalle-mensual`), nunca por día de semana. 🔴 **El 4-nov es cierre cívico, no feriado** (`CIERRES_CIVICOS` en `resumen-minimo.ts`, solo la gráfica de la tienda; la planilla no lo mira): no avisa «sin ventas». El 28-nov-2026 pasó de día libre a `feriado` (`20270118120000`, aplicada). 📄 Postmortem › «16-nov-2026».
- 🔴 **Tocar un día de la gráfica abre su tarjeta (27-nov-2026, `MULTIFASHION_TARJETA_DIA_2026_11`, prendido)**: venta contra el MISMO día de la semana del año pasado (−364 d, regla del Telegram), margen (`switch_articulo_diario`; hoy «mañana»), tickets, ticket promedio y las 3 horas seguidas de mayor venta; «Hoy» se toca, el futuro no. Cuadre `scripts/_verif-multifashion-tarjeta-dia.ts`. 📄 Postmortem › «La tarjeta del día».
- 🔴 **El margen de HOY va ESTIMADO en la tarjeta del día (28-nov-2026, Daniel «A», `MULTIFASHION_MARGEN_ESTIMADO_2026_11`)**: lo vendido hoy por artículo (`/apireporte/ventasucursal`, API, caché 10 min) × el costo actual (`switch_articulo_info.costo_api`), rotulado «estimado» y «sobre el N % de la venta» si falta costo; no se guarda, mañana manda el real; Switch caído = «mañana». Cuadre `scripts/_verif-multifashion-margen-estimado.ts` (14 días: máx 3,2 pts, prom. 1,2).
- `claveVendedora` agrupa por igualdad exacta normalizada, nunca por parecido; la venta de hoy sale de `retail-dia.ts` con frescura; la «marca» de Switch es marca + departamento y lo desconocido cae en «Otros».

- 📄 **La tarjeta de la meta y el Telegram (23-sep), el rediseño (6-sep), retail al frente (23-sep), el celular y la línea bajo la vendedora (24-sep-2026)**: verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 8-oct-2026».

### Marketing — Por cobrar · Gastos · Impulsadoras (8-oct-2026) — [docs/postmortems/marketing-rediseno.md](docs/postmortems/marketing-rediseno.md)

> 📄 Las reglas vivas y los interruptores: el postmortem › «Estado al 9-oct-2026 — reglas vivas». Las §§ 1–16 son historia y nombran pantallas borradas el 8-oct-2026.

- 🔴 **SOLO LO COBRABLE, EN UNA PANTALLA** (`/marketing`: Por cobrar · Gastos · Impulsadoras; Mobiliario y Proveedores en «···»; la portada Tiendas · Marcas se borró). Factura al **50 % por defecto** (100 % y «No recuperable» a un toque); **impulsadora SIEMPRE al 100 % a su marca**; sin porcentaje escrito se cobra COMPLETO y solo el 0 escrito lo saca. **«No recuperable»** lleva solo Observaciones opcionales, sin «Motivo». **«Descargar ZIP» y «Cerrar» son dos acciones**, y «Excluir» deja un gasto fuera de ESE cierre. Excel de la marca: **Monto · empresa · marca**, un solo constructor. 🔴 **Lo mismo da UN número en todas las pantallas.** ⚠️ `MKT_SOLO_COBRABLE_2026_10` sigue `false` en código (postmortem).
- 🔴 **MULTIFASHION ES UNA TIENDA (D-108) Y NO APARECE EN NINGUNA MARCA — UNA regla** (`gastoEsDeMultifashion`) en portada, marca, reporte y ZIP; un gasto es factura · mueble · impulsadora con **UNA marca**, su tienda o «General», `se_reporta` prendido (apagado no suma ni va al ZIP); duplicado = proveedor normalizado (con alias) + monto + fecha + **tienda**, salvo números distintos (comparados sin ceros de relleno); el lector de facturas devuelve el proveedor que ya existe o «Proveedor nuevo». Sus cuatro migraciones, **aplicadas** (📄 postmortem § 12).
- 🔴 **Fotos del gasto (1-dic-2026, `MKT_FOTOS_*_2026_12`)**: «Fotos» de SU factura: Editar las ve, ZIP en su carpeta; proveedor nuevo sin foto = 400. 📄 Postmortem › «1-dic-2026».
- 🔴 **Impulsadoras (30-nov-2026, `MKT_IMPULSADORAS_2026_11`)**: el pago no pide comprobante; el sistema genera el «Comprobante de pago» CP-0001… por EMPRESA (`mk_comprobantes_pago`, migración `20270209120000` aplicada), fecha = fin del período, en el ZIP y la tarjeta; Nueva · Editar · Desactivar. La tienda no ofrece «GENERAL» (131468, `CODIGOS_FUERA_DE_TIENDA_MARKETING`). 📄 Postmortem › «30-nov-2026».
- 🔴 **Impulsadoras › «Empieza en» (30-nov-2026, `MKT_IMPULSADORAS_EMPIEZA_EN_2026_11`)**: la tarjeta va de `empieza_en` al mes en curso (NULL = 4 meses); tocar un mes pendiente lo registra. 📄 Postmortem › «Empieza en».
- 🔴 **Impulsadoras › «Cobrado · 15 dic» (30-nov-2026, `MKT_IMPULSADORAS_COBRADO_FECHA_2026_11`)**: el mes cobrado dice el `cerradoEn` de su cierre, en hora de Panamá, sin lectura nueva. 📄 Postmortem.
- 🔴 **Por EMPRESA (1-dic-2026, `MKT_POR_EMPRESA_2026_12`)**: TH Fashion Wear · FS Fashion Shoes · CK Vistana · KL Active Wear · RBK Active Shoes · J Joystep (solo el nombre en `mk_marcas`, `20270214120000`); TH, FS y CK al 50 % sin ITBMS (`cobro-sin-itbms.ts`). 📄 Postmortem.
- 🔴 **CONTABILIDAD ENTRA SOLO A MIRAR** (`lib/marketing/roles.ts`: `ROLES_MARKETING` lee, `ROLES_MARKETING_ESCRITURA` escribe; las rutas que escriben contestan 403).

- 📄 **El período manda (23-sep), el celular, la foto de una tienda y escanear la factura (24-sep-2026)**: verbatim en el postmortem › «Lo que decía CLAUDE.md hasta el 8-oct-2026».

### Marketing › Mobiliario — [docs/postmortems/marketing-mobiliario.md](docs/postmortems/marketing-mobiliario.md)

- 🔴 **El inventario se descuenta en PIEZAS.** Los bultos son solo cómo viajó la mercancía y **no existe conversión fija**. `piezasParaStock()` es la única función que toca el stock, con barrido que pone el build ROJO si `bultos` entra en esa aritmética. Bultos es **opcional**: `null` se muestra vacío, **nunca `0`**.
- El **stock puede quedar negativo**, con aviso: la entrega no se bloquea. **Paneles NO es obligatorio**; el único freno es **al menos un producto con cantidad**, cerrado también en el servidor. Editar y borrar **devuelven el stock por delta** y dos veces no cuenta dos veces.
- `mk_mobiliario_notas_proveedor` (los costos del proveedor) queda **SEPARADA del inventario. NO fusionar**. La **nota de entrega** sale de un solo generador y el PDF se arma **antes del clic** (iOS bloquea la hoja de compartir con un `await` de red en el medio).

## Guías — máquina de estados
- `guia_transporte.estado` es TEXT **sin CHECK**: los valores valen por convención. **Pendiente Bodega** (al crear) → **Completada** (exige receptor, cédula, placa, ≥1 bulto y las dos firmas; queda bloqueada). 🩸 **«Rechazada» se retiró** (Guías › la limpieza del 5-sep-2026).

## Auth

> 📄 Mediciones, citas y candados: [docs/postmortems/auth-sesiones.md](docs/postmortems/auth-sesiones.md) › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- Passwords: bcrypt hashed (migración de plaintext completada); el login exige bcrypt y rechaza cualquier password no-hasheada.
- Session: httpOnly cookie `cxc_session`, base64url-encoded JSON `{role, userId, userName, sessionToken}`.
- **Reanudar sesión (3-sep-2026):** con la cookie de 7 días viva **no se pide contraseña**: el login pregunta `GET /api/auth/sesion` (**fail-closed**: firma HMAC + token vivo y del MISMO usuario en `user_sessions` + usuario activo en `fg_users`; rol y módulos salen FRESCOS de la base, payload compartido en `src/lib/sesion-payload.ts`) y manda a la casa del rol; pase vencido, revocado o logout → contraseña como siempre. Los 3 botones de salir revocan y **esperan** el DELETE antes de navegar.
- Middleware: `src/middleware.ts` valida sesión contra `user_sessions`.
- 🔴 **`last_seen` se escribe como mucho UNA VEZ CADA 5 MINUTOS por sesión** (19-sep-2026): era un PATCH fire-and-forget en CADA petición de CADA persona, el renglón más caro de Sentry. Sigue SIN `await` a propósito (esperar costaría ~200 ms por navegación): lo que se recortó es CUÁNTAS veces ocurre. La marca viaja en su cookie (`cxc_ultimo_toque`) porque el borde no tiene memoria, y **ante la duda se escribe**; cabe de sobra en los 14 días de `session-retention.ts`. ⚠️ Admin › Usuarios muestra la «última actividad» hasta 5 min atrasada.
- 🔴 **Una sesión no vence sola: la mata el cron (26-jul-2026).** `user_sessions` **no tiene `expires_at`** y la cookie firmada tampoco lleva claim de expiración — el `maxAge` de 7 días es un control del CLIENTE. `/api/cron/cleanup-sessions` (02:30 UTC) revoca a los **14 días** sin `last_seen`, pone un tope duro de **90 días** de vida aunque se la mantenga a pings, y **borra** las revocadas con `last_seen` > 90 días (`src/lib/session-retention.ts`). Si algún día se agrega un `expires_at`, el middleware tiene que respetarlo.
- ⚠️ **No hay chequeo de sesión periódico**: `/api/auth/check` existe pero NADIE lo llama — `useSessionCheck` no tiene importadores desde el 11-abr-2026 y `SessionWarning` nunca se montó. No corre ningún ping cada 2 min ni sale el aviso de «tu sesión está por vencer».
- API auth: `src/lib/requireRole.ts` — admin siempre pasa, verifica rol contra array.
- 📄 **Quién entra a cada módulo se anota (25-sep-2026, `REGISTRO_DE_VISITAS`)**: verbatim en [docs/postmortems/auth-sesiones.md](docs/postmortems/auth-sesiones.md) › «Lo que decía CLAUDE.md hasta el 8-oct-2026».
- Rate limiting: login en Supabase (`login_attempts` + RPC `register_login_failure`/`clear_login_attempts`), por IP — 5 fallos en 15 min → lockout 15 min (`src/lib/login-rate-limit.ts`, fail-open). Reemplazó el Map en-memoria (inefectivo en serverless).
- Login case-insensitive (autocapitalizar iPhone); input con autoCapitalize=none, autoCorrect=off. Nombre + rol visibles en header y drawer. «Forgot password» → "Contacta al administrador".
- 🔴 **Conector de Claude (28-nov-2026, `CONECTOR_CLAUDE_2026_11` en `lib/conector-claude/config.ts`, PRENDIDO el 28-nov-2026; migración `20270203120000` aplicada; en vistas previas de Vercel contesta 404)**: MCP en `/api/mcp` con OAuth propio (registro dinámico, PKCE S256, tokens guardados como huella HMAC, rotación); solo `USUARIOS_DEL_CONECTOR` (hoy Daniel) y admin activo, mirado en cada llamada. 🔴 **Solo lectura y el número es el de la pantalla**: cada herramienta llama EN PROCESO a la ruta GET de la pantalla (`llamar-ruta.ts`) con la red cerrada salvo lecturas a la base (`solo-lectura.ts`: ni Switch, ni Telegram, ni escrituras); Boston solo por `boston_*`; cada llamada en `activity_logs` (`conector_claude`). «Desconectar Claude» en Usuarios (admin) revoca sus permisos sin borrar filas. 🔴 **Gestiones, tanda 1 (28-nov-2026, `CONECTOR_CLAUDE_ESCRIBIR_2026_11`, APAGADO hasta aplicar `20270204120000`)**: recordatorios (crear/editar), contacto y notas del cliente, observaciones del reclamo, estado y bultos del pedido; cada una por la MISMA ruta POST/PUT/PATCH de la pantalla (`gestiones.ts`), en dos pasos `preparar_*` → «sí» de Daniel → `confirmar` (pase de un uso, 10 min, atado a usuario, conexión, datos y cómo estaba el registro; `confirmar.ts`), solo con el alcance OAuth `escribir`, red abierta solo a la base y rastro `conector_claude_gestion`. Sin plata y sin borrar. Candados `conector-claude*`.
- Retoques de texto del inicio de sesión: `LOGIN_RETOQUES_2026_10` (`false` en `main`; prenderlo está publicándose en la solicitud #721). 📄 [docs/postmortems/auth-sesiones.md](docs/postmortems/auth-sesiones.md).
## Base de datos

> 📄 Los conteos medidos, las tablas retiradas y el detalle: [docs/donde-vive-cada-dato.md](docs/donde-vive-cada-dato.md) y [docs/postmortems/crons-alertas.md](docs/postmortems/crons-alertas.md) › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- **Tablas grandes:** `switch_articulo_diario` · `switch_factura_lineas` · `switch_facturas` (historia oct-2022+, fuente única de ventas) · `ventas_raw` (congelada; 🩸 **hasta el 23-sep-2026 la leían 4 RPC de Multifashion** — retiradas con `RETAIL_AL_FRENTE`, migración `20261217140000` aplicada) · `switch_recibos` · `switch_ingresos_mercancia` · `switch_articulo_info` · `cxc_rows` (legacy, sin lectores).
- **Soft delete (`deleted` boolean), por módulo:** Caja (`caja_gastos` + `deleted_by`/`deleted_at`, `caja_periodos`) · Préstamos (`prestamos_empleados`, `prestamos_movimientos`) · Reclamos (`reclamos`, `reclamo_items`, `reclamo_settlements`) · Recordatorios (`cheques` + `deleted_at`, `recordatorios`) · Guías (`guia_transporte`, `guia_items`) · Directorio (`clientes_master`; `directorio_clientes` retirada, respaldada como congelada). ⚠️ `packing_lists` usaba `deleted_at` en vez de `deleted`; el módulo se retiró y la tabla quedó sin escritores.
- **Vistas / Materialized views:** sufijo `_mv` = materialized view, `_vw` = view (no verificado contra el catálogo pg). `ventas_rollup_mensual_mv` (única `_mv`), `clientes_agregado_12m_vw`, `clientes_empresa_12m_vw`, `reebok_pedidos_unificado_vw`, `switch_costo_unificado_vw`, `switch_ventas_unificado_vw`, `_multifashion_sf_vw`.
- **Flags de negocio:** `is_wholesale` (`ventas_raw`, `switch_facturas`, `_multifashion_sf_vw`; segrega retail/wholesale en Multifashion) · `is_preorder` (`reebok_order_items`).
- 🩸 `cxc_favorites` **RETIRADA de la app el 4-sep-2026**: la tabla queda (patrón `mayor_lineas`), sin lectores ni escritores, y ninguna migración puede dropearla. `reclamo_custom_motivos` y `reebok_orders.client_email` siguen documentadas en el postmortem.
## Dónde vive cada dato

🗺️ **El mapa completo, por PREGUNTA, vive en [docs/donde-vive-cada-dato.md](docs/donde-vive-cada-dato.md)** (movido desde aquí el 14-sep-2026): para cada cosa que hace falta saber —artículos, ventas, CXC, compras, gastos, asistencia, cheques, guías, clientes, catálogos, alertas— dice en qué tabla está, el grano, las filas medidas y, sobre todo, para qué **NO** sirve cada tabla. **Léelo antes de decir que un dato «no existe» o «no llega».**

> ⚠️ Transversal: **`db-max-rows` = 1000 y corta EN SILENCIO.** Toda lectura de una tabla con más de 1.000 filas que no use `leerTodoPaginado` devuelve 1.000 y parece completa.
> ⚠️ Transversal: las 8 empresas se nombran con `empresa_key`… **menos las vistas de aging, que usan `company_key`**.

### Trampas transversales

- **Soft delete, dos convenciones.** `deleted boolean` en casi todo; **`deleted_at` solo en `packing_lists`** (módulo retirado el 10-sep-2026: la tabla se queda, vacía y sin lectores). Y en préstamos `deleted` es NULLABLE, por eso se filtra `.or("deleted.is.null,deleted.eq.false")` — un `.eq("deleted", false)` ahí **pierde filas**. Ninguna tabla `switch_*` sincronizada tiene soft delete, salvo `switch_proveedor_estadocuenta`.
- **Empresa vs empresa.** Ocho `empresa_key` existen, pero **cada tabla cubre un subconjunto distinto**: los catálogos y las llegadas solo las 6 del grupo; `switch_articulo_marca` solo ACS; `switch_factura_lineas` sin Boston ni ACS. Antes de decir «falta el dato», mirar si esa empresa alguna vez estuvo en esa tabla.
- **Cero no es lo mismo que vacío.** `joystep` con 0 gastos y `american_classic` con 0 artículos son estados normales; una empresa que ayer tenía filas y hoy tiene 0 no lo es. Una empresa sin renglones dice «Todavía no hay gastos registrados», nunca `$0.00`.
- **Antes de dar por perdido un dato**: mirar la lista de columnas real (`GET /rest/v1/` devuelve el OpenAPI con todas las tablas y sus columnas) en vez de copiar nombres del código. Ya pasó dos veces: `cron_heartbeats.job` era `cron_name`, y `asistencia_reglas.empresa_key` no existe.

## Switch Soft (ERP externo)
- 🗺️ **El mapa de flujo, dato por dato: [`docs/switch-flujo.md`](docs/switch-flujo.md)** — por qué endpoint o reporte sale cada cosa, qué cron la trae y a qué hora, en qué tabla cae y qué campos descarta, en qué pantalla se ve, qué empresas entran y cuáles no, qué lo rompe y cómo consultarlo al momento. **Léelo antes de decir que un dato «no existe», «no llega» o «viene de tal endpoint».** Cruza con `docs/donde-vive-cada-dato.md` (por pregunta) y con `switch-referencia.md` (por endpoint).
- 📖 **Documentación oficial cruzada con el código: [`docs/switch-referencia.md`](docs/switch-referencia.md)** — los métodos del API (cuáles usamos, qué campos tiramos, los que usamos sin documentar) y lo que la doc corrige del repo. El manual del panel sigue en `docs/switch-panel.md`.
- 🔑 **Por dónde se entra a mirar: una dirección por empresa** (el subdominio **no se deriva del nombre**): `vistanainternacional` · `fashionwear` · **`fashionshoesholding`** · `activeshoes` · `activewear` · **`joystepcorp`** · `confeccionesboston` · **`americanclassicstore`**, todas `.switch-soft.com`. ⚠️ Entrar **expulsa a quien esté adentro**: la sesión es por USUARIO y el sistema entra como `daniel`.
- 🔑 **Para disparar un cron a mano** hace falta `CRON_SECRET` (está en Vercel; no confundirla con las otras dos parecidas): `curl -H "Authorization: Bearer $CRON_SECRET" https://www.fashiongr.com/api/cron/<nombre>`. Sin ella contesta `{"ok":false,"error":"Unauthorized"}`.
- **Dos vías de entrada** (detalle en `docs/switch-flujo.md` › A): el **API JSON** con token (`client.ts`; `SWITCH_<EMPRESA>_API_*`) y el **panel web** Laravel con sesión (`web-client.ts`; `SWITCH_<EMPRESA>_WEB_*`, login con `changesession="SI"` que **expulsa** a quien esté en el panel). **La sesión es por USUARIO**, y el sistema entra como `daniel`: cada cron o script saca a Daniel del panel de esa empresa, y viceversa. Los crons de la misma empresa van a ≥ 15 min; los de login web, de madrugada de Panamá.
- 🔴 **«Pausar Switch» (26-nov-2026, Usuarios, solo admin)**: Daniel escribe las horas (máximo 24) y mientras dure NADA entra a Switch: el freno vive en las dos puertas de red (`rawCall` · `webFetch`) y en `createSwitchSyncLog`; los crons de `CRONS_DE_SWITCH` terminan «en pausa» (sin fila, sin heartbeat, sin 🔧 SISTEMA), «Actualizar» dice «Switch en pausa hasta las …», los pedidos del catálogo quedan EN ESPERA (`switch_pausa_pedidos`) y salen solos al reanudar o en el primer cron después; dato viejo, A/B y los vigías callan 26 h tras la pausa. Candado `switch-pausa`. 📄 [docs/postmortems/crons-alertas.md](docs/postmortems/crons-alertas.md) › «Pausar Switch».
- 🔴 **Boston SOLO de 6 p. m. a 8 a. m. de Panamá (1-dic-2026, Daniel; `BOSTON_SOLO_DE_NOCHE_2026_12` en `switch-api/boston-horario.ts`, prendido)**: su gente usa Switch de día; el freno vive en `rawCall` · `webFetch` · `createSwitchSyncLog` y los crons de día la SALTAN sin fila, heartbeat ni 🔧 SISTEMA (sus ventas entran a las 18:00 y 01:30, sus cobros a las 02:50 y 18:15); «Actualizar» NUNCA la toca y la línea de frescura que la mira dice «Boston se actualiza de 6 p. m. a 8 a. m.». Candado `boston-solo-de-noche`. 📄 [docs/postmortems/crons-alertas.md](docs/postmortems/crons-alertas.md) › «Boston solo de noche».
- Lo que llega por **CSV** hoy son solo los reportes del panel que el sync baja solo (egresos varios e ingresos de mercancía, con `;`). ⚠️ No es un sistema de subida manual: hoy hay endpoints del API en uso y decenas de entradas de cron que tocan Switch.
## Email (Resend)
- `noreply@fashiongr.com` — cheques reminders
- `notificaciones@fashiongr.com` — alertas, reports, guias, reebok
- `info@fashiongr.com` — reclamos a proveedores
- `pedidos@fashiongr.com` — guias notify

## Crons (vercel.json)

🗓️ **La tabla completa (66 + 39 de pg_cron, con horarios UTC y el porqué de cada hueco) vive en [docs/crons.md](docs/crons.md)** (movida desde aquí el 14-sep-2026). Las reglas que no cambian:
- **Una entrada de cron = una ocurrencia al día.** Para frecuencia sub-diaria se agregan entradas separadas del mismo path, NUNCA una lista de horas (`0 15,19,23 * * *`). Biyección `vercel.json` ↔ registro de código, candado `cron-registro.test.ts`. Límite Vercel Pro: 100 cron jobs/proyecto.
- Crons que tocan la **MISMA empresa** en Switch van **≥ 15 min** separados (`SEPARACION_MINIMA_MIN`): Switch admite un solo token válido por USUARIO. Los de login web, de madrugada de Panamá.
- Tres crons no diarios: `catalogos-fotos-resumen` (lunes 13:30), `reclamos-viejos` (lunes 14:00) y `grupo-resumen-mensual` (día 1, 13:00). Dos semanales que tocan Switch: `sync-clientes-boston` (domingos 07:10) y `estado-cuenta-semanal` (lunes 10:50 y 11:20).
- Al agregar o quitar una entrada, actualiza `docs/crons.md` a mano: el candado protege el código, no la tabla.

## Alertas a Telegram — DOS canales, TRES formas de mandar

> 📄 Texto completo con las citas de Daniel: [docs/postmortems/crons-alertas.md](docs/postmortems/crons-alertas.md) › «Alertas a Telegram».

Punto único: `src/lib/alertas/canal.ts` (`enviarNegocio` / `enviarNegocioPrivado` / `enviarSistema`). **Nadie llama `sendTelegramAlert` directo** (barrido). Son dos CHATS con reglas **opuestas** y tres tratos:
- **📊 NEGOCIO** — guías sin despachar, «menos piezas», cheques por vencer, fotos faltantes. **NINGUNA regla anti-ruido aplica**; `enviarNegocio` no tiene perilla de silenciar, y que no exista es la garantía. Es un **GRUPO de tres** con el celular de la empresa, no el chat de Daniel. Los textos no se tocan.
- **🔒 NEGOCIO PRIVADO** (`enviarNegocioPrivado`) — el resumen diario de ventas de ACS (7:30 p. m. de Panamá), el resumen mensual del grupo y 🔴 **el resumen del día** (7:00 p. m., cron `cobros-del-dia`; 24-nov-2026, Daniel, `RESUMEN_DEL_DIA_2026_11` en `lib/alertas/resumen-del-dia.ts`): UN mensaje con 🧾 Ventas (las 6, sin ITBMS, NC restadas y dichas por nombre, por empresa y cliente por CÓDIGO) · 🚚 Despachos (guías completadas hoy según `activity_logs`) · 💰 Cobros (por cliente, un renglón por empresa, con el +90 que Switch dice al momento; 7-oct-2026: «Los cobros de Telegram deben llegar a Alertas, no a Negocio.»), sin el bloque vacío y partido si pasa de 4.096; el aviso por guía despachada (25-oct-2026) se apagó con ese interruptor (`false` = vuelve). 🔴 Pedido nuevo, enviado a Switch y confirmado del link ya no se mandan (26-oct-2026, Daniel); candado `avisos-por-evento-al-privado`. Va al CHAT de sistema (privacidad) con el TRATO de negocio: **sin el prefijo `🔧 SISTEMA · `** y sin anti-ruido. Sale desde DOS lugares (el cron y la recuperación de `switch-reconciliacion`) que un candado exige que apunten al mismo destino.
- **🔧 SISTEMA** — prefijo `🔧 SISTEMA · `. Regla de tres: **(1)** es real, **(2)** no se arregla solo, **(3)** alguien tiene que hacer algo. El texto dice qué pasó / qué significa / qué hacer, sin nombres de tabla ni códigos HTTP. Es el chat PRIVADO de Daniel (`TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID`; no existe ninguna variable `*_SISTEMA`).
- 🔴 **Reportar un problema (3-dic-2026, `REPORTAR_PROBLEMA_2026_12`, prendido; `20270216120000` aplicada)**: captura + texto, quién = la sesión, se guarda antes de Telegram; la foto sale SOLO por `enviarNegocioPrivadoConFoto`.
- A dónde apunta cada canal se verifica sin escribirle a nadie: `GET /api/diag/canales-telegram` (`CRON_SECRET` o sesión de admin).
## PWA (iOS)

> 📄 El bloque ENTERO, verbatim: [docs/postmortems/navegacion.md](docs/postmortems/navegacion.md) › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- `viewport-fit: cover` + `env(safe-area-inset-*)`, `status-bar-style: black`, standalone, start_url `/home`. Roles de un solo módulo auto-redirigen desde el home; sin bottom tab bar.
- 🔴 **El sistema vive en `www.fashiongr.com`; el pelado contesta 307**, y **un service worker detrás de una redirección NUNCA se registra**: todo enlace que se reparta va con `www`. `serwist.register()`/`update()` van con `.catch()`.
- Service worker MÍNIMO (Serwist, `src/app/sw.ts`): la app es SIEMPRE online (Modo Viaje ELIMINADO jul 2026), solo cachea assets inmutables. 🔴 **`matchOptions: { ignoreSearch: true }` en `/_next/static`** mientras `next.config.js` defina `deploymentId` (Skew Protection estampa `?dpl=` y sin esto todo se re-descarga en cada deploy). Actualización silenciosa (`skipWaiting`+`clientsClaim`+`SWUpdater`, con guard de formulario sucio) y recovery una-sola-vez de `ChunkLoadError` (`lib/chunk-recovery.ts`).
- 🔴 **Un PDF o un blob se abre SOLO por `verPdf` (`lib/compartir-archivo.ts`, 27-nov-2026)**: en la app instalada `window.open`/`target="_blank"` a un PDF de la casa deja la app atrapada sin «volver»; con el dedo va a la hoja de compartir (archivo listo ANTES del toque), en la computadora pestaña nueva. Candado `ver-pdf-una-puerta`. 📄 [docs/postmortems/navegacion.md](docs/postmortems/navegacion.md) › «Ver PDF en la app instalada».
## Design System

> 📄 Detalle y citas: [docs/postmortems/diseno-y-ux.md](docs/postmortems/diseno-y-ux.md) › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- **Direction:** Precision & Density + Apple-grade fluidity. **Depth:** borders-only (sin sombras en cards/módulos). **Spacing:** base 4px, `py-6` containers, `mb-4` secciones, `p-3` cards.
- **Buttons:** `rounded-md`, `bg-black text-white`, `active:scale-[0.97]`. **Cards:** `rounded-lg`, `border border-gray-200`. **Tables:** sticky headers, `tabular-nums`, `ScrollableTable` con gradientes, `SwipeableRow` en móvil. **Modals:** `ConfirmModal`, `ConfirmDeleteModal` (destructivo, 1 s de espera), `BottomSheet` (móvil).
- **Module colors:** 🔴 la lista viva son **22 módulos** en `src/lib/moduleColors.ts` (2px de acento en el encabezado; los 4 últimos entraron el 24-sep-2026 para el menú del celular y NO pintan el encabezado). **No la copies aquí: léela en el archivo**, que es el único lugar donde está completa.
- **Animations:** `AccordionContent` (CSS grid 250ms), transiciones de página (slide/crossfade 180ms), count-up de KPI, flash de depósito, shake del saldo, resalte de fila nueva.
- 🔴 **Gestos del iPhone (27-nov-2026, `GESTOS_IPHONE_2026_11`, solo teléfono)**: deslizar hacia abajo actualiza por el MISMO «Actualizar» (🩸 no corría: una hoja CERRADA montada con `aria-modal` lo bloqueaba) · deslizar a la izquierda = «Eliminar» con «Deshacer» 5 s por el MISMO borrado · a la derecha = la acción principal (mismo servidor y rol) · mantener presionado = tarjeta con lo ya cargado · volver desde el borde · tocar el encabezado sube · UNA tarjeta mes a mes (`TarjetaMesAMes`) en Ventas, Clientes, Multifashion › Vendedoras, Comisiones (por empresa) y Consulta de artículos; bajo 1 % con un decimal. 📄 [docs/postmortems/diseno-y-ux.md](docs/postmortems/diseno-y-ux.md) › «Gestos del iPhone».
- 🔴 **Accesibilidad (15-nov-2026, `ACCESIBILIDAD_2026_11` en `lib/ui/accesibilidad-2026-11.ts`)**: ámbar, verde y rojo un paso más oscuros (`tailwind.config.ts`, global) · se puede ampliar con dos dedos · `prefers-reduced-motion` y anillo `:focus-visible` en `globals.css` · el marco da `<main>`/`<h1>` si la pantalla no los trae · letra fija de 9–11,5 px sube a 12 · lo que se toca y no es botón usa `clicConTeclado` (`lib/ui/clic-con-teclado.ts`).
- 🔴 **El modal cabe en la pantalla (27-nov-2026, `MODAL_CABE_2026_11` en `lib/ui/modal-cabe-2026-11.ts`)**: todo modal u hoja mide como mucho la ventana (dvh), cabecera y pie con los botones fijos, cuerpo con scroll; `Modal` y `BottomSheet` traen `pie`. Candado `modal-cabe-en-la-pantalla` (un `fixed inset-0` sin alto máximo pone el build rojo). 📄 [docs/postmortems/diseno-y-ux.md](docs/postmortems/diseno-y-ux.md) › «27-nov-2026».
- 🔴 **Pantalla baja (30-nov-2026, `MODAL_PANTALLA_BAJA_2026_11`, prendido)**: el alto del panel se divide entre `--escala-pantalla` (el `zoom` de <html> desde 1280 px inflaba el `dvh` 7 % y cortaba cabecera y pie) y, con `bajo:` (≥ 1024 de ancho y ≤ 820 de alto), «＋ Gasto › Factura» va en dos columnas: los 10 datos y «Guardar factura» sin deslizar en 1366×768 al 125 %. Los otros modales, pendientes. 📄 Postmortem › «30-nov-2026».
- 🔴 **Barras pegajosas: se pegan DEBAJO del encabezado, nunca encima** (11-sep-2026; [docs/postmortems/barras-pegajosas.md](docs/postmortems/barras-pegajosas.md)). El encabezado NO tiene alto fijo: se MIDE con `ResizeObserver` y viaja en `--fg-altura-encabezado`. **La única forma de pegar una barra de contenido es `CLASE_BARRA_PEGAJOSA`** (`src/lib/ui/barra-pegajosa.ts`), con z-index 9 bajo el 10 del encabezado. Un `<thead>` o la cabecera de un modal con `sticky top-0` se pegan a SU contenedor y se dejan como están.
## UX Principles

> 📄 Detalle, mediciones y citas: [docs/postmortems/diseno-y-ux.md](docs/postmortems/diseno-y-ux.md) › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- Usuarios: secretarias, bodegueros, vendedores en Panamá. NO tech-savvy.
- 🔴 **Al diseñar o nombrar cualquier pantalla, [docs/diseno.md](docs/diseno.md) (estilo Apple) y [docs/nombres-erp.md](docs/nombres-erp.md) son OBLIGATORIOS**: nombres de ERP, nada coloquial.
- 🔴 **«Pedido» para Daniel es la orden de un CLIENTE, nunca una petición HTTP.** Para hablar de red: **«no escribe nada», «no guarda nada», «solo lee»**. Igual de cargadas: factura · traslado · abono · pago.
- 🔴 **Traer datos frescos: UNA línea en todo el sistema, `LineaDeFrescura`** (4-oct-2026; `docs/diseno.md`, candado `frescura-unica`).
- 🔴 **Deslizar hacia abajo = tocar «Actualizar» (26-nov-2026, `DESLIZAR_ACTUALIZA_CON_SWITCH`)**: UN gesto en el layout (`DeslizarParaActualizar`) que llama la MISMA función del botón (`SyncNowButton` · acción propia de `LineaDeFrescura`); sin «Actualizar», la recarga de `PullToRefresh`. Solo con el dedo (iPad táctil también), nunca con hojas/modales abiertos. Candado `deslizar-para-actualizar`.
- 🔴 **«Actualizar» es EN VIVO (26-nov-2026, Daniel: «si pongo Actualizar, lo quiero en vivo, en todas las pestañas»)**: el toque siempre lee de Switch, sin freno de 10 min ni «omitidas»; con una corrida viva de la empresa se espera y se une a ella (`esperarCorridaEnCurso`); la hora sale del último éxito en `switch_sync_log`, no de las filas. Solo la lectura automática al abrir Etiquetas conserva su freno.
- 🔴 **La línea de «más de 4 marcas» NO dice cuál sobra** (18-sep-2026): «El día tiene N marcas, y son 4 — quita la que sobra», con las horas como BOTONES. 🩸 Decía «Marca de más: HH:MM:SS» —elegida por POSICIÓN— y la contadora quitó la equivocada. ⚠️ Con 3 marcas el texto NO cambia: ahí sí falta una.
- Botones descriptivos ("Guardar gasto", no "Guardar"). Errores accionables. Font size mínimo `text-sm` para datos; `text-gray-600` mínimo para montos.
- Confirmación solo para acciones destructivas, NO para guardar. **Undo universal: 5 segundos.** **Optimistic UI**: actualizar antes de la respuesta y revertir si falla.
- 1 acción principal por vista + `OverflowMenu` "···" para las secundarias. Toasts: errores 8s, éxitos 3s, con X para cerrar.
## Navegación e Historial (Back/Forward consistente)

> 📄 Detalle y ejemplos: [docs/postmortems/diseno-y-ux.md](docs/postmortems/diseno-y-ux.md) › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- **Regla:** el stack del historial es ESPEJO del breadcrumb (Inicio › Grupo › Módulo › Detalle): el Back no conoce la jerarquía, así que la jerarquía vive en el historial. **Drill-down → `push`**; **filtro / tab / sort del MISMO nivel → `replace`** (`useUrlState(key, default, { history })`, `"replace"` por omisión).
- 📄 **En el celular (24-sep-2026)**: una pestaña es una pantalla, ☰ abre el menú entero, ya no hay barra de arriba — verbatim en [docs/postmortems/diseno-y-ux.md](docs/postmortems/diseno-y-ux.md) › «Lo que decía CLAUDE.md hasta el 8-oct-2026».
- 🔴 **El gesto de volver cierra lo que se abrió (16-nov-2026, `ATRAS_CIERRA_2026_11`)**: detalle de pedido, «Nuevo envío», hojas del celular (`HojaCel`, `BottomSheet`), cliente de Por cobrar y Ventas y detalle del vendedor suman una entrada con `useAtrasCierra` (el patrón de Caja); las pestañas de Despachos hacen push en el celular y «‹ Volver» usa `subirA()`. Candado `atras-cierra`. 📄 Postmortem › «El gesto de volver».
- **SPAs de un solo route**: el patrón de referencia es **Reclamos** (`reclamos/ReclamosClient.tsx`), que reconstruye el estado desde la URL.
## Teclado (lo único que corre)

> 📄 Detalle y citas: [docs/postmortems/usuarios-inicio-teclado.md](docs/postmortems/usuarios-inicio-teclado.md).

- **`⌘K` / `Ctrl+K` — abrir la búsqueda global**, con listener propio dentro de `SearchBar.tsx`. 🩸 **Todo lo demás se retiró el 11-sep-2026** (`/`, «?», `G+…`, `J/K`, `E`): **nunca corrieron**, `useKeyboardShortcuts` estaba sin importadores desde abril. El **clic derecho** de CXC y Recordatorios ya se había retirado con el rediseño de esos módulos. Candado `atajos-de-teclado-retirados.test.ts`.
## Smart Features

> 📄 El bloque ENTERO, verbatim: [docs/postmortems/usuarios-inicio-teclado.md](docs/postmortems/usuarios-inicio-teclado.md) › «Lo que decía CLAUDE.md hasta el 22-sep-2026».

- **Búsqueda global:** 8 módulos (CXC, Reclamos, Guías, Directorio, Cheques, Ventas, Préstamos, Caja) y los mismos CINCO roles de siempre (`SEARCH_ROLES`). 🔴 **Cada resultado LLEVA a donde dice**: la guía a `/despachos/<id>`, el cliente a `/clientes/<codigo>`, el de Ventas a `?tab=clientes&cliente=<CÓDIGO>` y el gasto de Caja a su período `/caja/<id>`. 🔴 El código del cliente de Ventas sale del **puente por ID** (`switch_facturas` → `switch_clientes` → `codigo`), **nunca del nombre**. ⚠️ El gasto de Caja no queda resaltado dentro de su período: pendiente, no olvido.
- 🩸 **Tres cosas que esta lista prometía y NO EXISTÍAN EN NINGUNA PANTALLA** (retiradas el 11-sep-2026): el feed «Acciones pendientes», los contadores del 🔔 y las 💡 sugerencias. ⚠️ La **campana 🔔 ya no se dibuja**: `NotificationCenter` sigue en `AppHeader`, pero lo apagan `ESTRUCTURA_APPLE_2026_10` (computadora) y `BARRA_QUE_SE_ESCONDE` (celular). Candado `inicio-sin-promesas.test.ts`.
- Spotlight («cheques que vencen mañana» → ⚡ deep link) · búsquedas recientes · Smart defaults (`fg_last_*`) · sin borrador automático, salvo las firmas del despacho (1-oct-2026) · time grouping · 🩸 sin hover-preview (7-oct-2026; antes vivía en Ventas › Clientes) · filtros en la URL y filas/scroll que sobreviven la navegación · banner «Sin conexión» informativo, **sin lectura offline**.
## Exports
- Todos los PDFs tienen logo Fashion Group (src/lib/pdf-logo.ts, base64)
- Reebok PDFs/emails tienen logo Reebok (src/lib/reebok-logo.ts, base64)
- Fechas display: "5 abr 2026" (fmtDate en src/lib/format.ts)
- Moneda: `$#,##0.00` en Excel (números reales, no texto)
- Nombres de archivo con fecha: `Pedido-RBK001-2026-04-05.pdf`

## Shared Components (src/components/)
**AppHeader** (sticky, acento de módulo, usuario, búsqueda, notificaciones) · **SearchBar** (⌘K, full-screen móvil, recientes, spotlight) · **NotificationCenter** (🔔 historial de toasts; montado pero hoy oculto por los interruptores de la estructura Apple) · **SessionWarning** (banner antes de expirar) · **OfflineBanner** · **ContextMenuWrapper** · **UndoToast** (5 s) · **TimeGroupHeader** · **OverflowMenu** ("···") · **ScrollableTable** (gradientes de scroll) · **SwipeableRow** · **PullToRefresh** · **BottomSheet** (half/full draggable) · **AccordionContent** · **AnimatedNumber**. 🩸 **MobileBottomBar ELIMINADO** (abril 2026).

## Hooks (src/lib/hooks/)
**useAuth** · **useUrlState** (state ↔ URL) · **useLastUsed** · **usePersistedState** (sessionStorage) · **useUndoAction** (ventana de 5 s) · **useOnlineStatus**.
- **useSessionCheck** — ⚠️ **SIN USO**: no tiene importadores desde el 11-abr-2026, así que el chequeo de sesión cada 2 min NO corre. Se conserva rotulado (candado: `ganchos-sin-uso.test.ts`); enchufarlo es una decisión de Daniel que no está tomada.

## Testing
```bash
npm test          # Vitest — 17.500 pruebas. Las corre también GitHub Actions y el gancho antes de subir. 🔴 Una prueba aguanta 20 s y `waitFor` 10 s (`vitest.config.ts`): GitHub es lento y con topes iguales la prueba moría al reintentar.
npx next build    # El build tiene que pasar antes de subir. El chequeo de tipos corre en «pruebas» de GitHub (7-oct-2026), ya no en el build de Vercel
```

## 🔴 El conector de Supabase — leer es libre, escribir se pregunta

🟢 **Está conectado y CON ESCRITURA** desde el 19-sep-2026 (`@supabase/mcp-server-supabase`, proyecto `rspocgqhtpveytgbtler`, en la configuración LOCAL de este repo). Que pueda escribir no quiere decir que escriba.

- **Leer: libre.** Consultar, contar y medir contra producción no pide permiso — es lo que hace falta para «medir antes de afirmar».
- 🔴 **Cualquier escritura (INSERT / UPDATE / DELETE) o DDL: SIEMPRE se le muestra a Daniel antes el SQL exacto, cuántas filas toca y qué hace en palabras simples, y se espera su «sí». Sin excepción.**
- 🔴 **Nunca DROP, TRUNCATE ni DELETE masivo sin respaldo verificado del día.**
- 🔴 **Todo lo que se corra queda TAMBIÉN como archivo en `supabase/migrations/`**: el repo sigue siendo la historia. Se aplica con `npm run migrar` (abajo), que registra en `schema_migrations`.

## Deploy
```bash
# 🔴 Se publica por SOLICITUD DE CAMBIO (7-oct-2026): rama en worktree → gh pr create --base main → gh pr merge <n> --auto --squash.
# El push directo a main ya no entra (enforce_admins). Nunca --force, --admin ni apagar la protección. Ver docs/seguridad/publicar-por-solicitud-de-cambio.md
npm run migrar supabase/migrations/<archivo>.sql   # Aplica UNA migración a Supabase (muestra qué corre, pide «¿Aplicar? [s/N]», registra en schema_migrations). `-- --dry-run` solo muestra; `-- --forzar` repite una ya registrada. Token: SUPABASE_ACCESS_TOKEN en .env.local (https://supabase.com/dashboard/account/tokens)
```

## Regla de Calidad
- Todo código debe funcionar a la primera. No publicar sin verificar el flujo completo end-to-end.
- Verificar: datos fluyen escritura → DB → lectura → UI
- Auth en serverless: usar tokens HMAC firmados, NO Maps en memoria
- No hacer fire-and-forget (.then().catch()) para operaciones críticas — siempre await
- useState en useEffect como dependencia puede causar re-renders destructivos — usar useRef para estado interno
- Verificar compatibilidad de formatos antes de integrar (PNG/JPEG en jsPDF, DER/P1363 en WebAuthn)
- Si no puedo probar en browser, simular el flujo con script
