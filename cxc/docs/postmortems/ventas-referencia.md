> ### La limpieza — APLICADA el 2-sep-2026
>
> Daniel: *«la ficha de cliente por dirección se va. El directorio por dentro se va.»* Se marcaron **4.914 filas** con `deleted = true` (4.883 de Boston + 31 que Switch conoce en boston+ACS; **4.910 habían entrado el 28-jul**). Quedan **150**. Los **3 huérfanos se quedan** (`D-201`, `D-173`, `D-101`): Switch no conoce su código y `mundos.ts` ya explicó que esconderlos rompe el Directorio.
>
> **Soft delete y no `DELETE`**: la columna existe, todos los lectores del ranking, la ficha, el Directorio y el CXC filtran `deleted = false` (auditado), y es reversible con un `UPDATE`. `node scripts/_verif-clientes-master-boston.mjs` (solo lectura) reporta el estado y la regla.
>
> ### 🔴 Y LA FICHA POR DIRECCIÓN, que era la otra puerta abierta
>
> `/api/clientes/[codigo]` **servía y dejaba EDITAR** las 4.915 fichas de Boston: el GET y el PATCH miraban solo `deleted = false` y ninguno pasaba por la puerta de mundo — la única que filtraba era la página SSR. Igual `historial-mensual`, que devuelve el nombre y 25 meses de venta. Los tres preguntan ahora `esCodigoDelGrupo()` y contestan **404, el mismo que un código inexistente**: un 403 diferenciado sería un oráculo que confirmaría desde afuera qué códigos hay en la cartera de Boston. El guard **falla ABIERTO** en los tres casos de `soloClientesDelGrupo` (consulta caída · sin código · Switch no lo conoce), porque esconder de más es peor que mostrar de más.
>
# Post-mortems — Ventas, Referencia y Comisiones

> Movido de `cxc/CLAUDE.md` el 31-ago-2026 para bajar lo que se inyecta en cada sesión.
> **Nada se resumió ni se borró: el contenido es verbatim**, con sus «Daniel, textual»,
> sus mediciones, sus «Candados», sus «Verificado por mutación» y sus 🩸.
> La REGLA vigente (sin la historia) vive en «Invariantes por módulo» de `cxc/CLAUDE.md`.

---

> ## 🔔 EL CENTINELA DE TIPOS DE COMPROBANTE DE VENTA (25-ago-2026)
>
> **En mayo de 2025 Switch estrenó el tipo «Transacción»** (reemplazó a «Tiquete»). Alguien lo agregó a tiempo y no se perdió una venta — **por suerte**. Si mañana Switch inventa otro tipo, esa venta cae al `ELSE 0` de las **19 copias** del CASE que hay en las vistas de ventas y **desaparece del tablero sin una sola alerta**: no hay error, no suena nada, el total sale más bajo y nadie se entera.
>
> **En cartera ese guard existía desde mayo-2026** (`switch_estadocuenta_tipos_sin_clasificar` + el check `aging_tipos_sin_clasificar`). **En ventas no había equivalente.** Esto es el mismo mecanismo, calcado a propósito.
>
> **La lista se dice en UN solo lugar: `src/lib/ventas/tipos-comprobante.ts`** — los 5 tipos largos (`Factura · Tiquete · Transacción · Nota de Débito · Nota de Crédito`) y los códigos cortos de `switch_articulo_diario` (`FA · TQ=Tiquete · CNF=Transacción · ND · NC`). `clientes-ytd.ts` la **importa** en vez de repetirla, y un test lee el SQL de la migración y exige que diga lo mismo. Una lista paralela es la que un día se aparta en silencio.
>
> **Dos vistas, riesgos OPUESTOS** (`20260826140000_ventas_tipos_sin_clasificar.sql`, aditiva):
> - `switch_facturas_tipos_sin_clasificar` — el `ELSE 0`: un tipo nuevo hace que la venta valga **CERO**. La plata DESAPARECE.
> - `switch_articulo_diario_tipos_sin_clasificar` — el contrario: ahí es `CASE WHEN tipo='NC' THEN -x ELSE x END`, o sea que un código nuevo **SUMA sin permiso** e infla costo y utilidad.
>
> 🔴 **NO estrena una cuarta alerta.** Entra en la **regla 2** y sale por `alertSwitchCronErrors` → canal 🔧 SISTEMA, en la **MISMA** llamada que ya hacía `switch-sync` (dos llamadas serían dos mensajes por la misma corrida). **La venta NO se descarta**: sigue guardada con su tipo y sigue valiendo 0 en los reportes — adivinarle un signo sería inventar plata. Lo único que cambia es que **avisa**.
> - 🔑 **Y por eso deja su propia fila en `switch_sync_log`** (`sync_type = 'ventas_tipos'`, una por empresa y corrida, con su DDL en la MISMA migración). La racha se mide sobre el par `(empresa, sync_type)`: **sin filas propias**, `evaluateSwitchEscalation` caería en `sin-historia` (fail-open) y avisaría en la PRIMERA corrida **y en todas las siguientes, para siempre**. Con filas, se comporta como cualquier sync: la 1ª se calla, la 2ª avisa, y el día que alguien clasifique el tipo la fila vuelve a `success` y la racha se reinicia sola.
> - ⚠️ **No toca el heartbeat.** Un tipo nuevo no significa que el cron de facturas haya fallado —las facturas se escribieron bien—, así que el latido se sigue registrando y no despierta además al vigía de crones caídos.
> - **Un tipo nuevo SIN plata no despierta a nadie**: queda anotado en el log y en `/admin/data-health` (check `ventas_tipos_sin_clasificar`, `warning` sin plata / `critical` con plata). Misma gradación que la cartera.
> - **Si las vistas todavía no existen** (la migración la corre Daniel a mano), el centinela lo reconoce, lo dice en el log y **no avisa ni tumba nada**. La app funciona igual antes de correrla.
>
> **El texto exacto que llega al celular**, cuando ya van 2 corridas:
> ```
> 🔧 SISTEMA · Una sincronización con Switch no se está recuperando sola.
> · Vistana International: van 2 corridas seguidas fallando desde 26 ago 2026, 03:10.
> Qué significa: hay ventas que el tablero está contando como CERO: Switch estrenó un tipo de comprobante que el sistema todavía no sabe leer.
> Qué hacer: avisame para revisarlo.
> Detalle: Switch mandó un tipo de comprobante que el sistema no sabe contar: "Transacción B" en 12 venta(s) por $45,231.50, que el tablero está contando como CERO. Hay que clasificarlo (¿suma o resta?) para que la plata vuelva a los totales.
> ```
>
> **Candado: `src/__tests__/lib/ventas-centinela-tipos.test.ts` (23).** Prueba **las dos direcciones**, que es lo único que sirve en un centinela: con los tipos REALES **no avisa nunca**, con un tipo inventado que trae plata **avisa siempre**. Y el SQL se verificó **contra un Postgres de verdad** (pglite, tablas stub con las columnas reales) antes de entregarse.
> - **Verificado por mutación, 13 de 13 cazadas** (segunda mitad del script): el centinela nunca avisa · mide y descarta lo medido · no devuelve nada para alertar · avisa también sin plata (el ruido diario) · la lista pierde «Transacción» · CNF deja de ser Transacción · un tipo desconocido suma en vez de valer 0 · el SQL y el TS dejan de decir lo mismo · la vista de artículos pierde CNF · el `sync_type` desaparece del código · los hallazgos no entran a la llamada de alerta · **dos llamadas a `alertSwitchCronErrors`** · **el centinela suprime el heartbeat**.
>
> ### Candados de lo anterior
>
> **`src/__tests__/components/cxc-boston-fecha-del-dato.test.tsx` (7) RENDERIZA la pestaña** con el dato congelado del 19-ago y con uno fresco, y lee lo que el navegador habría mostrado: con dato viejo el aviso aparece y nombra a Confecciones Boston, con dato fresco **no aparece**. Un barrido estático se satisface con el `import` — dejaría pasar el componente montado con la empresa equivocada, con `className="hidden"` o detrás de un `{false && …}`; hay un caso que recorre la cadena de clases desde el aviso hasta la raíz porque **jsdom no resuelve Tailwind**. Más `datos-viejos.test.ts` (19), donde el candado de Boston cambió de dirección.
> - **Verificado por mutación, 8 de 8 cazadas:** quitar el `<SyncStatus>` de la pestaña · montarlo con las 6 del grupo · esconderlo con una clase · que el aviso nunca se pinte · que se pinte también con el dato fresco · devolver el filtro viejo a `empresasDe("cartera")` · volver a `empresasConCxc()` · borrar la entrada de `boston-cartera` del cronograma (rompe el invariante del cron).
> **Qué sincroniza cada empresa vive en UN solo lugar: `EMPRESA_SYNC_CAPABILITIES` (`src/lib/switch-api/empresas.ts`).** Cinco banderas por empresa — `facturas`, `cxc`, `cxp`, `recibos`, `utilidad` — y los syncs DERIVAN sus listas de ahí: `RECIBOS_EMPRESA_KEYS` (sync-recibos) = `empresasConRecibos()`, `B2B_COMISION_KEYS` (sync-utilidad) = `empresasConUtilidad()`, y el cronograma de sesión única de `cron-telemetry.ts` (`CRON_EMPRESAS_*`) también. **No volver a escribir un array de empresas a mano.**
>
> 🩸 **Por qué (27-jul-2026):** eran arrays literales repartidos en tres archivos y se contradecían en silencio. `joystep` estaba en `B2B_EMPRESA_KEYS` (o sea, con CXC y pestaña de comisiones) pero **no** en el sync de recibos ni en el de utilidad, **desde el commit que creó cada sync** (`86b0d0d4`) y sin un comentario que lo explicara. La certificación contra Switch lo midió: **$15.262,00 de cobros de julio invisibles**, `switch_factura_utilidad` con **cero filas de joystep en toda su historia**, comisión de julio en **$0,00 con 0 vendedores**, y los clientes de sus **$60.606,37** de cartera abierta sin "último pago" porque `switch_ultimo_pago_cliente_v2` no tenía una sola fila suya. Daniel: *"fue un olvido — activalo"*, con histórico hacia atrás. Peor que el agujero era que el cronograma de crons repetía las mismas listas: el candado que protege la sesión única de Switch (`cron-calendario.test.ts`) medía un calendario que no era el real.
>
> **Invariante que lo habría cazado el día 1, ahora en `src/__tests__/lib/empresa-capabilities.test.ts`: toda empresa con `cxc: true` tiene que tener `recibos: true`** — una cartera abierta sin recibos es una ficha de cliente que nunca puede decir cuándo pagó. La implicación va en UN solo sentido: `american_classic` es `cxc:false` + `recibos:true` a propósito (retail sin cuenta corriente pero con cobros de mostrador). El mismo test fija que `B2B_EMPRESA_KEYS` ≡ `empresasConCxc()` — no se puede derivar en código porque `empresas.ts` importa el tipo `EmpresaKey` de `empresa-mapping.ts` y sería circular, así que la coherencia la sostiene el test.
>
> ⚠️ **CORREGIDO EL 31-ago-2026 — esta nota decía que `confecciones_boston` estaba excluido de recibos Y de utilidad, y solo la mitad seguía siendo cierta.**
>
> - 🔴 **RECIBOS: SÍ sincroniza, y desde hace un mes.** El PR **#347** (28-jul-2026, la pestaña de Boston) le cambió la bandera —`recibos: false → true` en `EMPRESA_SYNC_CAPABILITIES`— y la nota nunca se actualizó, así que afirmó lo contrario durante un mes. Medido en producción el 31-ago: **7.636 filas suyas en `switch_recibos`** y las 4 corridas diarias en `success` (la última, 31-ago 15:19, con 620 recibos en la ventana). Daniel lo confirmó: **debe sincronizar recibos.** Hoy el código dice `confecciones_boston: { facturas: true, cxc: false, estadoCuenta: true, cxp: false, recibos: true, utilidad: false }`.
> - ✅ **UTILIDAD: sigue excluido, y eso sí es diseño.** Medido el mismo día: **0 filas de Boston en `switch_factura_utilidad`**, en toda su historia. Su margen nunca se sincronizó ni se certificó — es la misma razón por la que la pestaña de Ventas de `/boston` no publica utilidad.
>
> 🩸 **La lección no es el dato: es que la nota sobrevivió un mes afirmando lo contrario de lo que hacía el código.** Es el mismo modo de fallo que este archivo documenta en otros diez lugares —dos listas que se separan en silencio—, solo que acá una de las dos era la documentación.
>
> **Guard del "cero silencioso" en `sync-utilidad`:** si el reporte de Switch devuelve 0 documentos **pero `switch_facturas` sí tiene documentos en el rango**, la empresa queda `ok:false` con el error en `switch_sync_log` en vez de anotarse `success` con la tabla vacía. Cero filas sigue siendo legítimo cuando la empresa no facturó. Candado: `src/__tests__/lib/utilidad-cero-silencioso.test.ts`. (Ojo, un dato que se prestó a confusión: el `success` diario de joystep en `switch_sync_log` es `sync_type='costo'`, que escribe `switch_costo_diario` — 92 filas correctas, julio $4.310,00 — y **no** tiene nada que ver con `switch_factura_utilidad`. No eran el mismo cron.)


---

## 🔴 Ventas › Clientes mostraba el DOBLE — y la causa era Boston adentro de `clientes_master` (2-sep-2026)

> Daniel, contra Switch: **City Mall David · Vistana · 2026 → la app decía $227.872,28; Switch dice $113.936,14. Exactamente 2,000x.**
>
> Y cuando le contamos el mecanismo, señaló la causa raíz que se nos había pasado, textual: ***"¿por qué confundirías City de Boston si ya había dicho que Boston no puede tocar esos módulos? Boston es estricto para ver sus ventas y tiene hasta su propio CXC, no quiero que se mezcle en mi grupo"***.
>
> ### 🩸 EL DEFECTO REAL: LOS CLIENTES DE BOSTON NUNCA DEBIERON ENTRAR
>
> El **28-jul-2026 a las 07:01 UTC**, `sync-clientes-master` metió **4.910 clientes de Confecciones Boston** en `clientes_master`. El sync tenía `.neq("empresa_key", "american_classic")` — excluía ACS y **solo** ACS. Boston entraba por la puerta de al lado.
>
> 🔴 Eso viola el invariante más fuerte del repo (`boston-cxc.md`): *"Boston NUNCA se mezcla con el CXC del grupo — ni una fila, ni un total, ni un export, ni un badge"*. Y **`clientes_master` no tiene columna `empresa_key`**: es una fila por CÓDIGO, compartida por las 6 del grupo. Una vez adentro, **un cliente de Boston es indistinguible de uno del grupo**. Ese es el punto: no hay forma de arreglarlo aguas abajo.
>
> ### El mecanismo del ×2, y por qué HACEN FALTA LOS DOS ARREGLOS
>
> `clientes_empresa_12m_vw` y `clientes_anio()` resolvían el código del cliente **uniendo por NOMBRE**:
> ```sql
> LEFT JOIN clientes_master mc ON mc.nombre_normalized = a.cliente_norm
> ```
> Un LEFT JOIN contra una tabla que puede tener el mismo nombre en dos filas **no "elige una": devuelve LAS DOS**, y el `SUM` de más abajo cuenta la factura dos veces. Medido: **46 `nombre_normalized` repetidos entre filas vivas**, **24** mezclando un código del grupo con uno de Boston (`CITY MALL DAVID` = `D-24` del grupo y `83` de Boston; `CITY MALL PASO CANOA` = `D-25` y `84`; …). **42 de los 46 nacieron el 28-jul.**
>
> 🔴 **Y sacar a Boston NO alcanza, está medido:** quedan **3 nombres repetidos entre clientes del propio grupo** (`CITY MODA CHORRERA` D-30/D-26 · `METRO SHOES PANAMA SA` D-103/D-173 · `EL MACHETAZO SAN MIGUELITO` D-171/D-101 — códigos desfasados en el panel de Switch, los mismos que `mundos.ts` ya documentaba) que siguen valiendo **$13.426,00 de doble conteo**. Al revés tampoco: arreglar el join sin sacar a Boston deja clientes del grupo **rotulados con código de Boston** — `NIPMAR SA` y `CEPREDENAC`, ventas de fashion_shoes/vistana atribuidas a los códigos `390` y `154345` de Boston.
>
> ### 🔴 LA IDENTIDAD DEL CLIENTE ES EL CÓDIGO — y el camino existe sin tocar un nombre
>
> Daniel, después de que le contáramos el mecanismo: ***«se debería de usar el código del cliente, ya que todos los D-24 por ejemplo son de City Mall across mis 6 empresas»***. Medido y es exacto: de los **147 códigos** del grupo en `switch_clientes`, **138 aparecen en las 6 empresas con el MISMO nombre**, 2 en cinco y 7 en una sola (normal: no todo cliente le compra a todas).
>
> ```
> switch_facturas (empresa_key, cliente_switch_id)
>    └─→ switch_clientes (empresa_key, cliente_switch_id) → codigo
>         └─→ clientes_master.codigo        (índice ÚNICO, 20260530000200)
> ```
> El par `(empresa_key, cliente_switch_id)` es **único por construcción**: este join **no puede multiplicar** una factura, ni hoy ni cuando dos clientes se llamen igual. Y mata los 3 homónimos internos que sacar a Boston NO arreglaba ($13.426,00).
>
> ⚠️ **La objeción que había —«`switch_facturas` no trae el código»— era cierta y estaba incompleta:** sí trae `cliente_switch_id`, y `switch_clientes` hace de puente. La rama del grupo YA lo usaba (`COALESCE(sc.codigo, mc.codigo)`); la rama de Boston/Multifashion era la única que resolvía **solo por nombre**, y es la que traía clientes de Boston a la mesa del grupo. Ahora las dos usan el puente.
>
> ### 🔑 NO SE DEJA FALLBACK POR NOMBRE — un camino muerto es una trampa
>
> Se midió antes de decidir, que es lo que pidió Daniel:
> - De las **8.181** facturas del grupo que el ranking mira, **370 (4,52%)** traen un `cliente_switch_id` que no cruza el puente. **No son clientes ausentes: son ids VIEJOS** — `AIDY SHOP NO2` factura con `vistana|3` cuando su par vivo es `vistana|139`.
> - Valen **$3.817,74 de 2026 (0,07%)** y **caen a «Otros clientes» con fallback y sin fallback**: los 3 únicos con plata —`KAREN DUTY FREE SA` $2.382,00 · `FERIA INT DE DAVID` $1.018,75 · `MAZAR CITY SHOES` $417,00— **no están en `switch_clientes` NI en `clientes_master`**, así que ningún fallback podía darles un código. Ya eran huérfanos. El total de huérfanos **no cambia: $3.817,74 antes y después.**
> - Lo ÚNICO que el fallback lograba de verdad era **rotular ventas del grupo con códigos de BOSTON**: `NIPMAR SA` → `390`, `CEPREDENAC` → `154345`, `BAZAR PALESTINA` → `113493`. Esas filas desaparecen, y está bien que desaparezcan.
>
> **`AIDY SHOP NO2` (D-2) y `A-AMANI SA` (D-1) siguen en la lista**, que era la preocupación: 2 filas cada uno (fashion_wear $1.549,00 · vistana $526,00 · vistana $2.006,77 · fashion_wear −$90,00). Las 3 filas extra son de **$0,00**.
>
> 🩸 **Hubo un diseño intermedio que se descartó**: una vista `clientes_master_por_nombre_unico_vw` (`GROUP BY nombre_normalized HAVING COUNT(*) = 1`) que se abstenía ante un nombre ambiguo. Era un buen parche mientras el nombre era la única llave; con una llave de verdad es **deuda que alguien va a volver a tocar**. Hay candado de que no reaparezca.
>
> ### ⚠️ TCKCTA — el único código que miente
>
> El mostrador se llama `CONTADO` en active_shoes/active_wear/joystep, `VENTAS` en fashion_wear/vistana y `VENTAS LOCA` en fashion_shoes: es el único código del grupo que no nombra al mismo cliente en las 6. **No puede juntar seis mostradores en una fila, y no por suerte: el grano de estas vistas es (cliente_key, EMPRESA)**, así que da como mucho una fila POR empresa. Medido después del cambio: **1 sola fila TCKCTA** en todo el payload (fashion_shoes, $25.835,65), la misma que hoy.
>
> ⚠️ **Defecto PRE-EXISTENTE que se reporta y NO se toca:** el filtro excluye `'VENTAS LOCALES'` pero Switch escribe `VENTAS LOCA` (truncado), así que el mostrador de fashion_shoes se cuela. La pantalla lo saca del ranking y lo muestra aparte con la etiqueta ámbar «Mostrador» (`isVentasLocal`), o sea que **no se mezcla con clientes reales** — pero esa fila dice **$25.835,65** cuando el mostrador del grupo entero es **$54.478,59**. Es un número que Daniel LEE: es decisión suya, no se cambia de paso.
>
> ### La medición, reproduciendo la aritmética de la vista sobre datos REALES
>
> | escenario | filas | suma 2026 YTD | City Mall David · vistana |
> |---|---:|---:|---:|
> | **antes de todo** (nombre, Boston adentro) | 255 | $7.911.210,10 | **$227.872,28** |
> | con Boston fuera de `clientes_master` ← **YA APLICADO** | 255 | $5.371.023,39 | **$113.936,14** |
> | + la migración (join por código) | **258** | **$5.357.597,39** | **$113.936,14** |
>
> El «antes» reproduce **exacto** lo que publicaba la MV. **No se pierde ningún cliente**: las 258 son 255 + 3 filas de $0,00 de ids viejos. El sobreconteo era **$2,55 millones, +47,7%**.
>
> **«Filtré Vistana, no hace sentido que sume las de Boston si puse Vistana»** — queda cerrado por construcción: el grano es (cliente, EMPRESA) y el código sale del par (empresa, id). Medido: **67 filas de vistana, 0 con código ajeno.**
>
> **Los años cerrados también estaban duplicados hacia atrás**: `clientes_anio()` tiene el mismo join y lee el `clientes_master` de HOY. Verificado en 2025/vistana: City Mall Paso Canoa $1.118.329,60 contra $559.164,80 real.
>
> ### 🩸 SE PARCHÓ DOS VECES SIN MIRAR LA TERCERA SUPERFICIE
>
> El coletazo del 28-jul ya se había atendido en **Directorio (#387)** y en el **buscador ⌘K (#388)**, los dos el 30-jul. Las dos veces se arregló la pantalla que alguien notó. **Nadie miró el ranking de Ventas**, que llevaba cinco semanas publicando plata inventada. Por eso el arreglo de hoy va en la ÚNICA puerta de escritura (el sync) y el candado es un **barrido**, no una lista de superficies.
>
> ### Lo que NO se tocó (verificado, no supuesto)
>
> `ventas_dashboard_summary` (Resumen y totales de Ventas) **no menciona `clientes_master`** · `ventas_rollup_mensual_mv` tampoco · `comision_b2b_v5` tampoco · `switch_estadocuenta_aging` (CXC) joinea por `codigo`, que es único · la ficha `/clientes/[codigo]` usa `cliente_ficha_ventas`, que joinea por `codigo` y **ya daba el número correcto**. **Los totales de venta no se mueven: acá se listan CLIENTES.**
>
> 🔴 **LAS VENTAS DE BOSTON SIGUEN SUMANDO, y es lo primero que había que no romper.** Daniel: *«solo se queda CXC de Boston en su tab, sin que toque ni se mezcle con los otros. **Déjalo en Vista General**»* y *«Boston también quiero verlos en ventas-resumen»*. Medido en producción DESPUÉS de la limpieza: **$463.898,47 = 7,4%** de la venta de 2026, intacto. **Su plata suma; sus clientes no se ven.** Hay candado en las dos direcciones — uno que exige que `ventas_dashboard_summary` y `ventas_rollup_mensual_mv` NO excluyan a Boston, y otro que exige que no miren `clientes_master` (si un total dependiera del directorio, limpiarlo movería plata).
>
> Y **ninguna superficie de Boston lee `clientes_master`** — auditado: `/api/boston/clientes` y `/api/cxc/boston` leen `switch_clientes` y `switch_estadocuenta_aging_boston`, con un comentario que ya decía *"`clientes_master` NO SIRVE ACÁ… no tiene columna de empresa"*. Sacarlo no rompe nada suyo.
>
> ### El código de Boston tampoco se filtró a las otras tablas, y está medido
>
> Los backfills de 8-ago (`guia_items.cliente_codigo`, `cheques.cliente_codigo`, `directorio_clientes.cliente_codigo`, `mk_proyectos.tienda_codigo`) también parean por nombre normalizado y corrieron DESPUÉS de la carga de Boston — pero traían dos guardas: `codigo LIKE 'D-%'` y un `NOT EXISTS` de gemelo con el mismo nombre. Medido en producción: **0 códigos que no sean del grupo en las 4 tablas.**
>
> ⚠️ Ojo con la guarda de FORMA: se evaluó un `CHECK` sobre `clientes_master.codigo` (`D-<n>` o `TCKCTA`) y **NO SIRVE** — el grupo tiene el código **`12188`**, pelado y numérico. Habría rechazado a un cliente legítimo. Por eso la garantía estructural es la puerta de escritura + el barrido, no la forma del código.
>
> ### La limpieza de lo ya cargado
>
> `node scripts/_verif-clientes-master-boston.mjs` (**solo lectura**, no borra nada) aplica la MISMA regla de `soloClientesDelGrupo()` y reporta: **se quedan 150, se marcarían 4.914** (4.883 de Boston + 31 que Switch conoce en boston+ACS), de las cuales **4.910 entraron el 28-jul-2026**. Los **3 huérfanos se quedan** (`D-201`, `D-173`, `D-101`): Switch no conoce su código y `mundos.ts` ya explicó que esconderlos rompe el Directorio. Se recomienda **soft delete** (`deleted = true`) y no `DELETE`: la columna existe, todos los lectores del ranking, la ficha, el Directorio y el CXC filtran `deleted = false`, y es reversible con un `UPDATE`. **El script imprime el SQL pero no lo ejecuta.**
>
> ### Candados
>
> `src/__tests__/lib/clientes-master-solo-del-grupo.test.ts` (18) — dos BARRIDOS, la conducta del sync, el mostrador `TCKCTA`, la puerta de la ficha y las ventas de Boston. El barrido SQL arma la definición FINAL de cada VIEW/MV/FUNCTION del repo (mismo motor que `cxc-boston-fuera-de-toda-superficie`) y exige que ninguna una la TABLA `clientes_master` por `nombre_normalized`: **un objeto SQL nuevo nace vigilado**. Incluye un caso que prueba el DETECTOR contra el SQL roto, el sano y el correcto-por-código — un barrido que no distingue los tres no sirve. El de conducta llama al sync REAL con supabase doblado y **cuenta qué consulta salió**: que la lista contenga las 6 no prueba que la consulta las use.
> - 🔑 **Se prohíbe el JOIN, NO los nombres repetidos**, y la razón es la medición de arriba: quedan 3 homónimos legítimos entre clientes del propio grupo. Un test de datos que fallara por ellos estaría rojo para siempre y terminaría silenciado; además falla o pasa por razones que ningún cambio de código causó, así que no protege ninguna ruta. El join es estructural, se caza en el build, y caza la PRÓXIMA superficie.
> - **Verificado por mutación, 21 de 21 cazadas + 1 control en verde** (`bash scripts/_mutar-candados-clientes-master.sh`): el sync vuelve al `.neq` de ACS · alguien "agrega" Boston a la inclusión · el sync se olvida de joystep · el sync no acota nada · la MV vuelve al fallback por nombre · la rama no-B2B también · `clientes_anio()` también · el puente pierde `empresa_key` · el puente se cambia por un pareo contra el nombre · la ficha del ranking se resuelve por nombre · **el grano pierde la EMPRESA (los seis mostradores caen en una fila)** · **alguien saca la VENTA de Boston de Vista General** · vuelve el filtro que escondía joystep · la lista de píldoras se escribe a mano · la PANTALLA esconde joystep al pintar · alguien agrega Boston a la tira · el GET de la ficha deja de preguntar · el PATCH deja de preguntar · el 404 se vuelve 403 · el guard falla CERRADO · los 3 huérfanos pierden su ficha. Control (no debe dar rojo): cambiar el tamaño del lote del upsert.
> - 🩸 **DOS mutaciones SOBREVIVIERON en la primera corrida y las dos eran candados flojos**: el grano (el test pedía que *algún* `GROUP BY` llevara la empresa, y basta que UNO se olvide) y una mutación mal escrita que reintroducía el `COALESCE` sin el JOIN. Se cerraron pidiendo que **TODOS** los agrupamientos por `cliente_key` lleven la empresa.
> - 🩸 **Y el CONTROL salió rojo por una razón que no era el control**: se mutó la migración de `ventas_dashboard_summary` **sin haberla puesto en `ARCHIVOS`**, así que la restauración no la tocó y la mutación quedó viva contaminando los casos siguientes. Es el mismo modo de fallo que el encabezado del script ya advertía. Ahora `mutar()` **verifica que el archivo esté respaldado antes de tocarlo** y aborta si no.
>
> ### El cliente que Switch borró se seguía ofreciendo (4-sep-2026)
>
> **Medido:** 147 códigos del grupo en `switch_clientes`; **2 con `activo = false` en las 6 empresas** — `D-30` «City Moda Chorrera» (el duplicado de D-26 que confundió a Daniel, borrado en las 6 el 13-ago-2026) y `D-135` «Rey Store (Aguas)». `switch_clientes` los notaba desde julio (`sync-empresa` marca `activo=false` + `ausente_desde` con guard de lista completa), pero `clientes_master` se refrescaba con un **upsert puro** que nunca marcaba lo que dejó de llegar: los dos se ofrecían en el ClientePicker de Guías, Cheques y en el selector de pedidos. Ninguno tenía guías, cheques, pedidos ni CXC vivos (verificado contra producción).
>
> **Lo aprobado por Daniel (textual: «APROBADO»):** deja de ofrecerse al buscar pero NO se borra (guías y facturas viejas siguen con su nombre normal); la ficha lo muestra con «Ya no está en Switch» y desde cuándo; ausente = **ninguna** de las 6 lo manda (vivo en una sola → vivo); y vuelve solo si Switch lo manda de nuevo.
>
> **Cómo quedó:** columna nueva `clientes_master.ausente_desde` (migración `20260919120000`, **pendiente de aplicar** — mientras tanto todo funciona igual que hoy, fail-open). NO se reusó `deleted`: `deleted` significa «no existe» (lo filtran el índice UNIQUE de nombre, las vistas 12m, la ficha con 404) y un ausente tiene que seguir existiendo. La marca la escribe SOLO `sync-clientes-master` reusando el veredicto de `switch_clientes.activo` — la corrida buena se distingue en capas: `activo` solo cambia con una lista de Switch **completa y no vacía**; una lectura fallida devuelve `ok:false` sin marcar; sin datos de `activo` la pasada se omite; y un **freno** (>10% del directorio saldría ausente → no se marca a nadie) para el día que un dato roto aguas arriba diga «ausente masivo». El default de `leerClientesDelGrupo` ahora excluye ausentes (Guías, Cheques, chips de «más usados» y el candado de atar quedan cubiertos sin tocar cada caller); `/api/clientes` y la lista van con `incluirAusentes: true` porque de ahí salen la ficha con rótulo y los nombres de las guías viejas. El selector de pedidos de catálogo (que ofrece `switch_clientes` por empresa) filtra `activo = true`.
>
> **Medido antes/después:** hoy se ofrecen 150; al aplicar la migración y correr el sync quedarían **148** (los 2 marcados = 1,4% del directorio, lejos del freno). Candados: `clientes-ausentes-de-switch.test.ts` (16) + `clientes-ausentes-selector-y-ficha.test.tsx` (5); **14 mutaciones, 14 cazadas** (`scripts/_mutar-candados-clientes-ausentes.sh`) — incluida «una corrida fallida marca» que SOBREVIVIÓ en la primera corrida porque el fallo se disfrazaba de «espejo vacío»: se cerró exigiendo que el error diga QUÉ falló.

---

## 🔴 Ventas › Clientes — «vs 2025» comparaba OCHO meses contra NUEVE (3-sep-2026)

> **Medido, no supuesto.** Multi Fashion Holding (D-108), «Todas», 2026: la pantalla decía **$238.486 · +3%**. La vista tenía `compras_ytd = 238.485,70` (1-ene → 2-sep-2026) y `compras_anio_anterior = 231.485,02`, que es exactamente Multi Fashion Holding del **1-ene al 30-sep-2025** — nueve meses completos contra ocho meses y dos días. Los mismos días de 2025 dan **$174.821,02 → +36,4%**.
>
> **Dónde estaba:** en `clientes_empresa_12m_vw` (y en `clientes_anio()` para el año en curso) el año anterior se cortaba por MES — `max_mes AS (SELECT MAX(k.mes) … WHERE k.anio = año_en_curso)` y `prev_year … WHERE k.mes <= max_mes`. No era `date_trunc + 1 month`: era `mes <= 9`, que es «hasta el 30 de septiembre». Cada día del mes la comparación se corregía sola un poco, el 30 por fin decía la verdad, y con la primera factura del mes siguiente volvía a saltar. Un cliente que crece de verdad se veía plano casi todo el mes. Venía así desde `20260510040000_fix_clientes_delta_same_period.sql`, que arregló «4 meses contra 12» y dejó «N meses contra N meses enteros».
>
> 🩸 **Es la misma clase de error que la casa ya pagó dos veces**, y la regla ya existía y esta vista no la cumplía: *«un mes empezado se compara contra los MISMOS DÍAS del año pasado»* (Multifashion, `rangoComparativo`); el resumen diario de ACS (`ventanasResumen`: 1..D contra 1..D, 29-feb → 28-feb — el 2-sep se revisó justamente su línea «Mes» del día 1 y se dejó: calendario contra calendario); Ventas › Productos (`productosRangoComparativo` con `unAnioAntes`).
>
> **La regla, ahora también aquí** (`20260909120000_clientes_vs_anio_anterior_mismos_dias.sql`, espejo TS en `src/lib/ventas/clientes-corte-comparativo.ts`):
> - `corte` = el **último día con ventas cargadas** del año en curso, nunca después de **HOY en Panamá**; `corte_prev` = la misma fecha un año antes (`- INTERVAL '1 year'`, el 29-feb cae en el 28); año anterior = 1-ene → `corte_prev`.
> - **«Último día cargado» y no «hoy» a secas** porque la vista es MATERIALIZADA y se refresca a las 02:35 de Panamá: a esa hora el año en curso llega hasta ayer, y cortar el año pasado en «hoy» le regalaría un día. Si el sync se atrasa, las dos ventanas se acortan JUNTAS. Es el criterio que Resumen ya usaba en la misma pantalla (`fecha_corte` = MAX(fecha) del mes en curso).
> - **HOY es el de Panamá**: `(NOW() AT TIME ZONE 'America/Panama')::date` alimenta el año en curso, el piso de los 12 meses y el corte. Se fueron los `CURRENT_DATE` y `date_trunc('month', NOW())`, que son UTC.
> - **«Compras 2026» no se mueve un centavo**: sigue siendo todo lo cargado del año. Lo único que cambia es hasta dónde se suma el año ANTERIOR.
> - Un año cerrado no tiene caso especial: corte 31-dic, un año antes el 31-dic anterior.
>
> **El resto de la pantalla, auditado:** Resumen compara por día (`ventas_dashboard_prev_same_period_v2`) ✅ · Productos con `unAnioAntes` ✅ · Utilidad **no tiene columna «vs 2025»** (Ventas · Utilidad · Margen %) — nada que comparar ✅ · Clientes era la única que no. El texto *«El cambio compara contra el mismo período de 2025»* **no se tocó: después del arreglo es verdad.**
>
> **Efecto sobre TODOS los clientes** (`scripts/_diag-clientes-vs-2025-mismos-dias.ts`, solo lectura; primero reconstruye la ventana VIEJA y **cuadra al centavo 116 de 116** filas publicadas). Sobre los 115 del ranking, 82 con «vs 2025»: **37 cambian de número, 6 de signo** — 2 pasaban de «baja» a «sube» (D-142 Sporting Shoes N 4, $164.900: −0,2% → **+24,1%** · D-32 City Moda Los Andes: −7,4% → **+10,1%**) y 4 pierden el número porque hasta esa fecha 2025 da 0 o negativo (D-10 · D-49 · D-54 · D-23: «—» en vez de un % inventado). Las que más se mueven: D-156 Wolf Mall +105% → +964% · D-43 De Moda +26% → +355% · D-117 Outlet Duty Free N2 +862% → +1.065% · D-1 A-Amani −58% → −0,9% · D-108 +3% → +36,3%.
>
> Candado: `src/__tests__/lib/clientes-vs-anio-anterior-mismos-dias.test.ts` (16) — la regla con **fechas fijas** (2-sep a mitad de mes, el día 1 a las 02:35 y con la primera factura, 29-feb, 21:00 de Panamá con el UTC ya en mañana, sync atrasado) y el texto EJECUTABLE de las dos ramas del SQL. **Verificado por mutación, 13 de 13 cazadas** (`bash scripts/_mutar-clientes-mismos-dias.sh`, control 0): vuelve el corte a fin de mes · rompe el 29-feb (`make_date` con el día tal cual) · corta en UTC (`CURRENT_DATE`) · el corte es «hoy» a secas · «Compras 2026» se recorta · las tres en la función de años cerrados · el mostrador deja de reconocerse por código · y las cuatro del espejo TS. `clientes-ytd.test.ts` y `ventas-mostrador-por-codigo.test.tsx` ahora leen la migración vigente (20260909120000): lo del mostrador por código sigue ahí, palabra por palabra.

---

## 🔴 Ventas › Resumen — EL COSTO EXCLUÍA LAS NOTAS DE DÉBITO, y Active Wear agosto salió NEGATIVO (3-sep-2026)

> **Medido, no supuesto.** Ventas › Resumen, Active Wear, agosto 2026: costo **−$44.483,03** y utilidad mayor que la venta. El 27-ago se anuló una nota de crédito de $74.166 con una **nota de débito de $73.752**. La fuente de costo del Resumen era `switch_costo_unificado_vw` → `switch_articulo_diario`, que baja de `/apireporte/ventasucursal`, y **ese reporte no trae notas de débito** (medido: en toda la tabla hay `FA · NC · CNF`, cero `ND`). Restó la NC, nunca sumó la ND. Cuando se armó esa vista (`20260606080000`) se aceptó como «~0,1 % del costo, documentado en el gate»; en agosto fueron **$50.041,20 de costo en un solo mes-empresa** (fashion_wear mayo: $531 · vistana agosto: $495 · fashion_shoes junio: $556).
>
> **Y el número bueno estaba en la base desde mayo, sin lector.** `switch_costo_diario` (`/apireporte/totalventas?tipo=03`, el reporte «Total de ventas» del panel, validado al centavo el 29-may) decía **$5.558,17** para Active Wear agosto. Nadie la leía: la vista que la usaba se rearmó sobre `switch_articulo_diario` el 6-jun y `CLAUDE.md` la tenía como «nadie la lee» (y como «4×/día», que también era falso: se escribe **1×/empresa/día**, dentro de `switch-sync tipo=all`).
>
> **Las tres opciones, medidas contra el panel de Switch** (`totalventas?tipo=04`, el año por mes con costo — `scripts/_diag-costo-nd-panel.ts`, 8 empresas; ⚠️ abre sesión de API con el usuario del panel y expulsa a quien esté):
> - **(a) Traer las ND por artículo:** no hay endpoint. El API solo da costo agregado (`totalventas`, `ventasucursal`); `/apinotadebito/info` es el hermano no documentado de `/apinotacredito/info`, que trae líneas **sin costo** (`docs/switch-referencia.md` §1.8).
> - **(b) Sumar las ND desde `switch_facturas`:** la cabecera tiene `total` y `subtotal_descuento` pero **no costo**.
> - **(c) Usar `switch_costo_diario` para meses cerrados:** cuadra al centavo… menos el último día de cada mes, que **vale $0 para siempre** (se lee a las 00:30 de Panamá y el día 1 el reporte ya es del mes nuevo — vistana 31-ago: $13.606,69 reales, $0 en la tabla; ~$40 K sin escribir en los últimos días de may–ago), y menos los días que Switch manda corruptos, que se quedan con la última foto parcial (Boston 30-jul: $40 contra $1.649,64). Completarla con el artículo diario del último día mezcla dos fuentes y pierde una ND que caiga justo ese día.
> - **(d) La elegida — sumar el costo de las ND desde `switch_factura_utilidad`**: el reporte web «Listado de comprobantes» (`sync-utilidad`, 07:00 UTC) trae costo **por documento** para las 6 del grupo desde ene-2026, con `tipo_comprobante = 'Nota de Débito'`. Para Active Wear agosto: FA 5.885,27 − NC 50.368,30 + **ND 50.041,20 = 5.558,17**, el número exacto del panel. Y FA − NC de utilidad coincide al centavo con el artículo diario, así que las dos fuentes hablan del mismo universo.
>
> **Antes / después / panel, 8 empresas × may–ago 2026** (costo del mes; `d` = nuevo − panel):
>
> | Empresa | Mes | Panel | Hoy (vista `_vw`) | Nuevo (`_v2`) | d |
> |---|---|---:|---:|---:|---:|
> | Active Wear | ago | 5.558,17 | **−44.483,03** | **5.558,17** | 0,00 |
> | Fashion Wear | may | 449.268,46 | 448.737,06 | 449.268,54 | +0,08 |
> | Fashion Wear | jun | 112.572,69 | 112.047,46 | 112.572,66 | −0,03 |
> | Fashion Shoes | jun | 66.549,52 | 65.993,59 | 66.549,49 | −0,03 |
> | Vistana | may | 272.480,41 | 272.046,07 | 272.480,35 | −0,06 |
> | Vistana | ago | 92.672,54 | 92.177,57 | 92.672,57 | +0,03 |
> | Fashion Wear | jul · ago | 136.026,04 · 167.460,53 | 135.976,07 · 167.441,57 | 136.026,07 · 167.460,57 | +0,03 · +0,04 |
> | Fashion Shoes | may · jul · ago | 196.308,93 · 90.092,86 · 175.078,42 | 196.304,89 · 90.039,04 · 175.075,44 | 196.308,89 · 90.092,84 · 175.078,44 | −0,04 · −0,02 · +0,02 |
> | Active Shoes | may · jun | 6.571,29 · 121.942,91 | 6.570,29 · 121.941,89 | 6.571,29 · 121.942,89 | 0,00 · −0,02 |
> | *las otras 18 celdas* (Active Shoes jul-ago, Active Wear may-jul, Joystep ×4, ACS ×4, Boston may-jun, Vistana jun-jul) | | | | **no se mueven** | ≤ ±0,08 |
> | Boston | jul | 900.063.178,39 (el panel de Switch está corrupto: la fila del 14-jul de $1.000 M que ya cazó el guard) | 63.188,40 | 63.188,40 | — |
> | Boston | ago | 22.017,93 | 21.857,91 | 21.857,91 | −160,02 (no es una ND: dos artículos con costo sospechoso que `sync-articulos` guarda en 0; Boston no tiene `sync-utilidad`) |
>
> Los ±$0,08 son redondeo por artículo contra por documento. **Solo se movieron las 13 celdas con ND**, exactamente las que tenían que moverse.
>
> **Qué cambió** (`20260915120000_costo_con_notas_de_debito.sql`; nada in-place, lo anterior queda): `switch_costo_unificado_v2` (artículo diario firmado por tipo **sin el código `ND`** — si `ventasucursal` lo estrenara se contaría dos veces; la ND tiene UNA fuente — + ND de utilidad) · `ventas_rollup_mensual_mv` recreada sobre la v2 (DROP + CREATE, mismo nombre, mismos índices; los lectores no cambian; rollback = `20260609120000`) · `ventas_dashboard_summary_v2` (el mes en curso, con las ND) · `ventas_dashboard_prev_same_period_v4` (ver abajo) · `cuadre_costo_mensual_v1`. Lectura compartida `src/lib/ventas/dashboard-summary.ts` (`_v2` → `_v1`) para Resumen, Vista General y `/api/ventas/v2`; `grupo-resumen-mensual.ts` sigue en `_v1` a propósito (solo lee ventas).
>
> **El lector dormido.** `ventas_dashboard_prev_same_period` v1–v3 leían `switch_costo_diario` en su CTE `dia_costo` para el AÑO ANTERIOR. Hoy devolvía vacío (rango `fecha >= 2026-05-01` contra un año anterior que es 2025), pero el **1-ene-2027 despertaba** y el «costo vs 2026» del Resumen habría salido con los últimos días de cada mes en $0. `_v4` lee la misma fuente que el resto (artículo diario sin `ND` + ND de utilidad) y de paso deja de usar `ventas_raw.costo` para 2025: el «vs 2025» pasa a decir lo que el Resumen muestra al abrir 2025 (Δ ene–sep 2025 por empresa entre 0,00 % y −2,32 %, active_shoes la mayor; ventas idénticas fila por fila; rama ELSE byte-idéntica a `_v3`). Verificado contra producción con las funciones armadas en `pg_temp` (mueren con la sesión, producción intacta).
>
> **`switch_costo_diario` se sigue escribiendo y por fin tiene lector: el cuadre mensual** (`src/lib/alertas/cuadre-costo.ts` + `-io.ts`, colgado de la reconciliación 10/14/18 UTC como el silencio de datos, cero crons nuevos). Por (empresa, mes cerrado), los últimos 3 meses cerrados, contra la fuente del Resumen, sumando **solo los días comparables**: nunca el último del mes, ni los sin fila (el guard los rechazó), ni los leídos antes de cerrar el día en Panamá (`synced_at >= fecha+1 00:00 Panamá`). Dispara con **>2 % Y >$100** (joystep junio costó $29,43: $1 ya es 3,4 %) y ≥10 días comparables; anti-loop **7 días por (empresa, mes)**, un mensaje por pasada. 🔴 **Telegram 🔧 SISTEMA, no Data Health** — Daniel, textual: «yo no uso Data Health, nunca lo veo». Cumple la regla de tres: es real (plata), no se arregla solo (un mes cerrado no cambia), alguien tiene que mirar qué documento falta. Medido sobre los 32 pares: **0 disparos, peor 0,75 %** (Boston ago); sin el filtro de días, Boston jul daba 2,7 % por la foto parcial del 30-jul — una falsa alarma sobre un mes cuyo Resumen está bien.
>
> **Lo que queda fuera, dicho:** ACS y Boston no tienen `sync-utilidad`, sus ND siguen fuera del costo (medido: ninguna en may–ago 2026; la última de Boston es de feb-2026 por $453 y la de ACS de ago-2025 por $33) — el cuadre las vigila. Antes de ene-2026 no hay `switch_factura_utilidad`: las ND de 2025 hacia atrás siguen fuera, como hasta hoy.
>
> **Candados:** `costo-con-notas-de-debito.test.ts` (26: lee el SQL y el código — la v2 suma ND y excluye `ND`, la MV va sobre la v2, `_v4` no menciona `switch_costo_diario` ni `ventas_raw`, el cuadre deja fuera el último día y los días con foto parcial, el I/O va por SISTEMA con anti-loop y no toca Data Health) · `cuadre-costo.test.ts` (17: 2,00 % calla, 2,01 % dispara, el piso, la ventana de meses cerrados, el texto sin voseo) · `mismos-dias-todas-las-comparaciones.test.ts` y `ventas-datos-fantasma.test.ts` actualizados a la cadena `_v4` / `_v2`. **24 mutaciones, 24 cazadas** (`scripts/_mutar-costo-notas-de-debito.sh`).

## Los mismos días, en TODAS las comparaciones — seis lugares más (3-sep-2026)

> Arreglado Clientes, una auditoría medida contra producción (`scripts/_diag-mismos-dias-6-lugares.ts`, solo lectura) buscó la misma clase de error en el resto del sistema y encontró **seis lugares**. Daniel aprobó arreglarlos todos, con una excepción textual: en Vendedoras, *«el rótulo (que diga "vs mes anterior", que es lo que hace)»*.

> **Lo medido, antes → después (3-sep-2026, corte 3-sep / 2-sep según la fuente):**
> 1. **Ventas › Resumen › Anual** — 2026 hasta hoy contra ene–sep ENTERO de 2025 (`yearTotalUpTo(mes <= 9)`). Grupo **−7,0% → +2,5%**; Vistana +0,4% → +10,5% · Fashion Wear −13,8% → −5,9% · Fashion Shoes −6,1% → +7,2% · Boston −15,5% → −0,3% · ACS +3,8% → +13,9%. Cinco de ocho cambiaban de signo, y el día 1 de cada mes la comparación saltaba un mes entero. Ahora el previo del año en curso sale de la MISMA RPC del KPI (`prev-same-period.ts`): meses cerrados enteros + el mes en curso recortado por empresa.
> 2. **Ventas › Resumen › Mes×año** — el servidor mandaba `prev: null` para la celda del mes en curso y la pantalla lo ignoraba (`byMonth[m][y−1]`, el mes entero). Fashion Wear sep **−99,4% → −98,5%**; **Boston −93,5% → +2,2%** ($5.864,05 contra $5.739,70 de los mismos tres días). La celda toma `cell.prev` del servidor y, en el mes en curso, los mismos días de la RPC, con rótulo «vs 1–3 sep 2025».
> 3. **Vista General › tarjeta Ventas** — lo que va del mes contra el mes ENTERO (MV). Grupo **−97,9% → −92,7%** (tres días contra un mes). La tarjeta dice «vs 1–3 sep 2025»; si la RPC no contesta queda sin Δ, nunca contra el mes entero.
> 4. **Ventas › Productos y Multifashion › Productos** — el comparativo cortaba en HOY, pero `switch_articulo_diario` se carga a las 03:40 y llega hasta AYER: el año pasado llevaba un día de más, siempre. Fashion Wear «Año en curso» **−6,0% → −0,7%**; Multifashion sep **+4,2% → +46,1%** (el Resumen de al lado ya decía +46,1%). `ultimoDiaArticuloDiario` (una consulta chica por índice) trae el MAX(fecha) del período y es parámetro OBLIGATORIO de `productosRangoComparativo` y `rangoComparativo`; la ventana previa del filtro por cliente corta en el mismo día.
> 5. **Multifashion › Vendedoras** — la columna decía «Δ vs año pasado» pero `multifashion_vendedoras_v3` compara contra el MES ANTERIOR (`p_mes − 1`): «Agosto (cerrado)» +30,1% era contra julio ($53.012,36 contra $40.740,67 = julio entero al centavo). **Se arregló el rótulo, no la comparación**: «Δ vs agosto 2026» en el chip en curso y «Δ vs julio 2026» en el cerrado — se NOMBRA el mes para que no quede ambiguo—, más la nota «La Δ compara contra agosto 2026, los mismos días (del 1 al 3)». YTD y «Últimos N meses» sí comparan contra el año pasado y conservan su rótulo (`vendedoras-rotulo.ts`).
> 6. **La RPC del Resumen cortaba en UTC** (`CURRENT_DATE`, `fecha::date`). Una factura después de las 7 p.m. cae en el día UTC siguiente y corre el corte un día hasta la mañana: Fashion Wear la noche del 12-may-2026 (factura nocturna de $11.972) comparaba 1–12 may contra 1–13 may 2025 → **+1,3% en pantalla, +45,1% real**. En 2026 hubo **30 pares empresa-noche** así (joystep 10 · ACS 10 · vistana 5 · fashion_wear 4 · active_shoes 1). `ventas_dashboard_prev_same_period_v3` (migración `20260910120000`, **pendiente de aplicar**) usa `multifashion_hoy_panama()` y `mf_panama_date(fecha)`, topa el corte por empresa en hoy y deja que una empresa sin filas caiga al corte global (active_wear sep: de comparar contra $0 a comparar contra los $503 de los mismos días). El código pide `_v3` y cae a `_v2` → `_v1` mientras la DDL no corra.

> **Una sola definición.** Todo sale de `src/lib/ventas/clientes-corte-comparativo.ts` (`corteVsAnioAnterior` · `ventanaUnAnioAntes` · `unAnioAntes`, que se mudó ahí desde Multifashion y se re-exporta). `rangoComparativo` y `productosRangoComparativo` son envoltorios. Efecto colateral deliberado: un febrero cerrado de 28 días contra uno bisiesto compara 1–28 contra 1–28 en Productos, como ya hacía Multifashion — antes los dos criterios divergían justo ahí.

> Candados: `mismos-dias-todas-las-comparaciones.test.ts` (26: la definición con fechas fijas —mitad de mes, día 1, 29-feb, 9 p.m. de Panamá—, el Anual y Vista General con el handler REAL y una base simulada, la cadena de versiones de la RPC y el texto de la migración) · `multifashion-productos-corte-cargado.test.ts` · `resumen-mes-anio-mes-en-curso.test.tsx` (pinta el panel de Boston: +2% y nunca −93%) · `multifashion-vendedoras-rotulo.test.ts` · los de Productos que cambiaron de dirección con su nota. **26 mutaciones, 26 cazadas** (`bash scripts/_mutar-mismos-dias-6-lugares.sh`, control 0). El después con el código real: `scripts/_verif-mismos-dias-6-lugares.ts`.

---

## Ventas › Clientes — faltaba JOYSTEP en la tira de empresas (2-sep-2026)

> Daniel, mirando la misma pantalla: ***"deberían estar solo las 6 de Fashion Group, que son las 5 de las fotos y joystep"***.
>
> **Era una lista escrita a mano**, y el comentario que estaba al lado afirmaba que joystep se ocultaba por *"decisión visual"* — no lo era: se quedó en 5 cuando joystep entró al grupo. **Es la CUARTA vez que este repo paga una lista de empresas copiada a mano** (el precedente exacto: `ComisionesView.tsx` con su propio `.filter(k => k !== "joystep")` mientras las otras tres vistas ya leían la constante; y antes, joystep fuera de recibos y utilidad, **$15.262,00 de cobros invisibles**).
>
> 🔑 **Lo primero fue medir si faltaba PLATA o solo un botón**, porque llevan a arreglos distintos. **Faltaba solo el botón:** el modo «Todas» lee `clientes_agregado_12m_vw`, cuyo `b2b_only` incluye a joystep desde siempre — medido, joystep aporta **14 filas de cliente** al ranking y su venta ya estaba dentro del total del grupo. Lo que no se podía era **filtrar** por ella.
>
> Ahora `EMPRESA_PILLS` **se DERIVA de `B2B_EMPRESA_KEYS`** y el rótulo sale de `EMPRESA_KEY_TO_NAME`. Boston y Multifashion no aparecen porque no son del grupo: la lista nombra a las 6 que sí, no excluye a las 2 que no.
>
> **El criterio de empresas en las 5 pestañas de Ventas, auditado:** Comisiones deriva (`EMPRESAS_COMISIONAN` = `B2B_EMPRESA_KEYS`) ✅ · Utilidad deriva (`empresasConUtilidad()`, con `EMPRESAS_UTILIDAD_V1` solo como rótulo de respaldo mientras la migración de la v2 no corra) ✅ · Resumen muestra las 8 a propósito ✅ · Productos enumera **7** (`PRODUCTOS_EMPRESAS`: las 6 + Multifashion, sin Boston) — es OTRO conjunto a propósito, «las que tienen `switch_articulo_diario` poblado», y está completo ✅ · Clientes era la única incompleta.
>
> Candado: `src/__tests__/components/ventas-clientes-las-seis-empresas.test.tsx` (4). **RENDERIZA la vista real** y lee los botones: que la constante derive no prueba que la pantalla los pinte — un `.slice()`, un `hidden` o un `{cond && …}` dejarían el test verde con joystep invisible otra vez. Prueba las dos direcciones: que estén las 6 **y** que Boston/Multifashion no estén (el bug opuesto, y más caro).
> - 🩸 **`ventas-vista-general-ipad.test.ts` CAMBIÓ DE DIRECCIÓN: era él el que fijaba el bug.** Su caso se llamaba *"las 6 píldoras siguen estando"* pero enumeraba CINCO empresas + «Todas», y exigía que los rótulos estuvieran **escritos a mano** (`label: "Vistana International"`). Hoy exige lo que ese archivo siempre quiso decir —que el rótulo no se abrevie, que es una regla de ANCHO para el iPad— y que la lista se DERIVE.

---

## 🔴 Comisiones — FASHION GROUP SON SEIS EMPRESAS, y Multifashion es OTRO módulo (14-ago-2026)

> Daniel, textual: ***"joystep sí debe de tener comisiones al 0.5%"***, y después, para cortar el enredo de raíz: ***"joystep mismo criterio que las otras de fashion group. multifashion es otro módulo de comisiones, ese ya está bien. me explico? no quiero que te enrredes aquí, ponlo en md."***
>
> ### 1. Las SEIS empresas de Fashion Group comisionan igual
>
> `vistana · fashion_wear · fashion_shoes · active_shoes · active_wear · joystep` — **las seis**, con la MISMA función (`comision_b2b_v5`) y los mismos argumentos. **Joystep no es un caso especial: es la sexta empresa del mismo módulo.**
>
> 🔴 **SOBRE QUÉ SE APLICA EL %, porque es fácil decirlo mal:** sobre la **VENTA** (`subtotal_con_descuento`). **La utilidad NO es la base: es el CRITERIO de entrada** — solo comisionan las facturas con `pct_utilidad > 20`, y **las notas de crédito RESTAN**. Está en la línea 53 de `20260703120000_comision_b2b_v5_vendedor_factura.sql`. Decir *"comisionan sobre utilidad"* es incorrecto y ya se dijo mal una vez.
>
> **Reglas duras que joystep hereda sin excepción:** las **retenciones NO comisionan** (`r.es_retencion = false`) y **`TCKCTA` (mostrador) queda fuera de la base de cobro**. La RPC **no conoce a joystep**: es la misma función para las seis, así que entrar a la matriz no puede mover a las otras cinco.
>
> ### 2. La tasa de joystep es 0,5% — y NO se escribió una sola fila
>
> `comision_b2b_v5` ya aplica `COALESCE(t.tasa_venta, 0.0050)` a todo vendedor **sin fila propia** en `comision_vendedor_tasa`. O sea que el 0,5% **ya era el default del cálculo**: entrando a la matriz, joystep lo hereda sin tocar la tabla. **`comision_vendedor_tasa` NO se tocó.**
>
> ⚠️ **La tasa es GLOBAL por vendedor, no por empresa** — por eso escribirla habría sido peligroso: la misma fila la usan todas las empresas donde esa persona trabaja. Así conviven Edwin al 0,5% y Reinaldo al 1%. **Cambiarle la tasa a alguien para "poner joystep en 0,5%" le movería la comisión en las otras empresas.**
>
> 🔴 **Joystep tiene DOS vendedores y ninguno de los dos es una persona que cobre hoy:** `DEFAULT` (el centinela "cliente sin dueño", sin fila de tasa → 0,5% por default, y es de donde sale TODO el dinero) y `DANIEL LEVY` (**tasa propia 1%, compartida con vistana**, con base **$0,00 en los tres meses medidos**). En pantalla, lo de `DEFAULT` se muestra en la fila **"Sin asignar"**, igual que en las otras cinco — no es una anomalía de joystep: `active_wear` de mayo-2026 tiene $1.259,04 y son 100% DEFAULT.
>
> **Medido contra producción (14-ago-2026):** julio **$56,33** · junio **$18,83** · mayo **$50,13**. El de julio **coincide exacto** con lo que midió la auditoría. La fórmula de Multifashion sobre los mismos datos habría dado $21,55 — **no es la de acá**.
>
> ### 3. 🔴 MULTIFASHION ES OTRO MÓDULO Y ESTÁ BIEN COMO ESTÁ — NO FUSIONAR
>
> Multifashion (`american_classic`) comisiona con **OTRA base**: `SUM(subtotal firmado) × 0.5%`. **No es `comision_b2b_v5` y no debe serlo.**
>
> **Que los dos digan "0,5%" es una COINCIDENCIA, no una relación.** Uno es 0,5% de la venta de las facturas que superan el 20% de utilidad; el otro es 0,5% del subtotal firmado, sin filtro de utilidad. **Sobre los mismos datos dan números distintos.** No compartir código entre los dos, no unificar las listas de empresas, no tocar un archivo de Multifashion para "arreglar" comisiones de Fashion Group. Este párrafo existe porque Daniel pidió que quedara escrito ANTES de que alguien lo intente.
>
> ### Por qué joystep estaba afuera, y qué lo cambió
>
> `EMPRESAS_COMISIONAN` (`src/lib/comisiones/empresas.ts`) restaba joystep **a propósito y documentado** (*"Joystep tiene CXC pero NO comisiona"*). Era un olvido con el mismo perfil que el de recibos y utilidad: **los insumos estaban COMPLETOS desde siempre** —`switch_factura_utilidad` y `switch_recibos` con datos, la RPC devolviendo cifras correctas— y **nadie los veía porque la empresa no se dibujaba**. Es el precedente exacto de este repo: cuando joystep se activó en recibos y utilidad aparecieron **$15.262,00 de cobros de julio invisibles** que llevaban meses sin contarse. **Lo que no se dibuja, no se cuenta.**
>
> ### 🔑 La lista se DERIVA, y había una CUARTA copia escrita a mano
>
> `EMPRESAS_COMISIONAN = B2B_EMPRESA_KEYS` — sin `.filter`, nunca escrita a mano. El módulo existe justamente para que la lista viva en un solo lugar, y aun así **`ComisionesView.tsx` tenía su propia línea** `B2B_EMPRESA_KEYS.filter((k) => k !== "joystep")` mientras las otras tres ya leían la constante. Alimentaba el banner **"Sincronizado"**: al entrar joystep a la matriz, las tablas lo habrían mostrado y el vigía de frescura habría seguido sin mirarlo. Ya no.
>
> ⚠️ El prop `empresas` de `ComisionesTarjetas.tsx` pasó a `readonly string[]`: la lista viene de un `as const` y esas tarjetas solo la RECORREN.
>
> ### La prueba de que las otras cinco no se movieron un centavo
>
> `node scripts/_verif-joystep-no-mueve-las-otras.mjs` (**solo lectura**) corre la MISMA aritmética que `ComisionesConsolidadoView` —el pivot por vendedor y el descuento restado de LA CELDA de su empresa— sobre datos REALES, dos veces: con la lista de 5 y con la de 6, y compara **celda por celda**. Medido: **93 celdas, 0 distintas**.
>
> | período | grupo antes → después | joystep aporta | Sin asignar |
> |---|---|---:|---|
> | 2026-07 | $11.394,57 → **$11.450,90** | $56,33 | $245,75 → $302,08 |
> | 2026-06 | $10.086,82 → **$10.105,65** | $18,83 | $1.197,44 → $1.216,27 |
> | 2026-05 | $14.340,89 → **$14.391,02** | $50,13 | $1.639,26 → $1.689,39 |
>
> El total del grupo sube **exactamente** lo de joystep, y **todo cae en "Sin asignar"**: ninguna persona que cobra cambió de número.
>
> **Los 3 anchos (+ los dos iPad acostados), en el navegador contra el build de producción y con datos de producción** (`BASE=… COOKIE_FILE=… node scripts/_medir-comisiones-tabla.mjs`, solo lectura, nunca toca "Actualizar ahora" ni "Excel"): **390 · 834 · 1024 · 1180 · 1440 → 0 px de arrastre de página, 0 px de arrastre interno, 0 px de recorte**, en los dos modos (Todas / Por empresa), y **0 tocables bajo 44 px y 0 textos bajo 12 px**. La 6ª columna **no ensanchó nada**: en celular y iPad la vista ya es de **tarjetas** (`ComisionesTarjetas.tsx`, la tabla va `hidden`), y ahí joystep entra como una fila más que crece **hacia abajo**.
>
> ### Candados
>
> `src/__tests__/lib/comisiones-joystep-entra.test.ts` (15). Son de **CONDUCTA**: llaman a los handlers REALES de `/api/ventas/comisiones/consolidado` y `/api/ventas/comisiones` con supabase mockeado y **cuentan qué RPC salió de verdad** — que la lista contenga "joystep" no prueba que el endpoint lo pida. El barrido de texto que queda **borra los comentarios primero**: este repo ya pagó cuatro veces el candado que se cumple con su propia explicación.
> - **Verificado por mutación, 6 de 6 cazadas:** volver a restar joystep en `empresas.ts` (5 tests) · devolver el filtro a mano en `ComisionesView.tsx` (1) · el punto decimal mal en la RPC, `0.0050 → 0.5` (1) · un caso especial por empresa dentro de la RPC (1) · quitarle el guard de retenciones (1) · sacar joystep del consolidado (2).
> - El candado viejo de `comisiones-consolidado-neto.test.ts` exigía un `.filter` en `empresas.ts` — **era el candado el que fijaba el bug**. Pasó a exigir lo que siempre quiso decir: que la lista se DERIVE de `B2B_EMPRESA_KEYS`, y suma `ComisionesView.tsx` a los archivos vigilados.


---

## 🔴 Comisiones — EL COBRO SE PAGA A QUIEN REGISTRÓ EL RECIBO, y DEFAULT y Daniel no se pagan (3-sep-2026)

> Daniel, textual: ***«el que vende a veces no es el que cobra. Edwin puede vender 50k a City Mall y Daniel o DEFAULT cobrar esa plata. Los 50k en comisiones en venta va a Edwin y los 50k en cobros irían a DEFAULT por ejemplo»***. Y sobre esa plata que cae en la oficina o en él: ***«se queda sin pagar, pero qué importa? Acuérdate que si yo cobro no le pago a nadie porque no me autopago»***.
>
> ### Tres vendedores, tres papeles — para que no se vuelva a confundir
>
> | En el panel de Switch | En la base | Qué comisión alimenta |
> |---|---|---|
> | **Vendedor** (de la factura) | `switch_facturas.vendedor_nombre` | **VENTA** — como desde la v5 (jul-2026). No cambió. |
> | **Vendedor Recibo** (quien registró el pago) | `switch_recibos.vendedor_registro` | **COBRO** — **el cambio** (`comision_b2b_v6`). |
> | **Vendedor de cartera** (dueño del cliente en el maestro) | `switch_recibos.vendedor_cartera` | **Ninguna.** Hasta la v5 pagaba el cobro; ya no se lee. |
>
> La ayuda oficial de Switch lo dice con las mismas palabras (`docs/switch-referencia.md`, «El vendedor del recibo NO es el vendedor de la venta»): *«El vendedor del recibo es quien procesó el pago, mientras que la venta pudo haber sido realizada por otro vendedor»*. Hasta hoy el sistema pagaba el cobro al **dueño de la cartera** porque `vendedor_registro` se guardaba desde el 3-jun-2026 pero nadie lo usaba: el comentario de la v5 decía «los recibos no exponen a qué facturas se aplican», que era cierto y no venía al caso — la pregunta nunca fue *qué factura pagó el recibo*, sino *quién lo cobró*, y eso sí estaba en la tabla.
>
> ### Qué cambia y qué no (`20260911120000_comision_b2b_v6_cobro_quien_registro.sql`, pendiente de aplicar)
>
> - `comision_b2b_v6`: **función NUEVA**, idéntica a la v5 salvo el CTE `cobros`, que agrupa por `NULLIF(TRIM(vendedor_registro), '')`. El CTE `ventas` es **byte a byte el mismo** (candado que compara los dos textos). La v5 **no se dropea**: es la vara de comparación. Las dos rutas llaman `leerComision` (`lib/comisiones/rpc.ts`), que pide la v6 y **cae a la v5 mientras la DDL no corra**, diciendo `regla_cobro: "cartera"` — el fallback confiesa.
> - `comision_b2b_detalle` v3, **en la misma DDL**: el modal lista los recibos que ESA persona registró. Resumen y detalle cambian de regla en la misma corrida, nunca uno solo.
> - **TRIM**: joystep registra a `"DANIEL LEVY "` con espacio final (40 recibos en 2026). Sin recorte saldría como otro vendedor y no cruzaría con `comision_vendedor_tasa`.
> - Retenciones, mostrador (`TCKCTA`) e intercompañía **siguen fuera**, en las dos funciones. `comision-cobro-sin-retenciones.test.ts` ya vigila la v6 en su lista explícita y en el barrido.
> - `vendedor_registro` **nunca viene vacío** en 2026 (0 de 1.615); si un día viniera, ese recibo no comisiona a nadie (no se le adivina dueño).
> - **La VENTA no cae a cartera en ningún documento de 2026**: 0 de 1.818 filas de utilidad quedan sin match en `switch_facturas`. El fallback `COALESCE(dv.vendedor_factura, f.vendedor)` de la v5 se conserva en la v6 pero no lo usa nadie.
>
> ### DEFAULT y Daniel: se calcula, se muestra, NO se paga
>
> `DEFAULT` es el usuario #1 de cada empresa en Switch — la oficina — y con la regla nueva junta cobro de verdad: **2.868,71 USD en ene–ago 2026** (119 recibos, 573.739,59 de base). Daniel, **2.333,15**. La decisión: la fila queda con su número (hay que poder cuadrar qué se cobró), pero **no entra al total**. La lista vive en **un solo lugar**, `VENDEDORES_SIN_PAGO` (`lib/comisiones/sin-pago.ts` = `DEFAULT · DANIEL LEVY`, comparación recortada y en mayúsculas); el servidor marca `se_paga` en las dos rutas —igual que `netearComisiones`— y las pantallas y el Excel solo leen la marca: fila gris con **«no se paga»**, pie **«Total a pagar»** que suma solo lo pagable, y en el Excel el rótulo va pegado al nombre para que sobreviva a cualquier filtro. La fila `DEFAULT` pasó de **«Sin asignar»** a **«Oficina (DEFAULT)»**: «sin asignar» era cierto cuando solo caían ventas de clientes sin dueño; ahora sí está asignado, a la oficina, y Daniel la llama por su nombre de Switch.
>
> ### La medición — con el SQL REAL, antes de aplicar
>
> `PGLITE_DIR=… node -r dotenv/config scripts/_medir-comision-cobro-v6.mjs` (solo lectura) baja recibos, utilidad, facturas, vendedores y tasas de 2026 de las 6 del grupo, los carga en un Postgres local (pglite) con las columnas reales y **corre los dos archivos `.sql` del repo sin editarlos**. Primero cuadra: la v5 local contra la RPC v5 de producción, **640 celdas, 0 distintas** — los datos son los de producción. La venta entre v5 y v6: **0 celdas movidas**.
>
> Comisión de **cobro**, ene–ago 2026, hoy (cartera) → nuevo (quien registró):
>
> | vendedor | hoy | nuevo | diferencia |
> |---|---:|---:|---:|
> | REINALDO ESPINOSA (+ su usuario «REYNALDO» en Active Wear) | 41.044,08 | 43.551,22 | **+2.507,14** |
> | DANIEL LEVY | 389,29 | 2.333,15 | +1.943,86 |
> | EDWIN | 7.126,38 | 4.485,88 | **−2.640,50** |
> | DEFAULT (oficina) | 3.131,50 | 2.868,71 | −262,79 |
> | Rodrigo | 252,19 | 0,00 | −252,19 |
> | AGUAS | 67,27 | 24,98 | −42,29 |
> | **GRUPO** | **52.012,43** | **53.266,01** | **+1.253,58** |
>
> Por empresa: Active Shoes +1.159,25 · Active Wear +579,81 · Fashion Shoes −75,64 · Fashion Wear −409,85 · Joystep +0,01 · Vistana 0,00 (todos al 0,5%: la plata cambia de mano, no de monto). El +1.253,58 del grupo es Reinaldo cobrando al **1%** recibos que antes se atribuían a la cartera de DEFAULT (0,5%). El centavo de joystep es el TRIM: «DANIEL LEVY » y «DANIEL LEVY» eran dos filas redondeadas por separado.
>
> **Lo que de verdad se paga** (sin DEFAULT ni Daniel): hoy **48.491,64** → nuevo **48.064,15** (**−427,49** para la empresa). Lo que se muestra pero no se paga: 3.520,79 → **5.201,86**.
>
> Recibos que comisionan: 727; **140 cambian de mano** (1.262.227,88 de base): Vistana 45 · Active Wear 38 · Active Shoes 23 · Fashion Wear 13 · Joystep 12 · Fashion Shoes 9. Rodrigo es dueño de cartera y nunca registra un recibo: pasa a 0.
>
> ### Candados
>
> `comision-cobro-quien-registro.test.ts` (21): el SQL sin comentarios (cobros por `vendedor_registro`, cero `vendedor_cartera` en la DDL, CTE ventas idéntico a v5, v5 intacta, los tres filtros), `leerComision` con supabase doblado (v6 primero, v5 solo si la función no existe y confesando `cartera`, un timeout NO cae), Boston y Multifashion nunca llegan a la RPC, y `se_paga` en las dos rutas. `comisiones-no-se-paga.test.tsx` (7) monta las DOS vistas reales y lee la celda, la marca, el pie y lo que recibe el Excel. Cuatro candados que fijaban «v5» o «Sin asignar» **cambiaron de dirección** con su nota (`comisiones-consolidado-neto` · `comisiones-descuentos-una-sola-resta` · `comisiones-joystep-entra` · `excel-exports-ventas`); ninguno se borró.
> - **Verificado por mutación, 17 de 17 cazadas** (`scripts/_mutar-candados-comision-cobro-v6.sh`): el cobro vuelve a cartera en la v6 · el detalle vuelve a cartera · se pierde el TRIM · el CTE ventas cambia · se cae el filtro de retenciones · la DDL dropea la v5 · `rpc.ts` vuelve a la v5 · el fallback no confiesa · **Boston entra** · Daniel sale de la lista · `sumarPagable` suma todo · la ruta pierde la marca · DEFAULT se esconde · el gran total suma lo que no se paga (matriz) · ídem «Por empresa» · ídem Excel · la oficina vuelve a «Sin asignar». CONTROL verde (113).


---

## 🔴 Comisiones — CLIENTES QUE NO COMISIONAN para un vendedor, y la pestaña Configuración (3-sep-2026)

> Daniel, textual: ***«crea configuración en comisiones para desactivar cálculos de clientes»***. Grano: ***«cliente vendedor»***. ¿Aplica a la venta también? ***«correcto, también venta»***. Sobre el nombre y el lugar: ***«lo de las exclusiones, no lo llames así y ponlo en Configuración»***, y después ***«¿por qué en card y no como tab en toda la pantalla normal?»***. Y de paso: ***«en comisiones me gusta que lo separes, pero cuando lo configures tú, pon a Reinaldo 1 y 1»***.
>
> ### Qué pidió, en una tabla
>
> | Empresa | Vendedor | Clientes que NO le comisionan |
> |---|---|---|
> | Active Shoes | REINALDO ESPINOSA | D-84 Kheriddine · D-103 Metro Shoes · D-145 Super Centro La Competencia · D-104 Millenium Sports · D-115 Novedades El Dollar |
> | Active Wear | REINALDO ESPINOSA **y REYNALDO ESPINOSA** | D-156 Wolf Mall Center · D-49 El Punto Poderoso · D-98 Lutylui · D-42 De City Moda Del Norte · D-104 Millenium Sports · D-50 El Remate |
>
> Los 11 códigos se verificaron contra `switch_clientes` de cada empresa antes de cargarlos. En Active Wear Reinaldo tiene **dos usuarios de Switch** (medido 2026: 20+4 facturas, 25+28 recibos con cada grafía); **no hay tabla de alias** — la exclusión se carga una vez por grafía, así que son **17 filas para 11 pares**.
>
> ### Cómo se resta (`20260912120000_comision_exclusion_v7.sql`, pendiente de aplicar)
>
> - Tabla `comision_exclusion`: `empresa_key · cliente_codigo · vendedor` (los dos últimos guardados ya en `UPPER(TRIM())`, con CHECK), `activa`, quién y cuándo la creó y la quitó. **Soft delete firmado y nunca DELETE** (el GRANT no lo da; hay barrido sobre `src/` y sobre las migraciones). La unicidad es **solo entre activas**: excluir, quitar y volver a excluir son tres filas, una activa. Sin columna `motivo`: Daniel no la pidió. RLS solo `service_role`.
> - `comision_b2b_v7`: **función NUEVA**, la v6 byte a byte (candado que compara los dos cuerpos sin las líneas de exclusión) más un `LEFT JOIN comision_exclusion ce … AND ce.activa = true` + `WHERE ce.id IS NULL` en el CTE `ventas` **y** en el CTE `cobros`. En la venta el código del cliente no está en `switch_factura_utilidad`: se resuelve por el puente de siempre `switch_facturas.cliente_switch_id → switch_clientes.codigo` (0 documentos de 2026 sin puente). El detalle (`comision_b2b_detalle` v4, misma DDL) excluye lo mismo, para que el modal cierre al centavo con la tabla.
> - `leerComision` pide v7 → cae a v6 → cae a v5, y la respuesta dice `version`, `regla_cobro` y `exclusiones_aplicadas` — el fallback confiesa.
> - La misma DDL deja escrito **Reinaldo 1 % venta / 1 % cobro** (las dos grafías). Medido antes de escribirlo: **ya estaba en 1 y 1 en producción desde el 26-ago** — el `UPDATE` es idempotente y hoy no toca ninguna fila.
>
> ### La medición — con el SQL REAL, antes de aplicar
>
> `PGLITE_DIR=… node -r dotenv/config scripts/_medir-comision-exclusiones-v7.mjs` (solo lectura): baja recibos, utilidad, facturas (con `cliente_switch_id`), clientes de Switch, vendedores y tasas de 2026, los carga en pglite y corre los tres `.sql` del repo sin editarlos. Cuadre v5 pglite vs v5 producción: **695 celdas, 0 distintas**.
>
> Comisión total ene–sep 2026, v6 → v7:
>
> | | v6 | v7 | diferencia |
> |---|---:|---:|---:|
> | Active Shoes · REINALDO ESPINOSA | 5.504,65 | 5.056,98 | **−447,67** (venta −150,96 · cobro −296,71) |
> | Active Wear · REINALDO ESPINOSA | 465,91 | 345,73 | **−120,18** (solo cobro) |
> | Active Wear · REYNALDO ESPINOSA | 333,34 | 302,33 | **−31,01** (solo cobro) |
> | **GRUPO** | **90.789,79** | **90.190,93** | **−598,86** |
>
> **Nadie más se movió** (las otras 4 empresas y los demás vendedores: 0,00 en todas las celdas) y **nadie sube**. Lo que quedó fuera: en Active Shoes 4 documentos de venta (D-84 y D-145, 15.096 de base) y 9 recibos (29.671,20); en Active Wear 8 recibos (15.118,21). En Active Wear la venta no se movió porque **todas las facturas a esos clientes las hizo DEFAULT**, que sigue comisionando — es exactamente la regla «otro vendedor con el mismo cliente sí». Un recibo de D-49 registrado por DEFAULT en Active Wear sigue comisionando por la misma razón.
>
> Reinaldo al 1 % de venta (como está): 29.538,29 en ene–sep; al 0,5 % sería 14.769,15. Efecto del `UPDATE` de la migración sobre 2026: **0,00**.
>
> ### La pantalla: Comisiones › Configuración
>
> Era el modal «Configurar» de «Por empresa», con una sola tasa. Ahora es el **tercer chip** del módulo `/comisiones` (solo admin; la pestaña Comisiones de Ventas no lo lleva — *«es el módulo Comisiones aparte, no la pestaña de Ventas»*), a pantalla completa, con dos tarjetas con borde: **«Tasas por vendedor»** (Venta y Cobro por separado; DEFAULT y Daniel en gris con «no se paga» y sin cajas) y **«Clientes que no comisionan»** (Empresa · Cliente con nombre y código · Vendedor · Desde · ×; «+ Agregar» abre una fila inline Empresa → Cliente con `ClienteSwitchPicker`, el único selector permitido → Vendedor → Guardar; quitar pide confirmación con `ConfirmDeleteModal`). El vendedor se elige de los que **de verdad aparecen** en facturas y recibos del año de esa empresa (más el maestro y las tasas), así que «REYNALDO ESPINOSA» sale aunque el maestro no lo conozca. En las tablas de comisiones el vendedor lleva **«N clientes sin comisión»** con los nombres en el tooltip — informativo: quien resta es la RPC, y si la tabla no existe la marca no sale y la tabla sí (falla abierto). El botón «Configurar» de Por empresa lleva a la pestaña. Nunca se escribe «exclusión» en pantalla.
>
> ### Candados
>
> `comision-exclusion-v7.test.ts` (33): el SQL sin comentarios (tabla, unicidad parcial, RLS, GRANT sin DELETE, las 17 filas, Reinaldo 1 y 1, v7 = v6 sin las líneas de exclusión, JOIN en ventas y cobros y en el detalle), **la conducta con el SQL corriendo en pglite** (activa resta en venta y cobro; DEFAULT con el mismo cliente sigue; inactiva no resta; se puede volver a excluir; el detalle cierra; atrapa el nombre con espacio o en minúsculas) — ese bloque se omite si pglite no está instalado —, `leerComision` v7 → v6 → v5 confesando, validación fail-closed, la marca normalizando el nombre, las rutas (403 a todo rol menos admin, 401 sin cookie, POST valida, DELETE = UPDATE firmado y 404 al repetir) y el barrido anti-DELETE. `comisiones-configuracion-pantalla.test.tsx` (10): el chip solo admin y solo en `/comisiones`, la pestaña no dice «exclusión», Reinaldo 1.00/1.00, Daniel sin cajas, la lista sin Motivo, quitar con confirmación y sin DELETE hasta confirmar, «+ Agregar» con el selector compartido. Cuatro candados cambiaron de dirección con su nota (`comision-cobro-quien-registro` · `comisiones-consolidado-neto` · `comision-cobro-sin-retenciones` · `ventas-poda-textos`).
> - **Verificado por mutación, 29 de 29 cazadas** (`scripts/_mutar-candados-comision-exclusiones-v7.sh`): inactiva sigue restando · la venta deja de excluir · el cobro deja de excluir · el cliente queda excluido para todos · el detalle no excluye · v7 deja de ser v6 · la DDL dropea la v6 · unicidad total · GRANT con DELETE · falta una de las 17 · Reinaldo no queda en 1 y 1 · vuelve `motivo` · rpc.ts vuelve a v6 · el fallback miente · quitar hace DELETE · la ruta se abre a secretaria · el directorio a contabilidad · pasa TCKCTA · pasa Boston · se pierde la normalización · se pierde la marca · el chip lo ve cualquiera · el chip en Ventas · vuelve «exclusión» · Daniel con cajas · vuelve Motivo · quitar sin confirmar · voseo · selector propio. CONTROL verde.

---

## 🔴 Comisiones — UNA PERSONA, UNA FILA, UNA TASA; y las exclusiones distinguen VENTA de COBRO (3-sep-2026, noche)

> Daniel revisó la pestaña Configuración recién estrenada (la v7 ya estaba aplicada en producción: tabla, 17 filas y RPC respondiendo) y pidió cuatro cosas, textual: ***«¿por qué hay 4 Reinaldo?»*** · ***«llámalo Reynaldo y no Reinaldo»*** · sobre Daniel Levy en la lista de tasas, ***«quítalo»*** · ***«poder quitar comisiones en ventas o comisiones sin que tengan que ser de los dos»***, ***«las 11 que ya cargamos quedan con las dos marcadas»***, ***«arranca con las dos marcadas pero yo deselecciono»*** · y sobre el botón «Configurar» de Por empresa: ***«configuración en dos lados»***.
>
> ### Los 4 Reinaldo — medido contra producción
>
> `comision_vendedor_tasa` tenía **cuatro filas para la misma persona**, porque Switch manda el nombre distinto según la empresa y con errores de tipeo (medido el 3-sep sobre `switch_facturas` y `switch_recibos` de las 6 del grupo, todas las fechas):
>
> | grafía en Switch | dónde aparece | tasa venta / cobro |
> |---|---|---:|
> | `REINALDO ESPINOSA` | Fashion Shoes, Fashion Wear, Active Shoes, Active Wear (4 facturas 2026) | 1 % / 1 % |
> | `REYNALDO ESPINOSA` | Active Wear (156 facturas, 154 recibos, 2024→) | 1 % / 1 % |
> | `REINDALDO ESPINOSA` | solo en la tabla de tasas | 1 % / **0 %** ← error |
> | `REINDALDO ESPINOSA ` (espacio final) | Active Wear, **solo 2023-2024** (93 facturas, 41 recibos) | 1 % / 1 % |
>
> Y `AGUAS` / `REY STOUTE AGUAS` (Vistana) son la misma persona. La fila con cobro 0 % era un error, pero **no le estaba cobrando 0 % a nadie en 2026**: la RPC recorta el nombre (`TRIM`) y la grafía con espacio solo tiene recibos de 2023 (23, $102.729,96) y 2024 (18, $32.778,77). Esos sí pagaban 0 %: con la v8 pasan a 1 % — **+1.017,31 en 2023 y +327,79 en 2024**, que solo se ven si alguien abre esos años.
>
> ### Cómo queda (`20260913120000_comision_vendedor_alias_v8.sql`, pendiente de aplicar)
>
> - **Tabla `comision_vendedor_alias`** (`nombre_switch → vendedor_canonico`, las dos en `UPPER(TRIM())` por CHECK, RLS `service_role`): REINALDO · REYNALDO · REINDALDO → **`REYNALDO ESPINOSA`** (con Y); AGUAS · REY STOUTE AGUAS → **`REY STOUTE AGUAS`**. La grafía con espacio cae en la misma fila porque la llave ya está recortada. Las filas identidad están a propósito: la tabla dice de un vistazo qué nombres son una sola persona.
> - **Función `comision_vendedor_canonico(text)`**: con alias devuelve la persona; sin alias devuelve el nombre **solo recortado, no en mayúsculas** (así «Rodrigo» sigue cruzando con su fila de tasa y sus descuentos). Es el ÚNICO lugar donde se aplica el alias; todo lo demás la llama.
> - **`comision_b2b_v8`**: función NUEVA (la v7 no se toca) = la v7 con el alias en `doc_vendedor`, `ventas`, `cobros` y `universo` — candado que deshace el alias a mano y exige que lo que queda sea la v7 byte a byte. **`comision_b2b_detalle` v5** hace lo mismo y canonicaliza `p_vendedor` al entrar (una grafía vieja devuelve lo mismo que el canónico). `leerComision` pide v8 → v7 → v6 → v5 y la respuesta dice `alias_aplicado`.
> - **Tasas**: la migración deja UNA fila `REYNALDO ESPINOSA` en **1 % / 1 %** y borra las grafías (`DELETE` sobre `comision_vendedor_tasa`: es configuración, no historial de plata — la decisión vigente es la fila canónica). Trigger `BEFORE INSERT OR UPDATE` que canonicaliza lo que entre. Los descuentos fijos de Reinaldo (Fashion Shoes, $1.400 + $173,08) se renombran a REYNALDO — van por nombre y son plata.
> - **Exclusiones**: dos columnas `excluye_venta` / `excluye_cobro` (`DEFAULT true`, CHECK «al menos una»); las 17 filas quedan con las dos marcadas. Las grafías se canonicalizan: las 5 de Active Shoes se renombran, y en Active Wear las 6 con grafía REINALDO quedan repetidas frente a las 6 de REYNALDO → **se apagan con soft delete firmado `migracion-alias-v8`** (nunca DELETE). Quedan **11 activas = los 11 pares** de Daniel. Trigger que canonicaliza lo que entre. La v8 mira `excluye_venta` en el JOIN de `ventas` y `excluye_cobro` en el de `cobros`.
> - **Origen de las tasas y vendedores elegibles** (`config/route.ts`, `exclusiones/route.ts`) se juntan por persona del lado de Node con `aplicarAlias`, el espejo TS de la función SQL, leyendo la tabla de alias **fallando abierto** (sin DDL, cada nombre queda como viene). `PUT` de tasas escribe el canónico.
>
> ### La medición — con el SQL REAL, antes de aplicar
>
> `PGLITE_DIR=… node -r dotenv/config scripts/_medir-comision-alias-v8.mjs` (solo lectura): baja los datos de 2026 de las 6 (y los recibos 2023-2025 de Active Wear, donde vive la grafía con espacio), corre v5+v6+v7 en pglite, calcula la v7, **después** corre la v8 y calcula la v8. Cuadre v7 pglite vs v7 producción: **680 celdas, 0 distintas**.
>
> v7 → v8, ene–sep 2026, **por persona** (la v7 agrupada post-hoc con el mismo alias): **NINGUNA celda cambia** — 6 empresas, 14 personas, venta, cobro y total idénticos; grupo 90.190,93 → 90.190,93. Lo que cambia es la **forma**: 136 filas de vendedor en 54 (empresa, mes) → 123; en Active Wear `REYNALDO` + `REINALDO` → una fila, y en Vistana `AGUAS` + `REY STOUTE AGUAS` → una fila. Tasas: 9 filas → 5. Exclusiones: 17 activas → 11 (17 filas en total, nada se borró). La ÚNICA celda que se mueve está fuera de 2026: Active Wear **2023 +1.017,31** y **2024 +327,79** (la fila de cobro 0 % corregida).
>
> ⚠️ **Dos consecuencias visibles para decidir**: (1) la matriz «Todas las empresas» escondía a `AGUAS` por nombre desde el 3-ago (*«quita el vendedor aguas, no lo quiero ver»*); con el alias ya no existe ninguna fila llamada AGUAS, así que **Rey Stoute Aguas aparece en la matriz con todo lo suyo** ($49,83 en 2026) — el candado `VENDEDORES_OCULTOS` se dejó como estaba y sigue escondiendo a AGUAS si la RPC cae a la v7. (2) El nombre capitalizado («Reynaldo Espinosa») está en la pestaña Configuración, que es lo que Daniel revisó; las tablas de comisiones y el Excel siguen mostrando el canónico en mayúsculas (`REYNALDO ESPINOSA`, con Y).
>
> **Decidido el 3-sep-2026.** Daniel: *«esconder rey stoute. si capitiliza reynaldo.»* y, sobre la primera versión del cambio (que solo escondía la fila): *«te dije que eliminaras Rey Stoute Aguas.»* (1) **Retirado**, no escondido: `VENDEDORES_OCULTOS` salió de la vista y vive como `VENDEDORES_RETIRADOS` en `src/lib/comisiones/retirados.ts` (un solo lugar; `REY STOUTE AGUAS` + la grafía `AGUAS`; `estaRetirado()` compara por el canónico, pasando por `aplicarAlias`). Lo leen la matriz, Por empresa, las tarjetas, el modal de detalle, los tres Excel y Configuración (tabla de tasas y desplegable); nada de él en tablas ni en totales; el servidor contesta 400 «Ese vendedor ya no está en Comisiones.» a una tasa o una exclusión a su nombre; su fila de tasa se desactiva con `20260916120000_retirar_rey_stoute_aguas.sql` (`activo = false`, nunca DELETE); el alias se queda; sus 4 facturas siguen en Switch. Medido con la RPC real: 2026 = 6,89 + 5,66 + 11,62 + 4,58 + 3,49 + 4,30 + 8,34 + 3,55 + 1,40 = **49,83**, todo Vistana; total pagable 82.109,56 → 82.059,73. (2) `nombreVendedorEnPantalla` en las dos tablas, las tarjetas, el detalle (título y encabezado impreso) y el Excel; la clave sigue en mayúsculas y 0 números cambian. Candado `comisiones-retirados-y-mayusculas.test.tsx`; 32 mutaciones, 32 cazadas.
>
> ### La pantalla
>
> «Tasas por vendedor»: una fila por persona, nombre capitalizado (`nombreVendedorEnPantalla`), **sin** la nota «N nombres en Switch» (Daniel la quitó), y **sin Daniel Levy** (sigue en `VENDEDORES_SIN_PAGO` y en la tabla de comisiones, gris; solo se va de las tasas). «Clientes que no comisionan»: **agrupado por empresa** (encabezado + contador) y debajo su tabla Cliente · Vendedor · **Venta ☑ · Cobro ☑** · Desde · ×. Las casillas de una fila se cambian al momento (`PATCH ?id=`); dejar las dos apagadas no manda nada y avisa («Marca al menos una: Venta o Cobro. Si no quieres ninguna, quita la fila»). «+ Agregar» arranca con las dos marcadas; con las dos apagadas Guardar se apaga con el mismo aviso; las 4 combinaciones viajan al POST tal cual (con las dos marcadas no viajan: es el default de la tabla, y así el alta sigue funcionando mientras la DDL no corra). El botón **«Configurar» de Por empresa se quitó**: el chip es la única entrada. El tooltip de «N clientes sin comisión» dice «(solo venta)» / «(solo cobro)» cuando aplica.
>
> ### Candados
>
> `comision-alias-v8.test.ts` (37): el SQL (alias con Y, función, colapso de tasas a 1/1, descuentos renombrados, casillas con default true y CHECK, soft delete de las repetidas, v8 = v7 sin alias ni casillas, JOIN con cada casilla, universo por alias, detalle con paridad, sin `$` suelto), **la conducta en pglite** (9 tasas → 5; 17 exclusiones → 11 activas / 6 apagadas firmadas; tres grafías + minúscula + espacio caen en UNA fila; las 4 combinaciones; el trigger; el detalle cierra y acepta la grafía vieja), `leerComision` v8 → v7 confesando `alias_aplicado`, la parte pura, las rutas (config sin Daniel y con origen por persona, PUT canónico, POST con las 4 combinaciones, PATCH solo admin y 400 con las dos apagadas) y los barridos. `comisiones-configuracion-pantalla.test.tsx` (12) reescrito para el mockup: Reynaldo con Y capitalizado una sola vez, sin nota, Daniel ausente, agrupado por empresa, casillas leídas y cambiadas, las 4 combinaciones en el alta, y **Por empresa sin botón Configurar**. Seis candados cambiaron de dirección con su nota (`comision-exclusion-v7` · `comision-cobro-quien-registro` · `comisiones-consolidado-neto` · `comision-cobro-sin-retenciones` · `comisiones-contabilidad` · la pantalla).
> - **Verificado por mutación, 38 de 38 cazadas** (`scripts/_mutar-candados-comision-alias-v8.sh`): el canónico vuelve a REINALDO con I · REINDALDO deja de ser Reynaldo · AGUAS deja de ser Rey Stoute Aguas · la función pone a todos en mayúsculas · Reynaldo en 1 / 0,5 · las 4 filas de tasa se quedan · las repetidas se borran con DELETE · las activas no se renombran · `excluye_venta` nace apagada · se pierde el CHECK · la v8 ignora la casilla de Venta · ídem Cobro · el cobro deja de pasar por el alias · la venta ídem · se cae el filtro de retenciones · la DDL pisa la v7 · el detalle no canonicaliza · el detalle ignora la casilla · el trigger deja de canonicalizar · rpc.ts vuelve a v7 · el fallback miente · `aplicarAlias` no aplica · la pantalla vuelve a mayúsculas · las dos apagadas pasan (alta) · ídem (PATCH) · las casillas no viajan · Daniel Levy vuelve a la lista · el origen no pasa por el alias · el PUT escribe la grafía · los elegibles no pasan por el alias · el PATCH se abre a todos · vuelve el botón Configurar · la lista deja de agruparse · el alta arranca con Cobro apagado · una casilla puede dejar las dos apagadas · Daniel vuelve a dibujarse · vuelve la nota «N nombres» · voseo. CONTROL verde (153).

---

## 🔴 Comisiones — EL REDISEÑO: FECHAS EN EL DESCUENTO, EL MES CERRADO, D-108 POR CÓDIGO Y MULTIFASHION CERRADO (6-sep-2026)

> El mapeo del módulo (`docs/mapas/comisiones.md`, medido el 5-sep contra producción) encontró siete cosas que mienten o están rotas. Daniel las revisó y decidió. Esto es lo que quedó, con las mediciones.

### 1 · 🩸 UN DESCUENTO SIN FECHAS SE RESTA HACIA ATRÁS, PARA SIEMPRE

`comision_descuentos_fijos` tenía OCHO columnas y **ninguna de fecha**: `id · vendedor_nombre · empresa_key · concepto · monto · activo · created_at · updated_at`. Sin fecha, la lectura decidía así:

```ts
const activo = excById.has(id) ? excById.get(id)! : true;   // sin excepción → se aplica
```

Las dos únicas filas vivas son de **REYNALDO ESPINOSA en Fashion Shoes**, creadas el **8-jul-2026**:

| concepto | monto |
|---|---:|
| Descuento | $1.400,00 |
| Descuento de adelanto | $173,08 |
| **por mes** | **$1.573,08** |

Se estaban restando también en **enero, febrero, marzo, abril, mayo y junio** — seis meses **anteriores al día en que la fila se creó**. Y para que un mes no lo llevara había que entrar al detalle de ese vendedor, en esa empresa, en ese mes, y apagarlo a mano: **24 apagados al año**, y olvidarse cuesta $1.573,08.

**Daniel, textual:** *«no sé [qué era] pero hay que descontarlo así mensual»*. Y al ver el cuadro del antes/después de este mismo post-mortem, corrigiendo la primera versión del cambio: **«pero el descuento es indefinido. No hay hasta. Ponlo desde enero que se le descuenta esos 1500 y pico.»**

🔴 **O sea: `desde = 2026-01-01`, `hasta` en NULL — y NINGÚN número se mueve.**

| mes | a pagar ANTES | a pagar DESPUÉS | ¿cambia? |
|---|---:|---:|:--:|
| ene | 4.595,35 | 4.595,35 | **NO** |
| feb | 9.795,54 | 9.795,54 | **NO** |
| mar | 10.468,78 | 10.468,78 | **NO** |
| abr | 6.949,62 | 6.949,62 | **NO** |
| may | 12.593,51 | 12.593,51 | **NO** |
| jun | 8.703,87 | 8.703,87 | **NO** |
| jul | 10.201,84 | 10.201,84 | **NO** |
| ago | 5.978,55 | 5.978,55 | **NO** |
| sep | −1.471,31 | −1.471,31 | **NO** |
| **2026** | **67.815,75** | **67.815,75** | **NO** |

Y por PERSONA, que es el grano que Daniel mira — las **27 celdas** (3 personas × 9 meses) idénticas:

| mes | Edwin | Reynaldo Espinosa | Rodrigo |
|---|---:|---:|---:|
| ene | 1.132,36 | 3.462,99 | 0,00 |
| feb | 1.970,43 | 7.825,11 | 0,00 |
| mar | 1.095,27 | 9.373,51 | 0,00 |
| abr | 1.180,77 | 5.768,85 | 0,00 |
| may | 1.771,29 | 10.822,22 | 0,00 |
| jun | 316,62 | 8.387,25 | 0,00 |
| jul | 876,24 | 9.325,60 | 0,00 |
| ago | 652,42 | 5.091,64 | 234,49 |
| sep | 41,77 | −1.513,08 | 0,00 |

Medición: `scripts/_medir-descuento-vigencia.mjs`.

🔑 **ENTONCES ¿PARA QUÉ SIRVE EL CAMBIO? Para el PRÓXIMO descuento.** El defecto nunca fue el monto de Reynaldo —ahí sí correspondía desde enero, y solo Daniel podía saberlo—: fue que **la tabla no tenía forma de decir desde cuándo**. El descuento que se cargue en octubre también se iba a restar en marzo, y ahí sí sin querer, sin que nadie lo notara y sin más remedio que 24 apagados manuales al año.

**Lo que se hizo.** La tabla gana `desde` y `hasta`, la regla vive en un módulo puro (`src/lib/comisiones/vigencia.ts`) y se aplica en `leerDescuentosEfectivos` **antes** de buscar la excepción del mes. `hasta` **corta INCLUSIVE** (el mismo criterio del «Hasta…» de Recordatorios: no puede haber dos formas de leer una fecha final en el mismo sistema). Sin `desde`, la fila se comporta **exactamente como antes** — así una migración que no corrió no apaga plata en silencio. El grano es el **MES**, no el día.

🔴 **Y el «hasta» es OPCIONAL: dejarlo vacío es lo NORMAL.** Daniel: *«el descuento es indefinido. No hay hasta.»* Por eso el campo dice **«(opcional)»** en su rótulo, la columna de la tabla dice **«Sin fin»** —no «—», que se lee como un dato que falta— y guardar sin él **no pide nada ni avisa nada**: lo único que se exige es vendedor, concepto y monto.

Migración `20261007120000` (**sin aplicar**), que pone `desde = 2026-01-01` a las 2 filas por su llave `(vendedor, empresa, concepto)` y no por uuid, y **no les escribe `hasta`**.

### 2 · 🩸 LA PANTALLA ABRÍA DICIENDO QUE LE DEBES PLATA A TU VENDEDOR

Comisiones abría en el **mes en curso** (`now.getMonth() + 1`). El 5-sep-2026, con 5 días de septiembre: bruto de las 6 empresas **$101,77**, descuento entero **−$1.573,08**, y lo primero en pantalla era

| vendedor | total |
|---|---:|
| Reynaldo Espinosa | **−$1.513,08** |
| Edwin | $41,77 |
| **Total a pagar** | **−$1.471,31** |

El código incluso tenía la clase para pintarlo en rojo. **Daniel eligió «a»**: abre en el **último mes cerrado**, y el mes en curso queda a un toque.

🩸 **Y de paso: el mes lo decidía el RELOJ DEL NAVEGADOR**, tanto en el shell como en el selector de período (que además decide qué meses quedan apagados). Panamá es **UTC−5 fijo** y es invariante de la casa; en un componente `"use client"` que también renderiza en el servidor (UTC), el primer y el último día del mes pueden pintar un mes distinto del que el navegador elige después. Los dos pasaron a `hoyPanama` + el módulo puro `src/lib/comisiones/mes-inicial.ts` (enero abre en diciembre del año anterior). **Ningún cálculo cambia.**

### 3 · 🩸 LA PALANCA QUE MÁS PLATA MUEVE ERA LA ÚNICA QUE NO SE PODÍA VER

`comision_descuentos_fijos` **no tenía POST, ni PUT, ni DELETE en ninguna parte de la aplicación**. Las 2 filas se escribieron directo en la base y solo asomaban dentro del modal de detalle de un vendedor. Son **$14.157,72 en 2026** — más que toda la comisión de Edwin en el año.

**Daniel: *«sí, minimalista»*.** Tercera tarjeta **«Descuentos»** en Comisiones › Configuración, con el mismo molde que las otras dos: vendedor · empresa · concepto · monto · desde · hasta, **y nada más** (sin totales al pie, sin explicaciones alrededor, sin chips). En pantalla se dice **«Descuentos»**, nunca «descuento fijo». Solo admin. **Soft delete (`activo = false`), NUNCA DELETE.**

⚠️ El índice único de la tabla es `(vendedor_nombre, empresa_key, concepto)` y **no es parcial por `activo`**: una fila quitada bloquearía volver a crear el mismo concepto. Por eso el alta **revive** la quitada en vez de chocar — el historial es la misma fila y la pantalla no queda en un callejón que solo se abre desde la base.

🩸 El archivo de la pestaña se partió en cuatro (`src/components/ventas/comisiones-config/`): con la tercera tarjeta adentro pasaba las 800 líneas de la casa.

### 4 · 🩸 UN INTERRUPTOR QUE NO APAGABA NADA

En «Tasas por vendedor», cada fila tenía un interruptor **«Activo»**. En el SQL que reparte la plata (`comision_b2b_v8`):

- la CTE `universo` une `comision_vendedor_tasa` **con** `t.activo = true`… pero eso solo arma la lista de vendedores **que no vendieron ni cobraron nada**;
- cualquiera con una venta o un cobro entra igual por el `UNION`;
- y su tasa se aplica desde un `LEFT JOIN comision_vendedor_tasa` **sin filtrar por `activo`**.

**Prueba medida:** `REY STOUTE AGUAS` estaba en `activo = false` desde el 4-sep-2026 y la RPC lo **seguía** devolviendo con comisión en los 9 meses de 2026 (**$49,83**). Solo desaparecía de la pantalla porque el navegador lo filtra por estar en la lista de retirados — el interruptor no tuvo nada que ver.

**Daniel: *«quitarlo»*.** Sale de la pantalla y el GET/PUT de `/api/ventas/comisiones/config` dejan de leerlo y de escribirlo. 🔴 **La columna NO se dropea** (patrón de la casa). Para sacar a alguien queda **una sola forma**, y ésa sí funciona en el servidor: `src/lib/comisiones/retirados.ts`.

### 5 · 🔴 LA IDENTIDAD DEL CLIENTE ES EL CÓDIGO — TAMBIÉN DENTRO DEL SQL

`comision_b2b_v8` llevaba adentro, en las dos CTE que reparten la plata:

```sql
AND f.cliente        NOT ILIKE '%multi fashion holding%'
AND r.cliente_nombre NOT ILIKE '%multi fashion holding%'
```

Ese cliente es **D-108, «Multi Fashion Holding»** (la intercompañía), y en 2026 tiene **203 facturas** (fashion_wear 97 · vistana 52 · fashion_shoes 36 · joystep 7 · active_wear 6 · active_shoes 5) y **21 recibos**. Atado a un TEXTO que Switch puede cambiar con una letra, y era **la única exclusión de cliente que no se veía en ninguna pantalla**.

**Daniel: *«debe de ser por código, ¿no?»*** → sí.

🔴 **Por qué un COMODÍN y no una fila por vendedor.** `comision_exclusion` es por (empresa, cliente, **vendedor**). A D-108 le venden o le cobran hoy **cinco** nombres —DEFAULT · REYNALDO ESPINOSA · EDWIN · DANIEL LEVY · COLABORADOR—, o sea 30 filas para cubrir las 6 empresas. Pero enumerar **no cierra el agujero**: el día que un vendedor nuevo le facture, esa factura vuelve a pagar comisión **en silencio**, que es exactamente lo que este cambio vino a impedir. Por eso el vendedor `*` significa «todos los de esa empresa». Se eligió `*` y no una palabra («TODOS» podría chocar algún día con el nombre real de una persona en Switch); en pantalla se dice **«Todos los vendedores»**, nunca el `*`.

🔴 **El comodín no multiplica filas.** El JOIN sigue siendo `LEFT` + `ce.id IS NULL`: un documento que cruce con DOS filas de exclusión (la del vendedor y el comodín) produce dos renglones unidos y **los dos se descartan**. Lo que se cuenta es lo que NO cruza, y eso cruza cero o una vez.

**`comision_b2b_v9` es la v8 byte a byte** salvo (1) las dos líneas del ILIKE que se van, (2) los cuatro JOIN de exclusión que aceptan el comodín, (3) la respuesta que dice `'exclusiones', 'cliente_vendedor_o_todos'`. Candado que compara los cuerpos, mismo patrón que `comision-alias-v8`.

**Medido con la RPC real contra producción, ene–sep 2026, las 6 empresas, por persona y por mes:**

| corrida | pares (vendedor, mes) | bruto 2026 |
|---|---:|---:|
| A) `comision_b2b_v8` real | 56 | $90.107,99 |
| B) v9 simulada (código + comodín) | 56 | **$90.107,99** |
| C) CONTROL, sin las filas de D-108 | 56 | $90.860,74 (16 pares cambian) |

**A == B al centavo.** El control prueba que la exclusión sí hace el trabajo. Medición: `scripts/_medir-comision-v9-d108.mjs`. Y la conducta está probada con el SQL de verdad corriendo en pglite, incluido el **control al revés**: si Switch le cambia el nombre a «Multi-Fashion Holding S.A.», la **v8 le paga comisión** ($11.000 de base a Edwin, $20.000 a una vendedora nueva) y la **v9 sigue firme** porque mira el código. Migración `20261008120000` (**sin aplicar**).

### 6 · El mes negativo se queda como está

Reynaldo tiene **−$641,55** en Active Wear en agosto: notas de crédito que superaron la venta del mes. Se muestra en rojo y ya. **Daniel: *«c»*** — no se agrega explicación y no se cambia el cálculo.

### 7 · 🔴 UNA PESTAÑA «MULTIFASHION» EN COMISIONES — ESPEJO, NO FUSIÓN

**Daniel, textual:** *«quiero que la pestaña de vendedoras de Multifashion pase aquí también, ya que aquí podemos ver todas las comisiones. Y allá dejarlo tal cual como está. No hay diferencia, solo son un espejo. Así las secretarias no podrán entrar al módulo Multifashion.»*

🔴 **`CLAUDE.md` dice «Multifashion es OTRO módulo de comisiones y está bien como está — NO fusionar», y sigue vigente.** Multifashion comisiona con **otra base** (`SUM(subtotal firmado) × 0,5 %`, sin filtro de utilidad) que el grupo (0,5 % sobre la venta de las facturas con `pct_utilidad > 20`); que las dos digan «0,5 %» es coincidencia. La pestaña **importa la MISMA vista** (`VendedorasSubtab`), pide la MISMA RPC y muestra los MISMOS números. No se unifican cálculos, no se mezclan totales, no se suma una cosa con la otra. Vive SOLO en el módulo `/comisiones` (Ventas ya tiene su propia pestaña Multifashion) y trae sus propios chips de período. **Multifashion no se tocó.**

### 7b · 🩸 `/multifashion` NO COMPROBABA NINGÚN ROL

Auditoría medida contra el código el 6-sep-2026:

- **`src/app/multifashion/page.tsx` no tenía guard.** `/ventas` manda a casa a quien no es admin en dos líneas (`page.tsx:23-24`); Multifashion no tenía ninguna, y el middleware solo valida que la sesión **exista**. Resultado: **cualquiera con sesión** —bodega, un vendedor, contabilidad— abría esa dirección y el resumen de la tienda le llegaba **ya escrito en el HTML**, antes de que el cliente pudiera rebotarlo.
- **10 de las 11 rutas** de `/api/multifashion/*` dejaban entrar a `secretaria` (8 con `["admin","secretaria","gerente_acs"]`, 2 con esos más `contabilidad`), y 4 usaban `rolesQueEntranAMetas()`, que incluía `secretaria`. **Ninguno de los dos roles tiene el módulo** en `src/lib/modules.ts` (es de admin y `gerente_acs`).

**Daniel**, al preguntarle si lo cerraba igual aunque las secretarias perdieran el avance de las metas: **«A»** — ciérralo igual.

**Lo que quedó:** guard SSR en la página **antes de cargar la data**, y **una sola lista de roles** en `src/lib/multifashion/acceso.ts`, **derivada de `modules.ts`** (nunca escrita a mano). `ROLES_LECTURA_METAS` pierde `secretaria`; `ROLES_ADMIN_METAS` no cambia (solo admin: ver no es editar).

⚠️ **La única excepción son las DOS rutas que alimentan la pestaña espejo** —`vendedoras` y `bonos`, con `ROLES_VENDEDORAS_ESPEJO` = los del módulo ∪ los de `/comisiones`—. Es lo que esa pestaña muestra, no una puerta al módulo.

⚠️ **Jennifer (`gerente_acs`) no pierde nada** — se recorrió ruta por ruta: sigue en las 11 y en la lectura de metas. Multifashion es su único módulo y su casa.

⚠️ **Los crons tampoco.** El resumen diario de ACS por Telegram, la fidelización y el ritmo de la meta leen la **base** directo (`src/lib/acs-resumen-diario.ts`, `retail-dia.ts`, `meta-ritmo-lectura.ts`) y entran con `CRON_SECRET`: **cero llamadas HTTP a `/api/multifashion/*` fuera del navegador**, verificado con barrido. Hay candado que lo exige.

### Los candados

> `comisiones-descuentos-vigencia.test.ts` (18) · `comision-b2b-v9-por-codigo.test.ts` (21, con la conducta real en pglite) · `comisiones-mes-cerrado-panama.test.ts` (8) · `comisiones-configuracion-descuentos.test.tsx` (16) · `multifashion-cerrado-y-espejo.test.ts` (21).
>
> Cinco candados cambiaron de dirección con su nota fechada: `comision-alias-v8` (la v8 ya no encabeza la cadena), `comision-exclusion-v7`, `comision-cobro-quien-registro`, `comisiones-consolidado-neto` (la RPC vigente es la v9), `multifashion-metas` y `multifashion-venta-hoy` (secretaria salió).
>
> **Verificado por mutación: 44 de 44 cazadas, con 2 CONTROLES sanos** (`scripts/_mutar-candados-comisiones-rediseno.sh`): el «desde» deja de frenar · el «hasta» deja de frenar · el «hasta» corta exclusive · el «desde» se come su mes · una fecha ilegible falla cerrado · la vigencia no se aplica · la lectura pide columnas por nombre · **la migración arranca en julio y mueve seis meses** · **se le inventa un «hasta» a un descuento indefinido** · se cae el CHECK · solo una fila recibe la fecha · vuelve a abrir en el mes en curso · enero no cruza el año · vuelve el reloj del navegador (shell) · ídem (período) · vuelve la columna «Activo» · el GET vuelve a leer `activo` · el PUT vuelve a escribirlo · en pantalla se dice «descuento fijo» · **el «Hasta» vacío vuelve a ser «—»** · **el «Hasta» deja de decir que es opcional** · **se pide el «Hasta» para guardar** · el alta no manda las fechas · el desplegable ofrece a los retirados · quitar pasa a ser DELETE · se ve el `*` pelado · el nombre no se traduce · se cae el comodín en ventas · ídem en cobros · D-108 se carga para un solo vendedor · falta una empresa · vuelve el filtro por nombre · la cadena no estrena la v9 · la página vuelve a no comprobar el rol · se va el guard entero · la lista se escribe a mano · el espejo repite roles · overview vuelve a la lista a mano · el espejo se queda sin sus roles · secretaria vuelve a ver las metas · Jennifer podría editarse su meta · la pestaña deja de reusar la vista · la pestaña aparece en Ventas · voseo. **CONTROL final verde (187).**

---

## 🔴 Comisiones — LOS DESCUENTOS SE RESTAN UNA SOLA VEZ, EN EL SERVIDOR (24-ago-2026)

> 🩸 **LA MISMA PERSONA, EL MISMO MES, DOS NÚMEROS EN LA MISMA PANTALLA.** La pestaña **«Por empresa»** mostraba el SUBTOTAL —sin restar los descuentos fijos— mientras **«Todas las empresas»** y el detalle del vendedor sí los restaban. Medido contra producción, **REINALDO ESPINOSA en Fashion Shoes** (sus dos descuentos: `Descuento` $1.400,00 + `Descuento de adelanto` $173,08 = **$1.573,08**, los ÚNICOS dos descuentos vivos de todo el sistema):
>
> | período | Por empresa (antes) | Todas | Por empresa (después) |
> |---|---:|---:|---:|
> | junio 2026 | $3.208,42 | **$1.635,34** | **$1.635,34** |
> | julio 2026 | $2.859,65 | **$1.286,57** | **$1.286,57** |
> | agosto 2026 | $2.571,48 | **$998,40** | **$998,40** |
>
> **Y el Excel de esa vista bajaba el número inflado.** Daniel ya había reclamado exactamente esto el 3-ago-2026 (*"me sale en el web el total, y no me resta el descuento"*) y **se arregló en UNA pestaña y no en la otra** — la resta quedó viviendo DENTRO del pivot de `ComisionesConsolidadoView`, así que la otra pestaña, que pide otro endpoint, nunca la tuvo.
>
> ### 🔑 EL ARREGLO NO ES UNA SEGUNDA RESTA: ES MOVER LA ÚNICA AL SERVIDOR
>
> **`netearComisiones()` en `src/lib/comisiones/descuentos.ts`** —el módulo que ya existía para que la LECTURA de descuentos y la regla del `activo` efectivo no se duplicaran— y **las DOS rutas la aplican antes de responder**: `/api/ventas/comisiones` y `/api/ventas/comisiones/consolidado`. Las vistas **solo dibujan `comision_total`**; ninguna resta nada.
> - **Copiar la resta en la vista que faltaba habría cerrado el bug de hoy y dejado el mecanismo intacto** para mañana: dos implementaciones son dos totales posibles para el mismo mes. Hay barrido que pone el build ROJO si una vista vuelve a restar (`- monto`, `- v.descuento`, `-=`…), con los comentarios borrados primero.
> - La respuesta trae además **`descuento`** por vendedor: es lo que deja explicar en pantalla por qué el total no es la suma de las dos comisiones.
> - **`DEFAULT` no recibe descuento**: es el centinela "cliente sin dueño", no una persona.
> - ⚠️ **La RPC `comision_b2b_v5` NO SE TOCÓ.** La base sigue siendo la **VENTA** (`subtotal_con_descuento`) de las facturas con `pct_utilidad > 20`, las NC restan, y las 6 empresas comisionan igual.
>
> ### La asimetría de los errores se conserva, y ahora en las DOS rutas
>
> **Los descuentos fallan ABIERTO** (si su lectura se cae, la tabla sale con descuentos en 0 en vez de quedar en blanco) y **un error de las COMISIONES sí se propaga (500)**: una tabla vacía silenciosa se leería como *"este mes no se vendió nada"*.
>
> ### En pantalla: se dice CUÁNTO se restó, y crece HACIA ABAJO
>
> Debajo del nombre del vendedor, `− $1.573,08 en descuentos` (13 px, gris) — y en la tarjeta del celular, una línea `Descuentos`. **No se agregó una columna**: una séptima habría ensanchado la tabla justo en el iPad acostado, que es el ancho que nadie mira. Se sumó también el mismo pie que ya tenía la matriz (*"Ya están descontados lo devuelto y los descuentos"*): las dos pestañas muestran el mismo neto, así que tienen que explicarlo igual.
>
> ### Medición contra producción, ANTES y DESPUÉS
>
> `BASE=… node scripts/_medir-comisiones-dos-pestanas.mjs` (solo lectura) abre las DOS pestañas en el navegador contra el build de producción, recorre 3 períodos × 6 empresas y compara **la CELDA RENDERIZADA**, no el JSON.
> - **ANTES: 33 iguales · 6 distintas.** DESPUÉS: **36 iguales · 0 distintas de plata.**
> - **Ningún otro número se movió** (`node scripts/_verif-comisiones-nada-mas-se-movio.mjs`, por POSICIÓN y no como conjunto): **478 celdas comparadas · 6 cambiaron · las 6 son la celda de Reinaldo y el total al pie de Fashion Shoes en los 3 períodos**. La matriz de «Todas las empresas» **no movió una sola celda**.
> - **Los 4 anchos + el iPad Pro acostado** (`_medir-comisiones-tabla.mjs`): **390 · 834 · 1024 · 1180 · 1440 → 0 px de arrastre de página, 0 de arrastre interno y 0 de recorte**, en los DOS modos. Y `_medir-comisiones-letra-y-tocables.mjs`: **0 textos bajo 12 px y 0 tocables bajo 44 px**.
> - ⚠️ **Las 3 diferencias que QUEDAN son de AGUAS y son PRE-EXISTENTES**: la matriz lo esconde a propósito desde el 3-ago-2026 (*"quita el vendedor aguas, no lo quiero ver"*) y «Por empresa» lo sigue mostrando. **No es plata mal sumada, es visibilidad**, y unificarlo es decisión de Daniel — se anota, no se cambia de paso.
>
> ### Candados
>
> `src/__tests__/lib/comisiones-descuentos-una-sola-resta.test.ts` (16) y `src/__tests__/components/comisiones-por-empresa-neto.test.tsx` (8). **Son de CONDUCTA**: llaman a los handlers REALES con supabase doblado y comparan las dos pestañas celda por celda, y montan las vistas REALES para leer la celda, la tarjeta del celular y **lo que recibe el Excel** (que arma su propia hoja: puede bajar un número que nadie vio).
> - **El candado viejo de `comisiones-consolidado-neto.test.ts` CAMBIÓ DE DIRECCIÓN**: exigía que la resta viviera dentro del pivot de la vista (`target.porEmpresa[...] = round2(...)`), o sea que **era el candado el que fijaba el bug**. Hoy exige lo que siempre quiso decir: que el descuento caiga en la celda de SU empresa, restado UNA vez.
> - **Verificado por mutación, 13 de 13 cazadas** (`bash scripts/_mutar-candados-comisiones-descuentos.sh`): `netearComisiones` no resta · no redondea · le resta al centinela DEFAULT · «Por empresa» vuelve a devolver la RPC cruda (el bug) · los descuentos dejan de fallar abierto · un error de comisiones se disfraza de tabla vacía · «Todas» deja de restar · el descuento cae en la empresa equivocada · la pantalla deja de decir cuánto se restó · la celda vuelve a pintar el subtotal · el Excel baja el subtotal · vuelve una SEGUNDA resta a la vista consolidada · la tarjeta del celular deja de decirlo.
> - 🩸 **DOS mutaciones SOBREVIVIERON en la primera corrida y las dos eran candados flojos**: la segunda resta en la vista consolidada (el barrido miraba `- monto` y no `- v.descuento`) y la tarjeta del celular (no la cubría ningún test). Se cerraron con tests que **pintan** la vista consolidada y la tarjeta, no con más barrido de texto.
> - 🩸 **La restauración del script de mutación va por COPIA, no con `git checkout`**: hay archivos NUEVOS en la rama y git aborta el comando entero sin restaurar nada.
> - 🩸 **Gotchas de medición, y los tres daban verde (o rojo) sin haber mirado nada:** esta app **no tiene `<main>`** —buscar `main table` devuelve `null`—; esperar "hay tabla con filas" JUSTO después del clic mide **la tabla VIEJA**, la que sigue en pantalla mientras sale el pedido nuevo (hay que esperar la RESPUESTA del endpoint); y tocar la pestaña o la empresa que YA está activa **no dispara ningún pedido**, así que esperar una respuesta ahí cuelga la medición.


---

### Ventas (April 10-11)
- View preference saved to localStorage

> **Ventas › Resumen en CELULAR: tarjetas, no matriz (30-jul-2026).** Daniel, textual: *"todavia hay q hacer mucho scroll a la derecha para ver la info"*. Medido en el navegador a 390 px sobre el build de producción: el heatmap pedía **1.109 px contra 356 visibles = 753 px de arrastre**, el peor de las 26 pantallas censadas (el CXC, ya pasado a tarjetas, mide 0). Con 12 meses en 390 px se ven DOS a la vez, así que el heatmap no cumplía ni su propia promesa —comparar empresas dentro del mismo mes— porque para llegar a la columna había que perder de vista la de nombres.
> - **Después: 54 px, y NO son de la tabla** — es la tira de pestañas del módulo (Resumen/Clientes/Productos/Utilidad), que ya desbordaba lo mismo en los 4 tabs desde antes. La tabla pasó de 753 a **0**.
> - **El patrón es el de `admin/components/PanelCxcMobile.tsx`** (tabla ancha → tarjetas), no uno nuevo. Cerrada, la tarjeta muestra empresa + total del año + **el período en curso** (lo que era la columna resaltada del heatmap: sin eso habría que abrir las 8 tarjetas para ver cómo va el mes). Abierta, la lista vertical de los 12 meses (o 4 trimestres) + Total + Proyección, y un enlace al panel mes × año.
> - **El ESCRITORIO NO SE TOCÓ.** Sigue con su matriz en `ResumenView.tsx` detrás de `hidden md:block`: en una pantalla ancha se ve entera y es mejor que las tarjetas. Por eso NO se unificaron, y por eso los candados de `ventas-fila-detalle.test.ts` ahora verifican cada regla contra la vista que le corresponde — exigirle al celular un `colSpan` o un ancho medido sería exigirle la tabla de vuelta.
> - **NINGÚN número cambió, y está medido:** `node scripts/_verif-ventas-tarjetas.mjs` abre las 9 tarjetas en 390 px, lee sus 12 meses + Total + Proyección y los compara **celda por celda contra la matriz del escritorio a 1440 px** — 79 celdas, 0 distintas. ⚠️ El texto crudo de las dos vistas NO es comparable tal cual: el escritorio pega el Δ al monto en la misma celda y el celular usa formato compacto en los totales (`$27K`) desde mucho antes de este cambio. La tolerancia sale de la **precisión que se muestra** (`$27K` no distingue nada por debajo de medio millar), no de un porcentaje al ojo — con un 0,5 % fijo, 27K contra 26.574,97 se leía como "cambió el número" siendo solo el redondeo.
> - **El detalle por período se conserva y sigue abriendo donde se tocó**, ahora como `FilaDetalleBloque` (un `<div>`) en vez de `FilaDetalleTr`. `FilaDetalle.tsx` dibuja el contenido UNA vez (`FilaDetalleContenido`) para las dos formas: cinco copias de la misma celda es lo que ya había divergido en el heatmap —la Proyección del grupo era un `<td>` mudo mientras la de cada empresa sí explicaba de dónde salía—. El bloque de tarjeta **no lleva ancho fijo**: no hay contenedor con scroll lateral que compensar, que es justo lo que se vino a eliminar.
> - **Cerrar la tarjeta cierra el detalle que tuviera adentro.** Sin eso queda vivo en el state del padre y reaparece al volver a abrirla.
>
> **CENSO de scroll lateral a 390 px — `node scripts/_medir-scroll-lateral.mjs`** (26 pantallas, solo lectura). Lo que queda pendiente, de peor a mejor: **Comisiones 628 px** (7 columnas), **Data Health 448**, **Préstamos › Detalle 315** (+218 px cortados), **Depurador 295** (tira de pestañas), **Multifashion › Clientes 288 CORTADOS**, **Ventas › Utilidad 284**, **Ventas › Productos 204**, **Vista General 204**. Sanas en 0: CXC, Cheques (lista y calendario), Caja, Préstamos lista, Guías, Reclamos, Proveedores, Clientes (lista y ficha), Multifashion Resumen/Vendedoras, Marketing, Gastos de Empresa.
> - **Dos desbordes del censo son CARRUSELES a propósito, no defectos:** Ventas › Clientes 369 px y Caja › Período 327 px, los dos con `scroll-snap`. El script los anota igual —no adivina intención— y guarda el `snap` en el JSON para poder distinguirlos a mano.
> - 🩸 **"Recortado" y "hay que arrastrar" NO son lo mismo, y el peor de los dos es el que no se ve.** `Multifashion › Clientes` pierde 288 px con `overflow:hidden`: el dato queda fuera de la pantalla y **no hay forma de alcanzarlo ni arrastrando**. El script lo reporta aparte (`CORTADO`). Distinguir esos de un texto con puntos suspensivos —donde que `scrollWidth` pase del `clientWidth` ES el mecanismo, no un defecto— necesitó dos criterios, porque un `<table>` adentro no alcanza: esa tabla está hecha de `div`. El segundo es de tamaño y el umbral está MEDIDO: en las 26 pantallas todo recorte de texto quedó en **≤53 px** y el único recorte de datos real fue de **288**. Contar los recortes de texto era ruido puro — el CXC, que ya está resuelto, salía con 2 px por un nombre de cliente.
> - ⚠️ **Una tabla vacía mide 0 px y no prueba nada.** El veredicto lo dice (`SIN-DATOS`), y el largo del texto NO sirve para detectarlo: Reclamos, con 26 reclamos y 5 tarjetas, tiene menos texto que el mensaje de "no hay nada" de otra pantalla. La señal confiable es que la pantalla lo DIGA ("No hay…"). Hoy solo Packing Lists está genuinamente vacía.
> - **Gotchas de medición:** sembrar la cookie de sesión **y** `sessionStorage.cxc_role` (si no, todo redirige al login), y `delete Navigator.prototype.serviceWorker` antes de navegar (bloquear el SW de otra forma mata la hidratación). **Préstamos › Detalle se mide por URL directa**: en un viewport <640 px `handleRowClick` abre un bottom sheet en vez de navegar, así que su tabla de movimientos no se alcanza tocando la lista.

### Upload (April 10-11)
- 3-step progress indicator


---

### Ventas › Referencia — la primera caja deja de INTERPRETAR (11-ago-2026)

> ⚠️ **ESTA SECCIÓN ES DE LA MAÑANA. Lo de la fila de costos, el botón "Ver las otras N compras" y los dos pies de página quedó SUPERADO esa misma noche** — ver *"UNA fila de plata, y el mismo número una sola vez"* más abajo. Todo lo demás (la caja de Compras cruda, el fin del reparto FIFO, el cotejo agregado) sigue vigente tal cual.

> 🩸 **LA CAJA "Mi última compra" NO SERVÍA, Y NO ERA UN PROBLEMA DE REDACCIÓN.** Decía *"todavía no se acaba · llegó 180 el 19 feb · van 0"*, y ese "van 0" salía de un **reparto FIFO** que le asignaba ventas a cada llegada para poder contestar "¿cuánto tardó ESTA compra?". Eso solo se sostiene si la mercancía viene marcada por tanda, y **no viene**: cuando llega un contenedor SOBRE stock que todavía no se acaba, decir de qué compra salió una venta es **INVENTAR**. Y el caso real de Daniel es exactamente ése — `NB2570001` tiene tres compras recientes que bajo FIFO no habían vendido nada, así que la caja más visible de la pantalla anunciaba **"van 0 de 180"** mientras el artículo vendía **28 u/mes**. Cero información, en el peor lugar.
>
> Daniel, textual: *"si llego una compra mientras tenia stock, yo lo que quiero ver en cuanto tiempo se me mueve el articulo, para saber si con el stock actual que tengo debo de comprar mas, menos o no comprar. **pero no quiero que decidas tu, lo decido yo con la data que me extraigas**"*.
>
> **AHORA la primera caja se llama "Compras" y muestra FECHA y CANTIDAD, la más reciente arriba.** Nada más. Los dos números que sí contestan su pregunta —**Vendo por mes** y **Me queda para**— no se tocaron.
>
> ```
> Compras                    Vendo por mes      Me queda para
> 19 feb 2026 · 180 u             28 u             13 meses
> 11 feb 2026 · 120 u        promedio de los     345 en bodega
> 21 oct 2025 ·  60 u        últimos 12 meses
>  9 abr 2025 · 240 u
> Ver 1 compra más           ← botón: la 5ª de los 3 años, ya en el payload
> y 2 más de hace años       ← texto: ésas NO vienen, solo el conteo
> ```
>
> **Cuántas se muestran: 4** (`COMPRAS_VISIBLES`, el número del mockup aprobado). Es lo que cabe sin empujar a las otras dos cajas —la caja crece HACIA ABAJO y a 390 px las tres van una debajo de otra— y lo que se está decidiendo es REPONER, o sea que pesan las últimas. **El resto sigue alcanzable de un toque, y el enlace del pie de la tarjeta ("Ver las N compras anteriores") se INTEGRÓ en la caja**: tener el resto de la lista en otro lugar de la tarjeta que la enseña no ayudaba a nadie. Con **una sola compra** la caja lo dice: `26 dic 2025 · 180 u` + *"única compra"*.
>
> 🔴 **DOS LÍNEAS DISTINTAS PORQUE SON DOS COSAS DISTINTAS.** Las compras que no entran en las 4 pero **sí están dentro de los 3 años ya vienen en la respuesta** → botón, se despliegan sin tocar la red. Las de **más de 3 años NO vienen** (solo el conteo) → texto, no se pueden desplegar. Juntarlas en un solo "y N más" prometería desplegar algo que no está.
>
> **El límite de 3 años se conserva, y el aviso también** — reescrito: *"Hay N compras más viejas de 3 años que no se muestran — lo que trajeron sí cuenta para lo que hay en bodega"*. Sin eso, el total de bodega no cerraría contra las compras que se ven y la pantalla parecería equivocada. (Antes decía *"sí cuentan para el reparto"*, que era lenguaje del FIFO que se fue.)
>
> **La línea `Esta: … · Anterior: …` SE ELIMINÓ**: nacía del mismo reparto inventado.
>
> #### Qué código se borró, y la prueba de que nada más lo usaba
>
> De `src/lib/ventas/compras.ts` se fueron **`repartirFifo` · `RepartoFifo` · `medirCompra` · `CompraMedida` · `EstadoCompra` · `repartirExistencia` · `resumirArticulo` · `ResumenArticulo` · `mesesVendiendo` · `estaAgotada` · `textoMesesVendidos` · `nombreMes` · `diasEntre` · `DIAS_POR_MES` · `UMBRAL_VENDIDO`**; de `resumen-articulo.ts`, **`resumirCompra` · `ResumenCompra` · `lineaComparacion`**; de `referencia-excel.ts`, **`textoSeVendio` · `mesesDeCompra` · `textoAgotadas`**. `ArticuloCompras.compras` pasó de `CompraMedida[]` a `Compra[]` (fecha, cantidad, costos, proveedor, documento) y `ArticuloCompras.resumen` desapareció del contrato del API.
>
> **Los consumidores se auditaron uno por uno antes de borrar** (`grep` sobre `src/` y `scripts/`): la vista `ReferenciaView.tsx`, el route `/api/ventas/referencia`, el Excel `referencia-excel.ts`, 4 tests y 4 scripts `_diag`/`_verif`. **Ninguna otra pantalla y ningún otro export los tocaba.** El Excel SÍ los consumía y por eso se actualizó (ver abajo) en vez de romperse. Los 3 scripts que existían solo para medir el diseño removido se borraron (`_diag-formas-resumen`, `_diag-bordes-resumen`, `_diag-resumen-articulo`) y `_verif-compras-referencia.ts` se reescribió sobre la caja nueva.
>
> #### Lo que ocupó el lugar del FIFO, y por qué hacía falta algo
>
> Tres cosas seguían dependiendo del reparto y **no son atribución**: los avisos *"se vendieron N antes de la primera compra"* / *"N vendidas de más"*, el gate del **ajuste de inventario** y el *"N en bodega sin compra que las respalde"*. Todo eso se puede afirmar **en agregado**, sin marcar cajas, y ahora sale de **`cotejarVentasConCompras()`**: recorre los días en orden, va sumando lo que fue LLEGANDO y pregunta si alcanza. Devuelve `{vendidoAntes, vendidoDeMas, respaldado}` y **NADA por compra** — hay un test que lo fija leyendo las claves del objeto.
> - **La semántica de los dos baldes es EXACTAMENTE la de antes**, borde por borde: una venta anterior a toda compra va a `vendidoAntes`, una posterior que no cabe va a `vendidoDeMas`, y una devolución sin nada consumido deja `vendidoDeMas` **negativo**. ⚠️ El borde fino: *"¿ya llegó alguna?"* se pregunta por la **cantidad de compras llegadas**, no por las unidades — una compra de 0 unidades igual es una llegada, y preguntarlo mal manda el sobrante al balde equivocado.
> - **El aviso del ajuste sale del CUADRE del artículo** (`comprado − vendido − existencia`), no de repartirle faltantes a cada compra. Da el mismo número en el caso que Daniel reconstruyó a mano (`40HM265032`: 280 − 279 − 0 = **1 unidad**) y es más correcto cuando hay compras de más de 3 años, porque las cuenta.
> - **`stockSinRespaldo`** = `existencia − (comprado − respaldado)`, acotado a ≥ 0.
> - 🔴 **El cotejo mira TODAS las compras, también las de más de 3 años.** Si la ventana de pantalla lo recortara, las ventas viejas quedarían sin respaldo, la pantalla avisaría un hueco inexistente y —peor— **apagaría el aviso del ajuste**, que exige que la cuenta cierre. Hay un test.
>
> #### El Excel refleja la caja nueva
>
> **Hoja "Referencia"** (una fila por ARTÍCULO): perdió `Mi última compra`, `Vendidas`, `Meses en venderse`, `Anterior: meses` y `Compras anteriores`; ganó **`Última compra: llegó` · `Última compra: cuánto` · `Compras (últimos 3 años)` · `Compras de más de 3 años`**. Conserva `Anterior: llegó/cuánto`, los tres números, `Vendí a` · `Me costó (CIF)` · `Margen`, los costos y los **12 meses en columnas** (encabezados derivados de la MISMA ventana que la pantalla).
> **Hoja "Compras"** (una fila por COMPRA): queda con **fecha, cantidad y costos** (`Llegó` · `Cuánto` · `CIF` · `FOB` · `FOB de dónde` · `Lista` · `Proveedor` · `Documento`). Perdió `U. vendidas`, `Meses`, `Queda`, `Meses en que vendió` y `Salió a` — las cinco eran atribución. Un test recorre los encabezados de **las dos hojas** y falla si alguna de esas columnas vuelve.
>
> #### Lo que NO se tocó, a propósito
>
> **"Vendo por mes" y "Me queda para"** (incluido que el promedio se divide entre los meses que el artículo lleva vendiéndose y que **el mes en curso NUNCA entra** — medido: 18,3 vs 34,3 u/mes el mismo día) · las **barras de 12 meses** con oct·nov·dic resaltados y la línea de temporada · la **fila de costos completa** con el ⓘ del FOB no confiable y el **margen contra el CIF** · el buscador único · el aviso del ajuste de inventario (*"si hay menos es porq robaron"*) · el "Bajar a Excel".
>
> #### Medición
>
> **Los 3 anchos, en el navegador contra el build de producción y con datos de producción** (`BASE=… CODIGO=… node scripts/_medir-referencia-simple.mjs`, solo lectura): **390 · 834 · 1024 · 1440 → 0 px de arrastre, 0 recortados, 0 blancos táctiles bajo 44 px y 0 textos bajo 12 px**, en los cinco casos reales (`NB2570001` con la lista desplegada Y cerrada, `QD3958033` de una sola compra, `40HM265032` agotado, `RETENCION` sin compra registrada, y el modelo `40HM265` con **43 tarjetas** a la vez). La caja crece **hacia abajo**, que es lo único que puede regalar sin ensanchar nada. El script ahora **falla si encuentra en pantalla cualquiera de los textos de la atribución** (`Mi última compra`, `todavía no se acaba`, `van 0`, `Esta:`).
>
> **Contra producción, los dos artículos de Daniel** (`DOTENV_CONFIG_PATH=.env.local npx tsx -r dotenv/config scripts/_verif-compras-referencia.ts`, solo lectura, corre los MISMOS módulos puros que la pantalla): `NB2570001` → 4 compras + 1 desplegable + 2 de hace años · 28 u/mes · 13 meses · vendí a $26.92 · margen 39%. `QD3958033` → única compra 26-dic-2025 180 u · 8 u/mes · 16 meses · $6.78 · 34%.
>
> Candados: `src/__tests__/lib/ventas-compras.test.ts` (53), `ventas-resumen-articulo.test.ts` (39) y `ventas-poda-textos.test.tsx` (26, **renderiza la pantalla de verdad y toca el botón de desplegar** — que la lista completa siga alcanzable de un toque no lo puede ver un test de función pura). Incluyen dos barridos estáticos: uno prohíbe que los símbolos del reparto (`repartirFifo`, `medirCompra`, `repartirExistencia`, `CompraMedida`, `UMBRAL_VENDIDO`) vuelvan a `compras.ts`, y otro que ninguna compra del payload traiga campos de atribución (`vendidas`, `quedan`, `meses`, `estado`, `precioVendido`…).


---

### Ventas › Referencia — UNA fila de plata, y el mismo número una sola vez (11-ago-2026, noche)

> Daniel, sobre la pantalla que se acababa de publicar: *"me gusta pero no se siente simple, facil"*. Los números estaban bien; el diagnóstico concreto era que **el mismo $16.56 aparecía TRES veces** en la misma tarjeta —en "me costó", en "CIF de hoy" y en "FOB"— porque Switch manda el FOB **igual al CIF en el 93% de las líneas** (error de carga conocido). Cinco bloques pasaron a tres.
>
> ```
> ANTES                                        AHORA
> Vendí a $26.92 · me costó $16.56 · margen 39%   Precio prom $26.92 · Costo CIF $16.56 ·
> ┌──────────┬─────────────┬───────┬──────────┐   Costo FOB (calculado) $15.05 · margen 39% ·
> │CIF de hoy│CIF anterior │  FOB  │  Lista   │   lista $27.00
> │  $16.56  │   $16.56    │$16.56 │  $27.00  │
> └──────────┴─────────────┴───────┴──────────┘
> Hay 2 compras más viejas de 3 años que…          (los dos pies se fueron)
> Lo que queda en bodega es de Switch, al…
> ```
>
> 🔴 **EL COSTO FOB ES UNA CUENTA NUESTRA, Y SE ROTULA COMO TAL.** Daniel, textual: *"pon costo fob (calcula fob/1.1)"*. **NO se usa el FOB de Switch** — llega igual al CIF en 93 de cada 100 líneas, o sea que no distingue nada. El calculado por lo menos significa siempre lo mismo, y el rótulo dice **"(calculado)"**: un número que parece traído y no lo es sería peor que no tenerlo. **Se REUSA `fobEstimado()`** de `referencia-info.ts`, que ya era la única definición de esta división en el repo (CIF ÷ 1,10, **nunca** CIF × 0,9: no es la inversa y da otro número — Daniel mismo cazó esa diferencia en su día). Candado estático: `costos.fob` y `fobOrigen` **no pueden volver** a `ReferenciaView.tsx`.
>
> 🔴 **EL CIF ANTERIOR APARECE SOLO CUANDO CAMBIÓ**, pegado al costo: `Costo CIF $16.56 (antes $9.46 ↑)` en rojo si subió, en verde si bajó. Era una columna fija que repetía el mismo número en la mayoría de los artículos; ahora es **la señal de que te subieron el costo**, no un dato de relleno. Medido en producción (vistana, 6.250 códigos): **396 tienen el CIF cambiado entre sus dos últimas compras — 118 subieron y 278 bajaron**. Ejemplos reales: `NB3705906` $16.56 (antes $9.46 ↑) · `U2661946` $13.33 (antes $15.79 ↓).
> - ⚠️ **Se compara a la precisión que se MUESTRA (centavos).** Los costos son promedios PONDERADOS de varias líneas: dos compras "iguales" pueden diferir en la milésima, y anunciar "(antes $16.56)" al lado de "$16.56" sería una señal que no señala nada.
>
> 🩸 **`toFixed(2)` y la pantalla NO coincidían, y el caso está en producción.** El CIF de `NB2570001` es **16,555**: la pantalla (Intl) redondea sobre el decimal y muestra **$16.56**, mientras `(16.555).toFixed(2)` mira el binario —que en realidad es 16,554999…— y da **16.55**. O sea que el Excel decía **un centavo menos que la ficha del mismo artículo**. Fuente única: **`centavos()`** en `resumen-articulo.ts`, que formatea con el MISMO formateador de la pantalla y lee el número de vuelta — la igualdad queda garantizada por construcción, no por parecido. La usan el Excel (las dos hojas) y el script de verificación. **Todo monto va a 2 decimales; las unidades siguen enteras.**
>
> **La caja de Compras: 4 líneas y UNA línea gris que no se despliega.** `y 3 compras más`, sin enlace. Antes eran DOS renglones —un botón "Ver las otras N compras" y un texto "y 2 más de hace años"— separados por un detalle NUESTRO (unas venían en el payload y otras no); Daniel ve cuatro fechas y lo que quiere saber es cuántas hay detrás. `ListaCompras` **ya no expone el arreglo escondido** (`{visibles, restantes, unica}`) — si lo expusiera volvería el botón, y con él los dos renglones.
>
> **LOS DOS PIES DE PÁGINA SE ELIMINARON:**
> - *"Hay N compras más viejas de 3 años que no se muestran — lo que trajeron sí cuenta para lo que hay en bodega"*: la caja ya dice "y N compras más", y —lo que hacía falta verificar antes de borrarla— **el total de bodega NO sale de las compras que se ven**. Sale de `switch_articulo_info.existencia`, medido: `NB2570001` = **345**, tal cual en la base, mientras las 4 compras visibles suman 600 y el total comprado es 935. El número no cambia; se va la explicación de una cuenta que la pantalla no hace.
> - *"Lo que queda en bodega es de Switch, al 10-ago, 11:30 pm"*: una hora que no cambia ninguna decisión. (`fmtFrescura` **sigue existiendo** y con su test — solo dejó de usarse acá.)
>
> #### El Excel
>
> **Hoja "Referencia"** — los MISMOS rótulos que la pantalla y en el mismo orden: `Precio prom` · `Costo CIF` · **`CIF anterior (solo si cambió)`** · `Costo FOB (calculado)` · `Margen` · `Lista`. Se fue **`FOB de dónde`** de esta hoja (ya no hay dos procedencias que distinguir: hay una cuenta).
> - **La columna del CIF anterior SE QUEDA pero se llena solo cuando difiere** — decisión tomada: una columna que aparece y desaparece rompe cualquier planilla que apunte a ella, y **vacío ES el dato** ("no cambió"), igual que en pantalla. Está dicho en el subtítulo de la hoja.
> - **Hoja "Compras": intacta, y conserva el FOB CRUDO de Switch con su `FOB de dónde`.** No es una contradicción: esa hoja es el registro tal como llegó, y ahí `"igual al CIF (revisar)"` es justamente el dato que hay que ver para corregirlo EN Switch. La cuenta de la ficha vive en la hoja 1. Lo único que cambió ahí son los 2 decimales.
>
> #### Medición
>
> **Los 3 anchos + el iPad acostado, en el navegador contra el build de producción y con datos de producción** (`BASE=… CODIGO=… node scripts/_medir-referencia-simple.mjs`, solo lectura): **390 · 834 · 1024 · 1440 → 0 px de arrastre, 0 recortados, 0 blancos táctiles bajo 44 px y 0 textos bajo 12 px**, en los seis casos reales (`NB2570001`, `QD3958033` de una sola compra, `NB3705906` con el costo subido, `40HM265032` agotado, `RETENCION` sin compra registrada, y el modelo `40HM265` con **43 tarjetas** a la vez). La fila fusionada es más larga y **crece HACIA ABAJO**: 44 px de alto a 1440, 69 a 834/1024 y 94-119 a 390 (dos o tres líneas), sin empujar nada de lado. El script ahora **falla si encuentra en pantalla** `CIF de hoy`, `Vendí a`, `me costó`, `Lo que queda en bodega es de Switch` o `compras más viejas de 3 años`.
>
> **Contra producción, los dos artículos de Daniel** (`scripts/_verif-compras-referencia.ts`, solo lectura, corre los MISMOS módulos puros que la pantalla y ahora imprime la fila de plata tal como se lee):
> ```
> NB2570001  Precio prom $26.92 · Costo CIF $16.56 · Costo FOB (calculado) $15.05 · margen 39% · lista $27.00
> QD3958033  Precio prom $6.78  · Costo CIF $4.47  · Costo FOB (calculado) $4.06  · margen 34% · lista $7.00
> ```
>
> Candados: `ventas-resumen-articulo.test.ts` (58), `ventas-compras.test.ts` (59), `ventas-poda-textos.test.tsx` (31, **renderiza la pantalla y compara el renglón entero, carácter por carácter**) y `articulo-info.test.ts`. Verificado por mutación: mostrar el FOB de Switch rompe 3, escribir la división a mano rompe 1, volver a `toFixed(2)` en el Excel rompe 2, devolver el botón de desplegar rompe 2 y mostrar el CIF anterior cuando no cambió rompe 2.


---

### Ventas › Referencia — los TRES GRANDES, la línea del 90% y el MODO PEDIDO (12-ago-2026)

> Daniel, sobre la ficha recién publicada: *"el numero importante estan chiquito. cuanto compre es importante, cuanto vendi en total es importante… me queda 2 meses de venta / vendo 11u mes es lo que mas llama la atencion y no es lo mas importante ya que un mes puedo vender mucho y otros meses no, vendo b2b al por mayor no retail"*. La tarjeta se reordenó entera y la vista ahora son TRES archivos: `ReferenciaView.tsx` (buscador y despacho), `ReferenciaTarjeta.tsx` (la tarjeta y su cuerpo) y `ReferenciaTablaPedido.tsx` (modo pedido). Los candados que barren el código de la vista miran los tres.
>
> **1. LOS TRES GRANDES: Compré · Vendí · Me quedan (34 px, unidades).** `Compré` = TODAS las compras registradas (también las de +3 años que la lista no muestra) = `cuadre.comprado`; `Vendí` = neto histórico con NC restadas = `cuadre.vendido`; `Me quedan` = `switch_articulo_info.existencia`, NUNCA deducido. 🔴 **NO SE FUERZA EL CUADRE**: medido en producción, `NB2570001` da 935 − 552 = 383 contra 345 en bodega (residuo 38), y los peores descuadres del barrido (`scripts/_diag-descuadres-referencia.ts`, read-only) son `TERMO` (active_shoes, vendió 1.648 de 796 compradas — faltan compras) y `UMBRELLATH000` (850 compradas, 50 vendidas, 98 en bodega → 702 desaparecidas). Cada número dice su verdad y los avisos de descuadre de siempre (ajuste / vendido sin compra / stock sin respaldo) son la válvula. Debajo de Compré va la lista aprobada (4 líneas `fecha · cantidad` + `y N compras más` gris sin enlace); con UNA compra dice `23 oct 2025 · única compra` (la cantidad ya es el número grande). Vendí dice el % de lo comprado (`textoParteVendida`).
>
> **2. LA LÍNEA DEL 90% reemplaza al "vendo por mes" como protagonista.** Daniel: *"creo que es mas importante saber en cuanto meses se vendio digamos que el 80%? 90%? siento que es mas util que unidades por mes"* — confirmó 90% (su regla vieja: la cola no cuenta). `medirNoventa()` en `resumen-articulo.ts`, tres formas según lo que se pueda AFIRMAR:
> - Compra ÚNICA cruzada: `El 90% se vendió en 17 meses` (40HM265032; granularidad MENSUAL — índice de mes de la llegada al mes del cruce, por eso da 17 y no el 16 de la medición vieja por días).
> - Compra ÚNICA viva: `En 10 meses va el 80% de la compra` (CVM253CR02001, exacto al mockup).
> - VARIAS compras: **agregado ROTULADO** — `Desde oct 2025 llegaron 360 u · van vendidas 295` (NB2570001). El FIFO sigue prohibido. 🩸 **El ancla se EXTIENDE hacia atrás** hasta que lo llegado cubra lo vendido desde entonces: `NB3705906` (120 u de jul-2024 vivas + 20 de sep-2025) anclado en sep decía *"llegaron 20 · van vendidas 36"* — roto; extendido dice `Desde jul 2024 llegaron 140 u · van vendidas 97`. Si ni la compra más vieja con fecha alcanza (36 códigos en producción, p.ej. `40HM265540`: llegaron 860 · van 1.327), el texto queda así y el aviso "vendidas de más" explica.
> - El `· vendo 28 u por mes` quedó de dato chiquito al final (`textoVendoPorMes`); sin ventas no se dice "vendo 0". El texto entero sale de `textoLineaNoventa()` — pantalla y verificación comparan contra ESO.
>
> **3. LAS BARRAS SE ANCLAN A LA LLEGADA (mockup aprobado).** `vistaDeBarras()`: con UNA compra las barras arrancan el mes que llegó — título `Desde que llegó · 23 oct 2025 · 120 u`, subtítulo `10 meses en bodega · van vendidas 96 de 120`, y debajo corre el **ACUMULADO en verde** (0 · 12 · 36 · 36 · 36 · 72 · 72 · 96 · 96 · 96 — idéntico al mockup, verificado contra producción). Una compra de +12 meses se recorta a los PRIMEROS 12 y el subtítulo lo dice. Con VARIAS compras quedan los últimos 12 meses y **cada llegada se marca con ▲ bajo su mes** (fila propia, no pegada al rótulo del mes — a 390 px no entra) + leyenda `▲ oct: llegaron 60 u · ▲▲ feb: llegaron 120 y 180 u`. El mes en curso sigue sin dibujarse; el "van vendidas" del subtítulo SÍ lo incluye (es acumulado, no promedio). Oct·nov·dic resaltados y la línea de temporada se conservan — la temporada se calcula SIEMPRE sobre la ventana de 12 meses (`ficha.temporada`), no sobre la ventana dibujada.
>
> **4. LA FILA DE PLATA, AGRUPADA.** Daniel: *"precio prom y precio lista porque estan separado"* → `Precio prom $26.92 · lista $27.00 | Costo CIF $16.56 · FOB $15.05 | margen 39%`. Precios juntos (¿estoy descontando?), costos juntos, margen al final; un grupo sin datos no deja un `|` colgado. 🔴 **"(calculado)" SE FUE del rótulo del FOB** (*"la palabra calculado esta de mas"*) — sigue siendo CIF ÷ 1,10 vía `fobEstimado()` y el ⓘ lo explica; el candado de `articulo-info.test.ts` ahora exige `k="FOB"` y prohíbe "(calculado)" en las tres piezas de la vista. El `(antes $X ↑/↓)` del CIF cuando cambió SE QUEDA.
>
> **5. MODO PEDIDO (mockup aprobado).** Daniel pega hasta 50 códigos para armar pedido: con **2+ códigos pegados** (el MISMO `parsearListaCodigos` del route — no un segundo parseo) sale una TABLA `Código · Compré · Vendí · Quedan · 90% en · Margen · Últ. compra`, **una fila por color EN EL ORDEN PEGADO** (`ordenarComoPegado`, puro en `referencia.ts`) para leerla con su Excel al lado. Quedan 0 en ROJO. Tocar una fila abre **el cuerpo REAL de la tarjeta** (`CuerpoArticulo`) ahí mismo, acordeón de a una; el detalle va FUERA del scroller horizontal (adentro, a 390 px habría que arrastrar para leerlo), y la tabla se parte en segmentos con `colgroup` de anchos FIJOS para que queden alineados. La tabla scrollea ELLA SOLA (overflow-x-auto); el body nunca. **El Excel baja la misma lista en el orden pegado** (el botón exporta `articulosOrdenados`). Un código solo sigue mostrando tarjetas.
>
> **El Excel refleja la ficha:** hoja Referencia con `Compré` · `Vendí` · `En bodega` primero, columna `90% en` (misma métrica, `textoNoventaCorto`), y la plata en el orden de pantalla `Precio prom · Lista · Costo CIF · CIF anterior (solo si cambió) · Costo FOB · Margen` — sin "(calculado)" en el encabezado. La hoja Compras quedó como estaba.
>
> **Medido en el navegador contra el build de producción y datos de producción** (`BASE=… node scripts/_medir-referencia-simple.mjs` y `_medir-referencia-pedido.mjs`, solo lectura): **390 · 834 · 1024 · 1440 → 0 px de arrastre de página, 0 recortados, 0 blancos táctiles <44 px y 0 textos <12 px** en los 5 artículos de prueba y en el modo pedido cerrado y abierto (el scroller declarado de la tabla no cuenta como recorte: es el mecanismo). Verificación de números contra producción: `DOTENV_CONFIG_PATH=.env.local npx tsx -r dotenv/config scripts/_verif-compras-referencia.ts` (corre los MISMOS módulos puros).
>
> Candados: `ventas-resumen-articulo.test.ts` (72 — tres grandes, 90% con el caso NB3705906, barras ancladas con el acumulado del mockup), `referencia-tabla-pedido.test.tsx` (10 — renderiza la tabla real, toca filas, espía el Excel) y `ventas-poda-textos.test.tsx` (35 — la fila de plata carácter por carácter, y "Vendo por mes"/"Me queda para"/"(calculado)" PROHIBIDOS en pantalla).


---

### Ventas › Referencia — la regla del 90% SE FUE y el Excel quedó en 13 columnas (12-ago-2026, noche)

> 🩸 **EL RELOJ NO SE DETENÍA CON VARIAS COMPRAS, Y AL ARREGLARLO DANIEL SIMPLIFICÓ LA REGLA ENTERA.** El caso de su captura (`4G5004G030`, vistana): 2 compras el MISMO día (5-oct-2025: 30 + 6 = 36), vendió 12 en oct y 24 en nov — TODO, stock 0 — y la ficha decía *"Meses: 10 · de venta, desde oct 2025"*. Daniel: *"dice que vendi 36 en 10 meses, pero enverdad fueron en dos meses"*. En el camino cazó dos contradicciones más (*"como stock 0 y vendido 90%?"*) y cerró, textual: *"debe de ser cuanto tiempo de venta tiene y % de la venta, asi en todo el modulo… podemos no tener esa regla y entender la info?"* → **la regla del 90% (congelar en el cruce) se ELIMINÓ del módulo entero.**
>
> **UNA regla para ficha, tabla del modo pedido y Excel:**
> - **VENDIDO = el % REAL**: `Vendí ÷ Compré` (los totales de los tres grandes). 100% si stock 0 y se vendió todo. ⚠️ **SUPERADO esa misma noche**: "vendido > comprado" YA NO es "—" — se muestra el % igual (TERMO 207%), ver *"VENDIDO muestra el % real aunque pase de 100%"* más abajo. El "—" quedó solo para sin compras registradas o vendido negativo.
> - **MESES = tiempo de venta**, meses CALENDARIO desde el ancla (la extendida de siempre): **AGOTADO (stock 0) → hasta el mes de su ÚLTIMA venta neta, CERRADO ahí** (la cola en bodega no infla el tiempo); **VIVO → hasta hoy**, corriendo. Negro = agotado, gris = vivo.
> - ⚠️ **El conteo del agotado es INCLUSIVE** (oct → nov = **2** meses, como cuenta Daniel: *"fueron en dos meses"*); el vivo sigue contando meses TRANSCURRIDOS (oct-2025 → ago-2026 = 10). Al agotarse, el mes que cierra el episodio se suma.
> - ⚠️ La última venta **SÍ puede ser el mes en curso** (es un hecho, no un promedio); los promedios siguen sin verlo. Y una compra que llegó DESPUÉS de la última venta NO corre el reloj (test del borde en `ventas-resumen-articulo.test.ts`).
> - **Sin FIFO, como siempre**: el mes de la última venta es del ARTÍCULO y aplica igual con 1 o N compras. `medirNoventa`/`LineaNoventa`/`textoNoventa*`/`PARTE_NOVENTA` **ya no existen** → `medirAvance`/`LineaAvance`/`textoAvance`/`textoAvanceCorto`/`textoLineaVenta`; `FichaArticulo.noventa` → `avance`. La ficha del agotado dice **"Se vendió todo en 2 meses"** (o *"Se vendió el 80% en…"* si el % real no llega a 100 — los avisos explican el resto), KPI *"Meses: 2 · en venderse"*; los vivos quedaron EXACTAMENTE como estaban ("En 10 meses va el 80% de la compra" / el agregado rotulado "Desde oct 2025 llegaron 360 u · van vendidas 295" con su ancla extendida). `(bajó por devoluciones)` y el retroceso del cruce murieron con la regla.
> - **Medido contra producción** (`scripts/_verif-compras-referencia.ts`, ahora con `4G5004G030` en la lista): `4G5004G030` → **100% · 2 meses** · `CVM253CR02001` 80%·10 vivo (no cambió) · `NB2570001`/`QD3958033`/`RETENCION` sin cambios · **`40HM265032` cambió A PROPÓSITO: era "90% en 17" y ahora es 100% · 23 meses** (última venta sep-2025, ancla nov-2023, inclusive) — el 17 era el cruce del 90%, que ya no es la pregunta.
>
> **EL EXCEL "LO ESENCIAL" — hoja Referencia en 13 COLUMNAS, aprobadas por Daniel** (*"mucha info, quiero lo escencial"*, y después sumó la Lista): `Referencia · Descripción · Compré · Vendí · Stock · Vendido · Meses · Última compra · Precio prom · Lista · Costo CIF · Margen · Nota`. Se fueron las otras 26 (Empresa, los 12 meses en columnas, Oct-nov-dic ×2, Vendo por mes, Me queda para, CIF anterior, Costo FOB, Anterior: llegó/cuánto, Compras últimos 3 años / +3 años, Última compra: cuánto, Meses de venta, "Si no hay margen, por qué" — **su contenido se FUSIONÓ en la Nota**, solo cuando el margen baja). Sin margen (vendedor/bodega) son 12: se quita solo `Margen`. **La hoja Compras quedó INTACTA** (es el registro crudo, con su FOB de Switch y "FOB de dónde"). Candado: `ventas-compras.test.ts` fija el encabezado EXACTO (`TRECE`) y una lista de columnas que no pueden volver; el orden pegado se conserva (`articulosOrdenados`).
>
> **Medido en el navegador contra el build de producción y datos de producción** (`_medir-referencia-simple.mjs` y `_medir-referencia-pedido.mjs`): **390 · 834 · 1024 · 1440 → 0 px de arrastre, 0 recortados, 0 blancos <44 px, 0 textos <12 px**, ficha y tabla (cerrada y abierta). Candados: `ventas-resumen-articulo.test.ts` (fixture `4G5004G030` EXACTO + el borde de la compra tardía + TERMO agotado "—"·17), `ventas-compras.test.ts` (Excel), `referencia-tabla-pedido.test.tsx` (100%·3 del agotado en negro) y `ventas-poda-textos.test.tsx` (**"El 90% se vendió" y "en vender el 90%" están PROHIBIDOS en pantalla**).


---

### Ventas › Referencia — el reloj se REINICIA cuando la bodega quedó en 0 (12-ago-2026)

> ⚠️ **DOS COSAS DE ESTA SECCIÓN QUEDARON SUPERADAS esa misma noche** — ver *"los TRES GRANDES pasan a ser de la ÚLTIMA LLEGADA"* más abajo: **(a)** *"Compré · Vendí · Stock siguen siendo los históricos TOTALES (72 · 61 · 12)"* — Compré y Vendí ahora son de la última llegada (36 · 25) y **solo Stock** sigue siendo el total de bodega; **(b)** la frase perdió el `→ me quedan 11 u` **y** el `→ va el 69% en 5 meses`, y quedó en `Llegaron 36 u en mar 2026 · vendo 8.7 u por mes`. **Todo el motor de llegadas (`medirTandas`, el umbral del cero, los tres vetos del timeline, el ritmo sin los meses vacíos) sigue vigente tal cual** — es la misma medida, mostrada en más lugares.

> 🩸 **EL TIEMPO DE VENTA SEGUÍA SUMANDO LOS MESES CON LA BODEGA VACÍA.** El caso de la captura de Daniel (`4G5004G001`, vistana): compró 36 u en oct-2025 (30 + 6 el MISMO día), las vendió TODAS en oct-nov, estuvo **dic-feb sin una sola unidad**, y en mar-2026 llegaron 36 más. La ficha decía *"Meses: 10 · de venta, desde oct 2025"* y *"Vendo 6.1 u por mes"*. Daniel, textual: *"no me hace sentido que me dice 10 meses de venta, entonces pense no comprar porque yo compro para 3 o 4 meses. pero me lo suma y me lo aplaza"*, y la regla la fijó él: *"si llego a 0 y llego mercancia, cual es la logica q me muestre 10 meses? me debe de mostrar la ultima (y mira q hubo dos el mismo dia (se tienen que sumar))"*.
>
> **EL MOTOR: una LLEGADA (episodio) se corta donde la bodega quedó en 0.** `medirTandas()` en `resumen-articulo.ts` recorre el **neto acumulado compras − ventas mes a mes** (la misma granularidad MENSUAL de todo el módulo, con los datos que la ficha ya tenía) y abre episodio **solo** cuando entra mercancía con el saldo en cero. Compras que llegan con **stock vivo — o el mismo día, o el mismo mes — se SUMAN** a la llegada abierta.
> - 🔴 **NO ES EL FIFO PROHIBIDO.** El FIFO repartía ventas ENTRE compras con stock vivo encima — inventado, nadie marcó las cajas. Acá el corte es un **hecho agregado**: si el stock tocó 0 antes de la siguiente compra, todo lo vendido hasta ahí salió de lo que había llegado hasta ahí, no hay nada que atribuir. **Dentro de una llegada todo sigue siendo agregado.**
> - ⚠️ **"Quedó en 0" = saldo ≤ `min(2, 10% de lo llegado)`** (`umbralTandaCero`). El 10% protege a las llegadas chicas: 2 en bodega de una de 8 u NO es cero (le queda el 25%); de una de 36 sí (94% vendido, la cola no cuenta). Medido: con 0 exacto serían 422 códigos en vez de 468 — quedarían fuera los que tienen 1-2 u de ajuste.
> - ⚠️ **CUÁNDO NO SE PUEDE AFIRMAR EL TIMELINE** (y entonces **TODO queda como siempre**): compras de **+3 años** (sus fechas no viajan, el saldo arrancaría mentiroso), **ventas anteriores a la primera compra**, o **"vendidas de más"** que pasen del ruido de ±2 (`TERMO` vendió 1.648 de 796: con el saldo en −852 cada compra "abriría llegada" sobre un cero falso). `NB2570001` y `TERMO` caen acá y **no cambiaron en nada**.
> - 🔴 **CON UNA SOLA LLEGADA NO CAMBIA NADA**: `armarFicha` solo activa el camino nuevo con **2+**; con una, `medirAvance`/`medirRitmo`/`medirVendidoMeses` se comportan EXACTAMENTE como antes (ancla extendida, agotado en la última venta, etc.).
>
> **LA FRASE, protagonista de la ficha** (`fraseLlegadaActual`) — 🔴 **la palabra "tanda" NO existe en pantalla**, Daniel rechazó ese formato: se dice "llegada" o la fecha a secas.
> ```
> Llegaron 36 u en mar 2026 → va el 69% en 5 meses → me quedan 11 u · vendo 8.7 u por mes
> La anterior (oct 2025): 36 u — se vendió toda en 2 meses          ← gris, debajo
> ```
> - **Viva** = *"va el X% en Y meses"* (gris, en curso). **Agotada** = *"se vendió toda en Y meses"* (negro, cerrada) y **sin "me quedan"**: la bodega quedó en 0.
> - ⚠️ **"me quedan N u" es de ESA llegada** (llegaron − vendidas), no el stock total. En `4G5004G001` dice 11 y Switch dice 12: **el cuadre NO se fuerza**, lo explica el aviso de siempre (*"Hay 1 unidad en bodega que no sale de ninguna compra registrada"*).
> - La historia (`textoLlegadaAnterior`) detalla **solo la anterior**; con 3+ suma *"· y N llegadas anteriores"* en gris sin enlace — el detalle de llegadas de hace años no decide la compra de hoy.
> - **NO hay predicciones** ("te dura ~2 meses"): los veredictos siguen PROHIBIDOS en este módulo.
>
> **LO DEMÁS, sobre la ÚLTIMA llegada:** las columnas **VENDIDO · MESES** de la tabla del modo pedido y del Excel (`medirVendidoMeses`, la misma función de siempre) → **69% · 5** para ese código, gris viva / negro cerrada; el **KPI grande "Meses" = 5** con subtítulo **"de venta · desde mar 2026"** (`pieGrandeMeses`, base `tanda-viva`). **Compré · Vendí · Stock siguen siendo los históricos TOTALES** (72 · 61 · 12). El **"Vendo X u por mes" excluye los meses SIN mercancía** (además del mes en curso, como siempre): 61 ÷ **7 meses con stock** = 8.7, no 61 ÷ 10 = 6.1 — es el MISMO timeline, no una segunda cuenta. El Excel **no ganó columnas**; solo la leyenda dice que Vendido/Meses son de la última llegada.
>
> **Medido contra producción** (`scripts/_verif-compras-referencia.ts`, ahora con `4G5004G001`): `4G5004G001` → llegadas `oct-2025: 36 u, vendidas 36, CERRADA, 2 m` + `mar-2026: 36 u, vendidas 25, viva, 5 m`; `4G5004G030` (una sola llegada, agotada) **sigue 100% · 2, sin un carácter de diferencia**; `CVM253CR02001` 80%·10, `NB2570001` 59%·10, `QD3958033` 30%·8, `40HM265032` 100%·23, `RETENCION` "—" y `TERMO` "—" **idénticos**. **Impacto medido** (`scripts/_diag-tandas-referencia.ts`, read-only, vistana): de **8.108 códigos**, **468 cambian de número** (2 llegadas: 432 · 3: 30 · 4: 6 — 151 con la actual viva, 317 agotada); 5.350 tienen una sola llegada y 2.290 no tienen timeline afirmable → **7.640 no se mueven**.
>
> **Medido en el navegador contra el build de producción y datos de producción** (`_medir-referencia-simple.mjs` en los 6 artículos y `_medir-referencia-pedido.mjs` con la tabla cerrada y abierta): **390 · 834 · 1024 · 1440 → 0 px de arrastre de página, 0 recortados, 0 blancos <44 px, 0 textos <12 px**. En la tabla se lee `4G5004G001 · 69% · 5` en gris (viva) contra `4G5004G030 · 100% · 2` en negro (agotada), una al lado de la otra.
>
> Candados: `ventas-resumen-articulo.test.ts` (el fixture `4G5004G001` EXACTO, mismo-día que suma, stock vivo que NO abre, cero que SÍ abre, el umbral chico/grande, los tres vetos del timeline, 3+ llegadas y la regresión "una sola = idéntico") y `ventas-poda-textos.test.tsx` (renderiza la pantalla y compara la frase carácter por carácter; **"Tanda " y "tandas anteriores" quedaron PROHIBIDOS**). Verificado por mutación: no sumar el mismo día rompe 4, que toda compra abra llegada rompe 5, que nunca corte en 0 rompe 12, dividir el vendo/mes por los meses vacíos rompe 4, activar el camino nuevo con una sola llegada rompe 4 y no cerrar el reloj de la llegada agotada rompe 9.


---

### Ventas › Referencia — los TRES GRANDES pasan a ser de la ÚLTIMA LLEGADA (12-ago-2026, noche)

> 🩸 **LA FICHA SE CONTRADECÍA CONSIGO MISMA, Y DANIEL LO VIO EN LA MISMA PANTALLA.** Sobre `4G5004G001`, textual: *"mira que sigue diciendo compre 72 cuando enverdad son 36"*. El #501 había puesto la frase y el KPI sobre la ÚLTIMA llegada, pero los tres números grandes seguían siendo el histórico:
> ```
> ANTES                                          AHORA
> Compré 72  Vendí 61  Stock 12  Meses 5          Compré 36  Vendí 25  Stock 12  Meses 5
>   ↑ (29 mar 36u · 5 oct 30u · 5 oct 6u)           ↑ las mismas 3 fechas
>                                                   72 u en total · 61 vendidas   ← gris
> Llegaron 36 u en mar 2026 → va el 69% en 5      Llegaron 36 u en mar 2026 · vendo 8.7 u por mes
> meses → me quedan 11 u · vendo 8.7 u por mes    La anterior (oct 2025): 36 u — se vendió toda en 2 meses
> ```
> Él eligió la salida entre las opciones que se le ofrecieron: *"(a) Los grandes pasan a ser de la última llegada: Compré 36 · Vendí 25 · Stock 12 — **que sea coherente**"*.
>
> 🔴 **NO ES UNA SEGUNDA CUENTA.** `tresGrandes(art, tandas)` recibe la MISMA `medirTandas()` que ya alimenta la frase, el reloj y el ritmo desde el #501, y `armarFicha` le pasa la misma medida a los cuatro. Si acá se volviera a calcular la llegada, dos definiciones del mismo episodio se separarían con el tiempo — hay un candado de mutación para eso.
>
> 🔴 **STOCK SIGUE SIENDO LA EXISTENCIA REAL DE BODEGA** (`switch_articulo_info.existencia`), nunca deducida y **nunca recortada a la llegada**. Lo eligió Daniel explícitamente. En `4G5004G001` dice **12** mientras la llegada da 36 − 25 = **11**: el cuadre NO se fuerza, como siempre, y la unidad la explica el aviso de siempre (*"Hay 1 unidad en bodega que no sale de ninguna compra registrada"* — de paso se le corrigió el verbo, decía "no salen" con "1 unidad").
>
> **UNA SOLA CIFRA POR CONCEPTO — de la frase se podó DOS veces, y las dos por lo mismo: decía números que ya estaban arriba.**
> - **`→ me quedan 11 u`**: era lo que quedaba DE ESA llegada mientras el grande Stock decía **12**. Dos cifras para *"¿cuántas me quedan?"* hacen desconfiar de las dos, y la que hay que creer es la de bodega.
> - **`→ va el 69% en 5 meses`** (y su gemelo cerrado *"se vendió toda en 2 meses"*): con los grandes ya de la llegada quedó repetido palabra por palabra — el 69% es el pie de Vendí y los 5 meses son el KPI "Meses". Es la misma poda del *"$16.56 tres veces"* de la fila de plata.
> - Lo que la frase SÍ aporta es la **FECHA** de la llegada (que ningún grande dice) y el ritmo. `fraseLlegadaActual` quedó en una línea. **La historia gris NO se tocó** (`La anterior (oct 2025): 36 u — se vendió toda en 2 meses`): habla de OTRA llegada, no repite nada. El estado sigue diciéndose con el peso de la letra (negro = agotada, gris = viva) y con el Stock.
>
> **EL HISTÓRICO NO SE PIERDE:** viaja en `grandes.historico` y se lee en chico bajo la lista de compras — **`72 u en total · 61 vendidas`** (`textoHistoricoTotal`). Con **UNA sola llegada** en toda la historia, esa llegada ES el histórico: `historico` sale `null`, la línea no se dibuja y la ficha queda **idéntica a la de ayer** (repetir el mismo número dos veces en la misma caja sería el defecto que este módulo viene podando).
>
> **COHERENCIA EN TODO EL MÓDULO, sin encabezados nuevos:**
> - **Tabla del modo pedido:** las celdas `Compré`/`Vendí` leían `art.cuadre` CRUDO — o sea que la misma fila decía *72 · 61* al lado de *69% · 5*. Ahora salen de `armarFicha`, la misma ficha que se abre al tocarla. `Stock` sigue siendo la existencia.
> - **Excel:** las filas ya salían de `f.grandes`, así que se corrigieron solas. **Los 13 encabezados NO se tocaron** (candado `TRECE`): matizarlos rompería cualquier planilla que apunte a ellos, y el que decide es el mismo criterio que ya rige VENDIDO·MESES desde el #501. Lo que se actualizó es la **leyenda de la hoja**, que ahora dice que `Compré`, `Vendí`, `Vendido` y `Meses` son de la última llegada cuando la bodega quedó en 0, y que `Stock` es SIEMPRE la existencia total.
>
> **Medido contra producción** (`scripts/_verif-compras-referencia.ts`, corre los MISMOS módulos puros): `4G5004G001` → **Compré 36 · Vendí 25 (el 69% de esa llegada) · Stock 12 · Meses 5**, frase `Llegaron 36 u en mar 2026 · vendo 8.7 u por mes`, histórico `72 u en total · 61 vendidas`. **`4G5004G030` (una sola llegada) → 36 · 36 (el 100% de lo comprado) · 0 · 2, sin un carácter de diferencia**; `CVM253CR02001` 120·96·24·10, `NB2570001` 935·552·345·10, `QD3958033` 180·54·126·8, `40HM265032` 280·279·0·23, `RETENCION` y `TERMO` (207% de lo comprado, sin tope) **idénticos**.
>
> **Medido en el navegador contra el build de producción y datos de producción** (`_medir-referencia-simple.mjs` en 7 casos —incluido el modelo `40HM265` con 43 tarjetas— y `_medir-referencia-pedido.mjs` con la tabla cerrada y abierta): **390 · 834 · 1024 · 1440 → 0 px de arrastre de página, 0 recortados, 0 blancos <44 px, 0 textos <12 px**. En la tabla se lee `4G5004G001 | 36 | 25 | 12 | 69% | 5` contra `4G5004G030 | 36 | 36 | 0 | 100% | 2`, y al abrir la primera la ficha dice los MISMOS cuatro números. El script de medición ahora **falla si aparece "me quedan" en pantalla**.
>
> Candados: `ventas-resumen-articulo.test.ts` (los grandes de la llegada, Stock = existencia real y ≠ llegaron − vendidas, el histórico visible, "no queda ninguna cifra rival de lo que me queda" y la regresión de **una sola llegada = idéntica**), `referencia-tabla-pedido.test.tsx` (renderiza la tabla real, lee las celdas y las compara contra la ficha que abre debajo) y `ventas-compras.test.ts` (la fila del Excel + la leyenda). Verificado por mutación: dejar los grandes en el histórico rompe 5, devolver el `me quedan` a la frase rompe 7, deducir Stock de la llegada rompe 5 y volver a repetir el % y los meses en la frase rompe 7.


---

### Ventas › Referencia — VENDIDO muestra el % real aunque pase de 100% (12-ago-2026, noche)

> 🩸 **DOS PANTALLAS DECÍAN COSAS DISTINTAS DEL MISMO ARTÍCULO, A TRES CENTÍMETROS DE DISTANCIA.** Daniel, con captura de `44D202G110` (vistana; compré 64, vendí 66, stock 0, una sola compra del 28-oct-2025): la tabla del modo pedido decía **`VENDIDO —`** y su propia ficha, justo debajo, decía **"el 103% de lo comprado"**. Textual: *"PORQUE NO SALE PORCENTAJE?"*.
>
> **El bug NO era el 103%: era la contradicción.** Y nació de lo de siempre — **DOS cuentas del mismo porcentaje**. `tresGrandes` lo calculaba sin tope (para la ficha) y `medirVendidoMeses` lo volvía a calcular con un guard `vendido <= comprado` (para la tabla y el Excel). Mientras nadie vendiera de más las dos coincidían; el día que pasó, se separaron.
>
> **EL ARREGLO, en dos partes:**
> - 🔴 **UN SOLO CAMPO.** `medirVendidoMeses` ya no calcula nada: **LEE `f.grandes.parteVendida`**, el mismo número que muestra la ficha. Ahora la coincidencia es por construcción, no por parecido — el candado de mutación exige que volver a calcularlo acá ponga el build rojo.
> - 🔴 **EL % SE MUESTRA AUNQUE PASE DE 100%.** Vender más de lo comprado no es "no calculable": es un **descuadre real** que el número INFORMA — dice *se vendió todo y además faltan compras por registrar*, que es justo lo que hay que ver. Esconderlo detrás de un "—" es peor. Lo explica el aviso de siempre, que ya existía y funciona: *"Se vendieron 2 unidades más de las que llegaron según los ingresos registrados"*.
>
> **El "—" queda SOLO para lo que de verdad no se puede dividir:** sin compras registradas con fecha (`RETENCION`), comprado 0, o **vendido negativo** (*"el −5% de lo comprado"* no es castellano). Esos tres siguen exactamente igual.
>
> ⚠️ **`TERMO` pasó de "—" a 207%** (vendió 1.648 de 796 compradas), y **es correcto**: su ficha ya decía "el 207% de lo comprado" desde siempre. El candado que fijaba `TERMO → "—"` se actualizó a la semántica nueva en los dos archivos (`ventas-resumen-articulo.test.ts` y el Excel en `ventas-compras.test.ts`) — era el candado el que estaba fijando el bug.
>
> **MESES no cambió, y su "—" sigue significando lo mismo:** solo aparece sin fecha de llegada utilizable. `44D202G110` da 9 (agotado, cerrado en su última venta) y `TERMO` 7.
>
> **Los tres dicen lo mismo (ficha · tabla · Excel), medido contra producción** (`scripts/_verif-compras-referencia.ts`, corre los MISMOS módulos puros):
>
> | Código | Ficha (pie de Vendí) | Tabla (VENDIDO · MESES) | Excel |
> |---|---|---|---|
> | `44D202G110` | el **103%** de lo comprado | **103% · 9** | 1,03 · 9 |
> | `TERMO` | el **207%** de lo comprado | **207% · 7** | 2,07 · 7 |
> | `RETENCION` | — | **— · —** | vacío · vacío |
>
> Y los patrón de siempre, **sin un carácter de diferencia**: `4G5004G001` 36·25 (69% de esa llegada)·12·5 · `4G5004G030` 36·36 (100%)·0·2 · `CVM253CR02001` 80%·10 · `NB2570001` 59%·10 · `QD3958033` 30%·8 · `40HM265032` 100%·23.
>
> **Verificado en el navegador contra el build de producción y datos de producción** (`_medir-referencia-pedido.mjs`, 12 filas reales): **390 · 834 · 1024 · 1440 → 0 px de arrastre, 0 recortados, 0 blancos <44 px, 0 textos <12 px**, tabla cerrada y abierta. La celda más ancha posible sigue siendo de 4 caracteres (`207%` mide lo mismo que `100%`), así que **no se tocó ni un ancho**. Leída en pantalla, la fila dice `44D202G110 | 64 | 66 | 0 | 103% | 9` y al abrirla la ficha dice `el 103% de lo comprado` con su aviso de las 2 unidades.
>
> **Candado en la otra dirección** (el que caza ESTE bug, no el que lo fijaba): `ventas-resumen-articulo.test.ts` trae el fixture `44D202G110` EXACTO y un **barrido de coherencia** que recorre los fixtures de siempre —vivos, agotados, con devoluciones, sin compra, vendido de más y con 2 llegadas— y exige que `medirVendidoMeses().parte` sea **el mismo campo** que el pie de Vendí y que los textos no puedan discrepar. `referencia-tabla-pedido.test.tsx` renderiza la tabla real, lee la celda, abre la fila y compara contra el pie de la ficha. Verificado por mutación: devolver el guard `vendido <= comprado` rompe 4, volver a calcular el % dentro de `medirVendidoMeses` rompe 5 y topear el % en 100% rompe 4.


---

### 🔴 Ventas › Referencia — UNA UNIDAD DE AJUSTE VALÍA 7 MESES Y 4 PUNTOS (25-ago-2026)

> Daniel, sobre `4LD230G110` (vistana): llegó el **5-ago-2025** (48 u, única compra), vendió **sep 1 · nov 32 · dic 15 = 48**, y **quedó 1 unidad**. Su hermano `4LD230G001` tiene la MISMA llegada y la MISMA venta pero stock 0. La ficha decía:
>
> ```
> ANTES                                   AHORA
> 4LD230G110  48 · 48 · 1 · 100% · 12     4LD230G110  48 · 48 · 1 ·  98% · 5
> 4LD230G001  48 · 49 · 0 · 102% ·  5     4LD230G001  48 · 49 · 0 · 100% · 5
> ```
>
> **Dos artículos idénticos con 7 meses de diferencia por una unidad de ajuste** — y uno diciendo 100% con mercancía en bodega al lado de la columna que dice 1.
>
> ⚠️ **NO SE AGREGÓ NINGUNA NOTA, PUNTO ÁMBAR NI AVISO.** Daniel rechazó explícitamente una versión con *"Falta registrar 1 compra"*, que además era **FALSA**: esa unidad entró por un **ajuste de inventario que él mismo hizo** (se vio en el kardex de Switch). **El sistema NO lee los ajustes de Switch, y por eso `Compré − Vendí ≠ Stock`.** Con los números nuevos el dato deja de mentir y no hay nada que explicar.
>
> ### 1 · EL RELOJ SE PARA CUANDO QUEDA LA COLA, NO EN EL CERO EXACTO
>
> 🔑 **NO ES UN UMBRAL NUEVO: ES EL QUE YA DECIDÍA CUÁNDO UNA LLEGADA SE AGOTÓ.** `umbralTandaCero(llegaron)` = `min(2, 10% de lo llegado)` existe desde el #501 y ahora lo REUSA `esColaDeBodega(existencia, llegaron)` para cerrar el reloj de MESES. Dos definiciones de *"quedó en 0"* se separarían con el tiempo.
> - El 10% protege a las llegadas chicas: **2 en bodega de una de 8 u NO es cola** (le queda el 25%); **1 de 48 sí** (98% vendido).
> - ⚠️ **Existencia DESCONOCIDA (`null`, Switch no tiene el código en el catálogo) NO es cola**: sin la foto de bodega no se puede afirmar que se agotó. Son 30 de 8.199 códigos en vistana.
> - **Existencia NEGATIVA (sobreventa registrada) SÍ es cola**: no queda nada.
> - Se aplica en los DOS lugares que decidían el agote: el gate de `medirAvance` y el cierre de la ÚLTIMA llegada en `medirTandas`.
>
> Daniel eligió explícitamente **5** (el tiempo en bodega hasta agotarse) y **no 2** (los meses en que de verdad se vendió).
>
> ### 2 · EL % SALE DE LO QUE DE VERDAD HUBO
>
> **`parteVendidaReal(vendido, quedan, comprado)` = `Vendí ÷ (Vendí + Stock)`**, no `Vendí ÷ Compré`. El denominador viejo era **lo REGISTRADO como compra**, y lo registrado no es lo que hubo.
> - 🔴 **CONSECUENCIA BUSCADA: el % queda amarrado al Stock POR CONSTRUCCIÓN.** Stock 0 ⇒ 100%; Stock > 0 ⇒ menos de 100%; y **el % ya no puede pasar de 100**. Medido en producción (vistana, 8.199 códigos): **394 códigos con más de 100% → 0**, y **43 que decían 100% con mercancía en bodega → 0**.
> - ⚠️ **ESTO SUPERA la decisión del 12-ago-2026** (*"VENDIDO muestra el % real aunque pase de 100%"*): `44D202G110` pasa de **103% a 100%** y `TERMO` de **207% a 100%**. Lo aprobó Daniel con su propio ejemplo (`4LD230G001`: 102% → 100%). **El descuadre lo siguen diciendo las columnas Compré/Vendí y el aviso de siempre** (*"Se vendieron 2 unidades más de las que llegaron"*), que es su trabajo — no el del porcentaje. **Lo que NO se aflojó es el candado que nació de ese bug: la tabla y la ficha siguen leyendo EL MISMO campo** (`grandes.parteVendida`), así que no pueden discrepar.
> - **El `"—"` queda para los tres casos de siempre**: sin compra registrada (`RETENCION`), comprado 0 y vendido negativo. Más uno nuevo: **`Vendí + Stock = 0`** (todo se fue en ajustes).
> - ⚠️ **Sin catálogo (`quedan == null`) se cae a `Vendí ÷ Compré`** — degradación documentada, no una segunda cuenta: es lo mejor que se sabe, y son 30 códigos que **ni siquiera muestran Stock** en pantalla, o sea que no hay columna que contradecir. Es el único camino por el que un % puede pasar de 100%.
>
> 🩸 **Y EL DEFECTO VOLVÍA POR LA PUERTA DEL REDONDEO.** `344 ÷ 345` es **99,7% y redondeaba a 100%** al lado de una columna Stock que decía **1**: la misma contradicción con dos decimales menos, en **10 códigos** medidos. `pctVendido()` topea eso: **con algo en bodega nunca se dice 100%**. ⚠️ El tope es de **UN solo lado** — 0,4% sigue redondeando a 0%, que es la convención de siempre de la celda. El 100% es una AFIRMACIÓN ("no queda nada") y la única fuente que puede hacerla es el Stock.
>
> ### 🔴 EL % TIENE UNA SOLA BASE EN TODO EL MÓDULO, Y POR ESO CAMBIARON DOS TEXTOS
>
> - **El pie de Vendí** decía *"el 80% de lo comprado"* (y *"de esa llegada"* con 2+ llegadas). Con el denominador nuevo eso sería **falso en la misma caja**: `4LD230G110` compró 48 y vendió 48 — *"el 98% de lo comprado"* al lado de esos dos números se lee roto. Dice **"el 98% de lo que hubo"**, una sola redacción para los dos casos.
> - **La línea de venta** decía *"En 10 meses va el 80% de la compra"* → **"En 10 meses va el 80%"**. Y `medirAvance` dejó de calcular su propio %: usa el MISMO `parteVendidaReal`. Con dos cuentas, la línea y el pie de la misma ficha podían discrepar — es el bug de `44D202G110` con otro disfraz.
>
> **Mockup aprobado:** https://claude.ai/code/artifact/94b52cea-95f1-4724-b79f-2472ee7693cd
>
> ### 3 · LA TABLA DEL MODO PEDIDO SE ORDENA POR COLUMNA
>
> Tocar el encabezado ordena. **`src/lib/ventas/referencia-orden.ts`** (módulo PURO), ciclo de TRES pasos:
>
> ```
> 1er toque → ordena (texto de la A, números de mayor a menor)
> 2do toque → invierte
> 3er toque → VUELVE AL ORDEN PEGADO
> ```
>
> 🔴 **EL DEFAULT SIGUE SIENDO `ordenarComoPegado`**, que existe para que Daniel lea la tabla con su Excel al lado. El sort es un **override**, y el tercer paso es lo que impide que un toque sin querer le deje el mapa perdido para siempre — el mismo criterio con el que la píldora de tramo del CXC se apaga al volver a tocarla.
> - 🔑 **EL SORT NO MIDE NADA**: ordena por los valores que la fila YA calculó desde `armarFicha` (`vm.parte`, `grandes.*`). Si volviera a leer el artículo, una columna podría ordenar por un número distinto del que pinta — hay mutación para ese caso exacto.
> - 🔴 **Los `"—"` van al FINAL en las DOS direcciones**: un artículo sin margen no es "el de margen más bajo", es uno del que no se puede decir.
> - **El desempate es el ORDEN PEGADO y sale gratis**: `Array.sort` es estable, así que dos filas con el mismo valor conservan el orden con el que entraron.
> - **El texto se compara CRUDO en mayúsculas, sin `localeCompare` con opciones** — el orden tiene que ser el mismo en el navegador, en Node y en el test (la misma decisión que ya rige `compararCodigos` y `ordenarCodigosAZ`).
> - **El encabezado es un botón de 44 px** (`min-h-[44px]`): esta tabla se usa en el iPad, con dedo. El chevron **no** es una columna ordenable.
> - ⚠️ **El "Bajar a Excel" sigue exportando el ORDEN PEGADO** (`articulosOrdenados` en `ReferenciaView`): es una decisión anterior y no se cambió de paso. Hay candado.
>
> ### Impacto medido contra producción
>
> `DOTENV_CONFIG_PATH=.env.local npx tsx -r dotenv/config scripts/_diag-vendido-meses-referencia.ts vistana antes|despues` (solo lectura; **cachea las filas crudas en `.diag-cache/` para que la segunda corrida NO le pegue a Supabase** — una auditoría no es motivo para saturar una base en compute Micro). Corre los MISMOS módulos de la pantalla y compara fila por fila:
>
> | | vistana, 8.199 códigos |
> |---|---|
> | cambian de número | **2.367** (VENDIDO 2.204 · MESES 56 · los dos 100) |
> | **no se mueven** | **5.832** |
> | con % **mayor a 100%** | **394 → 0** |
> | con **100% y mercancía en bodega** | **43 → 0** |
>
> **Y los dos hermanos** (`scripts/_verif-compras-referencia.ts`, que ahora los trae por defecto): `4LD230G110` → **48 · 48 · 1 · 98% · 5 meses (en venderse)**; `4LD230G001` → **48 · 49 · 0 · 100% · 5**. Los patrón de siempre: `4G5004G001` 36·25·12·**68%**·5 (era 69%: 25 de las 37 que hubo) · `4G5004G030` 36·36·0·100%·2 · `CVM253CR02001` 80%·10 · `NB2570001` **62%**·10 (era 59%: 552 de 897, no de 935) · `QD3958033` 30%·8 · `40HM265032` **100%**·23 (era 98%).
>
> ### Medición en el navegador
>
> **Los 3 anchos + el iPad acostado, contra el build de producción y con datos de producción** (`BASE=… node scripts/_medir-referencia-pedido.mjs` y `_medir-referencia-simple.mjs`, solo lectura): **390 · 834 · 1024 · 1440 → 0 px de arrastre de página, 0 recortados, 0 blancos táctiles bajo 44 px y 0 textos bajo 12 px**, en la ficha de los 6 códigos de siempre + los dos hermanos + el modelo `40HM265` con **43 tarjetas**, y en la tabla del modo pedido en **TRES** estados: cerrada, abierta y **ordenada**. En pantalla se lee `4LD230G110 | 48 | 48 | 1 | 98% | 5` justo encima de `4LD230G001 | 48 | 49 | 0 | 100% | 5`.
> - El script del modo pedido **falla si el encabezado tocado no se anuncia como ordenado** (`aria-sort`): sin eso el chequeo pasaría en verde con la flecha perdida.
> - 🩸 **GOTCHA DE MEDICIÓN QUE COSTÓ UNA VUELTA ENTERA, y es nuevo: MEDÍ EL BUILD DE OTRO AGENTE.** `next start -p 3479` falló con **EADDRINUSE** —otro worktree ya escuchaba ahí—, el proceso murió, y el medidor se conectó igual y midió la rama ajena: reportó `100% · 12` (los números VIEJOS) y "0 encabezados ordenados", o sea el bug intacto sobre código ya arreglado. **Antes de creerle a una medición hay que verificar que el servidor que contesta es el tuyo** (`lsof -nP -iTCP:<puerto> -sTCP:LISTEN` y el log del `next start`).
> - 🩸 **Y la cookie de medición se vence**: la página valida el `sessionToken` contra `user_sessions` y una vieja redirige al login — el medidor mediría una pantalla vacía. `node scripts/_cookie-medicion.mjs` toma prestada, **solo leyendo**, una sesión de admin viva.
>
> ### Candados
>
> `src/__tests__/lib/ventas-resumen-articulo.test.ts` (**118**, con los dos hermanos como fixture EXACTO: mismos meses, % distinto, y el caso de 3 en bodega que ya NO es cola), `ventas-referencia-orden.test.ts` (**11**, el ciclo de tres pasos y los "—" al final), `ventas-compras.test.ts` (el Excel, leyendo las celdas del `.xlsx`), `components/referencia-tabla-pedido.test.tsx` (**24**, RENDERIZA la tabla y toca los encabezados) y `components/ventas-poda-textos.test.tsx` (**38**, compara la ficha carácter por carácter).
> - **Varios candados CAMBIARON DE DIRECCIÓN porque fijaban lo viejo**: `40HM265032` exigía 99% (276÷280) · `TERMO` exigía 150% · `44D202G110` exigía "el 103% de lo comprado" · el pie de `4G5004G001` exigía "el 69% de esa llegada" · las tres frases con *"de la compra"*.
> - **Verificado por mutación, 22 de 22 cazadas** (`python3 scripts/_mutar-candados-referencia-cola.py`): la cola vuelve al cero exacto (en `esColaDeBodega`, en `medirAvance` y en el cierre de la última llegada) · una existencia desconocida se lee como cola · el % vuelve a medirse contra lo comprado · una existencia negativa resta de lo que hubo · sin catálogo se devuelve null · los grandes de la llegada vuelven a `parteDeTanda` · el agotado vuelve al guard `vendido <= comprado` · la línea de venta vuelve a calcular su propio % · el pie vuelve a decir "de lo comprado" · el pie deja de dibujarse · el Excel deja de decir de qué sale el % · **el redondeo vuelve a prometer 100% con algo en bodega** · la celda se salta el tope · el tercer toque no vuelve al orden pegado · el orden pegado deja de ser el default · los "—" van primero · los números arrancan al revés · la tabla ignora el orden · el encabezado deja de ser botón · el sort vuelve a medir por su cuenta.
> - 🩸 **TRES SOBREVIVIERON en la primera corrida y las tres eran huecos REALES, no falsos positivos**: no había un solo fixture con la ÚLTIMA llegada cerrada por cola (solo por cero exacto), ninguno con una compra viva donde `van ÷ comprado` difiriera del % nuevo, y en la tabla los tres artículos daban el mismo % por las dos cuentas. Se cerraron con casos nuevos, no aflojando la mutación.
> - 🩸 **El script de mutación aplica el reemplazo LITERAL con python, no con `perl -0pi -e 's|…|…|'`**: el código real tiene `||`, y con ese delimitador el patrón se des-escapa en una alternación con rama vacía que **se come el archivo entero** y produce un "SOBREVIVIÓ" falso. Restaura **por COPIA** (hay archivos NUEVOS y `git checkout` aborta el comando entero sin restaurar nada), **denuncia el patrón que no muta** en vez de darlo por cazado, **no lee un cero de vitest como "sobrevivió"** si la corrida no colectó tests, y trae una **mutación de CONTROL que a propósito no matchea**: si no sale ⛔, el denunciador está roto y todos los ✅ valen lo mismo que nada.
>
> ### Lo que NO se tocó
>
> El motor de llegadas (`medirTandas`, los tres vetos del timeline, el ritmo sin los meses vacíos) · que los TRES GRANDES sean de la última llegada y **Stock siga siendo la existencia REAL de Switch, nunca deducida** · el histórico en chico · la frase de la llegada y su historia gris (`fraseLlegadaAnterior` sigue con `parteDeTanda`: habla de un episodio CERRADO, donde el stock de hoy no dice nada) · las barras · la fila de plata y el FOB calculado · los 13 encabezados del Excel (candado `TRECE`) · la hoja Compras · el buscador y el orden pegado.

---

## Comisiones: un solo botón, y es PDF (9-sep-2026)

Daniel, textual: *«¿no podemos hacer un botón de PDF, ya que de PDF en la compu paso a imprimir?»* —
tiene razón: desde un PDF ya se imprime, así que dos botones para lo mismo sobran.

🩸 **Y el reporte no era un archivo.** Se dibujaba en HTML dentro de un portal a `<body>` y se llamaba a
`window.print()`: lo que aparecía era el **diálogo del navegador**, y «Guardar como PDF» quedaba
escondido adentro de un menú. Por eso «sale impresión directa».

**Ahora:** el detalle de un vendedor tiene **un** botón, dice **«PDF»**, y baja un PDF armado con jsPDF
(`src/lib/comisiones/pdf-comision.ts`). Lo que el papel DICE vive aparte, en el módulo puro
`src/lib/comisiones/reporte-comision.ts` — el mismo reparto que el papel del CXC y el de las guías.

**Lo que estaba resuelto y no se perdió:**

- 🔴 **El nombre del archivo** (`Comisión-Edwin-Vistana-2026-08`). Con `window.print()` lo ponía Chrome
  desde el `document.title`, que en toda la app es «Fashion Group»: los doce reportes de un cierre
  bajaban con el mismo nombre. Ahora lo pone el código, y sale de `nombre-archivo.ts`, el **mismo** que
  usa el Excel.
- 🩸 **El PDF de una empresa ya no se lleva el de otra pegado atrás.** Con el papel en HTML, si el
  detalle estaba abierto su hoja también vivía montada en `<body>` y entraba al mismo trabajo de
  impresión; había que taparla con una regla de CSS. Ahora el documento se arma **solo con las hojas que
  se le pasan** y el generador no lee el DOM: el defecto es estructuralmente imposible.
- **Sale igual desde el modal y desde el detalle de abajo** — antes lo garantizaba el portal; ahora, que
  las dos formas llaman al mismo generador. Lo mismo vale para la flechita ↓ de la celda.
- **La factura va LARGA** (`11-000003022`) y **la columna «Tipo» (FA/NC) se queda** en el papel: es el
  documento que se concilia contra Switch. En pantalla siguen cortas y sin Tipo.
- Los totales salen del RPC tal cual; lo único que se calcula es la resta de los descuentos **activos**.

**Retirado, no borrado:** `ComisionesDetalleModal` ya no monta `ImpresionComision.tsx`, que **queda sin
lectores y con nota fechada**. Lo que hay escrito ahí vale: la paginación calibrada midiendo
(`ROWS_PER_COL`), los anchos medidos con las cadenas reales de producción y —sobre todo— el porqué del
portal: un `<body>` con `position:fixed` **no pagina** en Chrome e imprime una sola hoja en silencio.

⚠️ **Los otros dos papeles del módulo no entraban en ese encargo** — «Descargar el mes» y «Descargar el
año» seguían imprimiendo la matriz en HTML con `imprimirComo`. Se pasaron el MISMO día, en el bloque de
abajo.

⚠️ **Pendiente de que Daniel lo mire:** el papel viejo apretaba las filas en **dos columnas tipo
periódico** (hasta 84 renglones por hoja); el PDF usa **una columna a lo ancho**, más legible pero con
menos filas por hoja (~33). Un mes largo puede ocupar una hoja más.

- Candado: `src/__tests__/lib/comisiones-un-boton-pdf.test.ts` (18) — incluye verificación **sobre el
  PDF real** (se lee el texto del archivo con `pdfjs-dist`).
- Cinco candados **cambiaron de dirección con nota fechada, ninguno se borró**: `comisiones-flecha` (dos
  pruebas: el generador y el aislamiento del reporte, esta última conservando como CONTROL la guardia
  del papel del MES, que sigue siendo HTML), `comisiones-forma` (el nombre del archivo; conserva como
  CONTROL que las dos vistas que siguen imprimiendo HTML usan `imprimirComo`),
  `comisiones-flecha-pantalla` (tres pruebas), `comisiones-forma-pantalla` (tres) y
  `comisiones-retirados-y-mayusculas` (el encabezado capitalizado del papel).
- Mutaciones: `scripts/_mutar-candados-papel-pdf.sh` (**17 mutaciones, 17 cazadas**, 2 controles).


## Comisiones: el papel del mes y el del año también son PDF (9-sep-2026)

Daniel, al preguntarle si pasaba también los dos botones de arriba, textual: *«Los paso a PDF también,
para que todo el módulo se comporte igual»*.

**Ahora:** los dos botones de la barra bajan un PDF armado por el sistema
(`src/lib/comisiones/pdf-tabla-comisiones.ts`), y **«Descargar el año» —que era Excel y nada más— quedó
con los dos formatos**, igual que el mes. Los rótulos son «Descargar el mes / el año en PDF» y «… en
Excel», los cuatro derivados de `rotuloDescargarPeriodo`: el «el mes» / «el año» sigue saliendo de un
solo lugar.

🔴 **NINGÚN NÚMERO SE MUEVE.** Medido con la RPC real contra producción, antes y después: las **27
celdas** (3 personas × 9 meses de 2026) dan **idénticas** y el total sigue en **$68.541,03** (Edwin
9.066,09 · Reynaldo 59.159,11 · Rodrigo 315,83). ⚠️ Ese total no es el $68.325,18 del 8-sep: **enero–agosto
están idénticos al centavo** (8.995,40 · 60.057,17 · 234,49, los mismos del 6 y del 8-sep) y lo que se
movió es **septiembre**, que sigue creciendo con producción nueva. Medición:
`scripts/_medir-comisiones-papel-mes-anio.mjs` (se saca una foto antes, otra después y se comparan celda
por celda).

**Lo que no se perdió:**

- 🔴 **El papel se arma de las MISMAS filas de la pantalla y con el MISMO pie** (`sumarPagable`): ni una
  suma nueva. El generador **no tiene una sola operación aritmética** —ni un `reduce`, ni un `fmtMoney`—
  y hay candado que lo exige.
- 🔴 **Los que no se pagan** (Oficina y Daniel Levy) siguen **escondidos en pantalla** detrás de «Ver los
  que no se pagan» y **siguen saliendo en el archivo**, en gris y con su «(no se paga)» — mientras el pie
  suma solo lo pagable.
- **El nombre lo pone el código** y es el **mismo del Excel del mismo período**
  (`comisiones-consolidado-2026-08`, `comisiones-vistana-2026`), para que los dos archivos se puedan
  poner uno al lado del otro.
- 🩸 **Un papel no se lleva otro pegado atrás**: el documento se arma solo con la tabla que se le pasa y
  el generador no lee el DOM. Se cerró estructuralmente el defecto que la hoja HTML tapaba con CSS.
- **El Excel de los dos botones no se tocó**: mismos exportadores, mismos nombres.
- **Parado o acostado se DERIVA de las columnas** (`orientacionPapel`): la matriz del grupo son 8 y se
  acuesta; la de una empresa son 6 y va parada. El día que nazca la séptima empresa el papel se acuesta
  solo.

🩸 **Y salió a la luz un defecto del PDF de AYER: el menos de la plata negativa no se leía.** La casa
escribe la plata negativa con `−` (U+2212, diccionario § 0) y la fuente base de jsPDF (helvetica con
`WinAnsiEncoding`) **no tiene ese carácter**: mangla el **renglón entero**. Medido en el archivo de
verdad, no en un harness — el reporte de un vendedor imprimía `−$250.00` como `" $ 2 5 0 . 0 0` y
arrastraba la línea consigo (`V e n t a s " $ 2 5 0 . 0 0 × 0 . 5 0 %`). 🔴 **Se cambia AL DIBUJAR, nunca
en el dato**: `textoDePdf` (`pdf-chrome.ts`) pasa el `−` a guion solo para el papel; la pantalla, el
Excel y las comparaciones del código siguen con el signo de la casa —el rojo de la nota de crédito, por
ejemplo, se decide con el texto CRUDO—. Es la misma solución que ya había tomado la planilla de
Asistencia con su fórmula del neto.

**Retirado, no borrado:** `ImpresionTablaComisiones.tsx` (la hoja HTML) y `lib/comisiones/imprimir.ts`
quedan **sin lectores y con nota fechada**. El segundo se conserva porque es la memoria del defecto: el
día que algo del sistema vuelva a imprimir por el navegador, el archivo no puede llamarse «Fashion
Group.pdf». Y el logo, la cabeza, el pie y los estilos de los dos PDF del módulo se unificaron en
`lib/comisiones/pdf-chrome.ts`: dos copias de la misma carrocería es cómo se llega a que un papel tenga
el logo y el otro no.

- Candados: `src/__tests__/lib/comisiones-papel-mes-anio.test.ts` (24, con verificación **sobre el PDF
  real** vía `pdfjs-dist`) · `src/__tests__/components/comisiones-papel-pantalla.test.tsx` (4, montando
  la barra y las dos vistas).
- Mutaciones: `scripts/_mutar-candados-comisiones-papel-mes-anio.sh` — **28 mutaciones, 28 cazadas**, con
  2 controles que sobreviven.
- Cuatro candados **cambiaron de dirección con nota fechada, ninguno se borró**: `comisiones-flecha` (el
  botón del año ya no cuelga de una condición —CONTROL al revés: la flechita por vendedor SÍ sigue
  colgando—; y el papel dejó de ser HTML, conservando como CONTROL que el archivo retirado guarda su
  guardia de CSS), `comisiones-forma` (las dos vistas ya no llaman a `imprimirComo`, con el CONTROL de
  que el módulo se conserva entero), `comisiones-flecha-pantalla` (el papel se lee del PDF y no del DOM)
  e `iphone-comisiones-encabezado` (el rótulo del PDF pasó de constante a función).


---

## Lo que decía CLAUDE.md hasta el 14-sep-2026 (movido acá, verbatim)

> El 14-sep-2026 CLAUDE.md pasaba de 333 mil caracteres (el tope del harness es 150 mil) y las instrucciones se cortaban a la mitad. Se dejó ahí un resumen de las reglas vigentes y el texto completo —mediciones, citas de Daniel, candados y mutaciones— se movió acá sin cambiar una palabra.

### Ventas, Referencia y Comisiones — [docs/postmortems/ventas-referencia.md](docs/postmortems/ventas-referencia.md)

- `switch_facturas` es la **fuente única de ventas**. Las **notas de crédito RESTAN**; sumarlas da exactamente el doble de las devoluciones de diferencia.
- Los **tipos de comprobante viven en `src/lib/ventas/tipos-comprobante.ts`**. Un tipo que Switch estrene y nadie clasifique **avisa** (regla 2, canal SISTEMA) en vez de valer CERO en silencio.
- 🩸 **Ventas › Resumen ya NO lleva píldora «Sincronizado»** (4-sep-2026). Vigilaba **3 empresas de 8** —`SWITCH_FACTURAS_EMPRESA_KEYS`, una lista escrita a mano que se quedó atrás del cron— y pintaba de VERDE un Resumen con Vistana o Fashion Wear congeladas. Daniel: *«¿de qué sirve tenerlo si ya el sistema corre fluido y si no me avisa por Telegram para arreglarlo?»*. Quien vigila las ventas es `src/lib/datos-frescos.ts`, que **DERIVA** su lista de `empresasConFacturas()` —las 8— y avisa por Telegram a las +24 h, más la regla de dos fallos seguidos. La constante se retiró; el candado (`textos-pendientes-284.test.ts`) cambió de dirección y trae CONTROL de que el Resumen sí se pinta.
- Referencia — los **TRES GRANDES son de la ÚLTIMA LLEGADA** (`medirTandas`). **Stock es SIEMPRE la existencia real de Switch**, nunca deducida, y el cuadre **no se fuerza**.
- 🔴 **El botón «Actualizar datos de Switch» de Referencia lo ve TODO el que entra al módulo** (4-sep-2026). 🩸 **Y desde el 11-sep-2026 SE VE DESDE QUE ABRES**: se dibujaba dentro del bloque de resultados, así que quien entraba y no buscaba nada no lo encontraba — justo lo contrario de lo que dice el aviso de novedades que esa persona tiene en pantalla. ⚠️ **Sin búsqueda no hay qué actualizar, y se DICE** («Busca un código primero — se actualiza la empresa de lo que encuentres»), como TEXTO a la vista y no en un `title`: el catálogo se trae **por empresa** y actualizar las 6 a ciegas no es opción (vistana sola midió **155 s / 8.122 artículos**, y son sesiones de Switch que tumban al cron de esa empresa). El Excel sigue apareciendo solo con resultados. Daniel: *«activa el botón de Referencia»*, *«referencia lo puede ver todos, y sin aviso»*. La ruta (`POST /api/ventas/referencia/actualizar`) siguió viva mientras su botón desapareció en el rediseño del 11-ago (`9b1899e1`) — colateral, no una decisión. Los roles salen de **`REFERENCIA_ROLES`** (`src/lib/ventas/referencia.ts`), UNA lista para la página, la búsqueda y el botón; tres copias a mano fue lo que dejó el POST en solo-admin. **Sin aviso** en pantalla, y con el **acelerador de Guías** (`SYNC_NOW_COOLDOWN_MIN` = 10 min, contra `switch_sync_log`): dos toques seguidos no abren dos sesiones de Switch. Candado: `referencia-boton-actualizar.test.ts`.
- Una **llegada** se corta donde la bodega quedó en la cola (`min(2, 10% de lo llegado)`). 🔴 **Nada de FIFO**: no se le atribuye una venta a una compra.
- **VENDIDO = `Vendí ÷ (Vendí + Stock)`** — amarrado al Stock por construcción, así que no puede pasar de 100% ni decir 100% con mercancía en bodega.
- El **FOB se calcula** (`CIF ÷ 1,10`, `fobEstimado()`); **no se usa el FOB de Switch**, que llega igual al CIF en el 93% de las líneas.
- El **divisor del Depurador** vale 0 ó 0.10–1.00 (`validarDivisor`): es la fracción del precio que representa el costo, no un porcentaje.
- **Las 6 empresas del grupo comisionan igual** (`comision_b2b_v8`, vía `lib/comisiones/rpc` con red a la v7, la v6 y la v5 mientras cada DDL no corra — la respuesta dice `version`, `exclusiones_aplicadas` y `alias_aplicado`): 0,5% sobre la **VENTA** de las facturas con `pct_utilidad > 20`. La utilidad es el **criterio de entrada**, no la base. Retenciones y `TCKCTA` quedan fuera.
- 🔴 **Hay CLIENTES QUE NO COMISIONAN para un vendedor concreto (3-sep-2026).** Daniel: *«crea configuración en comisiones para desactivar cálculos de clientes»* — grano **(empresa, cliente, vendedor)**, *«cliente vendedor»*, y aplica a venta y cobro: *«correcto, también venta»*. Tabla `comision_exclusion` (código del cliente + vendedor en `UPPER(TRIM())`, **soft delete firmado, nunca DELETE**, única solo entre ACTIVAS, RLS service_role), `comision_b2b_v7` = v6 byte a byte + `LEFT JOIN … WHERE ce.id IS NULL` en `ventas` y `cobros` (el detalle excluye lo mismo). Si otro vendedor le vende o le cobra al mismo cliente, ese otro **sí** comisiona. Se administra en **Comisiones › Configuración** (pestaña a pantalla completa del módulo `/comisiones`, **solo admin**, no está en la pestaña Comisiones de Ventas): «Tasas por vendedor» (venta y cobro por separado) y **«Clientes que no comisionan»** — nunca se dice «exclusión» en pantalla. Migración `20260912120000` (**aplicada el 3-sep-2026**) cargó las 11 de Daniel (17 filas, una por grafía de Reinaldo) y fijó a Reinaldo en **1 % / 1 %** (ya estaba así en producción desde el 26-ago). Medido ene–sep 2026: solo Reinaldo se mueve, Active Shoes −447,67 · Active Wear −151,19 · grupo −598,86. Candados: `comision-exclusion-v7.test.ts` (el SQL corriendo en pglite cuando está instalado) · `comisiones-configuracion-pantalla.test.tsx`; **29 mutaciones, 29 cazadas** (`scripts/_mutar-candados-comision-exclusiones-v7.sh`); medición `scripts/_medir-comision-exclusiones-v7.mjs`.
- 🔴 **UNA PERSONA, UNA FILA, UNA TASA — alias de vendedor (3-sep-2026, noche).** Daniel: *«¿por qué hay 4 Reinaldo?»*, *«llámalo Reynaldo y no Reinaldo»*. Switch manda el nombre de la misma persona distinto según la empresa y con tipeos (`REINALDO` · `REYNALDO` · `REINDALDO` · `REINDALDO ` con espacio), y `AGUAS` = `REY STOUTE AGUAS`. Tabla **`comision_vendedor_alias`** (`nombre_switch → vendedor_canonico`, en `UPPER(TRIM())`) + función **`comision_vendedor_canonico(text)`** (con alias la persona; sin alias el nombre **solo recortado**, así «Rodrigo» sigue cruzando). **Todo lo que agrupa por vendedor pasa por ahí primero**: `comision_b2b_v8` (= v7 con el alias, candado que compara los cuerpos), `comision_b2b_detalle` v5, la tabla de tasas (colapsó 9 filas → 5, `REYNALDO ESPINOSA` 1 %/1 %, trigger que canonicaliza lo que entre), las exclusiones (17 → 11 activas, las 6 repetidas apagadas con soft delete `migracion-alias-v8`, trigger), los descuentos fijos, y el lado Node (`aplicarAlias` en `lib/comisiones/alias.ts`, espejo de la función, fallando abierto). El canónico es **REYNALDO con Y**; en la pestaña Configuración se muestra capitalizado (`nombreVendedorEnPantalla`: «Reynaldo Espinosa»), sin nota de «N nombres». **Daniel Levy no aparece en «Tasas por vendedor»** (*«quítalo»*) — sigue en `VENDEDORES_SIN_PAGO` y en la tabla de comisiones, gris. Migración `20260913120000` (**aplicada el 3-sep-2026**). Medido ene–sep 2026 con el SQL real, por persona: **0 celdas cambian** (136 filas → 123; grupo 90.190,93 = 90.190,93); la fila de tasa `REINDALDO` con cobro **0 %** era un error que solo tocaba 2023 (+1.017,31) y 2024 (+327,79). 🔴 **Rey Stoute Aguas está RETIRADO de Comisiones** (3-sep-2026). Daniel: *«esconder rey stoute. si capitiliza reynaldo.»* y, corrigiendo la primera versión del cambio, *«te dije que eliminaras Rey Stoute Aguas.»* La matriz lo escondía por el nombre `AGUAS` dentro de la propia vista; con el alias llegó como `REY STOUTE AGUAS` y la fila volvió ($49,83 en 2026, todo en Vistana). Ahora la lista vive en **UN solo lugar, `src/lib/comisiones/retirados.ts`** (`VENDEDORES_RETIRADOS` = `REY STOUTE AGUAS` + la grafía `AGUAS` por si el alias falla abierto; `estaRetirado()` compara por el **canónico**, pasando el nombre por `aplicarAlias` primero) y la leen TODAS las superficies: matriz, Por empresa, tarjetas, modal de detalle, los tres Excel y Configuración (ni en «Tasas por vendedor» ni en el desplegable). **Ni en tablas ni en totales** (medido: total pagable 2026 82.109,56 → 82.059,73, exactamente su fila), y en pantalla no se dice nada de él: no existe. El servidor **rechaza con mensaje** (`AVISO_VENDEDOR_RETIRADO`, 400) una tasa (`PUT config`) o una exclusión (`POST exclusiones`) a su nombre. Su fila en `comision_vendedor_tasa` se **desactiva** (`activo = false`, **nunca DELETE**) con la migración `20260916120000_retirar_rey_stoute_aguas.sql` (aplicada el 3-sep-2026). **El capitalizado (`nombreVendedorEnPantalla`) aplica a las tablas, las tarjetas, el detalle (título y encabezado impreso) y el Excel**, no solo a Configuración: solo cambia cómo se MUESTRA («Reynaldo Espinosa», «Edwin», «Daniel Levy (no se paga)»; la oficina sigue «Oficina (DEFAULT)»); la clave de agrupación, `VENDEDORES_SIN_PAGO`, los descuentos y lo que viaja al detalle y al Excel siguen en mayúsculas, y 0 números cambian. Candados: `comisiones-retirados-y-mayusculas.test.tsx` · `comision-alias-v8.test.ts`; **32 mutaciones, 32 cazadas** (`scripts/_mutar-candados-comisiones-retirados-mayusculas.sh`); medición `scripts/_medir-comisiones-aguas-retirado.mjs`. **`COLABORADOR` también está retirado (3-sep-2026, Daniel: *«quita colaborador»*)**: no es una persona sino el usuario genérico de Switch en Vistana con el que se facturó el mostrador 2023-2025 (1.024 facturas, 827 recibos, todo Vistana, último documento 23-mar-2026); en 2026 le quedan 2 movimientos y la v8 le arma una fila de **−$5,28** (ene +1,72 por un cobro de $343,75 · mar −7,00 por una NC de $1.400), así que al retirarlo el total pagable **sube** 81.866,22 → 81.871,50. Sin tasa, sin exclusión, sin alias, sin descuento fijo: **no hace falta migración**; medición `scripts/_medir-comisiones-colaborador-retirado.mjs`, mutación «se quita COLABORADOR de la lista» agregada al mismo script (33 mutaciones). Candados: `comision-alias-v8.test.ts` · `comisiones-configuracion-pantalla.test.tsx`; **38 mutaciones, 38 cazadas** (`scripts/_mutar-candados-comision-alias-v8.sh`); medición `scripts/_medir-comision-alias-v8.mjs`.
- 🔴 **Las exclusiones distinguen VENTA de COBRO (3-sep-2026, noche).** Daniel: *«poder quitar comisiones en ventas o comisiones sin que tengan que ser de los dos»*, *«las 11 que ya cargamos quedan con las dos marcadas»*, *«arranca con las dos marcadas pero yo deselecciono»*. `comision_exclusion.excluye_venta` / `excluye_cobro` (`DEFAULT true`, CHECK «al menos una»); la v8 mira `excluye_venta` en `ventas` y `excluye_cobro` en `cobros` (el detalle igual). En pantalla dos casillas por fila (se cambian al momento, `PATCH ?id=`), y una fila con las dos apagadas **no se guarda y se avisa**. La lista va **agrupada por empresa** (encabezado + contador, sin columna Empresa) y el botón **«Configurar» de Por empresa se quitó** (*«configuración en dos lados»*): el chip es la única entrada. Con las dos marcadas las casillas no viajan en el POST (default de la tabla), así el alta sigue funcionando mientras la DDL no corra.
- 🔴 **Tres vendedores, tres papeles (3-sep-2026).** «Vendedor» de la factura (`switch_facturas.vendedor_nombre`) → comisión de **VENTA**. «Vendedor Recibo» = quien REGISTRÓ el pago (`switch_recibos.vendedor_registro`) → comisión de **COBRO**. «Vendedor de cartera» (dueño del cliente, `vendedor_cartera`) → **no alimenta ninguna comisión**. Daniel: *«el que vende a veces no es el que cobra. Edwin puede vender 50k a City Mall y Daniel o DEFAULT cobrar esa plata»*. Migración `20260911120000` (**aplicada el 3-sep-2026**); la v5 (cobro por cartera) se conserva para comparar. Medido ene–ago 2026: grupo +1.253,58 · Reinaldo +2.507,14 · Daniel +1.943,86 · Edwin −2.640,50.
- 🔴 **DEFAULT y DANIEL LEVY se calculan y se muestran, pero NO se pagan** (`VENDEDORES_SIN_PAGO`, `lib/comisiones/sin-pago.ts` — un solo lugar). Daniel: *«si yo cobro no le pago a nadie porque no me autopago»*. La fila queda gris con «no se paga», el pie dice «Total a pagar» y suma solo lo pagable; la fila `DEFAULT` se rotula **«Oficina (DEFAULT)»**, ya no «Sin asignar». Candados: `comision-cobro-quien-registro.test.ts` · `comisiones-no-se-paga.test.tsx`; **17 mutaciones, 17 cazadas** (`scripts/_mutar-candados-comision-cobro-v6.sh`); medición `scripts/_medir-comision-cobro-v6.mjs`.
- **Los descuentos se restan UNA sola vez, en el SERVIDOR** (`netearComisiones`); ninguna vista resta por su cuenta.
- 🔴 **UN DESCUENTO TIENE FECHAS — Y ES PARA EL PRÓXIMO, NO PARA EL DE HOY (6-sep-2026).** 🩸 `comision_descuentos_fijos` tenía OCHO columnas y **ninguna de fecha**, así que un descuento se resta en TODOS los meses, para siempre y **hacia atrás**. Las dos filas vivas son de Reynaldo en Fashion Shoes («Descuento» $1.400,00 + «Descuento de adelanto» $173,08 = **$1.573,08/mes**), creadas el 8-jul-2026 y restándose también en enero–junio. Daniel: *«no sé [qué era] pero hay que descontarlo así mensual»* y, al ver el cuadro del antes/después, **textual: «pero el descuento es indefinido. No hay hasta. Ponlo desde enero que se le descuenta esos 1500 y pico.»** → `desde = 2026-01-01`, `hasta` **NULL**. 🔴 **NINGÚN número de 2026 se mueve**: los 9 meses quedan como están y el total del año sigue siendo **$67.815,75** (medido por persona y por mes, 27 celdas, cero cambios — `scripts/_medir-descuento-vigencia.mjs`). 🔑 **El mecanismo es para el descuento que viene**: el que se cargue en octubre no puede aparecer restado en marzo. La tabla gana `desde` y `hasta`; el «hasta» **corta INCLUSIVE** (mismo criterio que Recordatorios) y es **OPCIONAL — dejarlo vacío es lo NORMAL**: el campo lo dice en su rótulo, la tabla muestra **«Sin fin»** (no «—», que se lee como dato faltante) y guardar sin él no pide ni avisa nada. Sin `desde`, la fila se comporta como siempre, así nada se apaga en silencio mientras la DDL no corra. El grano es el **MES**. Regla en un módulo puro (`src/lib/comisiones/vigencia.ts`), aplicada en `leerDescuentosEfectivos` **antes** de buscar la excepción del mes. Migración `20261007120000` (**pendiente de aplicar**).
- 🔴 **Los descuentos se administran en Comisiones › Configuración, en una TERCERA tarjeta «Descuentos» (6-sep-2026).** 🩸 Antes `comision_descuentos_fijos` **no tenía POST, ni PUT, ni DELETE en ninguna parte de la app**: las 2 filas se escribieron directo en la base y solo asomaban dentro del modal de detalle — la palanca que más plata mueve del módulo era la única que no se podía ver. Daniel: *«sí, minimalista»*. Campos: vendedor · empresa · concepto · monto · desde · hasta, **y nada más** (sin totales, sin explicaciones, sin chips). En pantalla se dice **«Descuentos»**, nunca «descuento fijo». Solo admin, ruta `/api/ventas/comisiones/descuentos-fijos`, **soft delete (`activo = false`), NUNCA DELETE**; el alta REVIVE una fila quitada con la misma llave (el único de la tabla no es parcial por `activo`). ⚠️ La excepción por MES (prender/apagar un descuento en un mes suelto) sigue en `/api/ventas/comisiones/descuentos`, que es otra cosa y otra lista de roles. La pestaña se partió en cuatro archivos (`src/components/ventas/comisiones-config/`): con la tercera tarjeta adentro pasaba las 800 líneas.
- 🔄 **Corregido el 15-nov-2026: desde el 4-oct-2026 Comisiones abre en el MES EN CURSO de Panamá** (Daniel: «quiero que en Comisiones y también en Multifashion se vea el mes en curso»; `ABRE_EN_EL_MES_EN_CURSO_2026_10 = true` en `lib/comisiones/mes-inicial.ts`), como Ventas y Multifashion, y se queda así; el mes cerrado queda a un toque. Lo de abajo es la regla del 6-sep-2026, ya superada:
- 🔴 **Comisiones abre en el ÚLTIMO MES CERRADO, y el «hoy» es el de PANAMÁ (6-sep-2026).** 🩸 Abría en el mes EN CURSO: medido el 5-sep, con 5 días de septiembre el bruto de las 6 era **$101,77** y el descuento entero se restaba igual, así que lo primero que se veía era **«Total a pagar −$1.471,31»**. Daniel eligió **«a»**: abre en el mes completo anterior y el mes en curso queda a un toque. 🩸 De paso, el mes lo decidía **el reloj del NAVEGADOR** (`new Date().getMonth()+1`), en el shell y en el selector de período; ahora los dos usan `hoyPanama` y el módulo puro `src/lib/comisiones/mes-inicial.ts` (enero abre en diciembre del año anterior). **Ningún cálculo cambia**: solo con qué período abre y qué meses quedan apagados.
- 🩸 **Se QUITÓ el interruptor «Activo» de «Tasas por vendedor» (6-sep-2026).** Daniel: *«quitarlo»*. MEDIDO: **no le quitaba la comisión a nadie** — `comision_b2b_v8` une la tabla de tasas **sin filtrar por `activo`** (el `t.activo = true` de la CTE `universo` solo arma la lista de quien NO vendió ni cobró nada; cualquiera con una venta o un cobro entra igual por el UNION y su tasa se aplica desde un LEFT JOIN sin filtro). Prueba: `REY STOUTE AGUAS` estaba en `activo = false` desde el 4-sep y **siguió comisionando los 9 meses ($49,83)**; solo desaparecía porque el navegador lo filtraba por la lista de retirados. 🔴 **La columna NO se dropea** (patrón de la casa): queda sin lectores ni escritores, y el GET/PUT de `/api/ventas/comisiones/config` dejaron de tocarla. Para sacar a alguien queda **UNA sola forma**: `src/lib/comisiones/retirados.ts`.
- 🔴 **MULTI FASHION HOLDING SALE DEL SQL: SE EXCLUYE POR CÓDIGO (D-108), CON UN COMODÍN DE «TODOS LOS VENDEDORES» (6-sep-2026).** 🩸 Vivía dentro de `comision_b2b_v8` como `f.cliente NOT ILIKE '%multi fashion holding%'` y `r.cliente_nombre NOT ILIKE …`: **203 facturas y 21 recibos de 2026** en las 6 empresas atados a un TEXTO que Switch puede cambiar con una letra, y la única exclusión de cliente que **no se veía en ninguna pantalla**. Va contra la regla de la casa (**la identidad del cliente es el CÓDIGO**). Daniel: *«debe de ser por código, ¿no?»* → sí. Pasa a `comision_exclusion` con `cliente_codigo = 'D-108'`, **venta y cobro**, **las 6 empresas**, y vendedor **`*`** = todos: enumerar los 5 nombres que hoy le venden (DEFAULT · Reynaldo · Edwin · Daniel Levy · Colaborador) no cerraba el agujero, porque **el día que un vendedor nuevo le facture esa factura vuelve a comisionar en silencio**. `*` y no una palabra («TODOS» podría chocar con el nombre real de alguien); en pantalla se dice **«Todos los vendedores»**, nunca el `*`. `comision_b2b_v9` = la v8 **byte a byte** salvo eso, con candado que compara los cuerpos (mismo patrón que `comision-alias-v8`); el comodín **no multiplica filas** (el JOIN sigue LEFT + `ce.id IS NULL`). Migraciones `20261008120000` (**pendiente**). **Medido con la RPC real, ene–sep 2026, las 6 empresas: la comisión por persona y por mes da IDÉNTICA** (56 pares, bruto $90.107,99 = $90.107,99); CONTROL sin las filas de D-108: 16 pares cambian. Medición `scripts/_medir-comision-v9-d108.mjs`; conducta probada con el SQL real en pglite (incluido el control al revés: si Switch le cambia el nombre, **la v8 le paga comisión y la v9 no**).
- 🔴 **El mes NEGATIVO se queda como está.** Reynaldo tiene **−$641,55** en Active Wear en agosto (devoluciones que superaron la venta del mes) y se muestra en rojo, sin una palabra de explicación y sin cambiar el cálculo. Daniel: *«c»*.
- Candados del rediseño (6-sep-2026): `comisiones-descuentos-vigencia.test.ts` · `comision-b2b-v9-por-codigo.test.ts` · `comisiones-mes-cerrado-panama.test.ts` · `comisiones-configuracion-descuentos.test.tsx` · `multifashion-cerrado-y-espejo.test.ts`; **44 mutaciones, 44 cazadas** con 2 controles (`scripts/_mutar-candados-comisiones-rediseno.sh`).
- 🔴 **El costo del Resumen incluye las notas de débito** (3-sep-2026): `switch_articulo_diario` no las trae y Active Wear agosto 2026 salió con costo **negativo** (−$44.483,03; utilidad mayor que la venta). El costo de las ND viene de `switch_factura_utilidad` (`switch_costo_unificado_v2` · `ventas_dashboard_summary_v2` · `ventas_dashboard_prev_same_period_v4`, migración `20260915120000`). **Ninguna lectura de costo del Resumen sale de `switch_costo_diario`** —su último día de cada mes vale $0 para siempre—; esa tabla solo alimenta el **cuadre mensual** (`cuadre-costo.ts`: >2 % y >$100 entre las dos fuentes → 🔧 SISTEMA, anti-loop 7 días por (empresa, mes), sin el último día del mes). Candados: `costo-con-notas-de-debito.test.ts` · `cuadre-costo.test.ts`; 24 mutaciones, 24 cazadas (`scripts/_mutar-costo-notas-de-debito.sh`).
- ⚠️ **Multifashion es OTRO módulo de comisiones y está bien como está — NO fusionar.** 🔴 Desde el 6-sep-2026 es **una opción más del único selector de empresa de Comisiones**, debajo de una línea y con la vista de Vendedoras de su módulo importada TAL CUAL. Daniel, textual: *«y multifashion es una empresa más. Así convive con el módulo, cambio mi opinión de que sea un espejo»* (antes había pedido un espejo en pestaña propia). **Convivir NO es fusionar**: se calculan distinto —el grupo paga 0,5 % solo sobre las facturas con más de 20 % de utilidad; Multifashion, 0,5 % sobre TODA la venta, sin ese filtro— y **nunca aparecen sumadas en un mismo número**. Medido en agosto 2026: Fashion Group **$5.978,55** contra Multifashion **$255,27** (Sheynee 92,67 · Jailine 68,83 · Milagros 67,62 · Jennifer 26,28 · Cindy −0,13). Candado: ni el consolidado ni la vista de una empresa nombran `american_classic`. **Multifashion no se tocó.**
- 🔴 **LA FORMA DE COMISIONES (6-sep-2026) — 17 cambios aprobados uno por uno, y NI UN NÚMERO SE MUEVE.** Medido con la RPC real contra producción antes y después: las **27 celdas** (3 personas × 9 meses de 2026) dan idénticas y el total sigue en **$67.815,75** (Edwin 9.037,17 · Reynaldo 58.544,09 · Rodrigo 234,49). Medición: `scripts/_medir-comisiones-forma.mjs`.
  - 🔴 **SE FUERON LAS CUATRO PESTAÑAS, en escritorio Y en celular.** Daniel: *«opino eliminar los tabs y dejar configuración como el depurador, estilo engranaje y ya… el merge de los tabs no es solo en el cel, sino también en desktop»*. En su lugar hay **UN selector de empresa**: **«Fashion Group»** (nunca «Todas» — *«en todas pon fashion group para no confundir»*), las **6** sueltas, una **línea sin rótulo** y **Multifashion**. El selector de empresa que vivía DENTRO de «Por empresa» se fue: eran dos controles para una sola pregunta, y en el iPhone la cuarta pestaña nacía cortada contra el borde. Un `?tab=` viejo y el `fg_comisiones_mode` guardado siguen llegando a su vista (`lib/comisiones/vistas.ts`).
  - 🔴 **Configuración vive en un ⚙ que está SIEMPRE, en el mismo lugar** (Daniel: *«a y con, para que no se sienta que desapareció un botón»*) — porque **no es de una empresa, es del módulo**. Solo admin, solo en `/comisiones`, y sigue siendo la única entrada.
  - 🔴 **UNA sola forma de decir «nada»: el GUION.** La misma fila mezclaba `—` y `$0.00`. Medido en septiembre 2026: la fila de Reynaldo tenía 4 celdas en `$0.00` y 2 en `—` con UN solo número que mirar. Con `$0.00` para todo la matriz sería una pared de ceros; con el guion queda a la vista lo único que importa. ⚠️ Una celda en cero **con descuento adentro SÍ muestra su número**: taparla escondería plata. Regla en `lib/comisiones/matriz-celda.ts`.
  - 🔴 **El descuento se VE en la celda**: debajo del neto, `$60.00 − $1,573.08` (septiembre 2026, Reynaldo en Fashion Shoes). Antes decía `−$1,513.08` y había que abrir el detalle para enterarse de que ahí dentro hay $1.573,08 restados. **Solo donde hay descuento.**
  - 🔴 **Los que NO se pagan (Oficina y Daniel Levy) van detrás de «Ver los que no se pagan (2)»** — $8.089,77 en 2026. 🔑 Arregla algo de paso: las filas visibles **no** sumaban el «Total a pagar»; escondiéndolas, lo que se ve suma exactamente lo que se paga. `VENDEDORES_SIN_PAGO` sigue siendo la fuente única, el cálculo no cambia y **el Excel los sigue llevando** con su «(no se paga)».
  - 🔴 **El detalle se abre ABAJO de la matriz, no encima**, con la celda tocada resaltada: la matriz son 3 filas y el modal tapaba justo lo que estabas mirando. ⚠️ **El modal se queda** (la vista de una empresa lo usa) y **las dos formas son el MISMO componente**; la hoja impresa viaja en un portal a `<body>`, así que imprimir sale igual desde las dos. Con **«Todo el año»** la celda no abre detalle y el pie lo dice: el reporte por vendedor es de UN mes.
  - 🔴 **«Todo el año» en el selector de período** (Daniel rechazó una columna fija de «2026»: *«lo verán todo el tiempo»*). **El año es LA SUMA DE SUS MESES**: la misma RPC mes a mes, neteada mes a mes por `netearComisiones` —la vigencia de un descuento puede empezar a mitad de año— y sumada en `lib/comisiones/acumular-anio.ts`. No hay una consulta «anual» aparte. El año en curso se corta en el mes en curso de **Panamá**. Medido: 72 llamadas (6 × 12) cuestan **143 ms** dentro de la base. **La tasa no se suma, se conserva la vigente.**
  - 🔴 **El detalle: el TOTAL ARRIBA** (pegado al título, con «Ventas $345.27 · Cobros $307.15» debajo en gris) — abría con 30+ filas y el número estaba al final. **La factura se muestra corta** (`3022`), con la MISMA regla de Guías (`lib/comisiones/factura-en-pantalla.ts`); ⚠️ **en el Excel y en el papel se queda LARGA** (`11-000003022`), Daniel: *«no»*. **Se fue la columna «Tipo» (FA/NC)** de la pantalla —la nota de crédito ya va en rojo y en negativo— y **se queda en el Excel y en el papel**, que es donde se concilia contra Switch.
  - 🩸 **El PDF se llamaba «Fashion Group.pdf»**: se imprime con `window.print()` y Chrome nombra el archivo con el `document.title`, que en toda la app es ese — los doce reportes de un cierre bajaban con el mismo nombre. Ahora es `Comisión-Edwin-Vistana-2026-08`, y el título **se devuelve como estaba aunque se cancele el diálogo** (`lib/comisiones/nombre-archivo.ts`, el MISMO nombre que usa el Excel del detalle).
  - 🔴 **El Excel del detalle: título en la fila 1, fila 2 VACÍA, encabezados en la 3 con FILTRO y fila fija.** Daniel: *«se puede mover a la fila 3 para separación y con filtro»* y, sobre los dos filtros posibles, *«como está entonces, filtro en facturas nomás»* — **UN solo filtro, sobre las facturas**; Cobros y el cierre se quedan sin él (una hoja admite un autofiltro y él lo sabe). La fila fija ya no está clavada en la 1: `excel-panel-fijo.ts` la **deriva del `ref` del filtro**. Y **la tasa del cierre es un número con formato de porcentaje**, no el texto `× 0.50%`: era la única columna que explicaba de dónde sale la comisión y la única que Excel no podía recalcular. ⚠️ **Las columnas siguen siendo CINCO** — nada de «% de utilidad» ni «Comisión» por línea (*«es a propósito»*).
  - 🔴 **Un cliente que no comisiona, en VARIAS empresas de una vez.** Medido: eran ~10 toques por empresa, **50 para cinco**, y ya estaba pasando (**D-104 cargado dos veces**, Active Shoes y Active Wear, por una sola decisión). Ahora el alta ofrece las 6 en pastillas y el servidor escribe **una fila por empresa** (el grano de la tabla no cambia); la que ya existía **no tira a las demás**. **50 → 12.**
  - 🔴 **Configuración tiene UN solo botón principal**: se fue «Guardar tasas» —un segundo botón negro compitiendo con «+ Agregar», y las tasas pedían guardar mientras las casillas de al lado se guardaban solas— y la tasa se manda **al salir del campo**, solo si cambió. **Se fue la columna «Desde»** de «Clientes que no comisionan»: decía «3 sept 2026» en TODAS las filas (el día en que se cargaron). `creado_en` sigue en la base.
  - 🔴 **Se fue la línea «N vendedores sin actividad este mes»**: un renglón para decir que no hay nada que decir. Y **contabilidad no ve el interruptor del descuento** (ya estaba así desde el 25-ago: el POST le contesta 403 y el toggle optimista revertía sin decir nada).
  - 🔴 **Los botones dicen QUÉ traen y el verbo es «Descargar»** (Daniel: *«a, pero descargar, no bajar, como esté en todos los módulos»*; medido: el sistema decía «Descargar» **23 veces** contra 5 formas raras). En Comisiones, **«Descargar el mes»** / **«Descargar el año»** y **«Descargar el detalle»**; y los 5 botones sueltos del sistema —CXC celular, Proveedores, Marketing, Referencia y Comprobantes— pasaron de «Exportar»/«Bajar» a **«Descargar»**, conservando qué descargan.
  - Diccionario § 0 aplicado al módulo: **nombre de empresa CORTO** («Vistana», no «Vistana International») en la matriz, las tarjetas, el detalle, Configuración y los nombres de archivo; **`text-sm` mínimo para los datos** en las tarjetas del celular (era el único lugar del módulo bajo el piso: 12 px).
  - Candados: `comisiones-forma.test.ts` · `comisiones-forma-pantalla.test.tsx`; **35 mutaciones, 35 cazadas** (`scripts/_mutar-candados-comisiones-forma.sh`, con 2 controles).

- 🔴 **DESCARGAR SIN ENTRAR AL DETALLE: LA FLECHITA DE LA CELDA (8-sep-2026).** 🩸 Bajar el reporte de un vendedor en una empresa costaba **CINCO toques** (tocar la celda → esperar → bajar al detalle → «Descargar el detalle» → cerrar), y otra vez por cada una de las seis empresas: el cierre de una persona eran ~30 toques. Ahora, **pegada al número y en gris**, va una **flechita ↓** con un menú de dos líneas —`Descargar en PDF` · `Descargar en Excel`— encabezado por `Reynaldo Espinosa · Fashion Shoes · Septiembre`. 🔴 **NINGÚN NÚMERO SE MUEVE**: medido con la RPC real antes y después, las **27 celdas** de 2026 dan idénticas y el total sigue en **$68.325,18** (Edwin 9.066,09 · Reynaldo 58.943,26 · Rodrigo 315,83) — ⚠️ el $67.815,75 del 6-sep ya no da porque **septiembre creció con dos días más de producción**: enero–agosto están idénticos al centavo (`scripts/_medir-comisiones-flecha.mjs` lo comprueba mes por mes).
  - 🔴 **LA FLECHA AGREGA UN CAMINO, NO REEMPLAZA NINGUNO.** Tocar el número sigue abriendo el detalle exactamente como antes; la flecha para el clic para que los dos convivan. **Una sola parada del clic**, en la caja que envuelve la flecha y su menú — ponerla también en el botón sería una segunda copia de la misma regla.
  - 🔴 **SOLO SE DIBUJA DONDE HAY ALGO QUE BAJAR**, y esa decisión **no se escribe dos veces**: `hayQueDescargar` (`lib/comisiones/descarga.ts`) se la pregunta a `celdaVacia`, la MISMA que decide si la celda dice `—`. Separarlas es cómo se llega a una flecha encima de un guion. ⚠️ Una celda en cero **con descuento adentro sí la lleva**: ahí hay plata.
  - 🔴 **TRES ALCANCES.** La flecha de una **celda** → esa empresa. La de la columna **Total** → **todas las empresas de esa persona en UN archivo** (una hoja por empresa, en el orden de las columnas). Los **dos botones de arriba** → el mes con **las 6 empresas**.
  - 🔴 **ARRIBA HAY DOS BOTONES: «Descargar el mes en PDF» y «Descargar el mes en Excel».** El Excel es **exactamente el de siempre** (la matriz consolidada, mismo archivo y mismo nombre); el PDF es esa misma matriz impresa, armada de las **mismas filas** que están en pantalla y con el **mismo pie** (`sumarPagable`) — ni una suma nueva. ⚠️ **«Descargar el año» se queda como está** (Excel y nada más): con «Todo el año» no hay PDF ni flechas, porque el reporte por vendedor es de **UN mes** (`comision_b2b_detalle` recibe year + mes) — la misma condición que ya apagaba el detalle.
  - 🔴 **SON LOS MISMOS ARCHIVOS DE SIEMPRE.** El Excel sale de `exportComisionDetalle` y el papel de `ImpresionComision`, con la MISMA lectura (`/detalle` + `/descuentos`) y el MISMO nombre (`nombre-archivo.ts`). No hay un generador nuevo. El de varias empresas se llama `Comisión-Reynaldo-Espinosa-**Todas**-2026-09` para no confundirse con el de una sola; el del mes reusa el nombre que ya tenía su Excel (`comisiones-consolidado-2026-09`).
  - 🩸 **IMPRIMIR CON EL NOMBRE CORRECTO PASÓ A UN SOLO LUGAR** (`lib/comisiones/imprimir.ts`): nació dentro del modal del detalle y la flecha imprime el mismo reporte **sin abrirlo**, así que una segunda copia sería una de las dos dejando el `document.title` de toda la app renombrado.
  - 🩸 **Y SOLO SE IMPRIME EL PAPEL QUE SE PIDIÓ.** Con el detalle abierto su hoja también está montada en `<body>`: sin el candado de CSS, el PDF de una empresa habría salido con el reporte de otra pegado atrás.
  - ⚠️ **En el celular la flechita también está** (las tarjetas son la matriz por debajo de 1024 px), y las tarjetas **siguen sin saber nada de rutas ni de archivos**: reciben la flecha ya dibujada por la vista, que es la dueña de la descarga.
  - 🩸 **El menú va en `DesplegableFlotante`, no en un `absolute`.** La tabla de la matriz vive dentro de un `overflow-x-auto`: un panel colgado de la celda lo habría RECORTADO justo en la fila de abajo (y subir el z-index no arregla eso). Lo cazó el barrido de la casa `desplegables-flotan.test.ts`.
  - ⚠️ **Decisión pendiente de Daniel**: «las 6 hojas» del botón de arriba se leyó como **las 6 EMPRESAS** (la matriz del mes en los dos formatos), no como seis reportes de detalle sueltos. Es lo único que quedó a interpretación.
  - Candados: `comisiones-flecha.test.ts` · `comisiones-flecha-pantalla.test.tsx`; **30 mutaciones, 30 cazadas** con 3 controles (`scripts/_mutar-candados-comisiones-flecha.sh`); medición `scripts/_medir-comisiones-flecha.mjs`. Tres candados **cambiaron de dirección con nota fechada, ninguno se borró**: `comisiones-forma` (el rótulo del Excel ahora sale de `rotuloDescargarExcel`, que le pega « en Excel» al MISMO `rotuloDescargarPeriodo`; y `imprimirComo` se exige en su módulo, con el CONTROL de que el detalle la sigue llamando) e `iphone-comisiones-encabezado` (dos botones en la barra, los dos con su rótulo del módulo puro).

- 🔴 **Con «Todo el año» y UNA empresa, tocar una fila NO abre el detalle** (11-sep-2026): `ComisionesPorEmpresaView` aplica el MISMO candado que Fashion Group (`conDetalle = !esTodoElAnio(mes)`) — la fila deja de ofrecerse como tocable y el pie dice «Elige un mes para ver el detalle». 🩸 Abría el detalle y mostraba el error crudo «mes inválido (1..12)». Candado: `comisiones-por-empresa-todo-el-anio.test.tsx`.
- 🔴 **El espejo de Multifashion recibe el AÑO ELEGIDO** (`<VendedorasSubtab selectedYear={year} />`). 🩸 Iba `inicial.year`: en enero `periodoInicial` abre en diciembre del año anterior y el ranking salía sobre el año pasado con «Diciembre (en curso)» sobre un año cerrado. Candados: `multifashion-cerrado-y-espejo.test.ts` · `multifashion-rediseno.test.ts` (cambió de dirección con nota).

- 🔴 **`clientes_master` es el directorio del GRUPO y SOLO del grupo.** El sync pide por **INCLUSIÓN** (`.in("empresa_key", EMPRESAS_DEL_GRUPO)`), nunca excluyendo a las que sobran: la tabla **no tiene `empresa_key`** —una fila por CÓDIGO— así que adentro un cliente de Boston es indistinguible de uno del grupo.
- 🔴 **LA IDENTIDAD DEL CLIENTE ES EL CÓDIGO.** Daniel: *«se debería de usar el código del cliente, ya que todos los D-24 por ejemplo son de City Mall across mis 6 empresas»* — medido: **138 de los 147** códigos del grupo aparecen en las 6 empresas con el MISMO nombre. El camino es `switch_facturas (empresa_key, cliente_switch_id)` → `switch_clientes` → `codigo` → `clientes_master.codigo`. Ese par es **único por construcción**: no puede multiplicar una factura.
- 🔴 **Nadie une `clientes_master` por `nombre_normalized`, y NO hay fallback por nombre.** Un LEFT JOIN por nombre contra una tabla con homónimos **multiplica la factura** y el SUM la cuenta dos veces. Un fallback sería un camino muerto: medido, las 370 facturas (4,52%) que no cruzan el puente traen un `cliente_switch_id` **viejo**, valen $3.817,74 (0,07%) y caen a «Otros clientes» con fallback y sin él. Lo que se prohíbe es el JOIN, **no** los nombres repetidos —dos clientes pueden llamarse igual y eso no es un error—.
- ⚠️ **`TCKCTA` es el único código que miente** (`CONTADO` / `VENTAS` / `VENTAS LOCA` según la empresa) y no es un cliente: es el mostrador. No junta seis mostradores en una fila porque **el grano de los rankings es (cliente, EMPRESA)**; se reconoce por CÓDIGO (`esMostrador`), nunca por nombre.
- **Ventas › Clientes ofrece LAS SEIS** (`EMPRESA_PILLS` derivada de `B2B_EMPRESA_KEYS`), nunca una lista escrita a mano. Boston y Multifashion no están: sus clientes viven en su propio módulo.
- 🔴 **«vs 2025» compara contra los MISMOS DÍAS del año pasado** — la misma regla de Multifashion y del resumen de ACS, aplicada al año: el año anterior se corta en la misma fecha que el último día cargado del año en curso (nunca después de HOY en Panamá), y el 29-feb cae en el 28. Cortar por MES (`mes <= max_mes`) comparaba ocho meses contra nueve y a D-108 lo mostraba +3% cuando crecía +36% (3-sep-2026; 37 clientes cambiaban de número y 6 de signo). «Compras <año>» no se recorta. Migración `20260909120000` (**aplicada el 3-sep-2026**), espejo `clientes-corte-comparativo.ts`.
- 🔴 **La regla de los mismos días aplica a TODAS las comparaciones «vs año pasado», no solo a Clientes** (3-sep-2026). **Definición única en `src/lib/ventas/clientes-corte-comparativo.ts`** (`corteVsAnioAnterior` · `ventanaUnAnioAntes` · `unAnioAntes`): corte = último día CARGADO del período en curso, nunca después de HOY en Panamá; un año antes, 29-feb → 28-feb; un período cerrado va entero contra entero. Una auditoría medida contra producción encontró **seis lugares** sin la regla, cada uno con su error: **Resumen › Anual** comparaba 2026 hasta hoy contra ene–sep ENTERO de 2025 (el grupo decía −7,0% y crecía **+2,5%**; 5 de 8 empresas cambiaban de signo) · **Resumen › Mes×año** y **Vista General › Ventas** comparaban lo que va del mes contra el mes entero (Boston −93,5% en pantalla, **+2,2%** real) · **Productos** (Ventas y Multifashion) cortaba en HOY cuando `switch_articulo_diario` llega hasta AYER (Multifashion sep +4,2% → **+46,1%**; `ultimoDiaArticuloDiario` trae el MAX(fecha) y es parámetro OBLIGATORIO de `productosRangoComparativo` / `rangoComparativo`) · **Multifashion › Vendedoras** decía «vs año pasado» y compara contra el MES ANTERIOR — por decisión de Daniel se arregló el RÓTULO («Δ vs julio 2026», `vendedoras-rotulo.ts`), no la comparación · la RPC `ventas_dashboard_prev_same_period` cortaba en **UTC** (Fashion Wear la noche del 12-may: +1,3% → **+45,1%**; 30 noches así en 2026) → `_v3` corta con `multifashion_hoy_panama()` / `mf_panama_date`, migración `20260910120000` (**aplicada el 3-sep-2026**; el código caería a `_v2` si faltara). Las tres pantallas del Resumen comparten UNA lectura (`prev-same-period.ts`). Candados: `mismos-dias-todas-las-comparaciones.test.ts` · `multifashion-productos-corte-cargado.test.ts` · `resumen-mes-anio-mes-en-curso.test.tsx` · `multifashion-vendedoras-rotulo.test.ts`; **26 mutaciones, 26 cazadas** (`scripts/_mutar-mismos-dias-6-lugares.sh`); medición: `scripts/_diag-mismos-dias-6-lugares.ts` (antes/después a mano) y `_verif-mismos-dias-6-lugares.ts` (con el código real).
- Candados: `clientes-master-solo-del-grupo.test.ts` · `ventas-clientes-las-seis-empresas.test.ts` · `clientes-vs-anio-anterior-mismos-dias.test.ts`.

### Vista General y Ventas — el mes es el de Panamá (11-sep-2026)

- 🔴 **Vista General** decidía su mes con el reloj del **NAVEGADOR** (`new Date().getMonth()`): un iPhone en otra zona horaria abre el mes siguiente antes de tiempo. **Ventas** lo decidía con el reloj del **SERVIDOR**, que en Vercel corre en **UTC**: las últimas 5 horas de cada día —después de las 7 p.m. de Panamá— el día UTC ya es el siguiente, así que cada **31** le pedía a Multifashion el mes que viene y la noche del **31-dic** la página abría en el año nuevo, vacío. Las dos pasan a `hoyPanama()`, la única fuente de «hoy» de la casa. Es el mismo defecto ya corregido en Comisiones (6-sep) y en `ventas_dashboard_prev_same_period_v3` (3-sep). ⚠️ **Ningún cálculo cambia**: solo con qué período abre cada pantalla. Candado: `mes-de-panama-vista-general-y-ventas.test.ts`.

**El módulo Ventas, los 13 cambios (11-sep-2026).** Daniel aprobó uno por uno los trece puntos del mockup «Ventas, ahora vs después». 🔴 **NINGÚN TOTAL DE VENTA SE MUEVE**: medido con la RPC real y con la capa TS antes y después (`scripts/_medir-ventas-13-cambios.mjs` · `_medir-ventas-totales-ts.ts`): agosto de las 8 = **$788.475,49** y el año, idéntico al centavo a la misma hora ($6.430.087,46 a las 4 p.m.; los $6.427.806,78 del mediodía son la misma suma con menos horas de venta). Lo único que cambia de valor es la utilidad y el margen del mes en curso (#5), y eso está medido empresa por empresa. Detalle completo en `docs/estado-actual.md` (11-sep, noche).

- 🔴 **UN SOLO SELECTOR DE PERÍODO ARRIBA, que manda en las tres pestañas** (`src/lib/ventas/periodo.ts`, mismo patrón que Multifashion): `Año 2026 · 2025 · … · Últimos 12 meses · Últimos 6 meses`. Vive en la URL (`?periodo=` = `2026` · `u12` · `u6`) y se recuerda por usuario (`fg_last_ventas_periodo`); la URL manda, después la memoria, después el año en curso de **Panamá**. 🔴 **Cada pestaña ofrece SOLO lo que sabe servir** y un período que no sirve cae al año en curso: Resumen solo años (es la matriz de UN año); Productos años y las dos ventanas; Clientes años **y las ventanas solo cuando la vista las trae** (`ventanasDisponibles`, lo dice el SERVIDOR con las filas, nunca una lista a mano). 🩸 Había TRES controles de tiempo (el año suelto, «Clientes: últimos 12 meses» y el «Período» propio de Productos con un párrafo explicando que el año de arriba no aplicaba): los tres se retiraron, y con ellos la línea «8 empresas · cierre Ago (mes en curso Sep)» y el «Ene–Sep 2026 · vs 2025» repetido en las cuatro tarjetas (contra qué compara queda en el `title` del delta y en el pie de la matriz). La caja del mes dice «Septiembre · $… ▼ 50% · **vs $… en 2025**» — el «vs» SE QUEDA, Daniel lo pidió.
- 🔴 **Total y Proyección van FIJAS a la derecha** de la matriz (`data-col-fija`, `position: sticky`, fondo sólido y una sombra fina), con Empresa fija a la izquierda como siempre: cuando la matriz arrastra, lo que se pierde de vista son los meses del medio, nunca las dos columnas que más se miran.
- 🔴 **«Utilidad» y «Margen %» se fusionaron; «Trimestral» y «Anual» se retiraron.** Queda `Ventas · Utilidad`, y en Utilidad cada celda lleva debajo, chico y gris (`data-margen-celda`), el margen % del período. Medido: en Clientes, Utilidad y Margen % montaban el MISMO componente con la misma consulta y solo cambiaba el orden inicial. El detalle anual se abre tocando la empresa (histórico mes × año, que conserva su control de tres métricas). `ResumenAnual.tsx` y `/api/ventas/resumen-anual` se retiraron; `?modo=margen` guardado llega a `utilidad` (`modoHeredado`).
- 🔴 **EL MARGEN DEL MES EN CURSO DEJA DE MEZCLAR LA VENTA DE HOY CON EL COSTO DE AYER** (`src/lib/ventas/margen-mes-en-curso.ts`). 🩸 La RPC arma el mes con la venta hasta el instante y el costo de `switch_articulo_diario`, que llega hasta AYER: Vistana se veía **28,6 %** y con el mismo corte es **22,8 %** (venta hasta el 10-sep $56.418,00, costo $43.548,58); el grupo, 32,1 % contra 29,8 %; y el día 1 de cada mes el margen salía **100 %**. Daniel: *correcto y un día viejo*. La utilidad y el margen del mes en curso se calculan hasta el ÚLTIMO DÍA CON COSTO y el pie lo dice («Utilidad y margen de septiembre al 10 de septiembre, el último día con costo cargado»); **la VENTA del mes sigue siendo la de hoy**. El corte lo trae la RPC `ventas_mes_en_curso_corte_costo` (migración **`20261120120000`, pendiente de aplicar**; aditiva, no toca ninguna RPC); mientras no corra la lectura falla ABIERTA y el Resumen se comporta como hoy. Medido el 11-sep-2026 por empresa (margen hoy → con corte): Vistana 28,6 → 22,8 · Fashion Wear 27,6 → 27,6 · Boston 43,5 → 43,2 · Fashion Shoes 30,0 → 28,2 · Multifashion 36,4 → 31,6 · Active Wear, Active Shoes y Joystep sin cambio.
- 🔴 **Los tres botones dicen «Descargar en Excel» y bajan LO QUE ESTÁ EN PANTALLA** (`src/lib/ventas/descarga.ts`): el del Resumen baja la matriz en el modo elegido (el de Ventas es byte a byte el de siempre; el de Utilidad lleva la utilidad por mes y el margen del año), y **hay botón en el celular**, donde no había. Cada descarga se anota en `activity_logs` (`descarga_excel`, módulo `ventas`, con la pestaña adentro) — 🩸 medido: de Ventas no había NI UNA fila en 90 días. Daniel: *«sí»*.
- 🔴 **Clientes elige empresa con un DESPLEGABLE** (Daniel: «B»), no con siete píldoras. 🔴 **La primera opción dice «Todas las empresas»** porque la lista son solo las 6 del grupo; **«Fashion Group» solo cuando la lista mezcla grupo y no-grupo** (Comisiones, con Multifashion). La regla vive en `src/lib/ventas/rotulo-empresas.ts` (`rotuloDeTodas`), con candado en las dos direcciones, y las seis se DERIVAN de `B2B_EMPRESA_KEYS`.
- 🔴 **Ventas › Clientes se refresca con cada sync de facturas y dice de cuándo son los datos.** 🩸 `clientes_empresa_12m_vw` es una vista MATERIALIZADA (aunque termina en `_vw`) que se refrescaba a las 2:35 a.m.: al mediodía City Mall decía **$1.256.838,89** en Ventas y **$1.260.018,89** en su ficha — faltaban los $3.180,00 de esa mañana y ningún rótulo lo decía. Ahora la refresca `switch-sync tipo=facturas|all` cuando alguna de las 6 del grupo terminó bien (cero crons nuevos; tolerante: un tropiezo no marca el sync como fallido), y los TRES caminos que la refrescan (el sync, «Actualizar ahora» y el cron de las 07:35) dejan la marca `clientes-vw-refrescada` en `cron_heartbeats` por `src/lib/ventas/refrescar-vista-clientes.ts` — está en `HEARTBEATS_NO_CRON` (es una marca de agua, no un cron). La pestaña dice «115 clientes · datos de hoy 10:00 a.m.» (`lib/ventas/frescura.ts`, hora de Panamá); sin marca no dice nada.
- 🔴 **La columna dice QUÉ período suma**: «Compras · Año 2026» / «Compras · Últimos 12 meses» (`rotuloCompras`), y «vs 2025» / «vs año anterior». El desplegable «Clientes: últimos 12 meses / con compras en 2026» se retiró: en Utilidad no hacía nada y en Ventas su segunda opción era lo mismo que no abrir los «N clientes sin compras» plegados al final. ⚠️ Las ventanas de Clientes salen de la migración **`20261121120000`** (**pendiente de aplicar**: agrega `compras_12m/_prev` y `compras_6m/_prev` a la MV y a la vista agregada, ADITIVA, `compras_ytd` y `delta_vs_2025` byte a byte); mientras no corra el servidor sirve el año y lo dice (`ventana: null`), y el selector ofrece solo años en Clientes. **Nunca se rotula un período que no se sumó.**
- 🔴 **«Nuevo» en vez de «+0 %»** para el cliente sin base comparativa (`delta: null`; antes llegaba como `0` y 34 de 116 se veían estancados — la rama `NO_COMPARATIVE` existía y nunca se alcanzaba). Va al final al ordenar por cambio. **El porcentaje grande (+30994 %) SE QUEDA** — Daniel: *«deja el porcentaje para que todo tenga una misma línea»*.
- 🔴 **Multifashion salió del selector de Ventas › Productos** (`PRODUCTOS_EMPRESAS` deriva de `B2B_EMPRESA_KEYS`): no tiene ni una fila en `switch_factura_lineas`, así que su «quién lo compra» salía siempre vacío, y esa información vive en su propio módulo. **Boston NO entra** (Daniel: «NO»), aunque tiene 18.186 renglones — el comentario que decía «no se backfilleó» era falso y se corrigió. Se retiró el aviso «para mirar un año elige "Año en curso" o un mes» (mandaba a un selector que no existía desde el 24-ago) y queda **UN solo** descargo de «sin las ventas de mostrador» (con cliente puesto, la línea de arriba; sin cliente, el pie de «Quién lo compra»).
- 🔴 **La puerta de atrás se cerró**: las 6 rutas de datos de Ventas que aceptaban `contabilidad` (y `/v2/status`, que aceptaba `secretaria`) son solo `admin`, como la pantalla; `/api/ventas/v2`, `/v2/status`, `/años` y `/ventas/reporte` (que solo redirigía; ahora es un redirect en `next.config.js`) se retiraron con cero llamadores; los 16 componentes de Comisiones y los 3 de Referencia se mudaron a `src/components/comisiones/` y `src/components/referencia/` **sin cambiar ninguna pantalla**; y la búsqueda global dejó de ofrecerle «Ventas» a contabilidad, que no puede abrirlo. Candado: `ventas-puerta-cerrada.test.ts` (deriva las listas con glob).
- ⚠️ **Decisiones pendientes de Daniel**: aplicar las dos migraciones (`20261120120000` el corte del costo; `20261121120000` las ventanas de Clientes); y en Clientes › Utilidad el período sigue siendo el año (la ruta de utilidad no tiene ventanas) — la pantalla lo dice («· Año 2026»).
- Candados: `ventas-selector-periodo-unico.test.ts` · `ventas-resumen-13-cambios.test.tsx` · `ventas-clientes-desplegable-y-nuevo.test.tsx` · `ventas-clientes-periodo-y-frescura.test.ts` · `ventas-productos-selector-unico.test.tsx` · `ventas-puerta-cerrada.test.ts`. Cambiaron de dirección con nota fechada, ninguno se borró: `ventas-tres-pestanas` (dos modos; el selector único; sin `alcanceDeLaPestana`), `ventas-coherencia-modulo` (sin Trimestral/Anual/Margen % en las dos caras; el desplegable de empresa), `ventas-rotulos-espanol` (las tarjetas sin el período; «Compras · Año 2026»), `ventas-resumen-cierre-del-anio` (el «vs 2025» al `title`; «MARGEN»), `ventas-proyeccion-meses-gris` (sin Trimestral), `ventas-productos-precio-periodos` y `ventas-productos-filtro-cliente` (el período por prop; un solo descargo), `ventas-clientes-lista-entera`, `ventas-clientes-las-seis-empresas` y `ventas-vista-general-ipad` (el Select; sin universo), `mismos-dias-todas-las-comparaciones` (la ruta Anual retirada; la regla en `prev-same-period`), `swr-datos-del-servidor` (el período del servidor), `pct-variacion` (el espejo de la regla de la vista, con motivo), `excel-encabezados-fila-1` (28 → 29 hojas: la de Utilidad), `barras-pegajosas`, `textos-pendientes-284`, `articulo-info` y `costo-con-notas-de-debito` (rutas y archivos mudados o retirados).


---

## El PDF de Comisiones: el título, solo en la primera hoja (17-sep-2026)

> Daniel, **7-sep-2026**, textual: *«no quiero ver en cada pagina lo mismo… solo en la primera»*.

🩸 **Qué se repetía.** `cabecera()` dibujaba el logo de Fashion Group y el renglón «Comisión — Vendedor · Empresa · Agosto 2026» en **todas** las hojas: lo llamaba el `didDrawPage` de las dos tablas (Ventas y Cobros) y otra vez `asegurarEspacio` cada vez que abría hoja para que el CIERRE no quedara huérfano. Medido sobre un reporte de **siete hojas**: siete logos y siete veces el mismo renglón, ocupando **32 mm** de cada página para decir lo que ya se leyó.

⚠️ **El pedido se leyó completo, no al pie de la letra:**

- 🔴 **Los NOMBRES DE COLUMNA sí se repiten en cada hoja.** Sin ellos, la tabla de la hoja 3 son números sueltos: una columna de fechas, una de nombres y tres de cifras sin decir de qué. Los repite `autoTable` solo (`showHead` por defecto), así que acá no hubo nada que hacer salvo no romperlo. Es lo contrario de lo que pidió, y es lo correcto; el mockup lo muestra así y él lo aprobó.
- ⚠️ **El pie con la numeración NO se toca.** «Página 2 de 7» y «Confidencial · fashiongr.com» siguen en todas: es lo que dice de qué documento es la hoja suelta que quedó en la impresora.

🔑 **El archivo que el pendiente nombraba estaba MUERTO.** El punto 11 de `docs/pendientes-vivos.md` apuntaba a `src/components/comisiones/comisiones-detalle/ImpresionComision.tsx`, cuyo propio comentario decía «Header compacto (una línea) + pie con numeración, **repetidos en cada hoja**». Ese componente es la hoja HTML que se mandaba a `window.print()`; **se retiró el 9-sep-2026** —dos días después de la queja de Daniel— y hoy **no lo monta nadie**: solo lo nombran tests y comentarios. Lo que Daniel ve es el PDF de `lib/comisiones/pdf-comision.ts`, y ahí el defecto **seguía vivo**. Se arregló donde se ve, no donde estaba escrito.

🔴 **Un solo juego de carrocería para los dos papeles.** `pdf-chrome.ts` lo comparten el reporte de un vendedor (`pdf-comision.ts`) y la matriz del mes o del año (`pdf-tabla-comisiones.ts`). Los dos dejan de repetir el título, porque dos copias de la misma regla es cómo se llega a que uno lo repita y el otro no.

**Cómo se hizo**: `autoTable` usa `startY` para la primera hoja y `margin.top` para las que abre después. La cabecera se dibuja una vez, antes de la tabla; el `didDrawPage` que la repetía se fue; `margin.top` pasa de `ALTO_CABECERA` (32 mm) a **`ALTO_CONTINUACION`** (19 mm, el mismo aire que los lados) para que la hoja de continuación no quede con una franja en blanco arriba. `asegurarEspacio` dejó de repetir la cabeza y de pedir el título.

Candado: `src/__tests__/lib/comisiones-titulo-solo-en-la-primera.test.ts` (11 casos). **Mide el texto hoja por hoja con `pdfjs`**, no el código: comprueba que el ejemplo pasa de una hoja (si cupiera en una, no mediría nada), que el título sale una vez, que los encabezados se repiten, que el pie numera todas, y que con DOS reportes cada uno estrena su título en SU primera hoja. Verificado por mutación en `scripts/_mutar-candados-navegacion-pdf-csv.sh`: volver a poner el `didDrawPage`, repetir la cabeza desde `asegurarEspacio`, poner `showHead: "firstPage"` y dejar de numerar se cazan las cuatro.

---

## 🔴 Comisiones: el papel del vendedor lleva SOLO lo pagable, y Multifashion abre en el mes cerrado (22-sep-2026)

> 🔄 **Corregido el 15-nov-2026: desde el 4-oct-2026 Comisiones abre en el MES EN CURSO de Panamá** (Daniel: «quiero que en Comisiones y también en Multifashion se vea el mes en curso»; `ABRE_EN_EL_MES_EN_CURSO_2026_10 = true` en `lib/comisiones/mes-inicial.ts`), como Ventas y Multifashion, y se queda así; el mes cerrado queda a un toque. Multifashion dentro de Comisiones sigue al mismo selector, así que también abre en el mes en curso.

**Lo que Daniel aprobó, textual** (auditoría del 22-sep-2026, `scratchpad/auditoria-comisiones.md`): *«3. b) no salen»* (las facturas que no comisionan dejan de listarse en el PDF), *«recibo $0.00: a) se quita del papel»*, y *«7. a)»* (la opción Multifashion dentro de Comisiones abre en el último mes cerrado, igual que el grupo). El rastro de descargas y de configuración es informativo, aprobado sin preguntar. **Se queda como está, decidido por Daniel**: «TOTAL VENTAS + COBROS» en el PDF; la secretaria puede apagar el descuento de un mes; los vendedores no ven su comisión; Rey Stoute Aguas sigue retirado; el mes negativo tal cual.

### 🩸 Lo que pasaba

- **El PDF y el Excel del MISMO vendedor no decían lo mismo.** El RPC lista a propósito las facturas con utilidad ≤ 20 % con aporte $0.00 (en pantalla van en gris con la columna «% utilidad», que las explica); el Excel las quitaba (`ventasPagables`, «el Excel es el papel de lo PAGABLE») y el PDF no. Medido en los papeles reales del 20-sep: Reynaldo · Fashion Wear **51 renglones en el PDF contra 49 en el Excel**; Edwin · Vistana «De Moda · 11-000003024 · FA · $0.00» (utilidad 9,68 %). El papel no tiene la columna que lo explica: el vendedor lee «mi venta a De Moda vale $0».
- **Un recibo en $0.00 salía en los dos papeles** («20 ago · Jerusalem De Panama · $0.00», Reynaldo · Fashion Wear). En Cuentas por Cobrar la regla ya era «recibos en cero no cuentan» (`lib/cxc/pagos-por-fecha.ts`).
- **Multifashion abría en «Septiembre (en curso)» mientras el grupo abría en «Agosto» (cerrado)**, en la misma pantalla y con el mismo selector arriba: la vista de Vendedoras venía montada tal cual, con sus chips propios, y el período del shell no le llegaba.
- **Cero rastro.** Medido: `activity_logs` tenía 1.547 filas en 90 días y **ninguna** de Comisiones — ni descargas, ni tasas, ni clientes sin comisión, ni descuentos. Ventas sí anota cada descarga.

### Lo que se hizo

- 🔴 **UNA función decide qué renglones van al papel, y la leen los DOS papeles**: `lib/comisiones/papel-pagable.ts` › `renglonesDelPapel(data)` = facturas con aporte ≠ 0 y recibos con monto ≠ 0. La lee `reporte-comision.ts` (lo que dibuja el PDF: `filasVentas`/`filasCobros`) y `comisionExcel.ts` (`buildComisionDetalleSheet`); `ventasPagables` se conserva por nombre y delega. La **nota de crédito se queda** (es negativa, no cero). Interruptor `PAPEL_SOLO_PAGABLE` (hoy `true`); en `false` cada papel se porta como antes (el Excel sin facturas en $0 —ya lo hacía—, el PDF con todo, el recibo en cero en los dos).
- 🔴 **NINGÚN TOTAL SE MUEVE.** `ventas_base`, `cobros_base` y las comisiones son las del RPC y no se recalculan. **Medido contra producción con la RPC real (`comision_b2b_v9` × 6 empresas + descuentos como `netearComisiones`), antes y después, idéntico:** agosto 2026 = **$5.978,55** a pagar (Reynaldo 5.091,64 · Edwin 652,42 · Rodrigo 234,49; no pagados Daniel Levy 470,23 · Oficina 327,77; Rey Stoute Aguas 5,90 retirado). Y con `comision_b2b_detalle`: Reynaldo · Fashion Wear 51 ventas (2 en $0) y 11 cobros (1 en $0), `ventas_base` 206.345,44 con y sin ellos; Fashion Shoes 49 ventas (7 en $0); Active Shoes 6 (4 en $0); Edwin · Vistana 29 (1 en $0: De Moda). Script: `scripts/_medir-comisiones-papel-pagable.mjs` (solo lectura).
- 🔴 **Multifashion abre y se mueve con el período del grupo**: `lib/comisiones/multifashion-periodo.ts` traduce el selector de Comisiones al vocabulario de Multifashion (`periodoParaMultifashion`: mes → mes, «Todo el año» → año; `corteParaMultifashion(hoyPanama())`) y el shell se lo pasa a la MISMA `VendedorasSubtab` importada. Interruptor `MULTIFASHION_CON_EL_PERIODO_DEL_GRUPO` (hoy `true`); en `false`, `periodo` va en `undefined` y sus chips propios vuelven. ⚠️ **Su cálculo no se tocó ni se mezcla** con el del grupo. ⚠️ **Multifashion NO tiene papel**: ni su módulo ni la vista arman un PDF o un Excel, así que en esa opción **no se dibujan los botones de descarga** ni el «Actualizar ahora» de recibos del grupo — no se inventó una descarga (encargo: «si no existe ninguna, dilo y NO la inventes»). Los candados viejos que exigían `<VendedorasSubtab selectedYear={year} />` exacto (`multifashion-cerrado-y-espejo`, `multifashion-rediseno`) pasaron a vigilar `selectedYear={year}` y que las Metas sigan sin montarse.
- 🔴 **Queda rastro** (`lib/comisiones/rastro.ts` + `rastro-server.ts`, `entity_type = comisiones`): cada descarga (`descarga_pdf` / `descarga_excel`, con `alcance` vendedor · vendedor-todas · matriz-grupo · matriz-empresa, vendedor, empresa, año, mes) desde las cuatro puertas (flechita, modal del detalle, matriz del grupo, matriz de una empresa); y cada cambio de configuración lo anota el **servidor** con quién lo hizo: `config_tasa` (PUT config), `config_cliente_sin_comision` (POST/PATCH/DELETE exclusiones), `config_descuento` (POST/PATCH/DELETE descuentos-fijos) y `config_descuento_mes` (POST descuentos, el interruptor mensual que mueve $1.573,08). Anotar nunca frena ni tira la respuesta. ⚠️ Los alias de vendedor no tienen ruta de escritura en la app (se cargan por migración): no hay nada que anotar ahí.

### Candado y mutaciones

`src/__tests__/lib/comisiones-papel-pagable.test.ts` (24 pruebas): interruptores en `true`; la factura en $0 y el recibo en cero no salen ni en el PDF (texto extraído con pdfjs) ni en el Excel; el PDF CON los ceros del RPC es byte a byte el mismo texto que SIN ellos, con los totales del RPC; el PDF y el Excel importan `renglonesDelPapel` y no recorren `data.ventas`/`d.cobros` por su cuenta; `ventasPagables` delega; con el interruptor en `false` va todo; Multifashion recibe `periodo`/`corte` del selector que arranca en el mes cerrado; las cuatro puertas de descarga y las cuatro rutas anotan. **8 mutaciones a mano, 8 cazadas** (la 8ª —la flechita deja de anotar el PDF— pasó la primera vez y el candado se reforzó para cazarla): el PDF vuelve a `data.ventas` · el recibo en cero vuelve · `PAPEL_SOLO_PAGABLE = false` · segunda copia del filtro en el Excel · Multifashion sin `periodo` · `MULTIFASHION_CON_EL_PERIODO_DEL_GRUPO = false` · la ruta del descuento mensual deja de anotar · la flechita deja de anotar el PDF.

## 🔴 Ventas: UNA SOLA VENTA — la misma venta da el mismo número en las tres pestañas, 2022 y 2023 se sirven, y el Excel de Clientes se explica solo (23-sep-2026)

**Lo que Daniel decidió, textual** (auditoría del 22-sep-2026, `scratchpad/auditoria-ventas.md`): *«Debe de dar igual»* (la misma venta, el mismo número en Resumen · Clientes › Utilidad · Productos; la referencia es el Resumen), *«Sí»* mira 2022 y 2023, *«Sí»* baja el Excel de Clientes. Informativo, aprobado sin preguntar: la matriz dice «no vendiste» en vez de «n/a», y la causa del «Actualizar ahora» que se cortaba en la sexta empresa.

### 🩸 Lo que pasaba (medido el 23-sep-2026 contra producción, `scripts/_medir-ventas-una-sola-venta.mjs`, solo lectura)

- **Clientes › Utilidad no contaba el contado.** El reporte de utilidad de Switch (`switch_factura_utilidad`, el «Listado de comprobantes») **no lista las «Transacciones»**: 546 comprobantes de 2026 en las 6 del grupo están en `switch_facturas` y en ese reporte no. Empresa por empresa el hueco ES el contado, al centavo (±$0,01 de redondeo por documento en Fashion Wear, Fashion Shoes y Joystep). Casi todo es el mostrador (`TCKCTA`: 471 de 546), el resto son clientes reales que compraron de contado (Norma Vega $2.082, Zona Sur Dutty Free $3.567, Feria Int. de David $943,77…).
- **Productos no contaba las notas de débito** (`switch_articulo_diario`, el reporte por artículo, tiene 0 filas 'ND' en toda su historia) **y además le faltan renglones**: códigos de artículo que están en la factura (`switch_factura_lineas`) y que el reporte por artículo no devuelve ese día. Medido por día: FW `WW0WW40587W0G` $460 (9-feb), `MW0MW37267YBR` −$136 (19-mar), `MW0MW41354YBR` $30 (27-abr); FS `FW0FW08857TQQ` $720 (31-mar), `EM0EM01700BDS` $264 (8-sep). Los $313,93 «sin explicar» de la auditoría son eso, y hoy son $353,93 porque los datos se movieron.
- **2022 y 2023 se rechazaban** con `year < 2024` en las rutas de Productos (las tres) y de Utilidad, y la pantalla quedaba en «No se pudieron cargar los productos · Reintentar». El dato existía: Fashion Wear 2023 = $3.318.508,30 en 163 descripciones (RPC probada en las 6: vistana 2022 y 2023, FW/FS/AS/AW 2023; Joystep arranca en jul-2025 y FW en feb-2023).
- **El Excel de Clientes no sumaba sus filas**: el mostrador iba sin marca y el TOTAL lo dejaba afuera sin decirlo.
- **La matriz decía «n/a»** en Joystep: la frase existía desde el 5-sep pero ninguna de las 6 llamadas (4 de escritorio, 2 de celular) le pasaba la base del año anterior.

### La tabla, antes y después (2026, medido el 23-sep-2026; «después» = lo que dan las rutas con el interruptor prendido)

| Empresa | Resumen (referencia) | Utilidad antes | Utilidad después | Productos antes | Productos después | De eso, notas de débito | Renglones que el reporte por artículo no trae |
|---|---|---|---|---|---|---|---|
| Vistana | 1.404.885,04 | 1.395.752,44 | 1.404.885,04 | 1.400.241,04 | 1.404.885,04 | 4.644,03 | −0,03 |
| Fashion Wear | 2.411.430,20 | 2.389.954,14 | 2.411.430,20 · respaldo 2.411.430,21 | 2.406.204,79 | 2.411.430,20 | 4.871,48 | 353,93 |
| Fashion Shoes | 1.363.002,79 | 1.335.576,05 | 1.363.002,79 · respaldo 1.363.002,80 | 1.354.703,59 | 1.363.002,79 | 7.315,21 | 983,99 |
| Active Shoes | 494.580,25 | 492.145,05 | 494.580,25 | 494.567,49 | 494.580,25 | 12,76 | 0,00 |
| Active Wear | 341.544,30 | 337.830,30 | 341.544,30 | 267.704,13 | 341.544,30 | 73.840,17 | 0,00 |
| Joystep | 30.627,96 | 29.171,74 | 30.627,96 · respaldo 30.627,97 | 30.628,03 | 30.627,96 | 0,00 | −0,07 |
| **6 del grupo** | **6.046.070,54** | **5.980.429,72** | **6.046.070,54** | **5.954.049,07** | **6.046.070,54** | 90.683,65 | 1.337,82 |

«Respaldo» = mientras la migración de la v3 no corra: la v2 más el contado desde `switch_facturas`, con ±$0,01 de redondeo por documento del reporte de utilidad, **que la pantalla dice** («le sobran $0,01 contra el Resumen»). El Resumen no se tocó. Boston y Multifashion no entran a estas dos pestañas (decisión previa de Daniel; sus reglas propias siguen).

### Lo que se hizo

- 🔴 **LA DEFINICIÓN ES UNA** (`lib/ventas/una-sola-venta.ts`, puro): Factura · Tiquete · Transacción · Nota de Débito SUMAN, Nota de Crédito RESTA — la lista de `tipos-comprobante.ts`. De ella se **GENERA** el CASE de SQL (`sqlVentaFirmada`), y el candado compara el texto generado contra las migraciones que lo llevan: `switch_ventas_unificado_vw` (el Resumen), `ventas_dashboard_summary_v2` y la nueva `utilidad_por_cliente_v3`.
- 🔴 **Clientes › Utilidad**: la venta por cliente sale de `switch_facturas` firmada (el contado incluido), el costo y la utilidad del reporte de utilidad, y el margen sobre la parte CON costo (el contado no lo diluye: no se le conoce el costo). RPC **`utilidad_por_cliente_v3(p_anio, p_empresas)`**, migración **`20261217120000_utilidad_por_cliente_v3_una_sola_venta.sql`, ESCRITA y NO aplicada** (la aplica Daniel con `npm run migrar`); aditiva, año de Panamá, clave (empresa, `cliente_switch_id`) con el respaldo por nombre de la v2, FULL JOIN para no perder nada en silencio, y devuelve el `codigo` para marcar el mostrador. **Mientras no corra**, la ruta cae a la v2 y le suma el contado desde `switch_facturas` (`contadoDelAnio`, paginado). La línea del pie dice el cuadre: «incluye $65.640,85 de ventas de contado, que Switch reporta sin costo · el mismo total que el Resumen» (o cuánto falta y por qué). El mostrador va marcado «mostrador · ventas de contado» y **SUMA** (el Resumen lo suma). Para 2022–2025 no se llama a la RPC: «Utilidad tiene datos desde enero 2026» (el reporte arranca ahí).
- 🔴 **Productos**: `totales.venta` es la venta del Resumen para la ventana, leída con la **MISMA función** (`leerDashboardSummary`, suma de meses: la ventana siempre arranca el 1 de un mes y termina hoy o el 31-dic); el costo suma el de las notas de débito de `switch_factura_utilidad` (la única fuente con costo de ND, como el Resumen). Debajo del total: «El total es el del Resumen e incluye $4.871,48 de 12 notas de débito sin artículo y $353,93 de renglones que el reporte por artículo de Switch no trae». La ventana previa (`previo=1`, la del Δ) no se cuadra. El Excel de Productos lleva esas dos filas de cierre al final, para que sume su TOTAL. **Falla ABIERTA**: si el Resumen no se lee, el total es el del listado, como antes. Un año sin datos: «Productos de Fashion Wear tiene datos desde febrero 2023».
- 🔴 **2022 y 2023** (`anioValido`, piso `PRIMER_ANIO_VENTAS = 2022`) en las cuatro rutas: Productos, códigos, por cliente y Utilidad.
- 🔴 **Excel de Clientes**: la fila del mostrador dice «VENTAS LOCAL · mostrador · ventas de contado · fuera del ranking» y el TOTAL dice «TOTAL · 91 clientes, sin el mostrador». El número del total no cambia.
- 🔴 **La matriz**: `deltaCeldaDe` (en el módulo puro) pasa la base previa a `deltaCelda`; las 6 llamadas (`ResumenView` ×4, `ResumenViewMobile` ×2) van por ahí. Con Joystep en marzo: «no vendiste».
- **Interruptor** `src/lib/ventas/una-sola-venta-interruptor.ts` › `UNA_SOLA_VENTA` (hoy `true`): en `false` las rutas rechazan 2022–2023 como antes, Productos no cuadra, Utilidad llama a la v2 sin contado ni cuadre, los Excel salen como antes y la matriz vuelve a «n/a». Nada de lo que se guarda cambia.

### «Actualizar ahora» NO se corta: eran dos botones distintos

Medido en `switch_sync_log` (solo lectura): las 87 tandas «manual» de 6 empresas en el orden vistana → joystep son el **refresco de facturas de HOY de Guías** (`POST /api/guias/facturas-hoy`, `B2B_EMPRESA_KEYS`, `triggeredBy: "manual"`), que se dispara al entrar al módulo Guías y con «Buscar otra vez». El botón de Ventas (8 empresas + «Vistas de ventas») se apretó **una sola vez**, el 6-sep-2026 a las 00:00 UTC, y corrió **completo**: `american_classic` → las 6 → `confecciones_boston` → `sync-now-refresh-vistas` (heartbeat 00:01:59). No hay nada roto ni nada que arreglar en código; la auditoría tomó el proxy equivocado. ⚠️ Los dos caminos escriben el mismo `triggered_by = 'manual'`, así que en el log no se distinguen: separarlos es una decisión de Daniel (no se tocó lo que se guarda).

### Candado y mutaciones

`src/__tests__/lib/ventas-una-sola-venta.test.ts` (30 pruebas): la definición generada contra las tres migraciones; Productos cuadra con el Resumen (la ruta real con dobles: total = suma de meses del Resumen, ND por tipo, costo de ND, `previo=1` sin cuadre, falla abierta); Utilidad con la v3 y sin ella (v2 + contado por tipo, mostrador por código, cuadre 0 / −0,01); 2022 y 2023 aceptados, 2021 no, `datosDesde` en las dos rutas y en las rutas hijas; el Excel de Clientes (marca, rótulo del TOTAL, número intacto) y el de Productos (filas de cierre que suman); `basePrevia`/`deltaCeldaDe` y el barrido de las seis llamadas; y con el interruptor en `false` todo como antes. Se adaptaron `ventas-utilidad-joystep` (la cadena v3 → v2 → v1) y `ventas-productos-descripcion-reciente` (las lecturas del cuadre se permiten; `depurador_descripciones` sigue prohibida). **5 mutaciones a mano, 5 cazadas**: la v3 pierde «Transacción» en su CASE · Productos vuelve a `ventaListado` · una llamada de la matriz vuelve a `deltaCelda` · el TOTAL del Excel vuelve a «TOTAL» · el piso vuelve a 2024.

## Lo que decía CLAUDE.md hasta el 22-sep-2026 (movido acá, verbatim)

### Ventas, Referencia y Comisiones — [docs/postmortems/ventas-referencia.md](docs/postmortems/ventas-referencia.md)

> Detalle completo (mediciones, citas, candados, mutaciones): [docs/postmortems/ventas-referencia.md](docs/postmortems/ventas-referencia.md) › «Lo que decía CLAUDE.md hasta el 14-sep-2026».
> ⚠️ Las reglas de PANTALLA de este módulo (qué se dibuja, dónde, rótulos, tamaños) viven SOLO en ese postmortem: léelo antes de tocar una pantalla suya.

- `switch_facturas` es la **fuente única de ventas**. Las **notas de crédito RESTAN**.
- Los tipos de comprobante viven en `lib/ventas/tipos-comprobante.ts`; uno sin clasificar **avisa** (regla 2) en vez de valer CERO en silencio.
- Las ventas las vigila `lib/datos-frescos.ts`, que **DERIVA** su lista de `empresasConFacturas()` y avisa a las **+24 h**.
- Referencia — los **TRES GRANDES son de la ÚLTIMA LLEGADA** (`medirTandas`); **Stock es SIEMPRE la existencia real de Switch** y el cuadre **no se fuerza**.
- La llegada se corta en `min(2, 10% de lo llegado)`. 🔴 **Nada de FIFO**: no se le atribuye una venta a una compra.
- 🔴 **«Actualizar datos de Switch» lo ve TODO el módulo**: `REFERENCIA_ROLES` (`lib/ventas/referencia.ts`) es UNA lista para todo el módulo; acelerador `SYNC_NOW_COOLDOWN_MIN` = **10 min**. El catálogo se trae **por empresa**.
- **VENDIDO = `Vendí ÷ (Vendí + Stock)`**. El **FOB se calcula** (`CIF ÷ 1,10`, `fobEstimado()`), **no se usa el de Switch**.
- **Las 6 del grupo comisionan igual**: **0,5 % sobre la VENTA** de las facturas con `pct_utilidad > 20` — la utilidad es **criterio de entrada**, no base. Retenciones y `TCKCTA` fuera. `comision_b2b_v9` vía `lib/comisiones/rpc`, con red a las versiones previas.
- 🔴 **Tres vendedores, tres papeles**: `vendedor_nombre` de la factura → **VENTA**; `switch_recibos.vendedor_registro` (quien REGISTRÓ el pago) → **COBRO**; `vendedor_cartera` → **ninguna comisión**.
- 🔴 **DEFAULT y DANIEL LEVY se calculan y se muestran, pero NO se pagan** (`VENDEDORES_SIN_PAGO`, `lib/comisiones/sin-pago.ts`): el total suma solo lo pagable, pero **el Excel los sigue llevando**.
- 🔴 **CLIENTES QUE NO COMISIONAN para un vendedor**: grano **(empresa, cliente, vendedor)**: `comision_exclusion` en `UPPER(TRIM())`, **soft delete firmado, nunca DELETE**, única entre ACTIVAS, RLS service_role. Otro vendedor **sí** comisiona; solo admin, una fila por empresa.
- 🔴 **Distinguen VENTA de COBRO**: `excluye_venta` / `excluye_cobro` (`DEFAULT true`, CHECK «al menos una»); con las dos apagadas **no se guarda y se avisa**.
- 🔴 **MULTI FASHION HOLDING SE EXCLUYE POR CÓDIGO (D-108), CON COMODÍN `*` = TODOS LOS VENDEDORES**: enumerar nombres deja entrar al nuevo. La v9 = la v8 **byte a byte** salvo eso. Migración `20261008120000`, aplicada.
- 🔴 **UNA PERSONA, UNA FILA, UNA TASA**: `comision_vendedor_alias` + `comision_vendedor_canonico(text)`; sin alias, el nombre **solo recortado**; canónico **REYNALDO con Y**. **Todo lo que agrupa por vendedor pasa por él**, incluido `aplicarAlias` (**falla abierto**).
- 🔴 **Los retirados viven en UN solo lugar, `lib/comisiones/retirados.ts`** (`REY STOUTE AGUAS`/`AGUAS`, `COLABORADOR`): `estaRetirado()` compara por el **canónico**, no salen **ni en tablas ni en totales**, el servidor **rechaza** su tasa o exclusión (400) y su fila se **desactiva, nunca DELETE**.
- 🔴 La columna «activo» de las tasas **no quita la comisión a nadie** y **no se dropea**: sacar a alguien es **solo** por `retirados.ts`.
- **`nombreVendedorEnPantalla` solo cambia cómo se MUESTRA**: la clave de agrupación, los descuentos y el Excel siguen en mayúsculas.
- **Los descuentos se restan UNA sola vez, en el SERVIDOR** (`netearComisiones`); ninguna vista resta por su cuenta.
- 🔴 **UN DESCUENTO TIENE FECHAS**: `desde` / `hasta`, el «hasta» **INCLUSIVE** y **OPCIONAL**, grano **MES**; sin `desde`, como siempre. `lib/comisiones/vigencia.ts`, aplicada en `leerDescuentosEfectivos` **antes** de la excepción del mes. Migración `20261007120000`, aplicada.
- 🔴 **Se administran en Comisiones › Configuración**: solo admin, **soft delete, NUNCA DELETE**, y el alta REVIVE una fila quitada. ⚠️ La excepción por MES vive en `/api/ventas/comisiones/descuentos`, con otros roles.
- 🔴 **Comisiones abre en el MES EN CURSO y el «hoy» es el de PANAMÁ** (`hoyPanama` + `lib/comisiones/mes-inicial.ts`). 🔄 **Corregido el 15-nov-2026: desde el 4-oct-2026 Comisiones abre en el MES EN CURSO de Panamá** (Daniel: «quiero que en Comisiones y también en Multifashion se vea el mes en curso»; `ABRE_EN_EL_MES_EN_CURSO_2026_10 = true` en `lib/comisiones/mes-inicial.ts`), como Ventas y Multifashion, y se queda así; el mes cerrado queda a un toque. Hasta el 4-oct-2026 abría en el último mes cerrado.
- 🔴 **«Todo el año» es LA SUMA DE SUS MESES**: la misma RPC mes a mes, neteada por `netearComisiones` (`acumular-anio.ts`), cortada en el mes en curso de **Panamá**; **la tasa no se suma: se conserva la vigente**. ⚠️ Ahí no hay detalle ni PDF (`conDetalle = !esTodoElAnio(mes)`): el reporte es de **UN mes**.
- 🔴 **El mes NEGATIVO se queda como está**: no cambia el cálculo.
- 🔴 **El costo del Resumen incluye las notas de débito**: sale de `switch_factura_utilidad` (`switch_costo_unificado_v2` y las RPC del Resumen).
- 🔴 **Ninguna lectura de costo del Resumen sale de `switch_costo_diario`** (su último día de cada mes vale $0): solo alimenta el **cuadre mensual** (`cuadre-costo.ts`: >2 % y >$100 → 🔧 SISTEMA, anti-loop 7 días por (empresa, mes)).
- ⚠️ **Multifashion es OTRO módulo de comisiones — NO fusionar**: paga 0,5 % solo sobre el CONTADO, sin filtro de utilidad; **nunca se suman en un número**. Su vista recibe el **AÑO ELEGIDO**.
- 🔴 **`clientes_master` es el directorio del GRUPO y SOLO del grupo**: el sync pide por **INCLUSIÓN** (`.in("empresa_key", EMPRESAS_DEL_GRUPO)`), nunca excluyendo: la tabla **no tiene `empresa_key`**.
- 🔴 **LA IDENTIDAD DEL CLIENTE ES EL CÓDIGO**: `switch_facturas (empresa_key, cliente_switch_id)` → `switch_clientes` → `codigo` → `clientes_master.codigo`, par **único por construcción**.
- 🔴 **Nadie une `clientes_master` por `nombre_normalized`, y NO hay fallback por nombre**: un JOIN por nombre contra homónimos **multiplica la factura**.
- ⚠️ **`TCKCTA` no es un cliente**: es el mostrador, se reconoce por CÓDIGO (`esMostrador`) y nunca por nombre; el grano de los rankings es **(cliente, EMPRESA)**.
- 🔴 **TODA comparación «vs año pasado» usa los MISMOS DÍAS** (`lib/ventas/clientes-corte-comparativo.ts`): corte = último día **CARGADO** del período en curso, nunca después de HOY en Panamá; 29-feb → 28-feb; un período cerrado va entero contra entero. «Compras \<año\>» no se recorta.
- ⚠️ **Productos** corta por `ultimoDiaArticuloDiario` (`switch_articulo_diario` llega hasta AYER), parámetro OBLIGATORIO de `productosRangoComparativo`. ⚠️ **Multifashion › Vendedoras compara contra el MES ANTERIOR** y lo dice el rótulo.
- ⚠️ **Pendiente de Daniel**: «las 6 hojas» se leyó como las 6 EMPRESAS, no seis reportes de detalle.
- Candados: `clientes-master-solo-del-grupo` · `ventas-clientes-las-seis-empresas` · `clientes-vs-anio-anterior-mismos-dias` · `mismos-dias-todas-las-comparaciones` · `costo-con-notas-de-debito` · `cuadre-costo` · `comision-exclusion-v7` · `comision-alias-v8` · `comision-b2b-v9-por-codigo` · `comisiones-descuentos-vigencia` · `comisiones-mes-cerrado-panama` · `comisiones-por-empresa-todo-el-anio` · `comisiones-no-se-paga` · `referencia-boton-actualizar` · `multifashion-cerrado-y-espejo`.

### Vista General y Ventas — el mes es el de Panamá (11-sep-2026)

> Detalle completo (mediciones, citas, candados, mutaciones): [docs/postmortems/ventas-referencia.md](docs/postmortems/ventas-referencia.md) › «Lo que decía CLAUDE.md hasta el 14-sep-2026».
> ⚠️ Las reglas de PANTALLA de este módulo (qué se dibuja, dónde, rótulos, tamaños) viven SOLO en ese postmortem: léelo antes de tocar una pantalla suya.

- 🔴 **Vista General y Ventas deciden su mes con `hoyPanama()`**, nunca el reloj del navegador ni el del servidor (Vercel corre en UTC). ⚠️ Solo cambia con qué período abre cada pantalla.
- 🔴 **UN SOLO SELECTOR DE PERÍODO manda en las tres pestañas** (`lib/ventas/periodo.ts`): años y las ventanas de 12 y 6 meses, en la URL (`?periodo=`) y recordado (`fg_last_ventas_periodo`); **manda la URL, después la memoria, después el año en curso de Panamá**.
- 🔴 **Cada pestaña ofrece SOLO lo que sabe servir** y un período que no sirve cae al año en curso; en Clientes las ventanas salen **solo cuando la vista las trae** (`ventanasDisponibles`, lo dice el SERVIDOR).
- 🔴 **EL MARGEN DEL MES EN CURSO NO MEZCLA VENTA DE HOY CON COSTO DE AYER** (`lib/ventas/margen-mes-en-curso.ts`): utilidad y margen se calculan hasta el **ÚLTIMO DÍA CON COSTO**; **la VENTA del mes sigue siendo la de hoy**. El corte lo trae la RPC `ventas_mes_en_curso_corte_costo` (migración `20261120120000`, aplicada); sin ella la lectura **falla ABIERTA**.
- Cada descarga de Ventas se anota en `activity_logs` (`descarga_excel`) y baja **lo que está en pantalla**.
- 🔴 **«Todas las empresas» cuando la lista son solo las 6 del grupo; «Fashion Group» solo si mezcla grupo y no-grupo** (`rotuloDeTodas`, `lib/ventas/rotulo-empresas.ts`; las seis DERIVAN de `B2B_EMPRESA_KEYS`, sin Boston ni Multifashion).
- 🔴 **`clientes_empresa_12m_vw` es MATERIALIZADA aunque termine en `_vw`**, y la refresca `switch-sync tipo=facturas|all` cuando alguna de las 6 termina bien (tolerante). Los TRES caminos dejan la marca `clientes-vw-refrescada` en `cron_heartbeats` (`HEARTBEATS_NO_CRON`); sin marca, no se dice frescura.
- 🔴 **Nunca se rotula un período que no se sumó** (`rotuloCompras`). ⚠️ Las ventanas de Clientes salen de la migración **`20261121120000`** (**aplicada** (verificado contra producción el 14-sep-2026), aditiva); sin ella el servidor sirve el año y lo dice (`ventana: null`).
- 🔴 **«Nuevo» en vez de «+0 %»** para el cliente sin base comparativa (`delta: null`), y va al final al ordenar por cambio.
- 🔴 **Multifashion fuera del selector de Ventas › Productos** (`PRODUCTOS_EMPRESAS` deriva de `B2B_EMPRESA_KEYS`): no tiene filas en `switch_factura_lineas`. **Boston NO entra.**
- 🔴 **La puerta de atrás se cerró**: las 6 rutas de datos de Ventas son **solo `admin`**; `/api/ventas/v2`, `/v2/status`, `/años`, `/ventas/reporte` y `/api/ventas/resumen-anual` se retiraron; la búsqueda global no le ofrece «Ventas» a contabilidad.
- ⚠️ **Pendiente de Daniel**: en Clientes › Utilidad el período sigue siendo el año (las dos migraciones, `20261120120000` y `20261121120000`, ya están **aplicada** (verificado contra producción el 14-sep-2026)) (esa ruta no tiene ventanas).
- Candados: `mes-de-panama-vista-general-y-ventas` · `ventas-selector-periodo-unico` · `ventas-resumen-13-cambios` · `ventas-clientes-desplegable-y-nuevo` · `ventas-clientes-periodo-y-frescura` · `ventas-productos-selector-unico` · `ventas-puerta-cerrada`.

---

## 🔴 Referencia — LA TARJETA DEL MODELO, LOS 3 CARACTERES Y «EL 80 % EN N SEMANAS» (25-sep-2026)

Interruptor único: **`REFERENCIA_2026_09`** (`src/lib/ventas/referencia-pantalla.ts`, hoy `true`).
`false` = la pantalla de hoy, entera, incluida la regla vieja de agrupado.
**Nada se escribió en la base**: no hay migración ni una sola fila tocada.

### 1 · 🩸 EL MÓDULO NO TENÍA TARJETA DEL MODELO, Y ES LO QUE DANIEL COMPRA

Buscar `NB2570` dibujaba **26 tarjetas de color** y ninguna del modelo. Para saber cuánto
llevaba comprado del modelo había que sumar 26 tarjetas a mano. La tarjeta nueva
(`lib/ventas/referencia-modelo.ts`, puro) es la **suma de sus colores**, con los rótulos del
oficio que pidió Daniel — **Compré · Vendí · Stock · % vendido**, y «Queda» no vuelve a
nombrar al stock:

| | Compré | Vendí | Stock | % vendido |
|---|---:|---:|---:|---:|
| **NB2570** · Men-Boxer Brief · Vistana · 26 colores | 5.856 | 4.580 | 888 | 84 % |

Debajo, en la misma tarjeta: **Llegadas 27 desde oct 2022** · las **dos últimas llegadas**
(ago 2026 · 360 · el 80 % en «—» · queda 100 %; nov 2025 · 360 · **21 sem** · vendida) ·
**FOB $15.05 · Precio prom $26.60 · Margen 38 %** en UNA línea · y el renglón **plano** por
trimestre (**Ene–Mar 245 · Abr–Jun 112 · Jul–Sep 211 · Oct–Dic 431**, los cuatro últimos
trimestres COMPLETOS). Todo lo demás —las 27 llegadas con su día, el mes a mes, el precio de
lista, el CIF y el renglón por trimestre del año anterior— queda detrás de **«Más info ›»**,
cerrado al abrir.

🔴 **Fuera, porque Daniel los sacó:** cliente principal, hermanos, semáforo, «piezas/mes» y
«te dura».

Debajo de la tarjeta, **un renglón por COLOR ordenado por STOCK de mayor a menor**
(001 · 345 → 902 · 343 → 400 · 199 → 923 · 1) y los **22 sin mercancía plegados**. Tocar un
color abre **la misma tarjeta**, con un solo renglón. Buscar un código COMPLETO
(`NB2570001`) muestra esa tarjeta sola, titulada con el CÓDIGO y no con el modelo recortado.

⚠️ **El precio promedio del MODELO es $26.60, no $26.71.** El mockup lo había medido contra
`switch_factura_lineas` sobre otra ventana; el módulo lo calcula como siempre —los 12 meses
completos de `switch_articulo_diario`, `promedioMensual` + `margenReal`— y ahí da
**932 u por $24.794,55 = $26.60**. No son dos verdades: es la cuenta que el módulo ya tenía,
y no se cambió para que coincidiera con el papel.

### 2 · 🔴 AGRUPAR POR MODELO SON LOS ÚLTIMOS 3 CARACTERES, LETRA O NÚMERO

Daniel, textual: *«los últimos 3 dígitos, letra o número, es el color, pasa igual con las
otras marcas»*. La regla vieja (`modeloDe`) exigía **3 DÍGITOS**, y el color de Tommy lleva
letras (`MW0MW32346C1R`).

**Medido contra producción el 25-sep-2026** (`switch_articulo_info`, códigos distintos):

| empresa | códigos | modelos HOY (3 dígitos) | modelos NUEVOS (3 caracteres) |
|---|---:|---:|---:|
| vistana | 8.309 | 5.335 · agrupa 36 % | **3.490 · agrupa 58 %** |
| fashion_wear | 5.130 | 4.820 · agrupa 6 % | **2.573 · agrupa 50 %** |
| fashion_shoes | 731 | 680 · agrupa 7 % | **455 · agrupa 38 %** |
| active_shoes | 1.763 | 153 · agrupa 91 % | **153 · agrupa 91 %** |
| active_wear | 597 | 251 · agrupa 58 % | **179 · agrupa 70 %** |
| joystep | 207 | 207 · agrupa 0 % | **62 · agrupa 70 %** |

🔑 **Reebok no se mueve ni un modelo**: sus códigos ya terminan en 3 dígitos.

⚠️ **Joybees se midió aparte, porque sus códigos son `PZ3PK.JOY.COOL` / `UKVCG.FPE-KIDS`.**
Con la regla nueva pasa de 0 % a 70 % de agrupado y **no junta dos modelos distintos**: los
26 grupos con más de una descripción son colecciones del MISMO empaque (`POPINZ 3 PACK HAZY
MAGIC` con `POPINZ 3 PACK HALLOWEEN COLLECTION`). O sea que **agrupa de menos, nunca de más**
— y por eso **NO se le escribió una regla propia por empresa**: una excepción por marca sería
una segunda definición de «modelo» que después habría que mantener en dos lados.

Un código de **3 caracteres o menos no se parte** (sería un modelo vacío), igual que antes.

### 3 · 🔴 «EL 80 % SE VENDIÓ EN N SEMANAS» ES UNA LECTURA APARTE, Y SE DICE «APROX.»

`lib/ventas/referencia-llegadas.ts`, puro. **No cambia ni un número del módulo**: Compré,
Vendí, Stock, el cuadre y los avisos de descuadre salen de `compras.ts` y no se tocan.

🔑 **Convive con «Nada de FIFO»** (la regla del módulo desde el 11-ago-2026). Lo prohibido es
atribuirle a UNA venta la compra de la que salió — eso exigiría que alguien marcara las
cajas, y nadie las marca. Acá no se atribuye ninguna venta a ninguna llegada: se mira la
bodega como una **FILA** (lo que llegó primero sale primero) y se pregunta cuándo el consumo
acumulado pasó por el 80 % del tramo que esa llegada ocupa. Es una aproximación **declarada**:
la pantalla escribe *«El 80 % es aprox.: se vende primero lo que llegó primero, y las cajas
no vienen marcadas.»*

La regla, entera:

1. `stockPrevio = max(0, comprado − stock − vendido)` — lo que había en bodega antes de la
   primera llegada registrada (los ingresos arrancan en oct-2022). Sin él, la fila arranca
   corrida y **ninguna** llegada cuadra.
2. Consumo acumulado al día D = `stockPrevio` + ventas netas hasta D.
3. La llegada *i* ocupa el tramo `[antes, antes + piezas)`; su 80 % está en
   `antes + 0,8 × piezas`.
4. `semanas` = semanas entre la fecha de la llegada y el PRIMER día (≥ esa fecha) en que el
   consumo pasó ese punto. Si nunca lo pasó → `null`, y la pantalla escribe **«—»**.
5. `quedaPct` = cuánto del tramo sigue sin consumirse con el consumo de hoy. 0 % = **vendida**.

🔴 **La «anterior» que se muestra al lado no es la de antes a secas: es la última que SÍ
completó su 80 %.** Un «—» al lado de otro «—» no dice nada; la que sirve de vara es la que
se vendió.

🩸 **Las llegadas del MODELO se vuelven a juntar POR DÍA.** El 4-ago-2026 llegaron 120 del
color 400 y 240 del 902: para el modelo eso es **UNA** llegada de 360, no dos. Sin volver a
juntarlas, NB2570 pasaba de 27 llegadas a **52** y la de nov-2025 medía **26 semanas en vez
de 21** — los tramos de la fila quedaban partidos.

**Medido (vistana, `NB2570`, 25-sep-2026):**

| | comprado | vendido | stock | stockPrevio | última llegada | la que sirve de vara |
|---|---:|---:|---:|---:|---|---|
| MODELO NB2570 | 5.856 | 4.580 | 888 | 388 | ago 2026 · 360 · **«—» · queda 100 %** | nov 2025 · 360 · **21 sem** |
| COLOR NB2570001 | 935 | 552 | 345 | 38 | feb 2026 · 180 · **«—» · queda 100 %** | abr 2025 · 240 · **52 sem** |

Y en la tabla de colores: 902 → ant. **18 sem**, 400 → ant. **41 sem**. El color **923** va
con guion en «Compré»: no tiene ninguna llegada en la base (entró antes de oct-2022).

### 4 · La pantalla vacía, el buscador y el celular

El buscador se acortó (placeholder **«Código o modelo»**, lupa DENTRO de la caja, UNA línea
de ayuda) y se pega debajo del encabezado con `CLASE_BARRA_PEGAJOSA` — la única forma de
pegar una barra de contenido en este repo. **«Actualizar datos de Switch» y «Descargar
Excel» se mudaron al «···»**: ahí no se esconden, se **apagan** mientras no haya resultados.

🔴 **La misma vista en el celular y en la computadora** (Daniel: *«lo mismo para los dos»*).
La única diferencia es el **modo pedido** (varios códigos pegados): hasta `sm` sale una
**tarjeta por código** con Compré · Vendí · Stock · % vendido y el mismo detalle al tocarla;
desde `sm`, la tabla completa de siempre. Se monta **un solo árbol**
(`useEsCelularReferencia`, el mismo patrón de Ventas): con los dos dibujados a la vez cada
código saldría dos veces en el documento.

### 5 · 🔴 NINGÚN NÚMERO CAMBIA DE CUENTA

`NB2570001` da **935 · 552 · 345 · 62 % · FOB $15.05 · margen 39 %** por el camino VIEJO
(`armarFicha`, el que dibuja la pantalla con el interruptor apagado) **y** por el nuevo
(`armarTarjetaModelo`) — el candado compara los dos, campo por campo, incluido el precio
promedio y el CIF. El **Excel de Referencia no cambió de forma** (`referencia-excel.ts`, sin
tocar). El payload creció en DOS campos (`llegadas` y `ventasDia`) y **solo en la búsqueda de
UN código**: con 50 códigos pegados sería carga que nadie mira.

### Los candados

- `src/__tests__/ventas/referencia-2026-09.test.tsx` — 19 pruebas: la tarjeta del modelo con
  datos REALES de NB2570, los rótulos, los colores por stock, los 22 plegados, «Más info»
  cerrado, el buscador y las acciones en el «···», y la igualdad prendido/apagado.
- `src/__tests__/ventas/referencia-modelo-3-caracteres.test.ts` — Tommy agrupa, Reebok no se
  mueve, Joybees no junta dos empaques distintos, y la medición queda escrita en el módulo.
- `src/__tests__/ventas/referencia-llegadas-80.test.ts` — los cuatro números de arriba, más
  `stockPrevio` y las semanas sin husos.
- Fixture de producción: `src/__tests__/fixtures/referencia-nb2570.json` (54 líneas de
  ingreso, 363 renglones de venta, 26 colores).

### Lo que se movió de CLAUDE.md el mismo día

Para que las tres reglas nuevas cupieran bajo el tope de 130.000 caracteres, **doce reglas de
Comisiones se podaron de `CLAUDE.md`** y siguen **VIGENTES**: viven verbatim en este mismo
archivo, en «Lo que decía CLAUDE.md hasta el 22-sep-2026» — el canónico de vendedor (una
persona, una fila, una tasa), los retirados, la columna «activo», `nombreVendedorEnPantalla`,
las fechas del descuento y su administración, el mes con el que abre (el MES EN CURSO de Panamá desde el
4-oct-2026; corregido el 15-nov-2026), el mes negativo, las
exclusiones por cliente (VENTA vs COBRO, D-108 con comodín `*`) y «Todo el año» como suma de
sus meses.

## Lo que decía CLAUDE.md hasta el 8-oct-2026 (movido aquí, verbatim)

> Movido desde `cxc/CLAUDE.md` el 8-oct-2026 para que el archivo vuelva a tener aire bajo el tope de `claude-md-bajo-el-tope.test.ts`. Ninguna regla cambió: es el texto tal cual estaba, con su fecha. En CLAUDE.md queda una línea que apunta aquí.

### Referencia › el rediseño y «el 80 % se vendió en N semanas» (25-sep-2026)

- 🔴 **REFERENCIA, EL REDISEÑO (25-sep-2026, `REFERENCIA_2026_09` en `lib/ventas/referencia-pantalla.ts`, hoy `true`; MISMA vista en celular y computadora)**: agrupar por modelo = quitar los **3 ÚLTIMOS CARACTERES, letra o número** (Joybees agrupa de MENOS y **nunca de más**; medido en el postmortem). Sale la tarjeta del **MODELO** —la suma de sus colores, que hoy NO existe— con **Comprado · Vendido · Stock · % vendido**, «Recepciones N desde mes/año», las **últimas recepciones**, **FOB · Precio prom · Margen** en UNA línea y un renglón **PLANO** por trimestre (no se adivinan temporadas); debajo, un renglón por COLOR **ordenado por STOCK**, los sin mercancía **plegados**, y el resto tras **«Detalle»**. Buscador corto y pegajoso, acciones en el «···». 🔴 **Ningún número cambia de cuenta** (`NB2570001` = 935 · 552 · 345 · 62 % · $15.05 · 39 %, prendido y apagado) ni el Excel de forma. `false` = la pantalla de hoy. Candados `referencia-2026-09` · `referencia-modelo-3-caracteres`.
- 🔴 **«EL 80 % SE VENDIÓ EN N SEMANAS» ES UNA LECTURA APARTE** (`lib/ventas/referencia-llegadas.ts`): la bodega se mira como una FILA —lo que llegó primero sale primero— con `stockPrevio = comprado − stock − vendido`; **no toca Stock, ni Vendí, ni el cuadre**, y en pantalla se dice **«aprox.»**. 🔑 Convive con «Nada de FIFO»: no se le atribuye una venta a una compra. Medido: NB2570 nov-2025 · 360 pzas · **21 sem**; ago-2026 **«—», queda 100 %**. Candado `referencia-llegadas-80`.

### Ventas y Comisiones › una sola venta (23-sep), 2022-2023, «como Apple», el celular, la hoja del cliente, exclusiones en palabras, «Enviar» (25-sep-2026)

- 🔴 **UNA SOLA VENTA (23-sep-2026)**: Resumen · Clientes › Utilidad · Productos dan el MISMO número por empresa (Daniel: *«Debe de dar igual»*; la referencia es el Resumen). Utilidad suma el contado (`utilidad_por_cliente_v3`, migración `20261217140000` **aplicada**; sin ella, v2 + contado de `switch_facturas`, ±$0,01 dicho); Productos toma su total del Resumen (`leerDashboardSummary`) y DICE lo que el reporte por artículo no trae (notas de débito · renglones sueltos). El CASE de SQL se GENERA de `tipos-comprobante.ts` (`sqlVentaFirmada`). Interruptor `una-sola-venta-interruptor.ts`; candado `ventas-una-sola-venta`.
- 🔴 **2022 y 2023 se sirven** en Productos y Utilidad (`anioValido`) y un año sin datos dice «tiene datos desde <mes> <año>»; el Excel de Clientes marca el mostrador y su TOTAL dice qué suma; la matriz dice «no vendiste» en las SEIS llamadas (`deltaCeldaDe`).
- 🔴 **VENTAS «COMO APPLE»** (`VENTAS_APPLE_2026_10`): Resumen con UN número grande y el selector de Comisiones. Candado `ventas-apple`.
- 🔴 **EN EL CELULAR, VENTAS SE REHIZO (25-sep-2026)**: `VENTAS_CELULAR` (`lib/ventas/celular.ts`, hoy `true`; `false` = las tres pestañas de antes). **Resumen**: los cuatro números en UNA línea con la cifra corta y el exacto con centavos **una sola vez al pie** —🩸 $7.069.116,31 se decía DOS veces—, y la lista por empresa es una tabla compacta de **un solo alto** (eran 65, 78 y 112 px). **Clientes**: abre por **plata del año** (🩸 abría por última compra: el más grande quedaba cuarto de casualidad), el **% manda** en la fila y la línea gris dice «compró ayer» / «3 meses sin comprar» de la última compra REAL. **La hoja del cliente** trae el año contra el pasado **por MISMOS DÍAS** (+28,0 %, no +20,9 %), una fila por empresa con su %, y el mes a mes al tocarla —🔴 **un mes negativo va hacia ABAJO en rojo**: enero 2026 de Fashion Wear en D-25 fue **−$1.026,14**—; ruta nueva `GET /api/clientes/[codigo]/por-empresa-anual`. **Productos**: **CINCO columnas** (Descripción · Precio prom. · Margen · Cantidad · Total) en las DOS pantallas, «Sin ventas en el período» **debajo** de la lista (🩸 empujaba de 123 a 385 px), los chips en una fila, las notas de débito en un ⓘ y **la última empresa recordada**. 🔴 **«Descargar» es UN botón**: esta pestaña, o **las tres en un solo Excel** —reusa los TRES generadores de siempre—. 🔴 **Ningún número cambia**. Candados `ventas-celular` · `descargar-un-boton`.
- 🔴 **LA HOJA DEL CLIENTE YA CARGA EN EL TELÉFONO (25-sep-2026, sin interruptor: es un defecto)**. 🩸 Tres toques, **CERO peticiones** a `historial-mensual` y 3 barras grises a los 30 s; en la computadora los mismos tres clientes cargaban. La causa: decidía si pedir con una variable que llenaba el actualizador de `setState`, y ése **solo corre en el acto** si la pantalla no tiene ya un cambio pendiente — en el teléfono siempre lo tiene (`setSheetCliente` del toque). Ahora decide un `ref`. Candado `hoja-cliente-carga`.
- 🔴 **EN EL CELULAR, COMISIONES SE REHIZO (25-sep-2026)**: `COMISIONES_CELULAR` (`lib/comisiones/celular.ts`, hoy `true`). El **total del mes arriba y chico** (🩸 la barra negra del pie se leía «$5,97…», tapada por el ☰) y **una fila** con la empresa y «‹ Ago 2026 ›», que **nunca va al futuro**; ⚙ · ⓘ · Descargar · Actualizar viven en el «···». 🔴 **En el detalle la PLATA va primero** (🩸 «% Util.» y «Comisión» se veían **0 px** de 69 y 93): no se quita ninguna columna. **Tasas** y **Descuentos** dejan lo demás para el toque (🩸 la fila de Reynaldo medía 165 px contra 57, y Descuentos se salía 265 px). 🔴 **Multifashion cierra con su propia barra «TOTAL A PAGAR · Multifashion»** ($255,27 en agosto) y **NUNCA se suma con el grupo** (barrido); «1 ticket» y «por la venta de la tienda», no «retail contra retail». 🔴 **«Descargar» es UN botón** (PDF del mes · Excel del mes · PDF de un vendedor). 🔴 **«Enviar» abre la hoja de compartir del teléfono con el PDF, como Guías** (25-sep): sin link, WhatsApp ni correo propio; en la computadora se descarga y el cajón `comisiones-papeles` **no existe**. 🔴 **Ningún número cambia: agosto 2026 sigue siendo $5.978,55.** Candados `comisiones-celular` · `mandar-comision`.
- 🔴 **«EXCLUSIONES DE COMISIÓN» SE DICE EN PALABRAS, SIN CASILLAS (25-sep-2026, celular y computadora)**. Daniel: *«¿la casilla llena significa que comisiona o no?»* — marcada quería decir **excluido**. 🩸 Eran **18 filas activas que son 12 reglas** en SEIS tablas (D-108 salía 6 veces). Hoy: UNA lista, un encabezado, «No comisiona **venta ni cobro**» / «**solo el cobro**» (D-81 · Edwin es la única), vendedor y empresas como chips —«Las 6 empresas» una sola vez—, dos desplegables, y el alta pregunta **«Excluir de»** con dos interruptores. 🔴 **La base no cambia ni una columna** (`comision_exclusion`, CHECK «al menos una», soft delete firmado). Candado `comisiones-exclusiones-en-palabras`.
- 🔴 **«ENVIAR» LA COMISIÓN, DESDE EL DETALLE DEL VENDEDOR (25-sep-2026)**: Correo · WhatsApp · Copiar el link, con el **MISMO PDF** que baja «Descargar» (`construirPdfComision`; la ruta no dibuja papel). El correo **pide la dirección** —no se guarda el correo de ningún vendedor— y sale de `notificaciones@fashiongr.com` con el papel adjunto; el enlace se firma **30 días** en el cajón privado `comisiones-papeles`, y 🔴 **sin el cajón se dice que no se pudo, nunca se manda un link roto**. Queda rastro en `activity_logs`. Candado `mandar-comision`. ⚠️ **El cajón `comisiones-papeles` todavía NO existe**: hasta que se cree, «Correo» funciona y las otras dos avisan.

---

## Consulta de artículos estilo Apple — propuesta APAGADA (9-oct-2026, `REFERENCIA_APPLE_2026_10`)

> **Estado al 9-oct-2026**: `REFERENCIA_APPLE_2026_10 = false` (`lib/ventas/referencia-apple-2026-10.ts`, PR #703). En producción se ve la pantalla de antes; lo de abajo es la propuesta programada, no lo publicado. Se prende con el «sí» de Daniel.

La pregunta de la pantalla: **«¿cuánto hay de este artículo y cómo se vende?»**. Medido 25-sep → 9-oct (`visitas_modulo`): **10 entradas, 9 desde el CELULAR**, de bodega (Bodega 3 · jorman 3 · angel 1) y un vendedor (rey 2); Daniel 1 desde la computadora.

1. **Stock es EL número** de la tarjeta; Comprado · Vendido · % vendido en UNA línea debajo. Sale «Existencias».
2. **Un bloque de recepciones**: «Últimas recepciones · 27 desde oct 2022», cada una en dos líneas. 🩸 A 390 px «queda 100 %» se partía y «Recepción» y «Cantidad» quedaban pegados.
3. **Celular: cada color en dos líneas** (código y Stock; Comprado · Vendido · %), detalle al tocar (`useEsCelularReferencia`, un solo árbol). 🩸 La tabla de 7 columnas (`min-w-[540px]`) cortaba «% vendido». En la computadora la tabla no cambia.
4. Sale **«1 modelo · 26 colores»** de arriba: el título de la tarjeta ya lo dice. Con varios códigos pegados se queda.

🔴 Ningún número cambia: todo sale de `armarTarjetaModelo`. `false` = la pantalla de hoy: candado `src/__tests__/ventas/referencia-apple-apagado.test.tsx` (NB2570 y NB2570001, celular y computadora, HTML de `origin/main` antes del cambio; prendido, rojo).

## 🔴 Comisiones: la comisión de UNA factura pasa a otro vendedor (11-nov-2026)

**Decisión de Daniel:** en Comisiones, desde el detalle de la factura, SOLO el administrador puede cambiar el vendedor de UNA factura para que su comisión pase a otro. Pidió que pasaran las DOS (venta y cobro).

**Lo que se hizo** (interruptor `COMISIONES_CAMBIAR_VENDEDOR_FACTURA`, `lib/comisiones/cambiar-vendedor.ts`; la migración `20261111130000_comision_factura_vendedor_v10.sql` se **aplicó el 11-nov-2026** con el «sí» de Daniel —medido antes de prender: octubre 2026 da lo MISMO en v9 y v10 con la tabla vacía, 13 pares empresa-vendedor al centavo, tabla con 0 filas, detalle con `switch_factura_id` en las 39 ventas de Edwin/Vistana— y el interruptor quedó **PRENDIDO** ese mismo día):

1. **Tabla `comision_factura_vendedor`** (empresa_key, `switch_factura_id`, secuencial, vendedor canónico en mayúsculas, activa, creado_por/en, desactivado_por/en). Una sola ACTIVA por factura (índice único parcial), soft delete FIRMADO, nunca DELETE, RLS service_role, trigger que canonicaliza el vendedor por el alias. 🔴 **La factura se identifica por `switch_factura_id`, no por el secuencial**: hay 40 secuenciales repetidos entre eras dentro de la misma empresa (migración `20260723120000`). `switch_facturas` **no se toca**: el sync la pisa en cada corrida.
2. **`comision_b2b_v10`** = la v9 byte a byte salvo el CTE `doc_vendedor`: `COALESCE(cfv.vendedor, comision_vendedor_canonico(sf.vendedor_nombre))`. Las exclusiones se aplican DESPUÉS, sobre el vendedor ya cambiado (medido con pglite: F-1 de EDWIN pasada a REYNALDO sale en REYNALDO y no en EDWIN; con D-84 excluido para REYNALDO, no comisiona para nadie). `comision_b2b_detalle` cambia igual y saca por documento `switch_factura_id` y `vendedor_switch` (solo si la factura está cambiada). `rpc.ts` pide la v10 y cae a la v9. Las notas de crédito tienen su propio id: siguen con su vendedor salvo que también se cambien. No hay cierre de comisiones: cualquier mes se puede cambiar.
3. **Ruta `/api/ventas/comisiones/factura-vendedor`** (POST cambia · DELETE devuelve), solo admin (`requireRole`), rastro en `activity_logs` (`comisiones`, `config_vendedor_factura`), quién lo hizo lo pone el servidor.
4. **Pantalla**: en el detalle v3, cada factura lleva «···» → «Cambiar vendedor» (selector con los mismos vendedores de Exclusiones de comisión) y, si está cambiada, «Devolver al de Switch» y la línea «Vendedor en Switch: X». Deshacer 5 s (`useUndoAction` + `UndoToast`): el renglón sale en el acto y la escritura va después; luego se vuelve a leer el detalle.
5. **El rango de Vendedores** (`vendedores-rango-server.ts › ventasGrupo`) aplica el mismo cambio al sumar ventas (`vendedorConCambio`), fallando abierto.

⚠️ **PASA SOLO LA VENTA. El cobro NO se pudo ligar a la factura, y no se inventó**: `/apireporte/recibos` manda 14 campos (medido 22-sep-2026) y ninguno dice qué factura pagó el recibo —ni número de recibo ni documento aplicado—; `switch_recibos` no tiene llave natural (se reemplaza el mes entero) y el estado de cuenta muestra débito/crédito por documento pero no el cruce. Ligar por cliente + monto + fecha sería adivinar plata. El cobro sigue siendo de quien REGISTRÓ el recibo (v6). Si Switch algún día manda el documento aplicado, se agrega.

Candado: `src/__tests__/lib/comision-factura-vendedor-v10.test.ts` (interruptor apagado · DDL · v10 = v9 salvo el cambio · conducta real con pglite · ruta solo admin y soft delete · barrido sin DELETE).

## 16-nov-2026 — Consulta de artículos: una palabra ya no se toma por código

🩸 Buscar «polo» contestaba «No se encontró el código POLO» (2.143 artículos lo llevan en la descripción): toda palabra de 3+ letras pasaba por código y el salto a descripción nunca corría. Ahora, si ningún código trae nada, busca por descripción (sin coincidencias, el «no encontré» de siempre); si pasa el tope (20.000 renglones de venta o 100 modelos) dice cuántos hay y pide afinar, sin recortar en silencio, y la pantalla muestra ese texto en vez de «HTTP 400» (`fetch-retry.ts`). Candado: `src/__tests__/api/ventas-referencia-busqueda.test.ts` › «16-nov-2026».

## 🔴 Comisiones: la tasa por empresa y con fecha (24-nov-2026)

Daniel bajó la comisión de Reynaldo Espinosa de 1 % venta / 1 % cobro a 0,5 % / 0,5 %, **solo en Active Shoes y Active Wear y desde el 1-nov-2026**. En Fashion Wear, Fashion Shoes, Vistana y Joystep sigue al 1 %, y hasta octubre de 2026 va 1 % en todas.

🩸 `comision_vendedor_tasa` guarda UNA tasa por vendedor, global y sin fecha, y no hay cierre de comisiones: un UPDATE habría recalculado todos los meses de todas las empresas (octubre de Active Shoes habría pasado de $1.271,84 a la mitad).

Migración `20270122120000_comision_tasa_vigencia.sql`, aditiva (sin DROP, DELETE ni UPDATE):

- `comision_vendedor_tasa` **no se toca**: es la tasa general, la que muestra y guarda Comisiones › Configuración › «Tasas por vendedor». La pantalla no cambió.
- `comision_vendedor_tasa_excepcion` (vendedor canónico, `empresa_key`, `vigente_desde`, tasas): «en esta empresa, desde este mes, esta persona cobra esto». `vigente_desde` es siempre día 1 (CHECK), porque la comisión se calcula y se redondea por mes. Solo SELECT e INSERT: para cambiarla se agrega otra fila con su fecha. Un cambio con fecha para todas las empresas = una fila por empresa.
- `comision_tasa_vigente(vendedor, empresa, fecha)`: la excepción más reciente de esa empresa con `vigente_desde <= fecha`; sin ninguna, la tasa general; sin fila, las RPC caen al 0,5 % de siempre.
- `comision_b2b_v10` y `comision_b2b_detalle` se redefinieron con CREATE OR REPLACE, byte a byte iguales a las de `20261111130000` salvo de dónde sale la tasa y la marca `tasa_por_empresa_y_fecha`. La empresa es la del cálculo: la de la factura para la venta y la del recibo para el cobro.
- «Buscar cliente» usa la misma regla en TS (`tasaEnFecha` en `lib/comisiones/buscar-cliente.ts`) y, si la tasa cambia dentro del rango buscado, redondea cada tramo con la suya (con una sola tasa, la cuenta de siempre).
- Dato: 2 filas (REYNALDO ESPINOSA · active_shoes y active_wear · 2026-11-01 · 0,0050 / 0,0050).

Cuadre medido contra producción el 24-nov-2026, antes de aplicar, en una transacción con ROLLBACK (6 empresas × nov-2025, ene, jun, jul, ago, sep, oct y nov-2026; la respuesta de la v10 comparada vendedor por vendedor):

| | Antes | Después |
|---|---|---|
| Reynaldo · Active Shoes · oct-2026 | $1.271,84 | $1.271,84 |
| Reynaldo · Active Wear · oct-2026 | $221,84 | $221,84 |
| Total oct-2026, todos | $12.230,79 | $12.230,79 |
| Reynaldo · Active Shoes · nov-2026 (al 24) | $1.099,52 | $549,76 |
| Reynaldo · Fashion Wear · nov-2026 | $6.406,70 | $6.406,70 |
| Reynaldo · Fashion Shoes · nov-2026 | $3.834,88 | $3.834,88 |

Todo mes anterior a noviembre, idéntico; en noviembre solo cambian las filas de Reynaldo en Active Shoes y Active Wear.

⚠️ Lo que sigue igual que antes: guardar una tasa GENERAL desde la pantalla recalcula hacia atrás (para un cambio con fecha se usa una excepción), y las v9…v5 de la red de `rpc.ts` no miran las excepciones.

Candado: `src/__tests__/lib/comision-tasa-vigencia.test.ts` (la última definición de la v10 y del detalle pasa empresa y fecha · la migración no toca la tasa general ni borra · las dos filas de Reynaldo · `tasaEnFecha`).

## 🔴 Ventas: mantener presionado = la venta MES A MES (27-nov-2026, `GESTOS_IPHONE_2026_11`)

Daniel: *«me gusta ver todo pero por la falta de espacio quedó como está hoy»*. La pantalla no cambia; en el teléfono, mantener presionado abre una tarjeta (`TarjetaMesAMes`, cuentas en `lib/ventas/mes-a-mes.ts`).

- **Resumen › una empresa**: su venta mes a mes del año del período elegido, con ▲ verde / ▼ rojo y el % contra el mismo mes del año pasado, y el total del año abajo. **No lee nada**: son las MISMAS series de la tabla (`ventas2026` / `ventas2025` de `fetchVentasResumen`), así que ninguna cifra puede diferir; el mes en curso ya viene contra los MISMOS DÍAS (`prev_same_period`) y lleva «hasta el D». Los meses futuros no salen. Sin base del año pasado dice «Nuevo», nunca «+0 %».
- **Clientes › un cliente**: reemplaza la tarjeta de año contra año. Lee al mantener presionado la MISMA ruta de la hoja del cliente (`/api/clientes/[codigo]/por-empresa-anual`: mismos días, notas de crédito restando), una vez por cliente y año, con «Cargando…» en la tarjeta. La fila es (cliente, empresa): con una empresa se mira esa; con «N empresas», la suma.
- **Cuadre** (`scripts/_cuadre-ventas-mes-a-mes.ts`, solo lee), 27-nov-2026, 2 empresas × 3 meses, tarjeta = pantalla = `switch_ventas_unificado_vw`, al centavo: Vistana sep 214.212,27 · oct 144.935,20 · nov 405.132,72; Fashion Wear sep 388.473,14 · oct 271.374,76 · nov 704.252,00.
- Candados: `ventas-mes-a-mes.test.ts` y `gestos-tarjetas-resumen.test.tsx`.
- 🩸 **«Noviembre y el total en 0 %» NO es un error (medido el 27-nov-2026)**: Fashion Wear 1–26 nov 2026 = $704.252,00 contra 1–26 nov 2025 = $700.821,19 en DÍA DE PANAMÁ (+0,49 % → «0%»); el total del año, $3.451.675,05 contra $3.455.371 (−0,1 %). El «+3 %» ($682.856,19) sale de cortar el 26-nov-2025 a medianoche UTC, que deja afuera $17.965 facturados esa noche después de las 7 p. m. de Panamá. La regla del sistema es el día de Panamá (`prev_same_period_v3`+). El cuadre ahora mide también el mes en curso contra la base y el total del año.

### La segunda tanda (27-nov-2026, mismo interruptor) — Daniel aprobó 01·02·04·05·06·07·08

UNA tarjeta para todo: `components/shared/TarjetaMesAMes.tsx` (`ListaMesAMes` + `useLecturaDeTarjeta`), con la barrita por mes (gris claro = mes en curso) y el % con los MISMOS colores y la MISMA zona gris de ±5 % de la tabla (`porcentajeDeLaTabla`).

- **01 · barrita** en cada mes; **02 · tocar un mes** del Resumen (solo las 6 del grupo) entra (push) a Ventas › Clientes con `?periodo=AAAA-MM-01_AAAA-MM-fin&empresa=<key>` (`urlClientesDelMes`); Clientes ahora lee `?empresa=` de la URL al abrir.
- **04 · aviso único** «Mantén presionado para ver mes a mes» abajo al centro, 5 s, `localStorage` `fg_aviso_mes_a_mes` (con try/catch); se esconde al abrir la tarjeta.
- **06 · Comisiones**: comisión por mes de `comision_b2b_v10` YA neteada (`netearComisiones`; la ruta devuelve `por_mes` con `?porMes=1`, `lib/comisiones/mes-a-mes.ts`). Barras sin flechas. Solo en una empresa (vista v2), nunca en «Todas».
- **07 · Consulta de artículos**: «Mes a mes · unidades» de la ficha suma ▲▼ %, y mantener presionado el modelo o un color abre la misma tarjeta (`lib/ventas/articulo-mes-a-mes.ts`): `switch_articulo_diario` hasta AYER, el mes en curso contra los mismos días del año pasado (sin detalle por día dice «—»). Son PIEZAS: sin el piso de $100 (excepción en el candado `pct-variacion`).
- **08 · Clientes (directorio)**: la misma tarjeta, por la ruta de la hoja del cliente (las 6 empresas).
- 🔴 **Bajo 1 % se muestra con un decimal** («+0.5%», «−0.3%»; el 0 exacto «0%»; `cifraPorcentaje` en `lib/ventas/celular.ts`), en la tarjeta Y en la tabla del Resumen del teléfono, y en Multifashion (`deltaCorto`). ⚠️ Choque: Daniel pidió «▲ +0.5 %», pero la tabla no pone flecha dentro de ±5 % (igual que la computadora); se dejó la zona gris → Fashion Wear nov dice «+0.5%» gris, sin flecha. Decisión pendiente de Daniel si quiere flecha ahí.
- **Cuadre** (`scripts/_cuadre-mes-a-mes-pantallas.ts`, solo lee, 27-nov-2026): 20 comparaciones, 0 diferencias. Multifashion Jennifer Miranda oct 6.334,95 · nov 3.879,85 · año 65.356,83; Jailine Quispe oct 16.518,23 · nov 12.131,89 · año 137.373,11. Comisiones Vistana EDWIN ene 1.132,36 · nov 1.093,67 · año 11.726,82; Fashion Shoes REYNALDO ESPINOSA ene 946,75 · nov 2.685,98 · año 17.700,69. Artículos MW0MW32346 oct 163 · nov 656 u; MW0MW32347 oct 40 · nov 240 u. Clientes D-25 2.030.398 · D-24 730.613 en dólares enteros (⚠️ D-25 difiere 1 ¢ entre la ruta de la hoja, que redondea por mes, y la lista, que suma en centavos: no se ve en pantalla).


## 🔴 Vista general «HOY» (27-nov-2026, `VISTA_GENERAL_HOY_2026_11`)

Daniel aprobó el mockup v2 (`~/Downloads/Mockup Vista general/v2/`). La pantalla deja de tener mes: es «cómo está el negocio HOY». `false` = la de antes.

- **Arriba, una sola vez**: el `ChipSelector` de empresa (`?empresa=`, replace; «Fashion Group» = `B2B_EMPRESA_KEYS`; Boston y Multifashion en el grupo «Otras empresas» del desplegable) y `LineaDeFrescura` (la hora es la última carga de facturas; ↻ relee la base, no llama a Switch). La regla de comparación se dice una vez al pie: «▲▼ contra los mismos días de 2025».
- **Tarjetas** y de dónde sale cada una (`lib/vista-general/hoy-server.ts`): Ventas mes y año = `fetchVentasResumen` (la misma de Ventas › Resumen; el año pasado recortado a los mismos días) · Margen del mes = utilidad ÷ venta sin lo de hoy, solo empresa-mes con costo > 0 (`margen-mes-en-curso.ts`) · Cobros del mes = `switch_recibos` sin retenciones, sin ceros y sin `CLIENTES_FUERA` (la regla del Telegram de cobros) · Pedidos por despachar = `switch_pedidos` + `pedidos_bodega_estado` como Despachos › Pedidos; **punto ámbar** si alguno pasa de 3 días desde la fecha del pedido · Por cobrar = la MV que lee CxC (vista en vivo si falla) y la vista de Boston aparte · Por pagar = `buildPorEmpresa` de Proveedores con sus amarres · Inventario = `leerInventarioValorizado` · Disponibilidad = «No disponible por ahora».
- **Por cobrar y Por pagar se parten en 120 días** (Daniel: «quiero saber qué tengo arriba y abajo de 120 días»): «Hasta 120 días» = total − «Más de 120 días» (121 en adelante). Nunca «vencido».
- **Lo que una empresa no maneja** (`NO_LO_MANEJA`: Boston sin pedidos, por pagar ni inventario; Multifashion sin por cobrar ni pedidos) no se dibuja y se dice en UNA línea gris. Lo que no se pudo leer dice «No se pudo medir», nunca $0.
- Con Fashion Group, **Boston y Multifashion en dos filas aparte** (venta del mes con ▲▼; Boston su Por cobrar, Multifashion su inventario); tocarlas cambia el selector. Tocar una tarjeta lleva a su módulo con la misma empresa (push); sin el módulo, no es tocable. Mantener presionada Ventas = `TarjetaMesAMes`.
- **Se quitaron** Inventario por empresa, Gastos, Rentabilidad y Alertas. Alertas mostraba: top 6 clientes con saldo a +90 días (está en CxC), top 6 proveedores a +90 días (está en Proveedores) y reclamos sin cobrar de +120 días (está en Reclamos y en el aviso semanal de 📊 NEGOCIO). Nada se perdió.
- ⚠️ **El punto de Por cobrar (+120 sube más de 10 % contra hace un mes) NO se construyó**: no hay historia del aging (la vista y la MV son foto de hoy; `cxc_rows` está congelada desde jun-2026). Haría falta guardar una foto diaria del total +120 por empresa. Pendiente de Daniel.

### 🩸 El falso «sin actualizar desde el 8-sep» y las 27 u. fantasma (sin interruptor)

`sync-articulo-info` hace upsert y nunca borra: un artículo que Switch dejó de mandar conserva su existencia (Fashion Wear: THU211NS02003 con 23 u. desde el 28-oct y NADA502 con 4 u. desde el 11-nov = 27 u., $249.83 al costo), y su `synced_at` viejo era el MIN que pintaba «sin actualizar desde el 8-sep» (una fila de Vistana del 9-sep UTC, sin existencia). Desde hoy `leerInventarioValorizado` solo suma lo que vino en la última corrida buena de la empresa (`switch_sync_log`, `articulo_info`, `success`, con filas; 10 min de colchón de reloj) y la frescura es el fin de esa corrida (`descontarFantasmas`). Medido: grupo $2,599,723.85 / 183,471 u → **$2,599,474.02 / 183,444 u**. Solo la Vista general usa ese lector; Consulta de artículos, Multifashion › Productos y el resto leen `switch_articulo_info` directo y **siguen viendo esas filas** (no se tocaron).

También se paginaron (sin cambiar ningún número hoy) CxC, CxP y bancos de la ruta vieja, y `fetchAllProveedorRows` (Proveedores).

Cuadre 27-nov-2026 (`npx tsx scripts/_cuadre-vista-general-hoy.ts`): 34 comparaciones contra Ventas, CxC, Boston, Proveedores y Despachos › Pedidos para Fashion Group, Fashion Wear, Boston y Multifashion, 0 diferencias.

## 🔴 Vista general › «Vendido por tipo» por el valor de Switch (29-nov-2026)

Daniel: *«Como está ahorita me gusta mucho, solamente falta un poquito más de información»* y *«cambia lo que te dije»*. Mismo lugar, mismo selector de período; NADA más (sin existencia, sin juntarla con Inventario).

- **Se retiró la clasificación propia** (diccionarios por empresa, las palabras de Joystep, «Camisetas» dentro de «Ropa», «Otros»). Cada fila es el valor de la FICHA de Switch, tal cual: `switch_articulo_info` por empresa + código, con `campoDe` de la tarjeta de Inventario (Active Shoes rubro · Multifashion marca de `switch_articulo_marca` · el resto subrubro). Sin ficha (código que ya no existe en Switch), el MISMO campo del renglón de factura más reciente del período (Daniel, 29-nov-2026; solo para agrupar, no se escribe en la ficha): «Sin subrubro» de Fashion Group 2026 bajó de $463,027 (5,5 % de la venta, 19,547 piezas) a $120,884 (1,4 %, 5,501 piezas); lo que queda es sobre todo Active Wear, cuya ficha y factura traen el subrubro vacío. Lo que siga sin dato → «Sin subrubro» / «Sin rubro» / «Sin marca», al final. Quedan 8 con nombre por venta y el resto en «+N más» (`MAX_VALORES`, el de Inventario).
- **Cada fila: Venta · Piezas · Utilidad · %**. Piezas y venta de la MISMA fuente de antes (renglones de factura para las 6, `switch_articulo_diario` para Multifashion; NC restan). Costo de las 6: costo unitario del artículo en el período (`switch_articulo_diario`, solo lo facturado) × piezas netas; sin costo, el artículo no entra a la utilidad ni al %. ⚠️ No es la cifra de Ventas › Resumen (`switch_factura_utilidad`, por empresa-mes): aquella no baja a artículo.
- **Cuadre 2026** (`npx tsx scripts/_verif-vendido-por-tipo.ts anio`, 29-nov-2026): piezas antes = después — Fashion Group 386,129 · Active Shoes 25,120 · Multifashion 19,950; la venta cuadra al centavo con la fuente (FG $8,460,760 · AS $705,190 · MF $554,136); utilidad FG 28 % · AS 24 % · MF 33 %.
- ⚠️ **Lo que Switch escribe se ve tal cual**: Active Wear guarda en el subrubro el género («MEN», «MALE», «FEMALE»…) en buena parte de su venta, y Multifashion tiene «TH ACCESSORIES» y «TH ACCESORIES» separados. Se corrige en Switch, no aquí.
- **Con «Fashion Group» se retiraron las dos filas de abajo** (Confecciones Boston con su venta del mes y Por cobrar; Multifashion con su venta e inventario), celular y computadora: ya son opciones del selector de empresa y solo se ven al elegirlas (Daniel, 29-nov-2026). Candado en `vendido-por-tipo.test.ts`.
- **La ficha recuerda la última buena** (Daniel, 29-nov-2026): la lista nocturna de `sync-articulo-info` no trae rubro/subrubro/marca y nunca borra filas, así que un código que Switch deja de listar conserva su ficha. Lo que sí la podía pisar era la RELECTURA de fichas (`traerFichas`): si Switch devolvía un campo vacío, se guardaba null. Desde hoy `lotesDeFicha` manda solo los campos que Switch trae (`ficha_at` siempre). Candado en `articulo-info.test.ts`. Lo que se toma de la factura para los códigos sin ficha no se copia a ninguna tabla: los renglones de factura son historia permanente, así que el respaldo ya queda recordado ahí.
- **Multifashion también trae su ficha** (29-nov-2026, Daniel: en Switch sus artículos SÍ tienen rubro y subrubro): quedaban vacíos en los 9.335 códigos porque `EMPRESAS_CON_FICHA` solo tenía las 6 del grupo (la lista de `/apiarticulos/lista` no trae los nombres; solo `/apiarticulos/info`, de a uno). Desde hoy entra Multifashion; la noche pide una ficha por clase (tope 400) y no pisa con vacío. Su tarjeta sigue agrupando por la marca de `switch_articulo_marca`. 🩸 La primera corrida pidió 400 fichas y guardó 0: la lista de Multifashion repite códigos (10.054 renglones, 9.349 únicos) y un lote con el mismo código dos veces revienta entero («ON CONFLICT DO UPDATE command cannot affect row a second time»). `lotesDeFicha` deja cada código una vez.

## 🔴 Vista general › «Vendido por …» sin las parejas ND + NC que se anulan (30-nov-2026, `VG_SIN_PAREJAS_ANULADAS_2026_11`)

Daniel: «Dale». 🩸 Active Wear, 27-ago-2026: Nota de Débito 14-000000013 (11:35) y Nota de Crédito 13-000000111 (11:36), City Moda Chorrera (cliente 65), $73,752 cada una — un error de Switch que Daniel anuló. La NC traía 7 renglones / 1,329 piezas y le RESTABA $73,752 a los subrubros (MEN, WOMEN, «Sin subrubro»); la ND no trae renglones y caía en «Sin detalle por artículo». El Total cuadraba; el reparto no.

- **La regla** (`parejasQueSeAnulan`, `lib/vista-general/vendido-por-tipo.ts`, pura): ND + NC de la MISMA empresa, mismo `cliente_switch_id`, mismo día de Panamá y mismo `subtotal` al centavo, emparejadas 1 a 1 por número de Switch. Los renglones de los dos comprobantes (`switch_factura_lineas` por `switch_factura_id` + tipo) no entran a la tarjeta. El Total sigue siendo el de Ventas (la pareja suma 0 ahí), así que «Sin detalle» baja exactamente lo que sube el detalle.
- **Solo esta tarjeta.** Ventas, Comisiones y CxC no se tocan. Multifashion lee `switch_articulo_diario` (sin comprobante) y no tiene ninguna pareja (medido); Boston no tiene renglones.
- **Medido Active Wear 2026** (1-ene → 30-nov): Ventas $355,872.02 (igual antes y después). Detalle por artículo $277,134.04 → $350,942.48; «Sin detalle» $78,737.98 → $4,929.54 (−$73,808.44: la de $73,752 + tres parejas chicas). MEN $61,312 → $92,280 · WOMEN $13,440 → $20,160 · «Sin subrubro» $108,026.50 → $144,090.50; piezas 14,167 → 15,499.
- **Otras parejas (1 a 1, todas las épocas)**: 2026 — Active Wear 4 ($73,808) · Fashion Shoes 13 ($6,881; la mayor $3,130 City Mall David 14-may) · Fashion Wear 14 ($2,993) · Vistana 18 ($2,566; la mayor $1,476 Transporte y Servicios Jedid 3-feb) · Boston 9 (no entra a la tarjeta). 2023–2025: Active Shoes 8 (la mayor $10,560 en 2025), Active Wear 2, Fashion Shoes 17, Fashion Wear 33, Vistana 23, Boston 21. Multifashion y Joystep: ninguna. ⚠️ Si alguna fuera una devolución real que se volvió a cobrar con ND, la regla la sacaría igual: se revisa con Daniel si aparece.
- Candado `parejas-anuladas.test.ts` (la pareja se salta; ND sola, NC sola, un centavo de diferencia, otro cliente, otra empresa u otro día de Panamá no; 1 a 1). `false` = lo de antes.

## 🔴 Salidas que anulan una entrada (1-dic-2026, `ANULAR_SALIDAS_QUE_ANULAN_2026_12`)

Daniel (1-dic-2026): «si, dale» — restar de las compras SOLO las salidas que ANULAN una entrada.

- 🩸 **Por qué**: el sync de ingresos de Fashion Wear estaba frenado desde el 30-nov. La entrada 19-000000818 (29-nov) trae 42 renglones de 999.999.999,9999; el resumen de Switch topa en 1.000.000.000 y no cuadra con el detalle. Switch la compensó el mismo día con 1-000001948 (Egreso, XW09183MSH −10.000.000) y 1-000001949 («Ajuste General», «arreglo de error», los 42 artículos; XW09183MSH −989.999.999,9999).
- **De dónde**: Stock › Reportes › Ajuste de inventario, «Descargar Detalle» (`/reportes/stockajusteinventariodetalle`, página `/reportes/ajusteinventario`, mismo acumulador y CSV con `;`; 🩸 `tipoajuste` va en `todos` —vacío devuelve el CSV sin un renglón, medido 1-dic—). Se baja en la MISMA sesión y ventana del sync de ingresos (`fetchAjustesInventario`); sin cron nuevo. Si falla, la corrida falla entera (una salida no leída podría ser la que anula).
- **La regla** (`ingresos-anulaciones.ts`, puro): una salida (cantidad < 0, Egreso o Ajuste General) anula un renglón de entrada si es el mismo código, la misma cantidad absoluta y su fecha cae entre la de la entrada y 7 días después. Cada salida anula a lo sumo UN renglón; gana la entrada más cercana y anterior; orden determinista. Las demás salidas (cambio de código, regalías, dañada, conteos) se ignoran.
- ⚠️ **Excepción acotada**: un renglón con cantidad imposible (≥ 999.999.999) también se anula si las salidas libres del mismo código en su ventana SUMAN exacto su cantidad (XW09183MSH). No vale para cantidades normales: dos regalías de 1 no anulan una entrada de 2.
- **Cómo queda**: el renglón anulado se guarda con `cantidad = 0` (ninguna fila tenía 0 antes: medido 1-dic, 0 de 49.548). Ningún lector lo cuenta: Referencia y «Llegada reciente» filtran `cantidad <> 0`; compras mes a mes multiplica por 0; `inventario_antiguedad_v1` ya pedía `cantidad > 0`. El rastro (qué ajuste anuló qué renglón y la cantidad de Switch) va a `switch_sync_log.skip_details.anulaciones`. Sin migración.
- 🔴 **El cuadre sigue cerrado**: solo sale del cuadre el documento con TODOS sus renglones anulados (neto 0), en los dos lados (detalle y resumen). Uno a medio anular cuadra como siempre. Y todo renglón ≥ 999.999.999 que quede sin anular se rechaza: no se escribe nada.
- **Medido** (CSV de 12 meses de las 6 contra producción, `scripts/_medir-anulaciones-ingresos.ts`): 155 renglones normales, 5.877,5 u, $57.945,42 a costo — vistana 36 / 1.792 u / $12.059,71 · fashion_wear 66 / 2.601 u / $26.644,14 (+ los 42 de la 818) · fashion_shoes 41 / 1.267,5 u / $14.701,60 · active_shoes 11 / 216 u / $4.522,37 · active_wear 1 / 1 u / $17,60 · joystep 0. Ejemplos: Fashion Shoes FM0FM04474-BDS 19-174 (40) anulado por 1-356 → la última llegada 400 → 360; Fashion Wear DM0DM229811A5 19-675 (42) anulado por 1-1557 → Compré 42 → 0.
- ⚠️ El cron reescribe 45 días: lo anulado más viejo se aplica con una corrida por rango (`/api/cron/sync-ingresos-mercancia?empresas=…&desde=…&hasta=…`).
- Candados: `ingresos-anulaciones.test.ts` (casos reales, fixtures `ingresos-fw-818.csv` y `ajustes-salidas-reales.csv`) y el bloque «salidas que anulan» de `ingresos-mercancia-cron.test.ts`.
