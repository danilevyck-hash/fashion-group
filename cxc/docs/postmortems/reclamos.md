# Reclamos — el porqué

> Post-mortem del módulo `/reclamos`. Nació el 14-sep-2026 al mover acá, verbatim, lo que CLAUDE.md decía del rediseño del 10/11-sep-2026 y de los cinco defectos del 11-sep. La referencia de qué HAY vive en `docs/modulos/`.


---

## Lo que decía CLAUDE.md hasta el 14-sep-2026 (movido acá, verbatim)

> El 14-sep-2026 CLAUDE.md pasaba de 333 mil caracteres (el tope del harness es 150 mil) y las instrucciones se cortaban a la mitad. Se dejó ahí un resumen de las reglas vigentes y el texto completo —mediciones, citas de Daniel, candados y mutaciones— se movió acá sin cambiar una palabra.

### Reclamos — los cinco defectos del 11-sep-2026

- 🔴 **EL DETALLE SE LEE POR UNA SOLA PUERTA** (`src/lib/reclamos/leer-detalle.ts`). 🩸 Había DOS lecturas y no decían lo mismo: `GET /api/reclamos/[id]` —la de navegar desde la lista— trae `reclamo_settlements` y FIRMA las tres clases de archivo; el SSR de `/reclamos?view=detail&id=…` no hacía ninguna de las dos, y el cliente **no vuelve a pedir** el detalle en la primera corrida (el efecto se la salta a propósito). Abriendo por enlace directo o recargando con F5: **fotos rotas** (el bucket es privado desde el 11-sep), sin «Factura del proveedor» en Descargar, sin la tarjeta de Comprobante y **«Recuperación 0%»** aunque hubiera notas de crédito. Entrando por la lista funcionaba, y por eso no se notaba. ⚠️ Falla **ABIERTA**: si el detalle se cae, la lista igual se dibuja.
- 🔴 **UN RECLAMO COBRADO NO SE VUELVE A MANDAR.** 🩸 La pestaña «Cobrados» seguía ofreciendo «Correo» en cada fila —cobrarle dos veces al proveedor, medido: **$5.306,62 en 5 reclamos**— mientras el botón de LOTE y el detalle sí lo frenaban. Se retiró de la fila **y el servidor lo rechaza** por nombre del reclamo: ése es el freno de verdad.
- 🔴 **EL ORDEN LO ELIGE QUIEN MIRA.** Daniel, textual: *«reclamo debe ir sort el más nuevo arriba para verlo, pero con opción de sort en todas las columnas: más plata, más días, menos días, menos plata»*. Abre con la **factura más RECIENTE arriba** (reemplaza el «más viejo primero» del 10-sep) y las cinco columnas ordenan tocando el encabezado, con la flecha y el orden en la URL (`?orden=total:desc`, `replace`). ⚠️ **Lo que no tiene fecha de factura va al FINAL siempre**, mire donde mire la flecha; lo que nunca se reclamó, también. Todo en `lib/reclamos/orden.ts`.
- 🔴 **El formulario ofrece las MISMAS empresas que la portada.** 🩸 Ofrecía las seis y la portada dibuja cinco: un reclamo de **Joystep** sumaba en «Por cobrar» arriba y **no había dónde abrirlo**. ⚠️ Un reclamo que YA esté en una empresa retirada conserva su opción al editar (`empresasParaElegir`): sacársela dejaría el campo en blanco y le cambiaría la empresa sin que nadie lo pidiera. Medido: **0 reclamos vivos de Joystep**.
- 🔴 **«Fecha de factura \*» es obligatoria de verdad**, en pantalla y en el servidor, con la MISMA frase que dice la lista («Falta la fecha de la factura»). 🩸 Estaba marcada con asterisco en las dos pantallas y no la miraba nadie: de esa fecha salen los DÍAS y el orden entero. Medido: **0 de los 33 reclamos vivos** están sin ella, así que exigirla no deja a nadie sin poder guardar.
- Candados: `reclamos-defectos.test.ts` (23) + un caso de conducta sobre «Cobrados». Tres cambiaron de dirección con nota fechada: `reclamos-rediseno`, `reclamos-tax` y `reclamos-papel`.

### Reclamos — el rediseño (10/11-sep-2026)

Daniel, textual, sobre el uso real: *«el uso es poner el reclamo y guardar para saber que nos deben… solo se crea, se descarga y se manda… lo más importante es tener el dato y saber si se pagó o no, y si se pagó el comprobante de pago»*. Los reclamos los crea Andrea. Medido antes y después contra producción: **29 por cobrar · $14.939,64**, de los cuales **20 ya reclamados ($5.347,61) y 9 sin reclamar ($9.592,03)**; los números no se movieron.

- 🔴 **«Reclamado» se marca solo** (`reclamos.reclamado_en`, migración `20261111120000`): la PRIMERA vez que el reclamo sale de la casa —se manda el correo (`send-zip`, **después** de que Resend confirma) o se descarga su Excel o PDF (`[id]/excel`, `export-zip`, `export-pdf`)— y **nunca se pisa** (`marcarReclamados`, `.is("reclamado_en", null)`). 🩸 De 29 por cobrar, **9 nunca se le mandaron al proveedor ($9.592,03, el 64% de la plata)** y en pantalla los 29 se veían iguales. El relleno salió de la primera nota «Correo con … adjunto enviado a …» del sistema en `reclamo_seguimiento` (20 de 20).
- 🔴 **La portada** (`EmpresaSelector` + `lib/reclamos/portada.ts`, puro): tres números —«Por cobrar $ · N», **«Sin reclamar $ · N» en rojo**, «Cobrado <año> $ · N» (lo que entró por nota de crédito ese año)— y tarjetas por empresa **ordenadas por plata** con el contacto, «el más viejo lleva N días» (desde la **FECHA DE FACTURA**), la plata y el chip rojo «sin reclamar N». Se retiraron «Alertas +45 días» y el chip «Alerta» (salían en 28 de 29: *«un color que sale siempre deja de avisar»*). **Joystep se fue** (*«joystep quítalo»*, 0 reclamos en la historia; `EMPRESAS_CON_RECLAMOS` se DERIVA de `EMPRESAS` menos esa resta); **Active Wear se queda** (*«puede que sí se reclame»*) diciendo «Todavía sin reclamos». Nada se da por perdido: *«nunca por perdido»*, no hay corte de días. 🩸 **El contacto decía «Sin contacto» en las 5 empresas que sí lo tienen**: la tarjeta leía `c.nombre` y la columna es `nombre_contacto`.
- 🔴 **La página de la empresa abre en «Por cobrar N · $»** (*«los pipeline tener default los no pagados»*) con «Cobrados N» al lado; **«En proceso» se retiró de la pantalla** (0 usos en 3 meses; el valor sigue válido en la base y cuenta como por cobrar). Orden: **la factura más vieja primero** (*«viejo es factura, no creado»*); los sin fecha van al final con «Falta la fecha de la factura» en rojo. Columnas `N° · Factura(s) · Días · Reclamado · Total`; tocar la fila abre el reclamo; en la fila solo «Correo» y «Descargar» con rótulo y el «···» con el papel, editar y borrar (patrón Guías). Filtro y búsqueda en la URL (`useUrlState`). Los botones de arriba (Correo · Descargar Excel · Descargar PDF) actúan sobre la selección o sobre **lo que se está mirando** —por default lo por cobrar— y «Correo» no se ofrece sobre los cobrados (cobrarle dos veces al proveedor). Reglas en `lib/reclamos/orden.ts`.
- 🔴 **`fecha_factura`** (columna aditiva): la fecha que mide los días. El lector de PDF YA la sacaba y se descartaba. Backfill releyendo los PDF que existen (`scripts/_backfill-reclamos-fecha-factura.mjs`, con `npx tsx`; idempotente; escribe SOLO esa columna) — Daniel: *«releo los PDF que existan y el resto lo teclea Andrea»*. Editar la pide. 🔄 **CORREGIDO EL 20-sep-2026 — la llave SIRVE y el script ya no tiene trabajo que hacer.** Esto decía que el backfill *«quedó SIN correr porque `ANTHROPIC_API_KEY` es inválida»*; **medido el 20-sep-2026, la llave contesta 200 y el modelo del lector está disponible**, así que el lector de Reclamos y el de Marketing sí leen en producción. Y el backfill tampoco haría nada: solo toca filas con `fecha_factura` en NULL (`.is("fecha_factura", null)`) y la migración `20261114120000` —aplicada el 11-sep— las llenó **todas** con su `fecha_reclamo`. ⚠️ **Lo que SIGUE siendo cierto**: los **33 reclamos vivos tienen `fecha_factura` idéntica a `fecha_reclamo`**, o sea el valor de respaldo, así que los días de la portada están **subestimados en los 33** (la factura siempre es anterior). 🔴 **Y no hay de dónde sacar la real**: de los 33, **solo 4 tienen PDF**. Daniel lo cerró así, textual: *«si puedes sacar la fecha de la factura y arreglarlo, belleza; sino usa la fecha de creación como la de la factura y ya, una sola fecha menos enredo»* — **una sola fecha, sin asteriscos ni advertencias en pantalla**. ⚠️ **Hacia adelante no se arrastra**: al CREAR, el PDF es obligatorio (`validateReclamoNuevo`) y la fecha de la factura también, así que un reclamo nuevo nace con la fecha REAL. El script se conserva rotulado (`scripts/_backfill-reclamos-fecha-factura.mjs`) para el día que haya PDF viejos que releer; **lo corre Daniel, nadie más**.
- 🔴 **Las facturas son una LISTA** (`lib/reclamos/facturas.ts`): `nro_factura` sigue siendo texto, pero UNA función la parte (`facturasDe`: coma, «·», espacios, y el guion entre espacios o entre dos números de 6+ dígitos — `F-1000` no se parte) y UNA la arma (`facturasATexto`, separador ` - `). En pantalla, correo, Excel y PDF van con **«·»**; en el formulario son chips. 🩸 Dos reclamos vivos traían facturas pegadas sin separador (`30000136603000013658` = 3000013660 y 3000013658) y así salían al proveedor: la migración los corrige **por id explícito y con el valor exacto de hoy** (nada de LIKE).
- 🔴 **Nuevo reclamo: PDF obligatorio primero** (*«PDF obligatorio»*, `validateReclamoNuevo` — solo al CREAR; editar uno viejo sin PDF sigue guardando). El lector (`lib/reclamos/lector-factura.ts`, un solo prompt compartido con el backfill) llena proveedor, número, fecha de factura, orden de compra, **la empresa facturada** (el «Cliente» del PDF → `empresaDesdeFacturada`, se confirma en el desplegable) y **los renglones**. «¿Qué reclamas? Busca en la factura» (`RenglonesDesdeFactura`): rótulos EXACTOS `Estilo · Descripción · Cantidad · Precio · Talla · Cant. reclamada · Motivo` (Daniel: *«palabras de novatos confunden»*), buscador por estilo y descripción; del PDF salen y no se editan Estilo, Descripción, Cantidad, Precio; Andrea llena como hoy Cant. reclamada, Talla (texto), Motivo (lista cerrada de 6) y Género (que el formulario ya exigía y no se tocó). Sin líneas, la tabla de siempre (`ItemsEditor`) con **«Repetir el anterior»** (copia talla, género, precio y motivo). Se fueron «Paso 1 de 4», «Mostrar todos los campos» y los motivos personalizados (`reclamo_custom_motivos`: 0 usos; la tabla y su ruta se quedan). Fotos como estaban (*«dejar como está»*).
- 🔴 **La talla, MEDIDA en los PDF reales** (26 archivos en el bucket = **8 distintos**, más la factura de referencia que mandó Daniel, `src/__tests__/fixtures/factura-american-designer-fashion-3000015536.pdf`): American Fashion Wear / American Designer Fashion (7 de 9) **NO traen talla por renglón** — la cantidad es el prepack del estilo; Latin Fitness Group (2 de 9) **sí**, con desglose en la misma línea («8.5 [2], 9 [2]…») y el lector la desglosa: cada talla es un renglón con la talla ya puesta y editable. 4 de las 6 de aswgr son imagen escaneada (sin texto): el lector las lee visualmente. Daniel: *«debe de ser la cantidad y poner la talla como ahora, así como sale en el PDF, no quiero enredo aquí cambiándome algo que ya existe y funciona bien»*.
- 🔴 **La pantalla del reclamo** (mockup 11-sep): arriba `← empresa` · el número · **UN chip** («Sin reclamar» rojo / «Reclamado 17 jul 2026» / «Pagado»; se retiró «Creado»); la cabecera en **una línea** (`Factura N · fecha de la factura · proveedor · marca · N días`, la OC y «creado el» solo si aportan); **una fila de botones** —`Correo` (principal) · `Descargar` (menú Excel/PDF) · `···` (Editar · Eliminar)— y `✓ Marcar como pagado` apartado a la derecha (pide el comprobante ahí mismo); se retiraron el aviso «lleva N días… Pásalo a En proceso», el ⓘ del comprobante y todo «Pasar a En proceso». **Los totales van ABAJO de los renglones, a la derecha, como el pie de la factura** (*«no es mejor ponerlo abajo tal cual como viene en la factura en ese orden»*); las **columnas vacías no se dibujan** (Género, Factura, PO); el motivo se lee capitalizado (`motivoEnPantalla`); «Fotos» / «Agregar fotos (0 de 5)»; la nota automática del correo se lee «Correo enviado a …» (`notaEnPantalla`, y las nuevas ya nacen así). Un pagado por error tiene «Volver a por cobrar» (PATCH Pagado → Creado, agregado a las transiciones; comprobante y notas de crédito se conservan).
- 🔴 **Deshacer y borrar**: el borrado usa el `UndoToast` de 5 s de la casa (estaba cableado y no se disparaba; el modal decía «no se puede deshacer» y el servidor hace soft delete). Quitar una nota de crédito **pregunta antes**.
- 🔴 **«Link público ciérralo»** (Daniel, 11-sep-2026): el bucket `reclamo-fotos` —fotos **y los 5 comprobantes de pago**— pasó a **PRIVADO** en la misma migración. El detalle firma cada foto y el comprobante con 1 h (`lib/reclamos/fotos-storage.ts`); la subida devuelve la URL firmada; en la fila nueva `reclamo_fotos.url` va NULL (la verdad es `storage_path`) y `comprobante_url` también (el pago mira `comprobante_path`). ⚠️ **El correo al proveedor no se rompe**: el Excel lleva el link a la galería con su token HMAC de siempre, y la galería (`/reclamos/galeria/[id]`) firma las fotos al cargar, como Marketing. Verificado después de aplicar: la URL pública vieja contesta 400 y la pantalla sigue mostrando las fotos con sesión.
- 🔴 **EL CORREO AL PROVEEDOR LLEVA LA FACTURA Y LAS FOTOS ADJUNTAS; EL EXCEL DEJA DE LLEVAR LINKS (11-sep-2026).** Daniel, textual: *«la factura y la foto del reclamo que sale por correo en el excel, sale por medio de un link… se puede adjuntar directo al correo y quitarlo del excel? Va»*. `send-zip` adjunta el Excel + la factura en PDF de cada reclamo (`REC-2026-0026-factura.pdf`) + sus fotos (`REC-2026-0026-foto-1.jpg`), **achicadas antes de viajar** (1600 px de lado mayor, JPEG 80, `sharp` con `.rotate()` por el EXIF — el mismo tratamiento del ZIP de Marketing; si `sharp` no la puede leer, la foto viaja TAL CUAL: pesada es mejor que ausente). 🔴 **El tope NO es el del archivo sino el del correo YA CODIFICADO**: Resend acepta **40 MB** y base64 crece 4/3, así que el presupuesto CRUDO es **3/4 de eso** y los dos se derivan uno del otro (`TOPE_RESEND_BYTES` / `TOPE_CRUDO_BYTES`, `lib/reclamos/adjuntos-plan.ts`) — pasarse tira el correo ENTERO, adjuntos y Excel incluidos. 🔴 **Lo que no cabe SE DICE**: se manda lo que quepa —el Excel, después las facturas, y al final las fotos **de la más liviana a la más pesada**, para que entren más y no menos— y el cuerpo dice «N fotos no cupieron; pídelas si las necesitas». Un archivo enorme **no deja fuera a los chicos que sí entraban** (el reparto es greedy y se salta lo que no entra). 🔴 **Y EL EXCEL QUE SE DESCARGA TAMPOCO LLEVA LINKS** (misma tarde, Daniel: *«sin links»*): es **UN SOLO Excel** para las dos salidas, la opción `conLinks` se retiró y **un Excel con links no se puede armar ni queriendo**. **No se FIRMA nada**: con eso se fueron `adjuntarFacturaUrls`, `firmarFacturasLote` y el `FACTURA_LINK_TTL_SECONDS` de **UN AÑO** — hoy lo único que se firma es lo que se MIRA en pantalla, y dura una hora. La factura se baja desde «Descargar › Factura del proveedor» y las fotos se miran en la página del reclamo, con sesión. Medido contra producción el 11-sep-2026 (`scripts/_medir-reclamos-adjuntos.mjs`): de los 33 reclamos vivos, **4 tienen factura en PDF (4,57 MB, la mayor 2,13 MB) y hay 14 fotos (2,03 MB, la mayor 0,25 MB)** — hoy el tope no se toca ni de lejos; el reparto existe para el día en que se suban seis fotos de teléfono de 6 MB. Candado: `reclamos-correo-adjuntos.test.ts` (26 casos, con el CONTROL de que el Excel de descarga sigue trayendo links). Un candado cambió de texto con nota fechada: `poda-textos-ayuda`.
- 🩸 **LA GALERÍA PÚBLICA DE FOTOS SE RETIRÓ ENTERA (11-sep-2026).** `/reclamos/galeria/[id]` abría **sin ninguna sesión**, con un token HMAC **sin vencimiento**, y su único citador era el link «Ver fotos» del Excel. Al quedarse el Excel sin links (arriba) se quedó **sin un solo lector**, así que se fueron la página, `GaleriaView`, `lib/reclamos/galeria.ts`, `lib/reclamos/gallery-token.ts` y **su exención en `PUBLIC_PREFIXES` del middleware** — sin esa exención, nada la puede volver a abrir sin pasar por la sesión. ⚠️ **Los Excel VIEJOS que ya están en el correo de algún proveedor dejan de abrir sus fotos**: Daniel lo sabe y lo decidió así. ⚠️ **El bucket `reclamo-fotos` no se toca** (sigue privado desde la mañana) y **las fotos no se pierden**: se miran en la página del reclamo y viajan adjuntas al correo. Candados: `reclamos-correo-adjuntos.test.ts` (los cuatro archivos no existen, el middleware no la nombra, y un `git grep` exige que nadie firme ya un token de galería) · `reclamos-rediseno.test.ts` (el barrido de URL públicas bajó de 5 archivos a 3, a propósito y con nota).
- 🔴 **EL PAPEL (PDF Y EXCEL) TIENE EL ORDEN DE LA PANTALLA, Y SALE DE UN SOLO MÓDULO (11-sep-2026, mockup aprobado).** Los tres decían lo mismo de tres formas: el PDF abría con **CUATRO cajas de totales** y una rejilla de metadatos en tres columnas, el Excel con cinco renglones de ficha, y la pantalla con una línea. Ahora las columnas, los renglones y los totales salen de **`lib/reclamos/papel.ts`** (puro), que leen el PDF y el Excel — separarlos otra vez es volver a tres listas diciendo cosas distintas. Cabecera: logo · **FASHION GROUP** · la empresa a la izquierda; **Reclamo N° + fecha de la FACTURA** a la derecha (sin fecha de factura cae a la del reclamo, **nunca a «hoy»**: imprimir dos veces el mismo papel no puede dar dos fechas). Debajo, UNA línea `Proveedor · Marca · Factura · PO · Contacto` con **lo que no existe sin escribir** (el contacto entra por primera vez al PDF; ya se leía para el Excel y se tiraba). Tabla **`Estilo · Descripción · Talla · Cant. · Precio · Subtotal · Motivo`**, motivo capitalizado con la MISMA función de la pantalla (`motivoEnPantalla`). 🔴 **Las columnas vacías —Género, Factura, PO— no se dibujan**, igual que en la pantalla: medido, de los 33 vivos **CERO traen Factura o PO por renglón y solo 8 traen Género**, así que el papel normal es de SIETE columnas y no de diez llenas de guiones. 🔴 **El pie de totales va a la derecha y uno debajo del otro** —Subtotal · Importación 10% · ITBMS 7% · **Total** en negrita con raya arriba—, como el pie de la factura del proveedor; se fueron las cuatro cajas y la banda «TOTAL A ACREDITAR». Pie de página: **`Confidencial · fashiongr.com`**. ⚠️ **El género sigue viajando EN INGLÉS** (`Men/Women/Kids/Accessories`): el CHECK de la base solo admite eso y el papel va a marcas extranjeras. **NINGÚN NÚMERO SE MUEVE** — REC-2026-0026 (Vistana, 10 renglones): **$376,65 · $37,67 · $29,00 · $443,32** en la pantalla, el PDF y el Excel. 🔑 El candado los compara con el MISMO formateador de la pantalla (`fmt`) y **no con `toFixed`**: la importación son 37,665 exactos y los dos redondeos difieren (37,66 contra 37,67). Candado: `reclamos-papel.test.ts` (25 casos, el PDF generado de verdad y leído con `pdftotext`); tres cambiaron de ancla con nota fechada: `reclamos-itbms-rotulo-y-pendientes`, `excel-exports-reclamos`, `reclamos-genero-valor-vs-etiqueta`.
- 🔴 **«Descargar ⌄» tiene TRES salidas**: *Reclamo en PDF · Reclamo en Excel · **Factura del proveedor** (el PDF original, solo si existe)*. La URL ya viene **firmada del servidor** (bucket privado, vida corta), así que acá no se firma nada ni nace una ruta. 🩸 Se retiró el botón suelto **«Ver factura»**: era un botón más compitiendo con la fila de acciones para hacer MENOS —solo mostraba la factura, bajarla era otro paso—. El visor de PDF **no se perdió**: sigue en la pantalla de edición, dentro de `FacturaPdfUploader`.
- 🔴 **«Reclamado» de los viejos = su fecha de CREACIÓN** (migración `20261113120000`, **aplicada el 11-sep-2026**). Daniel: *«todas las hemos reclamado ya que se descarga y se envía… los 9 como reclamados con la fecha en que se crearon. Va»*. `reclamado_en` se había rellenado con la única huella que había —la nota «Correo con … adjunto enviado a …» del sistema—, que solo existe desde que el correo se manda DESDE la app; los de antes, que Andrea bajó y mandó desde su propio correo, quedaban en rojo como si nunca se hubieran reclamado. **Por lista de IDS, nunca un UPDATE abierto** (uno a secas marcaría también los que Andrea cargue entre la medición y la corrida) y el `WHERE` repite `IS NULL`, la misma condición de `marcarReclamados`. ⚠️ **MEDIDO, y no eran 9 sino 6**: el 10-sep había 29 por cobrar ($14.939,64) y 9 sin reclamar; el 11-sep son **27 ($10.674,19)** y **6 ($3.167,96)** — FW-2026-0001 pasó a Pagado y FW-2026-0006 y FW-2026-0007 salieron de la casa ese mismo día. Después: **0 abiertos sin `reclamado_en`** y el total por cobrar **sin moverse un centavo**. Verificación: `scripts/_verif-reclamos-viejos-reclamados.mjs`.
- ⚠️ **LAS 29 FECHAS DE FACTURA DE LOS RECLAMOS VIEJOS SON LA DEL RECLAMO, NO LA DE LA FACTURA** (migración `20261114120000`, **aplicada el 11-sep-2026**). Daniel: *«sobre la fecha de la factura de lo viejo que no tiene pdf, ponle fecha tú»*. `fecha_factura` es la que MIDE LOS DÍAS de todo el módulo y se iba a rellenar releyendo los PDF — pero **ninguno de estos 29 tiene PDF**: no hay nada que releer, y hasta hoy decían «Falta la fecha de la factura» en rojo. Se les puso su `fecha_reclamo`, que es la mejor aproximación que existe: la factura siempre es ANTERIOR, así que **los días quedan subestimados, nunca inflados**. 🔴 **No son un dato de Switch**: quien necesite la fecha real la corrige desde «Editar», que pide ese campo. Por lista de IDS y con el `WHERE` repitiendo las dos condiciones (sin fecha **y** sin PDF), así los que Andrea cargue después siguen pidiendo la suya. ⚠️ **Medido, y son 29 y no 30**: 33 vivos, 4 con fecha —los MISMOS 4 que tienen PDF— y 29 sin ella; van del 16-ago-2024 al 26-ago-2026. Después: **0 sin fecha**, y los 4 con PDF **no se tocaron**. Medición y verificación: `scripts/_medir-reclamos-fecha-factura.mjs` · `scripts/_verif-reclamos-fecha-factura.mjs`.
- Diccionario aplicado: «Descargar», «Correo», nombre corto de empresa, text-sm en datos, 44 px en celular.
- Candados: `reclamos-rediseno.test.ts` · `reclamos-rediseno.test.tsx`; **34 mutaciones, 34 cazadas** con 2 controles (`scripts/_mutar-candados-reclamos-rediseno.sh`). Seis candados **cambiaron de dirección con nota fechada, ninguno se borró**: `reclamos-itbms-rotulo-y-pendientes` (BUG 2 se prueba en `EmpresaList`), `iphone-targets-operacion`, `iphone-tocables-y-letra` (la tabla vive en `ItemsEditor`), `depurador-reclamos-datahealth-anchos`, `marketing-reclamos-toques` y `poda-textos-ayuda` (el ⓘ del comprobante lo dice la ventana de pago).


---

## El CSV se retiró entero (17-sep-2026)

> Daniel, **8-sep-2026**, textual: *«en ningún lado quiero exportar csv, solo excel»*.

🩸 **Qué seguía vivo.** `GET /api/reclamos/export` devolvía un CSV con **todos los reclamos de todas las empresas**, renglón por renglón, con referencias, tallas, cantidades, precios, importación, ITBMS y totales. Medido antes de tocarlo: **ni un solo llamador desde `src/`** — ningún botón, ningún menú, ninguna pantalla. Pero su `requireRole` la abría a **admin y secretaria**, así que cualquiera de los dos que supiera la dirección se bajaba el archivo entero. Un export sin botón no es un export: es una puerta que nadie mira.

Era el **último CSV del sistema**. El del CXC se había ido el 4-sep-2026 con el rediseño de «Descargar».

⚠️ **Lo que NO se toca — los dos Excel de Reclamos siguen enteros:**

- `GET /api/reclamos/[id]/excel` — el de UN reclamo, el que viaja adjunto al correo del proveedor.
- `GET /api/reclamos/export-excel` — el de la lista.

Son Excel, que es exactamente lo que Daniel sí quiere.

🔴 **`src/lib/csv-export.ts` NO se borra** (patrón `mayor_lineas`, `cxc_favorites`): ahí está escrito por qué un CSV de esta casa necesita el BOM UTF-8 —sin él, Excel en Windows rompe las tildes y la ñ («Garc?a», «Pe?a»)—. Se queda **sin un solo lector**, rotulado, y el candado exige que siga así: el día que alguien vuelva a importarlo, el build se pone rojo y Daniel decide.

🔄 **`cxc-descargas.test.ts` cambió de dirección, con nota fechada.** Su excepción decía textualmente *«pero `lib/csv-export.ts` NO se borró: lo usa Reclamos»* y **apuntaba al archivo de la ruta**. Mientras esa excepción existiera, el barrido de «en ningún lado se exporta CSV» tenía un agujero con nombre propio. Ahora exige que el archivo exista **y** que la ruta no. También cambiaron, con nota: el bloque del CSV en `reclamos-itbms-rotulo-y-pendientes.test.tsx` (medía que su encabezado no clavara un porcentaje; ahora exige que la ruta no vuelva) y el comentario de `src/app/cxc/page.tsx`.

Candado: `src/__tests__/lib/reclamos-csv-retirado.test.ts` (8 casos: la carpeta no existe, nadie la llama, `csv-export` no tiene importadores, sus tres helpers no se usan, y los dos Excel siguen vivos). Verificado por mutación en `scripts/_mutar-candados-navegacion-pdf-csv.sh` — resucitar la ruta y volver a importar `csv-export` se cazan las dos.

---

## Lo del 20-sep-2026 — ocho cosas, y ninguna mueve un número del negocio

Daniel aprobó las ocho de una vez. Todas salieron de mirar el módulo contra producción, no de la documentación.

### 1 · Un solo corte de «viejo»: 120 días

El corte vive en **`DIAS_RECLAMO_VIEJO`** (`src/lib/reclamos/viejos.ts`) y lo leen **la portada y el aviso semanal**. No se eligió a ojo. Medido sobre los 19 reclamos abiertos:

| corte | cuántos | plata |
|---|---|---|
| 90 días | 15 de 19 (79 %) | $5.284,97 |
| **120 días** | **6 de 19 (32 %)** | **$3.190,82** |
| 180 días | 5 de 19 (26 %) | $3.060,82 |

Nueve reclamos están entre **93 y 103 días**: son UNA MISMA TANDA, así que con 90 el aviso los agarra a todos y deja de señalar nada — el mismo error que el chip «Alerta» que salía en 28 de 29 (*«un color que sale siempre deja de avisar»*). **120 es el primer corte donde el aviso apunta a una minoría de verdad.** Daniel lo eligió con los tres números a la vista; el primer encargo decía 90 y él lo cambió al ver la tabla.

🔴 Hay un barrido que pone el build ROJO si alguien vuelve a clavar el número a mano en `lib/reclamos/**` o `app/reclamos/**`. ⚠️ El barrido mira el 120 **usado como corte de días**, no cualquier 120: el gris de un PDF (`setTextColor(120, 120, 120)`) no tiene nada que ver, y decir que sí convertiría el candado en un estorbo que alguien apagaría.

### 2 · La portada, sin los dos huecos y con los días al frente

- 🩸 **«Sin reclamar» en CERO ocupaba un tercio de la fila** para escribir «Nada sin reclamar». Medido: hoy hay **0 sin reclamar**. Ahora esa caja no se dibuja y las dos que sí dicen algo se reparten el ancho (`sm:grid-cols-2`). Con uno solo sin reclamar vuelve sola, en rojo y con tres columnas. ⚠️ **El número no se tocó**: sigue saliendo de `resumenPortada`.
- 🩸 **Active Wear salió de la pantalla.** Tiene **0 reclamos en toda la historia**, igual que Joystep el 10-sep. Se fue por el MISMO camino (`EMPRESAS_SIN_TARJETA`), lo que significa que sale de la portada **y del desplegable del formulario** — ésa es la invariante del 11-sep: las dos pantallas leen la MISMA lista, y ofrecer una empresa sin tarjeta deja un reclamo sumando arriba y sin dónde abrirse. 🔄 Cambia de dirección la decisión del 10-sep (*«puede que sí se reclame»*), con nota fechada. ⚠️ **Nada se borra**: `EMPRESAS_MAP` conserva su proveedor, su marca y su código de Switch (`American Unique Brands SA` · Karl Lagerfeld · `126`), y `empresasParaElegir(actual)` le devuelve la opción a cualquier reclamo que ya esté en ella.
- 🔴 **Los días del más viejo, en un chip rojo al lado del nombre de la empresa.** Iban en gris chico al final de una línea compartida con el contacto —«Isaac Amar · el más viejo lleva 103 días»—, o sea el dato que decide a quién apurar, escondido detrás de un nombre. El número es el mismo `masViejoDias`; sin fecha de factura no se dibuja chip.
- 🔴 En la caja de **«Por cobrar»** va la línea **«N pasan de 120 días»**, en rojo, y solo si hay alguno.

Candado: `src/__tests__/components/reclamos-portada-al-frente.test.tsx` (20 casos). **4 mutaciones, 4 cazadas**: bajar el corte a 90, devolver Active Wear a la portada, dibujar la caja siempre, y volver el chip a gris.

### 3 · «Marcar como pagado» pasa a ser el botón principal

🩸 Estaba apartado a la derecha (`ml-auto`), con borde gris, como algo que se usa pocas veces; y el botón negro era «Correo». Medido contra producción:

- cobros marcados en los últimos 30 días: **9**
- correos al proveedor en TODA la historia del módulo: **9**, el último **hace dos meses**

O sea que el botón negro era el que casi nadie toca y lo de todos los días estaba en la esquina. Se invirtió: negro «Marcar como pagado», al lado «Correo» con borde. Ninguno se fue y ninguno cambió lo que hace.

⚠️ **En un reclamo COBRADO no cambió nada**: «Correo» no se ofrece ni en la fila ni en el detalle, y `send-zip` lo sigue rechazando en el SERVIDOR — que es el freno de verdad (cobrarle dos veces al proveedor: $5.306,62 en 5 reclamos, medido el 24-ago-2026).

Candado: `reclamos-cobrar-al-frente.test.tsx` (9 casos). **3 mutaciones, 3 cazadas.**

### 4 · El monto del cobro viene puesto, y el N° de nota de crédito se pliega

Medido sobre los 14 reclamos cobrados:

- **14 de 14** cobros fueron **el total exacto del reclamo, al centavo**.
- **0 de 14** tienen escrito el **N° de nota de crédito**.

Se tecleaba 14 de 14 veces un número que el sistema ya sabía, y se miraba 14 de 14 veces un campo que nadie llenó nunca.

- 🔴 El monto abre con el total del reclamo, **editable**, y la línea «Reclamado: $X · puede ser parcial» —que ya existía— se queda justo arriba: el cobro parcial sigue siendo posible, solo deja de ser el caso por el que se diseña.
- 🔴 El N° de nota de crédito se pliega detrás de «**Agregar el N° de nota de crédito**». El campo **no se borró** y se guarda exactamente igual.
- ⚠️ Sin monto reclamado el campo va **vacío**: no se inventa un cero, que el propio modal rechazaría. Y la **segunda** nota de crédito nace vacía — es el resto, no otro total.

Candado: `reclamos-cobro-monto-puesto.test.tsx` (12 casos). **5 mutaciones, 5 cazadas**, con el control de que el comprobante obligatorio y el rechazo del monto vacío no se movieron.

### 5 · Los renglones se leen: aire entre columnas y tallas sin espacios

🩸 **«Subtotal» y «Motivo» salían pegados**, sin un solo píxel en el medio:

```
$1,152.00Mercancía manchada
```

La tabla del detalle llevaba `[&_td]:py-3` (aire arriba y abajo) y **nada a los lados**, mientras las tablas de EDICIÓN sí traían `px-5`. El mismo dato, el mismo módulo, dos criterios — y el que se lee todos los días era el que no tenía aire. Afecta a los **33 reclamos vivos y sus 126 renglones**. Ahora el aire sale de **UNA constante** (`src/lib/reclamos/tabla-renglones.ts`) que leen las TRES tablas de renglones: la del detalle, la de edición del detalle y la del formulario (`ItemsEditor`). Se separaron una vez y una quedó atrás; por eso ahora es un dato y no una clase escrita tres veces.

🩸 **Las tallas se guardaban con un espacio adelante** — `" TODAS"`, `" 8"`, `" 34-32"` — y ese espacio **sale en el papel que recibe el proveedor**. Medido: **32 renglones dicen «TODAS»** y ~25 más arrancan con espacio.

🔑 **De dónde sale, que no es un misterio**: `ItemsEditor` usa **un espacio solo (`" "`) como SEÑAL de «Otros»** —es lo que hace `!TALLAS.includes(t) && t !== ""` y cambia el desplegable por un campo de texto—, y lo que se escribe después se pega detrás. Por eso el recorte va en **`buildReclamoItemRows`**, la única puerta de escritura (la comparten crear y editar), y **NO al teclear**: recortando mientras se escribe, la señal se borra sola y el campo de texto se cierra en la cara de quien lo está usando.

⚠️ **Lo ya guardado se queda como está**: no hay migración de limpieza y no la habrá hasta que Daniel la pida. Hay candado que lo exige.

Candado: `reclamos-renglones-legibles.test.tsx` (13 casos). **3 mutaciones, 3 cazadas.**

### 6 · Un aviso semanal para los reclamos viejos

🩸 **No había NADA**: ni cron, ni Telegram, ni recordatorio. Un reclamo que Andrea carga y nadie vuelve a mirar se quedaba quieto para siempre, y la única forma de enterarse era abrir el módulo. Medido el 20-sep-2026: **15 reclamos pasados de 90 días por $6.220,41**, y uno de **594 días por $929,83**.

Ahora, **los LUNES a las 14:00 UTC (9:00 a.m. de Panamá)**, `/api/cron/reclamos-viejos` manda **una línea** al chat de 📊 NEGOCIO: cuántos pasan de 120 días, cuánto suman y los **tres más viejos** con empresa, días y monto. La regla es pura (`lib/reclamos/aviso-viejos.ts`); el route solo hace I/O.

Las reglas de la casa que se respetaron, una por una:

- 🔴 **`enviarNegocio`, nunca `sendTelegramAlert` directo** (hay barrido). Es plata que se le debe a la empresa, no una avería del sistema: **sin prefijo `🔧 SISTEMA`** y sin ninguna regla anti-ruido; la única que hay es el horario.
- 🔴 **Una entrada de cron = una ocurrencia.** `0 14 * * 1` en `vercel.json`, sin listas de horas ni de días.
- 🔴 **Biyección con el registro de código**: entra a `SEED_TOLERANT_CRONS` (es nuevo: su fila de `cron_heartbeats` puede tardar una semana en sembrarse) con **umbral propio de 8 días** en `CRON_STALE_HOURS_POR_CRON` — el mismo número y el mismo motivo que el resumen semanal de fotos. Con las 26 h por defecto lo darían por caído seis días de cada siete.
- 🔴 **`docs/crons.md` se actualizó a mano** (81 entradas): el candado protege el código, no la tabla.
- 🔴 **No toca Switch** — lee solo Supabase —, así que la separación de ≥15 min entre crons que comparten empresa en Switch **no le aplica**. El candado exige que siga sin tocarlo, que es lo que hace cierta esa excepción. A las 14:00 del lunes también corren `cheques-alert` y una pasada de `switch-reconciliacion`; ninguno comparte empresa con éste porque éste no abre ninguna sesión de Switch.
- 🔴 **Sin ningún reclamo viejo NO manda nada.** Nunca un «todo al día ✅» — Daniel, sobre el resumen de fotos: *«solo dime si me faltan fotos, no si no me faltan fotos»*.
- 🔴 **El heartbeat se registra igual**: «no había nada que avisar» es una corrida exitosa. Si colgara del envío, un mes sin reclamos viejos haría sonar «esta tarea dejó de correr» sin ser cierto.
- ⚠️ **NO entra todavía a `CRONS_CUYO_TRABAJO_ES_UN_MENSAJE`**, aunque su producto ES el mensaje. Ese vigía es **fail-CLOSED ante una fila ausente** («los cinco llevan meses corriendo, así que la fila que falta no es una siembra pendiente»), y este cron todavía no tiene fila: meterlo hoy le mandaría a Daniel un 🔧 SISTEMA falso antes de su primera corrida. Se promueve cuando lleve semanas sembrado, junto con el paso a `CRONS_FAIL_CLOSED`. Queda escrito en el comentario del registro.

Candado: `src/__tests__/lib/reclamos-aviso-semanal.test.ts` (25 casos). **6 mutaciones, 6 cazadas**: mandar aunque no haya nada, nombrar cinco en vez de tres, salir por `enviarSistema`, pasar el cron a diario, quitarle el umbral semanal y colgar el heartbeat del envío.

### 7 · El formulario nuevo dice qué va a pasar

- 🩸 «Sube el PDF y se llenan solos el proveedor, la marca, la factura, la fecha y el pedido» vivía **dentro del ⓘ**. El ⓘ de esta casa es *«solo para lo que se aprende una vez»*; esto no se aprende una vez: es lo que hace la pantalla cada vez que se abre, y hay que saberlo **ANTES** de subir el archivo. Ahora va bajo el título, en gris. 🔴 **El texto no se borró: se movió.** `poda-textos-ayuda.test.ts` cambió de dirección con nota fechada — la fila salió por la regla de ese mismo candado, no porque la regla se debilitara.
- 🩸 «**Falta el PDF de la factura**» salía al pie, al lado de «Cancelar», donde se lee como un pie de foto de los botones y no como lo que le falta a ESE campo. Ahora va **pegado a la caja del archivo** y en rojo.
- ⚠️ **Lo que frena el guardado no cambió**: el mismo `faltaPdf` y el mismo botón apagado. Cambia dónde se lee, no qué se exige. Y la frase sigue saliendo de `validate.ts`, no escrita a mano.

Candado: `reclamos-formulario-dice-que-pasa.test.tsx` (10 casos). **4 mutaciones, 4 cazadas.**

### 8 · Dos limpiezas, y la fecha que se decía dos veces

**La cabecera imprimía la MISMA fecha dos veces** —«26 ago 2026 · American Fashion Wear · 25 días · creado el 26 ago 2026»— en **14 de los 33 reclamos vivos**. No es casualidad: la migración `20261114120000` les puso a los 29 viejos `fecha_factura` = su `fecha_reclamo`, y a un reclamo cargado el mismo día de la factura le pasa igual. El mockup del 11-sep ya decía que la OC y «creado el» van *«solo si aportan»*, y una fecha repetida no aporta: hace leer dos veces para descubrir que dicen lo mismo. La regla es pura (`seDiceCreadoEl`, `lib/reclamos/texto.ts`) y compara el DÍA, no la hora. ⚠️ Cuando las fechas SÍ son distintas se dice, y **sin fecha de factura también**: es la única fecha que hay.

**Dos puertas sin un solo botón, retiradas.** Es el trato que recibió el CSV el 17-sep: *«un export sin botón no es un export: es una puerta que nadie mira»*.

- `POST /api/reclamos/[id]/en-proceso` — **0 reclamos en «En proceso» en toda la historia**, el estado salió de la pantalla el 10-sep (0 usos en 3 meses) y la ruta no tenía un solo llamador desde `src/`. Pero su `requireRole` la abría a admin y secretaria. ⚠️ **El VALOR no se retira**: sigue contando como por cobrar y las transiciones del PATCH no se tocaron.
- `GET`/`POST /api/reclamos/motivos` — los motivos personalizados. `reclamo_custom_motivos` tiene **0 filas en toda su historia** y los motivos son la lista cerrada de seis desde el rediseño del 10-sep.

🔴 **La tabla NO se dropea** (patrón `mayor_lineas`, `cxc_favorites`, `packing_lists`): queda clasificada **`retirada`**, fuera del respaldo —no hay una sola fila que proteger— y hay candado que pone el build ROJO si una migración la dropea, la trunca o la vacía. ⚠️ `comprobante-storage.ts` y `/[id]/comprobante`, que la ruta retirada compartía, siguen enteros.

Candado: `src/__tests__/lib/reclamos-puertas-sin-boton.test.ts` (18 casos). **5 mutaciones, 5 cazadas.**

### Y lo que se corrigió de la documentación

La doc decía, en CLAUDE.md y acá, que el backfill de `fecha_factura` *«quedó SIN correr porque `ANTHROPIC_API_KEY` es inválida»*. **Medido el 20-sep-2026: la llave SIRVE** — contesta 200 y el modelo del lector está disponible. Ese párrafo llevaba nueve días mintiendo, y de paso decía que el lector de Marketing tampoco leía en producción, que también es falso.

Y lo que **sigue siendo cierto**, escrito donde se lee:

- Los **33 reclamos vivos tienen `fecha_factura` idéntica a `fecha_reclamo`** — el valor de respaldo que les puso `20261114120000` —, así que los días de la portada están **subestimados en los 33** (la factura siempre es ANTERIOR al reclamo).
- 🔴 **No hay de dónde sacar la fecha real**: de los 33, **solo 4 tienen PDF**. Y el script `_backfill-reclamos-fecha-factura.mjs` **ya no tiene trabajo que hacer** — solo toca filas con `fecha_factura IS NULL` (`.is("fecha_factura", null)`) y la migración las llenó todas. **No está roto**: se quedó sin filas. Queda rotulado con esa explicación y la fecha, para que nadie vuelva a perder una tarde buscando por qué «no corre».
- Daniel lo cerró así, textual: *«si puedes sacar la fecha de la factura y arreglarlo, belleza; sino usa la fecha de creación como la de la factura y ya, una sola fecha menos enredo»*. O sea: **una sola fecha, sin asteriscos ni advertencias**. Por eso el aviso de Telegram **no** lleva una línea de «los días pueden estar subestimados», y hay candado que lo exige.
- ⚠️ **Hacia adelante no se arrastra, y se comprobó**: al CREAR, `validateReclamoNuevo` exige el PDF **y** `validateReclamoHeader` exige `fecha_factura`, así que un reclamo nuevo nace con la fecha REAL de la factura. El problema es solo de los 29 viejos.

---

## Lo que decía CLAUDE.md hasta el 22-sep-2026 (movido acá, verbatim)

### Reclamos — [docs/postmortems/reclamos.md](docs/postmortems/reclamos.md)

> Detalle: [el postmortem](docs/postmortems/reclamos.md) › «Lo que decía CLAUDE.md hasta el 14-sep-2026».

**Los cinco defectos (11-sep-2026).**

- 🔴 **El detalle se lee por UNA puerta** (`lib/reclamos/leer-detalle.ts`): FIRMA cada archivo y trae los settlements; falla **ABIERTA**.
- 🔴 **Un reclamo cobrado NO se vuelve a mandar**: «Correo» no sale en «Cobrados» **y el servidor lo rechaza**.
- 🔴 **El orden lo elige quien mira** (`lib/reclamos/orden.ts`): abre con la **factura más RECIENTE arriba**, las cinco columnas ordenan y **sin fecha va al FINAL siempre**.
- 🔴 **El formulario ofrece las MISMAS empresas que la portada**; uno guardado en una retirada conserva su opción al editar (`empresasParaElegir`).
- 🔴 **«Fecha de factura \*» es obligatoria**, en pantalla y en el servidor: de ahí salen los días y el orden. Candado: `reclamos-defectos.test.ts`.

**El rediseño (10/11-sep-2026).**

- 🔴 **«Reclamado» se marca solo** (`reclamos.reclamado_en`, `20261111120000`) la PRIMERA vez que sale de la casa —correo confirmado por Resend, o su Excel o PDF— y nunca se pisa.
- 🔴 **La portada** (`lib/reclamos/portada.ts`) mide los días desde la **FECHA DE FACTURA**; `EMPRESAS_CON_RECLAMOS` se DERIVA de `EMPRESAS`. **Nada se da por perdido**: sin corte de días.
- 🔴 **La empresa abre en «Por cobrar»**; «En proceso» salió de la pantalla y sigue válido en la base, y los botones de arriba actúan sobre la selección o **lo que se mira**.
- 🔴 **Las facturas son una LISTA** (`lib/reclamos/facturas.ts`): UNA función la parte (`facturasDe`; `F-1000` no se parte) y UNA la arma (`facturasATexto`).
- 🔴 **PDF obligatorio al CREAR** (`validateReclamoNuevo`; editar uno viejo sin PDF sigue guardando); del PDF **no se editan** Estilo, Descripción, Cantidad ni Precio, y **la talla sale como viene**: sin desglose la cantidad es el prepack, con desglose cada talla es su renglón.
- 🔴 **«Volver a por cobrar» conserva comprobante y notas de crédito**; el borrado usa el `UndoToast` de **5 s**.
- 🔴 **El bucket `reclamo-fotos` es PRIVADO** —fotos y comprobantes—, firmados **1 h** (`fotos-storage.ts`); `url` y `comprobante_url` van NULL: la verdad son `storage_path` y `comprobante_path`.
- 🔴 **El correo lleva la factura y las fotos ADJUNTAS**, achicadas antes de viajar (1600 px, JPEG 80, `sharp` con `.rotate()`); la ilegible viaja TAL CUAL. 🔴 **El tope es el del correo YA CODIFICADO** (`adjuntos-plan.ts`): Resend acepta **40 MB** y base64 crece 4/3 → el presupuesto CRUDO es **3/4**; pasarse tira el correo ENTERO. 🔴 **Lo que no cabe SE DICE**: primero el Excel, después las facturas y al final las fotos **de la más liviana a la más pesada**.
- 🔴 **El Excel NO lleva links y es UNO SOLO**; **no se firma nada** para el correo, solo lo que se MIRA, por una hora. 🩸 **La galería pública se retiró entera**, con su exención en `PUBLIC_PREFIXES`; los Excel VIEJOS dejan de abrir sus fotos.
- 🔴 **El papel (PDF y Excel) sale de UN solo módulo**, `lib/reclamos/papel.ts`: **Reclamo N° + fecha de la FACTURA** (sin ella, la del reclamo, **nunca «hoy»**) y **columnas vacías sin dibujar**. ⚠️ **El género viaja EN INGLÉS**, por el CHECK. «Descargar» da PDF, Excel y la factura del proveedor, con URL **firmada del servidor**.
- 🔴 **Los viejos se rellenaron por lista de IDS, nunca con un UPDATE abierto**: `reclamado_en` = su creación (`20261113120000`) y `fecha_factura` = su `fecha_reclamo` (`20261114120000`), **aplicadas**. ⚠️ Los días quedan **subestimados, nunca inflados** — y así se quedan (abajo).
- Candados: `reclamos-rediseno.test.ts` · `reclamos-rediseno.test.tsx` · `reclamos-correo-adjuntos.test.ts` · `reclamos-papel.test.ts`.

**Lo del 20-sep-2026.**

- 🔴 **UN SOLO CORTE DE «VIEJO»: 120 días** (`DIAS_RECLAMO_VIEJO`, `lib/reclamos/viejos.ts`), que leen la portada **y** el aviso. Medido: 90 d agarra 15 de 19 (nueve son la misma tanda y el aviso deja de señalar nada); 120 d, 6 de 19.
- 🔴 **La portada sin huecos**: «Sin reclamar» en CERO **no se dibuja** (hoy hay 0) y las dos que quedan se reparten el ancho; los días del más viejo van en **chip rojo** al lado del nombre y «Por cobrar» dice «N pasan de 120 días». 🩸 **Active Wear salió de la pantalla** (0 reclamos en la historia, como Joystep): entra a `EMPRESAS_SIN_TARJETA` y sale de la portada **y del formulario**; `EMPRESAS_MAP` no se toca.
- 🔴 **«Marcar como pagado» es el botón NEGRO** y «Correo» queda al lado con borde (9 cobros en 30 días contra 9 correos en toda la historia). ⚠️ En un cobrado «Correo» sigue sin salir y el servidor lo rechaza.
- 🔴 **El cobro abre con el TOTAL puesto y editable** (14 de 14 fueron el total exacto) y el **N° de nota de crédito se pliega** (0 de 14 lo tienen); el campo no se borró ni cambió.
- 🔴 **El aire entre columnas sale de UNA constante** (`tabla-renglones.ts`) que leen las TRES tablas de renglones: «Subtotal» y «Motivo» salían pegados. 🔴 **La talla se guarda RECORTADA** en `buildReclamoItemRows` —la señal `" "` de «Otros» se pegaba al texto y salía en el papel del proveedor—; ⚠️ **lo ya guardado no se toca**.
- 🔴 **Aviso SEMANAL por 📊 NEGOCIO** (`/api/cron/reclamos-viejos`, **lunes 14:00 UTC** = 9 a.m. de Panamá): cuántos pasan de 120 días, cuánto suman y los tres más viejos. Sin ninguno **no manda nada**; no toca Switch.
- 🔴 **El formulario dice qué va a pasar bajo el título** (salió del ⓘ) y «Falta el PDF de la factura» va **pegado a la caja del archivo**; lo que frena no cambió.
- 🩸 **Dos puertas sin un solo botón, retiradas**: `[id]/en-proceso` (0 reclamos en ese estado en la historia; el VALOR sigue válido en la base) y `/api/reclamos/motivos` (`reclamo_custom_motivos`, 0 filas). **La tabla no se dropea**: queda `retirada`, fuera del respaldo. 🔴 **La cabecera no dice la misma fecha dos veces** (`seDiceCreadoEl`; pasaba en 14 de 33).
- 🔑 **LA FECHA DE LA FACTURA ES LA QUE HAY, SIN ASTERISCOS.** `ANTHROPIC_API_KEY` **se verificó el 20-sep-2026 y SIRVE**; el backfill **ya no tiene trabajo** (`20261114120000` llenó todas las `fecha_factura` en NULL). Los **33 vivos tienen `fecha_factura` = `fecha_reclamo`** y **solo 4 tienen PDF**: no hay de dónde sacar la real. Daniel: *«sino usa la fecha de creación como la de la factura y ya, una sola fecha menos enredo»*. ⚠️ **Hacia adelante no se arrastra**: al crear, el PDF y la fecha son obligatorios.
- Candados (todos `reclamos-*`): `portada-al-frente` · `cobrar-al-frente` · `cobro-monto-puesto` · `renglones-legibles` · `aviso-semanal` · `formulario-dice-que-pasa` · `puertas-sin-boton`.

---

## El celular, la foto de la factura y la palabra «cobrado» (24-sep-2026)

Daniel aprobó el mockup `cel-reclamos.html` **letra por letra**: **1b · 2c · 2e ·
3b · 3e · 4b · 5b · 6b · 7b · 8b · 9 · 10c · 11c**. Lo que sigue es lo que se
construyó, qué reemplaza —con la medición— y qué quedó distinto del dibujo.

### 1 · «Cobrado», nunca «pagado»

> Daniel, textual: *«solo hay creado y cobrado, ¿por qué veo pagado?»*

Tenía razón, y el sistema ya se la daba a medias: la portada dice «Cobrado
2026», la lista de una empresa dice «Cobrados» y el papel que sale al proveedor
**dejó de imprimir la palabra el 20-sep-2026** —justo porque «Pagado» se le lee
al revés a un proveedor extranjero—. Lo único que seguía diciendo «pagado» era
**el botón que más se toca** (14 cobros, 9 en septiembre) y el chip de arriba
del reclamo.

Los rótulos viven ahora en **`src/lib/reclamos/rotulos.ts`**: `MARCAR_COBRADO`
(«Marcar como cobrado»), `CHIP_COBRADO` («Cobrado»), `COMPROBANTE_OBLIGATORIO`,
`FALTA_COMPROBANTE`, `NO_SE_PUDO_COBRAR`, `LISTO_COBRADO` y `cobradoEl(fecha)`
—que **sin fecha no inventa ninguna**, devuelve solo «cobrado»—.

🔴 **Es SOLO el rótulo.** El estado en la base sigue siendo `"Pagado"`
(`ESTADO_PAGADO`), el PATCH manda ese valor exacto, `esPendiente` compara contra
él y el papel no cambia ni una celda.

**Candado `reclamos-cobrado-no-pagado.test.ts`**: barre `src/app/reclamos/**` y
`src/lib/reclamos/**`, borra los comentarios (la historia del módulo SÍ puede
nombrar «pagado») y junta todas las cadenas y el texto suelto de JSX. La única
que se permite es la cadena EXACTA `"Pagado"` —el valor de la base—; cualquier
frase que la contenga pone el build rojo. Los candados viejos que afirmaban
«Marcar como pagado» se actualizaron al rótulo nuevo leyéndolo del módulo, sin
debilitarse.

### 2 · La factura entra como PDF o como foto (4b)

🩸 **El defecto, medido:** `FacturaPdfUploader` pedía `accept="application/pdf"`,
así que en el iPhone «Elegir archivo» abría **Archivos y nada más** —ni la
cámara ni la fototeca— y la factura es obligatoria para guardar: **desde el
teléfono no había forma de empezar un reclamo**. A Andrea la factura le llega
por CORREO; a Daniel, muchas veces en papel o por WhatsApp.

El veredicto de la auditoría era de cuatro líneas y se cumplió:

1. `accept="image/*,application/pdf"` en la caja.
2. `validar()` acepta una foto con las MISMAS reglas que las fotos del daño
   (`validateFotoFile`); el PDF conserva su tope de 10 MB.
3. El `Content-Type` del PUT sale del archivo (`tipoDeArchivo`), no fijo.
4. El bloque de contenido del modelo lo decide el tipo.

Ese cuarto punto vive en **`src/lib/ia/bloque-archivo.ts`** (puro, sin el SDK
adentro, para que el candado lo lea sin levantar una conexión): `application/pdf`
→ bloque `document` **byte por byte como siempre**; `image/jpeg|png|webp|gif` →
bloque `image` con SU tipo; **cualquier otra cosa LANZA** en español («Ese
archivo no se puede leer: manda un PDF o una foto») **antes** de salir a la red
—así un `.docx` no gasta un reintento ni dispara el aviso de 🔧 SISTEMA—.
`leerPdfConAnthropic` recibe un `mediaType` opcional que por omisión es PDF: el
lector de Marketing no cambia en nada.

Dos piezas más, para que funcione de punta a punta:

- **El bucket guarda la extensión real.** `factura-pdf/upload-url` forzaba `.pdf`
  a todo; ahora conserva `.pdf/.jpg/.jpeg/.png/.webp/.gif` y **lo desconocido
  sigue cayendo en `.pdf`**, como siempre.
- **El lector deduce el tipo de la ruta** (`tipoPorNombre`), porque lo único que
  le llega es el `path` del bucket. Sin extensión conocida, PDF.

La foto **se achica en el navegador antes de viajar** con el MISMO compresor del
comprobante de pago (1600 px · JPEG 0,8) — el formato que la IA acepta y que no
revienta el límite de body de Vercel.

⚠️ **Lo que NO se hizo, y se dice en pantalla:** una factura de **varias hojas
son varias fotos**, y la caja manda un solo archivo. Cuando entra una foto
aparece una línea gris: *«Si la factura tiene varias hojas, mándala en PDF: la
foto es de una sola hoja»*. Tampoco se probó HEIC en un teléfono real: `ALLOWED`
de `fotoUpload.ts` no lo incluye; desde la fototeca iOS convierte solo a JPEG,
pero un `.heic` elegido desde Archivos se rechazaría con el mensaje de foto.

🔴 **No cambian**: el prompt (`PROMPT_LECTOR`), el modelo (`claude-sonnet-4-6`),
el parser (`parsearRespuestaLector`), la ruta `/api/reclamos/ia/leer-factura`, el
bucket `reclamo-facturas`, el formulario, la validación de guardado ni una
columna de la base. Candado `lector-factura-imagen.test.ts`.

### 3 · El celular (`RECLAMOS_CELULAR`, hoy `true`, solo hasta `sm`)

🩸 **Lo que reemplaza, medido el 24-sep-2026 a 390 px y sobre las fotos del
iPhone de Daniel:**

| Pantalla | Cómo estaba |
|---|---|
| Portada | **1.055 px** (1,25 pantallas); «Nuevo Reclamo» se llevaba una fila entera con el lado izquierdo en blanco; el buscador se cortaba («…estilo o empre») |
| Lista de una empresa | **45 cosas tocables**; 12 botones antes del primer reclamo, que empezaba en y=423 de 844; tarjetas de 174 px → **2,5 reclamos por pantalla** |
| Reclamo abierto | cabecera de **cinco renglones** (en la computadora es una línea), cuatro botones en dos filas y **dos menús que no se conocían** |
| Fotos y seguimiento | dos cajas siempre abiertas: **28 de los 33 reclamos vivos no tienen una sola foto** y las notas a mano son **14 en toda la historia** |
| «Cobrados» | **los días seguían corriendo**: «350 días» en uno ya cobrado, y la fecha salía pelada sin decir de qué era |
| Un cobrado | el MISMO hecho en **tres cajas** distintas: **2,7 pantallas** |
| Buscar | una **tabla de 560 px dentro de 358**: «Estado» y «Total» —la plata— quedaban fuera |
| El «···» de la fila | abría hacia abajo y **«Eliminar» en rojo caía sobre el reclamo de abajo** (14 reclamos ya borrados en la historia) |

**Lo que se construyó**, archivo por archivo:

- `src/lib/reclamos/celular.ts` — el interruptor y las palabras puras
  (`subtituloPortada`, `lineaEmpresa`, `lineaReclamo`, `lineaCobrado`,
  `tituloSeleccion`, `botonMandar`, `montoCel`). **No calcula un solo total**:
  los números salen de `portada.ts` y de `reclamoTaxes`, como en la computadora.
- `components/celular/piezas.tsx` — `FilaCel` (la ÚNICA fila del módulo: nombre a
  la izquierda, **plata siempre a la derecha**), el visto verde, la casilla de
  elegir, el «···» y `CtaFija`, el botón negro pegado abajo con
  `env(safe-area-inset-bottom)`.
- `components/celular/PortadaCelular.tsx` — **1b** y **9**.
- `components/celular/ListaEmpresaCelular.tsx` — **2c**, **2e**, **5b**, **10c**.
- `components/celular/DetalleCelular.tsx` — **3b**, **3e**, **6b**, **11c**.
- `components/celular/HojasReclamosCelular.tsx` — **7b** (cobrar), **8b**
  (mandar), la hoja de opciones y las pantallas de Fotos y Seguimiento.

🔴 **Nada de lo que se guarda cambia**, y es lo que sostiene el candado:

- El correo y las descargas salen de **`components/descargas.ts`**, un módulo
  nuevo que tiene la ruta y el cuerpo **una sola vez** y que leen la ventana de
  la computadora *y* la hoja del teléfono. El asunto y el mensaje salen de
  `lib/reclamos/correo-proveedor.ts` (movidos del modal, **sin cambiar una
  coma**): el candado compara el objeto que manda la hoja contra el que arma la
  ventana.
- El cobro llama al **mismo `submitSettlement`** del contenedor —la ruta de
  settlements con `markPaid: true`, con el comprobante subido antes—.
- Ninguna pantalla del celular arma una ruta `/api/reclamos` a mano (barrido).

🔴 **`AppHeader` se dibuja UNA sola vez.** Con el interruptor prendido lo pone
`ReclamosClient` y las tres pantallas de la computadora lo callan con
`sinEncabezado`: dos encabezados montados a la vez serían dos buscadores, dos
campanas y **dos oyentes de ⌘K**. Con el interruptor apagado, cada pantalla
dibuja el suyo como siempre.

**Deshacer de 5 s** en el cobro y en el correo, con el `UndoToast` de la casa: el
POST es el MISMO, solo que sale cinco segundos después.

#### Lo que quedó distinto del mockup, y por qué

1. **No hay una barra «‹ Fashion Wear» propia.** El mockup dibuja un top bar de
   iOS porque el teléfono de su dibujo no tiene el encabezado de la casa. En la
   app esa vuelta ya existe: es la **barra de migas** de `AppHeader`
   (`Inicio › Reclamos › Fashion Wear`). Dibujarla dos veces era un renglón de
   más para hacer lo mismo.
2. **En un reclamo cobrado las fotos son un renglón, no una tira de miniaturas.**
   El mockup 6b las dibuja en grilla y el 3e como renglón. Se eligió **una sola
   regla para los dos casos**: el renglón, que además dice cuántas hay y abre a
   pantalla completa con los botones de dedo.
3. **La lista de una empresa no lleva buscador.** El mockup 2c/2e no lo dibuja y
   la portada ya busca en todo el módulo. En la computadora el buscador de la
   empresa **no se tocó**.
4. **El número grande es más chico que el del mockup** (34 px contra 44): Daniel,
   24-sep-2026, *«kpi más chico, que no consuma tanto»*.
5. **Editar sigue siendo la pantalla de siempre**, también en el teléfono: es el
   formulario más largo del sistema y no estaba en el mockup.

**Candado `reclamos-celular.test.tsx`** (39 pruebas): las palabras puras; la
portada (número exacto, una fila por empresa, el chip rojo, lo cobrado en un
renglón, el botón fijo); buscar en filas y **ni una `<table>` ni un
`overflow-x-auto`** en ninguna de las tres pantallas; la fila sin botones y que
abre el reclamo; el «···»; «Cobrados» con visto y sin días; el título de la
selección con su plata; el detalle con UN botón negro fijo y los dos renglones;
el cobrado con la línea verde y sus dos filas; la hoja de cobro (monto puesto,
editable, un solo botón que dice cuánto, «Se deshace por 5 segundos», el
comprobante obligatorio) y que manda **las mismas filas**; el correo con el
**mismo cuerpo y la misma ruta**; y que todo cuelga del interruptor.

## Lo que decía CLAUDE.md hasta el 8-oct-2026 (movido aquí, verbatim)

> Movido desde `cxc/CLAUDE.md` el 8-oct-2026 para que el archivo vuelva a tener aire bajo el tope de `claude-md-bajo-el-tope.test.ts`. Ninguna regla cambió: es el texto tal cual estaba, con su fecha. En CLAUDE.md queda una línea que apunta aquí.

### Reclamos › Lo del 24-sep-2026 (cobrado, factura como foto, el celular)

**Lo del 24-sep-2026.**

- 🔴 **SE DICE «COBRADO», NUNCA «PAGADO»** (Daniel: *«solo hay creado y cobrado, ¿por qué veo pagado?»*): los rótulos viven en `lib/reclamos/rotulos.ts` —«Marcar como cobrado», el chip «Cobrado», los avisos del cobro— y hay **barrido** que pone el build rojo si la palabra vuelve a una pantalla. ⚠️ **Solo el rótulo**: el estado de la base sigue siendo `Pagado`, el PATCH manda ese valor y el papel no cambia. Candado `reclamos-cobrado-no-pagado`.
- 🔴 **LA FACTURA ENTRA COMO PDF O COMO FOTO**: 🩸 en el iPhone «Elegir archivo» abría Archivos y nada más, y la factura es obligatoria: desde el teléfono **no se podía ni empezar**. Cuatro puntos: el `accept` y el `validar()` de `FacturaPdfUploader`, el `Content-Type` del PUT y el bloque `document`→`image` (`lib/ia/bloque-archivo.ts`: PDF como siempre, foto como `image`, **lo demás se RECHAZA en español**). La foto se achica en el navegador (1600 px · JPEG 0,8), el bucket guarda la **extensión real** y el lector deduce el tipo de ella. ⚠️ **Varias hojas son varias fotos y NO se soportan**: se dice en pantalla. **El prompt, el modelo, el parser, el bucket y las columnas no cambian.** Candado `lector-factura-imagen`.
- 🔴 **EN EL CELULAR RECLAMOS ES OTRA PANTALLA** (`RECLAMOS_CELULAR`, `lib/reclamos/celular.ts`, hoy `true`; **solo hasta `sm`**): portada de **UNA FILA POR EMPRESA** con el número chico (*«kpi más chico»*) y el chip rojo del más viejo · la fila del reclamo **SIN botones** —se toca y abre— · **UN botón negro fijo abajo** y lo demás en el «···» · **Fotos y Seguimiento, dos renglones** a pantalla completa · cobrar y mandar, **hojas que suben con Deshacer de 5 s** y el monto grande y editable · en «Cobrados», **visto verde y la fecha del cobro, sin días** · buscar en **filas, nunca una tabla** · elegir se pide UNA vez desde arriba. 🩸 Medido: portada de **1.055 px**, **45 cosas tocables** en la lista (2,5 reclamos por pantalla), «350 días» en uno ya cobrado y **la PLATA fuera de la pantalla** al buscar. 🔴 **Nada de lo que se guarda cambia**: el correo y las descargas salen de `components/descargas.ts` —el MISMO módulo de la computadora— y el cobro llama al mismo `submitSettlement`; `AppHeader` se dibuja UNA vez (`sinEncabezado`). ⚠️ Editar sigue siendo la pantalla de siempre. Candado `reclamos-celular`.


## Gestos del teléfono (27-nov-2026)

Deslizar a la izquierda elimina con «Deshacer» 5 s (admin; el mismo soft delete). Deslizar a la derecha abre «Cobrar» con el total puesto; no se ofrece en los cobrados y no cobra. 📄 diseno-y-ux.md › «Gestos del iPhone».

## 1-dic-2026 — «Descargar ZIP» y la copia fija al proveedor

- 🔴 **«Descargar ZIP» (`RECLAMOS_ZIP_2026_12`, prendido)**: en el detalle (computadora y celular), en el «···» de la fila y en las descargas de la lista. Trae primero el Excel del reclamo (`00 · Reclamo N.º <n> · <Proveedor>.xlsx`, el mismo `buildBulkReclamosExcel` del botón Excel) y, sueltos al lado, la factura (PDF o foto, con su extensión real) y las fotos, las mismas del correo (`candidatosDeReclamos`, achicadas). Varios reclamos = una carpeta por reclamo, sin subcarpetas; nombre repetido → « (2)». Ruta `proveedor/[empresa]/descargar-zip`; nombres en `lib/reclamos/zip-reclamo.ts`. Descargarlo marca «reclamado», como el Excel.
- 🔴 **Copia fija (`RECLAMOS_CC_FIJO_2026_12`, prendido)**: todo correo al proveedor (`send-zip`, la única ruta que le escribe) lleva en CC a daniel@ e info@fashiongr.com, sin repetir si ya van en «Para» o «CC» (`ccConCopiaFija`).
- 🔴 **«Estimado», nunca «Estimado/a», «Estimado(a)» ni «Estimada»** en ningún texto del sistema (Daniel, 1-dic-2026). Candado `saludo-estimado.test.ts`.
- Candados `reclamos-zip-y-copia.test.ts` · `saludo-estimado.test.ts`.


## 2-dic-2026 — Active Wear vuelve a Reclamos

- Daniel aprobó volver a poner Active Wear en la portada y el formulario (el reclamo AW-2026-0001, creado ese día, no se veía). Se sacó de `EMPRESAS_SIN_TARJETA`; queda solo Joystep. `EMPRESAS_MAP` no cambió. Candados: `reclamos-portada-al-frente` · `reclamos-rediseno`.

## 2-dic-2026 — el saludo y la frase de las fotos los decide el servidor

- 🩸 El 1-dic-2026 a las 20:58 y 21:00 UTC salieron tres correos con el saludo viejo con barra (Active Shoes, Vistana, Fashion Wear). Causa: el texto lo arma el NAVEGADOR (`mensajePorDefecto`) y `send-zip` lo mandaba tal cual; esos envíos salieron antes de que #961 (21:17 UTC) y #963 (21:36 UTC) llegaran a producción, y una pestaña abierta desde antes sigue mandando el texto viejo aunque ya esté publicado.
- 🔴 **`RECLAMOS_SALUDO_Y_FOTOS_2026_12` (prendido, `lib/ui/reclamos-2026-12.ts`)**: al enviar, `mensajeAlEnviar` (`lib/reclamos/correo-proveedor.ts`) rehace el renglón del saludo con `saludo()` y el contacto de `reclamo_contactos` («Estimado» / «Estimados … y …»); «con su evidencia fotográfica» sale SOLO si viaja al menos una foto (si no, «con el detalle en Excel») y, si algunos van sin foto, el correo termina con «Sin fotos: VI-…, REC-…». Vale para un reclamo y para varios (es la misma ruta). El texto que no empieza con un saludo no se toca.
- CC: daniel@ e info@ van siempre (`ccConCopiaFija`, #961). Los correos del 1-dic previos a #961 solo llevaban a Daniel en CC; info@ era el remitente.
- Candado `reclamos-saludo-y-fotos.test.ts`.
- ⚠️ Medido ese día: los renglones con motivo «sobrante» (26 renglones, 4 reclamos, $781,27 de subtotal) suman como cualquier otro al monto del reclamo, al TOTAL A ACREDITAR, al Excel/PDF y a la portada. Se resolvió abajo, «2-dic-2026 · sobrantes».

## 2-dic-2026 · sobrantes

- Daniel: *«Lo que se manda por mail es solo lo que nos deben»*. El renglón con motivo «Sobrante» (cualquier grafía: «sobrante», «SOBRANTE», «Sobrante de mercancía») es mercancía que el proveedor mandó de más: la debemos NOSOTROS.
- 🔴 **`RECLAMOS_SIN_SOBRANTES_2026_12` (prendido, `lib/ui/reclamos-2026-12.ts`; `false` = suma como antes)**. Todo sale de `lib/reclamos/sobrante.ts`: `esSobrante` (sin mayúsculas ni acentos, empieza con «sobrante»), `separarMontos` (nos deben · sobrante) y `soloLoQueNosDeben`.
- 🩸 **Superado el mismo día (ver «La corrección» abajo)** — **Al proveedor** (correo, Excel, PDF y los dos ZIP, por `fetchReclamosParaProveedor`): los renglones sobrantes no salen ni suman al «TOTAL A ACREDITAR»; el reclamo 100 % sobrante no viaja (ni Excel, ni PDF, ni adjuntos) y no se marca «reclamado»; si no queda nada, el servidor contesta 400 «… es sobrante (lo debemos nosotros). No hay nada que cobrarle al proveedor.» en vez de mandar un correo vacío. El Excel de UN reclamo también (`itemsDelPapel`).
- **En la app**: portada, listas, monto del detalle, aviso semanal de viejos y el monto que se guarda al marcar Pagado (`settlements`) cuentan solo lo que nos deben (`calcSub` · `totalDe`). En el detalle (computadora y celular) el sobrante se sigue viendo, en gris con «Sobrante · lo debemos» y su subtotal aparte bajo el Total.
- Nada cambió en la base. REC-2026-0016 (Pagado, $196,79 de snapshot, 6/6 sobrantes) se queda igual: la pantalla lee el snapshot.
- Medido en producción (solo lectura), «Por cobrar» con impuestos: Fashion Wear $3.978,08 → $3.808,36 (REC-2026-0021 es 100 % sobrante) · Vistana $1.523,14 → $970,11 (REC-2026-0026 100 % sobrante; REC-2026-0020, 5 de 10) · Active Wear, Fashion Shoes y Active Shoes sin cambio. Script `scripts/_medir-sobrantes.ts`.
- ⚠️ El formulario de Nuevo reclamo sigue sumando todo en su vista previa, y el reclamo 100 % sobrante sigue contando en «N por cobrar» con $0.
- Candado `reclamos-sin-sobrantes.test.ts` (correo con un reclamo mixto y uno 100 % sobrante; total exacto). El fixture de `reclamos-papel.test.ts` pasó de «sobrante» a «faltante».

### La corrección (2-dic-2026): el sobrante viaja aparte, sin sumar

- Daniel: *«sobrante no afuera, ya que igual lo tienen que aplicar. Solo que no sume como los otros»*. Y aprobó el formato con «a».
- 🔴 **`RECLAMOS_SOBRANTE_APARTE_2026_12` (prendido; `false` = el sobrante no viaja, lo de arriba)**. `fetchReclamosParaProveedor` ya no saca nada: cada papel separa con `itemsDelPapel` (lo que nos deben) y `sobrantesDelPapel` (el sobrante), en `lib/reclamos/papel.ts`, con `totalSobranteDe` (con impuestos) y `vaEnLoQueNosDeben`.
- **Correo**: la tabla principal lleva solo lo que nos deben (el mixto con su parte no sobrante; el 100 % sobrante NO sale ahí) y «TOTAL A ACREDITAR» es la suma de esa tabla. Debajo, «Sobrante de mercancía — a favor del proveedor»: un renglón por reclamo con su parte sobrante y al pie «Total sobrante — para su facturación». En el texto, tras la frase principal, UNA línea: «También detallamos la mercancía recibida de más, para que nos emitan la factura correspondiente.» (`LINEA_SOBRANTE`, solo si hay sobrante).
- **Excel**: «Resumen» sin el 100 % sobrante y su total sin sobrante; hoja nueva «Sobrante» (un renglón por reclamo + el total); en la hoja de cada reclamo, el sobrante va debajo del Total con su banda, sus renglones y su pie (Subtotal · Importación · ITBMS · «Total sobrante — para su facturación»). **PDF**: igual (tabla aparte en la portada y sección aparte en cada reclamo). Los ZIP llevan esos mismos archivos.
- El reclamo 100 % sobrante SÍ se manda y se marca «reclamado»; si todo el envío es sobrante, sale con TOTAL A ACREDITAR $0 y la sección lo explica (se fue el 400 «no hay nada que cobrarle»).
- Las pantallas no cambian: siguen contando solo lo que nos deben, como arriba.
- Medido (solo lectura, `scripts/_medir-sobrantes.ts`): Vistana TOTAL A ACREDITAR $970,11 (el código suma cada reclamo sin redondear y redondea al final) y sobrante $553,04 (REC-2026-0026 $443,32 · REC-2026-0020 $109,72); Fashion Wear $3.808,36 y sobrante $169,72 (REC-2026-0021).
- Candado `reclamos-sin-sobrantes.test.ts`: mixto + 100 % sobrante en el correo (total exacto, tabla aparte, la línea, los dos «reclamados»), todo sobrante = $0 y se manda, Excel (Resumen, hoja «Sobrante», hoja del reclamo) y PDF. Falla con el interruptor apagado.

## 2-dic-2026 · link de fotos

- Daniel: *«prefiero link de foto como Marketing… no es que entran al sistema, es como catálogo público»*. REEMPLAZA, solo para las fotos, el *«sin links»* del 11-sep-2026: la factura sigue sin link.
- 🔴 **`RECLAMOS_EXCEL_LINK_FOTOS_2026_12` (prendido, `lib/ui/reclamos-2026-12.ts`; `false` = el Excel sin links)**. La hoja de cada reclamo con fotos (Descargar Excel, el de un reclamo, el del ZIP y el adjunto al correo, individual y por empresa: todos pasan por `buildReclamoSheet`) lleva al pie «Fotos · Ver fotos (N)»; sin fotos, nada. El Resumen no cambia («# Fotos» sigue siendo un número).
- El enlace (`urlFotosReclamo`, `lib/reclamos/fotos-publicas.ts`) va a `/reclamos/fotos/<id>?t=<HMAC>`: firma de `gallery-token.ts` (el mismo mecanismo que la galería de Marketing) con namespace propio `reclamo-fotos` atado al ID del reclamo. Ruta y namespace NUEVOS: los enlaces de la galería retirada (`/reclamos/galeria/`) siguen muertos y su candado se quedó.
- La página es pública en el middleware (`/reclamos/fotos/`), solo lee y reusa la vista de Marketing (`GaleriaView`): título «Reclamo N.º · Empresa» y las fotos, nada de montos. Sin firma válida, o con un reclamo borrado, contesta **404**. El bucket `reclamo-fotos` sigue PRIVADO: cada visita firma las fotos con 1 h (`fotos-publicas-leer.ts`).
- Medido en producción (solo lectura): 5 de 34 reclamos vivos tienen fotos (14 fotos); 4 de ellos siguen abiertos.
- Candados: `reclamos-excel-link-fotos.test.ts` (enlace con fotos y nada sin fotos; firma mala, ajena o de Marketing → 404; firma buena → solo ese reclamo). `reclamos-correo-adjuntos`, `reclamos-papel` y `excel-exports-reclamos` pasaron de «ni un `http`» a «el único `http` es el de las fotos», con nota.
- 🔄 Mismo día, Daniel: lo quiere también en la hoja «Resumen». La celda «# Fotos» de cada reclamo con fotos sigue siendo el número N (filtra y suma) pero ahora es el MISMO enlace firmado (`urlFotosReclamo`, en `lib/reclamos/excel-bulk.ts`), con el mismo interruptor; sin fotos queda 0 sin enlace. Aplica a todos los Excel con Resumen (descargar, ZIP y adjunto del correo, por empresa). El candado cubre el Resumen (bloque «1b») y falla sin el cambio.

## Buscar por referencia sin espacios (2-dic-2026)

Daniel, sobre el mockup: «aprobado». Las referencias se guardan pegadas («AM0AM14280AEP») y él copia la etiqueta con espacio («AM0AM14155 BDS»): no encontraba nada. Con `RECLAMOS_BUSCAR_REFERENCIA_2026_12` (`lib/ui/reclamos-2026-12.ts`, prendido; `false` = lo de antes) la referencia se compara sin espacios, guiones ni mayúsculas (`referenciaPlana` en `components/search.ts`) en la portada del celular y de la computadora (las dos pasan por `matchReclamo`), y ⌘K busca además en `reclamo_items.referencia` con el mismo criterio (regex `imatch` con espacios o guiones opcionales entre cada carácter, `lib/search/reclamos-por-referencia.ts`): renglones y reclamos vivos, tope explícito de 200 renglones, solo admin y secretaria (los que ya reciben la sección); el resultado lleva al reclamo como siempre. N.º de reclamo y factura no cambian. Medido: 144 renglones, 10 con guion y 7 con espacio. Candado `reclamos-buscar-referencia.test.ts`.

## REC-2026-0016: sobrante que era faltante (3-dic-2026)

Sus 6 renglones estaban como «sobrante», pero American Fashion Wear lo acreditó ($196,79, 11-sep-2026): era faltante mal rotulado; con la separación de sobrantes (#974) salía mal. Con el «sí» de Daniel se pasaron a «Faltante de Mercancía» (6 filas, ya aplicado); archivo `20270215120000_reclamos_0016_sobrante_a_faltante.sql`.
