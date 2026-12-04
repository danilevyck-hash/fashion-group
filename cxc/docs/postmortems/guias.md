# Post-mortems — Guías

> Movido de `cxc/CLAUDE.md` el 31-ago-2026 para bajar lo que se inyecta en cada sesión.
> **Nada se resumió ni se borró: el contenido es verbatim**, con sus «Daniel, textual»,
> sus mediciones, sus «Candados», sus «Verificado por mutación» y sus 🩸.
> La REGLA vigente (sin la historia) vive en «Invariantes por módulo» de `cxc/CLAUDE.md`.
>
> 🔴 **Desde el 7-oct-2026 el módulo se llama «Despachos»** (`/despachos`; la `key` sigue siendo `guias` y `/api/guias/**` no cambió; commit `e573dc5b`). Sus pestañas: **Pedidos · Guías de despacho · Etiquetas · Configuración**. Donde este archivo dice «Guías ›» o `/guias`, es la historia tal como se escribió. **El estado vigente está al final: «Despachos — estado al 9-oct-2026».**

---

## Notas de «Guías — máquina de estados»

> **EL CLIENTE DE UNA GUÍA VIVE EN LAS LÍNEAS, y atarlo NO es editar la guía (8-ago-2026).**
>
> Una guía sale con VARIOS destinos: la real GT-189 lleva America Clasic, Jerusalem, City Mall Paso Canoa y City Mall David en el mismo viaje. Por eso el cliente es `guia_items.cliente_codigo` (D-XXX), uno por renglón. ⚠️ **`guia_transporte.receptor_nombre` NO es el cliente** — es quien FIRMA el recibido, y son choferes ("Nicolás guillen", "Reynel", "Walter arauz"): de 109 guías con receptor, **0 coinciden** con el nombre de un cliente. Daniel, textual: *"en guía el cliente es a dónde se despachó, no el nombre del transportista"*. Candado en `src/__tests__/api/guias.test.ts`.
>
> **El estado del arte, medido contra producción:** 441 líneas vivas · **441 con el nombre escrito (100%)** · 120 con código (27%). El cliente SÍ se anota siempre, pero **a mano**, y cada quien lo escribe distinto: `"City Mall"` / `"City Mall "` / `"City Mall Paso Canoa"`, `"Jerusalem Panama"` vs `"Jerusalem De Panamá"`.
>
> 🩸 **`PATCH /api/guias/[id]/cliente` existe PORQUE el 98% de las guías están cerradas.** 174 de 177 guías vivas están **Completada**, y el PUT y el PATCH de `/api/guias/[id]` las rechazan con *"Guía ya despachada, no se puede editar"* — un candado que protege el DESPACHO (bultos, facturas, firmas, placa) y que **sigue intacto**. Anotar a qué cliente fue un renglón no es editar el despacho: no cambia el texto que escribió bodega, ni un bulto, ni una firma. Si atar el cliente pasara por el PUT, el 98% de las guías serían inatables para siempre. Por eso el endpoint **toca UNA columna de UNA línea y ni siquiera consulta el estado** — candado en `src/__tests__/api/guias-atar-cliente-route.test.ts`.
>
> **En pantalla:** en el acordeón de `/guias`, cada renglón muestra debajo del nombre o el chip verde `D-XXX` o el enlace *"Atar cliente"*. **Los dos abren la misma ventana** — el chip también es un botón, y eso no es cosmético: sin él, una línea atada al cliente EQUIVOCADO no se podría corregir nunca (y hay una así, ver abajo). El texto escrito a mano **se conserva siempre** como display; solo se guarda el código. Mismo patrón que `mk_proyectos.tienda` + `tienda_codigo` y que `cheques.cliente_codigo`.
>
> **Elegir cliente NO es obligatorio para crear una guía, y es una decisión de Daniel, no del código.** La pantalla la usa bodega todos los días y **272 de las 441 líneas (62%) tienen un destino que hoy NO existe en el directorio** — volverlo obligatorio de un día para otro les traba el trabajo. El selector cerrado (`ClientePicker`, con su opción "Otro") ya hace que elegir de la lista sea el camino cómodo.
>
> ⚠️ **`clientes_master.nombre_normalized` NO es único entre los D-XXX vivos.** El comentario de la migración de jun-2026 afirmaba que un índice UNIQUE parcial lo garantizaba; **es falso**, medido: `"CITY MODA CHORRERA"` → D-30 **y** D-26, `"METRO SHOES PANAMA SA"` → D-103 y D-173, `"EL MACHETAZO SAN MIGUELITO"` → D-171 y D-101. Un `UPDATE … FROM` con dos candidatos elige uno EN SILENCIO y sin determinismo. Cualquier pareo automático por nombre necesita el `NOT EXISTS` que exige **un solo** código vivo.
>
> **LA DIRECCIÓN es lo que desambigua "City Mall", y el chip ahora dice el NOMBRE (9-ago-2026).**
>
> Estado medido: 441 líneas vivas · **169 atadas** · 272 sin atar. Las sin atar estaban concentradas en 4 destinos, y la mitad se resuelve con un dato que la línea ya tenía: **`guia_items.direccion`**.
>
> 🩸 **`D-200 "City Mall"` está borrado y está BIEN borrado: es ambiguo porque hay DOS tiendas.** Las buenas están vivas — `D-24 "City Mall David"` y `D-25 "City Mall Paso Canoa"` — y la dirección las separa sin adivinar nada: `paso canoas`/`pasocanoas`/`paso canoa` → D-25 (62 líneas), `david` → D-24 (27). Los otros tres van por nombre: `Sporting Shoes`/`Sporting Shoes N4` → **D-142** (38), `American`/`America Clasic` → **D-108** (15), `Jerusalem Panama` → **D-80** (8).
>
> **El pareo es EXACTO y normalizado — nada por parecido ni por distancia de edición.** Por eso quedan afuera `Sporting Shoes N7/N8/N9` y `tienda 7/8/9` (son OTRAS tiendas, no la N4) y `american clasicc` con tres c.
>
> 🔴 **`City Mall · Guabito` (GUÍA 36, 15-abr-2026) SÍ se ata a D-25 — Daniel: *"era paso canoas"*— pero como CORRECCIÓN PUNTUAL DE UNA FILA, no como regla.** `guabito` **NO** entra en la tabla de equivalencias, y la diferencia no es cosmética: Guabito es la frontera con Costa Rica y ahí despachan los **duty free** (La Frontera, Outlet Duty Free N2, Jerusalem Duty Free, Wolf Mall). Hay **12 líneas más** con esa dirección que son de esos clientes; como regla general, la próxima que alguien cargue se ataría a City Mall. Por eso vive en su propio paso (`PASO 3B`), acotada por **número de guía**, y la vista previa la muestra aparte de las 99. ⚠️ **La dirección sigue diciendo "Guabito" y se queda así**: esa guía está Completada y firmada, y cambiarle el texto impreso a un documento ya entregado es otra cosa que lo que se aprobó. Con esto City Mall queda **100 de 100**.
>
> ⚠️ **`D-201 "American Classics"` es un DUPLICADO** — no existe en Switch, 0 facturas, 0 CXC — y tenía **13 líneas atadas**: se **remapean a D-108**, el American Classics real del grupo. Es el ÚNICO caso de reescritura. **D-201 NO se borra del maestro**: eso es decisión de Daniel. Y `111380` (Boston) ya no tiene ninguna línea viva: se corrigió desde la pantalla, como decía la nota de arriba.
>
> **Resultado medido:** 150 por reglas + 1 puntual + 13 remapeadas → **320 de 441 (73%)**, 121 sin atar. Las 121 son destinos que hoy no existen en el directorio (City Moda, los duty free de Guabito, las otras Sporting Shoes) y se atan a mano desde `/guias`.
>
> 🔴 **EL TEXTO ESCRITO NO SE TOCA. Solo se escribe `cliente_codigo`.** La guía tiene que seguir imprimiendo `"City Mall | Paso Canoas"` tal cual — Daniel: *"el código es plomería invisible"*. Reemplazarlo por el nombre oficial dejaría `"City Mall Paso Canoa | Paso Canoas"`, la redundancia que él mismo detectó. El backfill va en `supabase/migrations/20260809120000_guias_atar_city_mall_y_remapeo_d201.sql`, **lo corre Daniel A MANO**, y el **PASO 1 es una vista previa que no escribe**: si los conteos no dan, se para ahí.
> - **Las reglas viven en el SQL y NADIE las copia.** `src/lib/guias/reglas-city-mall.ts` las LEE del archivo de migración, así que la verificación contra producción mide la migración que va a correr y no una segunda lista. El mismo módulo exige que la copia del PASO 1 y la del UPDATE sean idénticas — si difirieran, **la vista previa estaría mintiendo**, que es la peor forma de fallar acá.
> - Verificación read-only contra producción, antes de correrla: `DOTENV_CONFIG_PATH=.env.local npx tsx -r dotenv/config scripts/_verif-migracion-guias-city-mall.ts` (compara los 8 conteos, exige que la **GUÍA 36 quede en D-25** y que los **otros de Guabito NO se toquen** — que es lo que prueba que la corrección puntual no se volvió una regla).
>
> **EL CHIP DICE EL NOMBRE, y el código va de apoyo.** Antes decía `D-108` a secas; Daniel, textual: *"quiero que se llame american classics store en guia porque sino el personal no va a saber"*.
> - **El alias de display vive en UN lugar: `src/lib/clientes/nombre-display.ts`.** D-108 se llama **"Multi Fashion Holding"** en `clientes_master` (la razón social) y bodega no la reconoce. El alias es de DISPLAY: la base no se toca y el sync sigue trayendo el nombre oficial.
> - 🩸 **El alias TAMBIÉN tiene que ser buscable, y eso no es un detalle.** Medido antes del cambio con el matcher real: `"american classics store"` → **0 coincidencias**. Sin agregarlo a los campos de búsqueda, el chip enseñaría un nombre que tecleado en el selector no encuentra nada — **una pantalla que se contradice a sí misma es peor que la que solo mostraba el código**. Por eso `camposDeBusquedaCliente()` vive al lado del alias y la usan **los dos** caminos (`useBusquedaClientes` en el navegador y `/api/clientes` en el servidor): no puede haber dos resultados para la misma consulta.
> - **El buscador ya encontraba "City Mall" y ofrecía las dos** (medido: `"City Mall"`, `"CITY MALL"`, `"citymall"`, `"Cíty Máll"` → D-24 y D-25 siempre). Lo que faltaba era que el chip dijera de quién se trata. `"city"` ofrece las dos City Mall más las City Moda, por coincidencia parcial desde 3 caracteres.
> - ⚠️ **El nombre NO se trunca: baja de línea.** Esconderlo sería deshacer lo que el cambio vino a arreglar. El peor caso REAL —medido sobre los 148 clientes D-XXX vivos— son **47 caracteres**: `"Sistema Nacional De Proteccion Civil (Sinaproc)"` (D-138), no `"City Mall Paso Canoa"`. Y la jerarquía va por **color y tipografía, nunca por tamaño**: en guías nada baja de 12 px (candado `iphone-targets-guias`).
>
> **En una guía Completada la pantalla DICE qué se puede tocar:** `Solo se puede cambiar el cliente`, **una vez en la cabecera** de la guía abierta — no por línea, que en GT-189 lo repetiría cinco veces. Sin eso, un chip tocable sobre una guía cerrada se lee como si el despacho entero fuera editable. **El candado del PUT no se toca** y el endpoint de atar sigue sin mirar el estado.
>
> **Los 3 anchos, medidos en el navegador contra el build de producción y CONTRA `origin/main`** (`BASE=… node scripts/_medir-guias-chip-anchos.mjs`, solo lectura): **390 · 834 · 1440 → 0 px de arrastre de página en los tres, y el scroller de la tabla de ítems da 255 / 83 / 0 px — EXACTAMENTE lo mismo que main**. O sea que meterle el nombre al chip **no ensanchó nada**: crece hacia abajo (62 px de alto con el peor caso de 47 caracteres, texto entero). Los recortes de 16 / 190 / 35 px y el blanco de 39 px son **PRE-EXISTENTES, medidos idénticos en main** (`w-40 truncate` del resumen de la fila colapsada y el `swipeable-row`). Contrato visual: `node scripts/_verif-guias-contrato-visual.mjs`.
>
> Candados: `src/__tests__/lib/guias-city-mall-reglas.test.ts` (el SQL no puede escribir el texto, ni borrar, ni usar LIKE; `guabito` no puede ser regla y la corrección puntual tiene que ir acotada por número de guía), `clientes-nombre-display.test.ts` y `guias-chip-nombre-y-candado.test.ts`. **Verificado por mutación: 22 de 22 cazadas** — meter Guabito como regla, sacarle el `numero = 36` a la corrección puntual, que ésta pise líneas ya atadas o reescriba la dirección, que la vista previa difiera del UPDATE, que un UPDATE pise líneas atadas o toque el texto, parear con LIKE, un `translate` desbalanceado, quitar el alias, volverlo no buscable, truncar el nombre, poner el código adelante, repetir el aviso por línea o mostrárselo a quien no puede atar.

> **LO QUE SE ESCRIBE SOLO Y LO QUE NECESITA OJOS — la pantalla SUGIERE, la migración no adivina (10-ago-2026).**
>
> Punto de partida medido: **441 líneas vivas · 320 atadas (73%) · 121 sin atar en 68 nombres distintos**. Esas 121 son dos cosas que se ven iguales y **se resuelven distinto**, y mezclarlas es el error caro:
>
> **(A) 35 líneas / 12 nombres se escriben solas, porque no hay nada que adivinar.** El nombre escrito ES el del cliente salvo la coletilla jurídica y la puntuación: `GRUPO HANNA` → `Grupo Hanna, S.A.` (D-68), `Wolf Mall Center` → `Wolf Mall Center Int` (D-156), `City Moda Calidonia` → `City Moda / Calidonia` (D-27), y al revés `Dollar Mall S, A` → `Dollar Mall` (D-46). Backfill en `supabase/migrations/20260810120000_guias_atar_nombres_exactos.sql`, **lo corre Daniel A MANO**, aditivo, con **vista previa que no escribe** en el PASO 1. Solo filas con `cliente_codigo IS NULL`. **Resultado: 320 → 355 de 441 (80,5%)**, quedan 86.
> - 🔴 **LA REGLA ES IGUALDAD EXACTA TRAS QUITAR EL SUFIJO LEGAL, Y NO SE TOCA UN SOLO DÍGITO.** `Outlet Duty Free N2` (D-117), `N3` (D-118) y `Sporting Shoes N 4` (D-142) son **TIENDAS DISTINTAS**. Una normalización que borre o ignore los números las vuelve el mismo nombre y mete el despacho de una en la cuenta de otra — sin dejar rastro, porque el texto escrito sigue diciendo "N2", y sin que nadie se entere hasta que el cliente reclame mercancía que nunca pidió. `src/lib/clientes/nombre-normalizado.ts` (módulo PURO) compara los dígitos **sobre el texto crudo**, aparte de las letras, para que un cambio futuro en el quita-sufijos no pueda comérselos en silencio.
> - ⚠️ **La coletilla se quita UNA vez y como PATRÓN COMPLETO, no token por token.** `S` y `A` sueltas son letras normales: quitarlas en bucle desde el final convierte `R.J.A.S.A.` (→ "r j a s a") en **"r j"**, o sea se come la J y la R. Sacando `s a` una sola vez queda "r j a", que es lo que permite reconocer a **RJA**.
> - **Verificación read-only contra producción, antes de correrla:** `DOTENV_CONFIG_PATH=.env.local npx tsx -r dotenv/config scripts/_verif-migracion-guias-nombres-exactos.ts`. Chequea regla por regla que el destino esté VIVO, que la pareja sea exacta, que los dígitos coincidan y —lo que más importa— que haya **UN SOLO** cliente D-XXX vivo que la cumpla, mirando nombre **y razón social**: `clientes_master.nombre_normalized` NO es único ("City Moda Chorrera" es D-26 **y** D-30). Medido el 9-ago: 12/12 únicos, 35 líneas, 🟢.
> - Las reglas **NO se copian a TypeScript**: `src/lib/guias/reglas-nombres-exactos.ts` las LEE del .sql (mismo mecanismo que `reglas-city-mall`, cuyo `normalizarComoSql` se **reusa** en vez de escribir un segundo normalizador) y exige que la vista previa y el UPDATE sean idénticos — si difirieran, la vista previa estaría mintiendo. La migración **tampoco redefine `fg_norm_guia_texto`**: la exige y para con `RAISE EXCEPTION` si falta.
>
> **(B) 86 líneas / 56 nombres NO se adivinan: la pantalla SUGIERE y una persona confirma.** Son tipeos (`Hanna Calzado` por `Hanna Calzados`, `Jerusalem Dutty Free`, `American Clasicc` con tres c, `Sporsam` por `Sportsam`) y tiendas que no existen en el directorio. Al abrir "Atar cliente" de una línea sin código, arriba del selector aparece **"¿Quisiste decir…?"** con hasta 3 candidatos. Motor PURO: `src/lib/clientes/sugerencias.ts`; UI: `src/app/guias/components/SugerenciasCliente.tsx`.
> - 🔴 **LA SUGERENCIA NUNCA ATA SOLA. NI CON UN ÚNICO CANDIDATO CLAVADO.** Tocarla solo la copia al selector; se escribe recién al apretar **Guardar**. `Sporting Shoes N7` y `Sporting Shoes N 4` comparten TODAS las palabras y son tiendas distintas: un auto-atado "cuando el parecido es altísimo" habría metido el despacho en el negocio equivocado. La función devuelve una LISTA y no expone ningún `elegido`/`auto` del que un consumidor pueda deducir una decisión.
> - 🔴 **Una diferencia de NÚMERO se ve, no se esconde.** Cada candidato lleva su aviso — *"los números no son los mismos"*, *"uno lleva número y el otro no"*, *"los nombres no son iguales del todo"* — y además **pesa en el orden**. Medido con el texto real `Outle Dutty Free # 3`: por letras, `Outlet Duty Free` (sin número, D-119) puntuaba **0,93** y el correcto `…N3` (D-118) **0,90**, así que la lista arrancaba con el equivocado. El número penaliza el orden ×0,8 (distinto) / ×0,9 (falta), pero **no saca a nadie de la lista**: eso sería decidir por la persona.
> - 🔴 **Cuando no hay nada parecido, la pantalla LO DICE**: *"No hay ningún cliente parecido en el directorio — hay que darlo de alta en Switch"*. Sin eso alguien se queda buscando algo que no está. Medido: **7 nombres / 10 líneas** están así (`ALMACEN JORDANIA` 4, `Almacen Amin`, `Almacen Lutty Lui`, `Business display`, `DUCASA`, `HOTEL GRAN DAVID`, `Punto Maravilloso`).
> - 🩸 **Sin directorio, la ventana se CALLA.** `useClientesDelGrupo` devuelve `[]` mientras no lo haya leído COMPLETO (incluido el caso `completo:false`, la lista recortada), y con `[]` no se dibuja ni el "¿quisiste decir?" ni el aviso. Decir "no hay ninguno" sin haber podido mirar mandaría a dar de alta en Switch un cliente que ya existe. Reusa el **MISMO caché de módulo** que el selector y `useNombresDeClientes`: abrir la ventana no dispara ni una lectura extra.
> - **Cómo decide que algo se parece:** cuatro puertas (basta una) y después un puntaje. (a) comparten una palabra **idéntica** de 4+ letras · (b) una casi idéntica de 6+ (`sporsam`≈`sportsam`) · (c) las letras pegadas son las mismas (`LUTY LUI` ≡ `Lutylui`, `Rja` ≡ `R.J.A.S.A.`) · (d) el texto escrito ES el código (`d-35` → D-35). Esa puerta es la que deja afuera a lo que no existe sin necesidad de umbrales finos. **También se compara contra la RAZÓN SOCIAL**, y no es un lujo: `City Moda Chorrera` factura como *"Inversiones Z15, S.A."*, así que sin ella `City Moda Inversiones Z15` no encontraría a su cliente, que SÍ está. Cuando pega por ahí, la tarjeta lo dice (*"factura como …"*) — si no, la sugerencia parecería sacada de la nada.
> - 🩸 **D-201 NO se sugiere** (`CODIGOS_QUE_NO_SE_SUGIEREN`). Es el duplicado sin respaldo en Switch del que la migración de #444 sacó 13 líneas: por parecido a secas, `American Clasicc` pegaba **mejor** contra el duplicado (0,94) que contra el bueno D-108 (0,83), o sea que la pantalla habría recomendado, primero en la lista, deshacer lo que se acababa de arreglar. **No se lo saca del directorio ni del selector** — quien lo busque a propósito lo encuentra; borrarlo del maestro es decisión de Daniel. Se le quita solo la RECOMENDACIÓN.
> - **Cobertura medida contra producción** (`DOTENV_CONFIG_PATH=.env.local npx tsx -r dotenv/config scripts/_diag-sugerencias-guias.ts`, solo lectura, corre el motor REAL contra el directorio REAL): **61 de los 68 nombres (111 de 121 líneas) reciben al menos un candidato**.
> - ⚠️ **Hallazgos que contradicen el punto de partida y que Daniel tiene que decidir** (no se atan solos): `King Sport` (5 líneas) → **D-86 "Kings Sport"**, `Rja` (5) → **D-131 "R.J.A.S.A."**, `Xtreme Shos` → D-159, `LUTY LUI` → D-98, `BOUTI SHOPPING CENTER` → D-14. **Sí existen en el directorio.** Y hay 3 parejas EXACTAS más que quedaron fuera del grupo A porque no estaban en la lista aprobada: `Boutique Chez moi` → D-20, `COMERCIAL LA NUEVA REINA` → D-88, `Rja` → D-131 (las tres pegan por razón social).
>
> **Los 3 anchos, medidos en el navegador contra el build de producción y con datos de producción** (`BASE=… node scripts/_medir-guias-sugerencias-anchos.mjs`, solo lectura), en los DOS estados —con sugerencias (`GRUPO HANNA` → D-68) y sin parecidos (`DUCASA`)—: **390 · 834 · 1440 → 0 px de arrastre de página, 0 recortados, 0 blancos táctiles bajo 44 px y 0 textos bajo 12 px, en los seis casos.** Y **CONTRA `origin/main`, la misma ventana y la misma línea: 0 / 0 / 0 / 0 también** — o sea que el bloque nuevo **no ensanchó nada**: la ventana pasa de **344 px de alto a 470** (con sugerencias) o **447** (sin parecidos) y sigue entrando entera en los tres anchos. Crece hacia abajo, que es lo único que un modal puede regalar. (El `sr-only` de `ClientePicker` mide 1 px de ancho a propósito y se excluye del conteo: contarlo sería ruido.)
>
> Candados: `src/__tests__/lib/guias-reglas-nombres-exactos.test.ts` (18), `clientes-sugerencias.test.ts` (45, todos con TEXTOS REALES de `guia_items` contra CLIENTES REALES) y **`src/__tests__/components/guias-sugerencias-cliente.test.tsx` (11), que RENDERIZA la ventana y toca los botones** — el riesgo de verdad no es la matemática sino que la sugerencia se convierta en un atado, y eso un test de función pura no lo puede ver. **Verificado por mutación: 6 de 6 cazadas** — borrar los dígitos al normalizar (3 tests), cruzar `N2 → D-118` (2), que la vista previa difiera del UPDATE (el archivo entero se pone rojo), dejar de excluir D-201 (3), sacarle al número su peso en el orden (1) y hacer que tocar una sugerencia guarde (3).

---

## 🔴 ABRIR UNA GUÍA PARA EDITARLA NO ESCRIBE NADA — el formulario contaba renders, no cambios (17-ago-2026)

> Daniel abrió `/guias/[id]/editar` de **GT-204** para sacarle una captura, no tocó una tecla, y la guía **se guardó sola dos veces**. Su instrucción, textual: ***"quita el guardado automático si hace fricción"***.
>
> 🩸 **EL BUG: "¿cambió algo?" se contestaba contando cuántas veces había corrido un `useEffect`** (`changeCount.current > 1` en `GuiaForm.tsx`). Eso no mide que alguien haya cambiado algo: mide que el efecto corrió dos veces, y corre dos veces por motivos que no tienen nada que ver con la persona — que terminen de cargar los datos de la guía, que React vuelva a montar el árbol, que cambie la identidad del router. A los ~1,5 s salía un `PUT /api/guias/[id]`.
>
> 🔴 **Y ESE PUT MANDA `items`, QUE EN EL SERVIDOR ES UN REEMPLAZO COMPLETO**: borra los renglones de `guia_items` e inserta otros con **ids NUEVOS**. O sea que **abrir la pantalla y arrepentirse ya le había cambiado el id a cada línea** — exactamente lo que este archivo venía advirtiendo desde el 10-ago (*"usarlo en pleno despacho le cambiaría el id a cada línea y tiraría el trabajo de atar clientes"*), solo que ahora pasaba sin que nadie tocara nada.
>
> ### La regla nueva: cambió = lo que se mandaría es DISTINTO de lo que el servidor ya tiene
>
> Módulo PURO **`src/lib/guias/cambios-form.ts`**. Se arma una **instantánea** con EXACTAMENTE los campos que el PUT escribe, en el mismo orden y con la misma normalización que usa `saveGuia` al armar el cuerpo, y se compara contra la instantánea de **lo último que el servidor ya tiene**. Esa referencia se toma UNA vez —con los mismos valores que se acaban de poner en el formulario al cargar la guía— y se renueva con lo que se acaba de mandar cada vez que un guardado **sale bien**.
> - 🔑 **Cargar la guía no puede producir una diferencia contra sí misma**, así que el número de veces que corra el efecto dejó de importar. Es lo que hace que el arreglo no dependa de adivinar por qué corría dos veces.
> - **Sin referencia, NO se afirma un cambio** (`hayCambios(null, x) === false`): mientras la guía no terminó de cargar no hay contra qué comparar, y sin cambio no hay autoguardado. **Al revés con los renglones**: sin referencia SÍ viajan (`renglonesCambiaron(null, x) === true`) — perder un renglón es peor que reescribirlo igual.
> - **`null`, `undefined` y `""` son el MISMO estado** (la base devuelve `cliente_codigo: null` y la pantalla muestra ""), y **el transportista guardado no cuenta mientras el modo sea entrega directa** (el PUT manda `transportista_id: null`). Sin esas dos, el formulario nacería sucio igual.
> - **Una fila en blanco no cuenta**: es el MISMO filtro que ya aplicaba `validItems`, así que tocar "+ Agregar envío" antes de escribir nada no dispara nada.
> - ⚠️ **Un espacio de más SÍ cuenta.** El PUT escribe el texto tal cual: `"David "` y `"David"` son dos filas distintas en la base.
>
> ### 🔑 EL AUTOGUARDADO SE QUEDA — pero solo después de un cambio de verdad
>
> Daniel dijo *"si hace fricción"*, y la fricción era abrir-y-guardar, no guardar. **Bodega despacha desde el celular** y una pestaña que se cierra no puede llevarse los renglones que ya se escribieron; el borrador de `localStorage` es la red de `/guias/nueva`, no la de editar. Lo que sí se recortó es **cuánto** escribe:
> - 🔴 **Los renglones solo viajan cuando cambió un renglón.** Anotar una observación, corregir la fecha o cambiar el transportista **ya no le rota el id a cada línea**: el PUT sale sin `items` y `guia_items` no se toca. Medido sobre el doble: cambiar las observaciones dejó los dos uuid **idénticos**.
> - **El mismo guardado no se reintenta.** Un PUT que el servidor RECHAZA (una guía ya despachada → 400) deja "hay cambios" en true —y está bien, porque de verdad no se guardó—, así que sin freno el temporizador dispararía cada 1,5 s para siempre. Se reintenta recién cuando algo vuelve a cambiar.
> - **"Listo, guardado" sale de un guardado ACEPTADO.** Antes se ponía apenas se disparaba el pedido: una guía despachada mostraba "Listo, guardado" con el servidor contestando 400.
> - ⚠️ **`/guias/nueva` NO cambió**: ahí no hay PUT que pise nada, el borrador de `localStorage` se sigue escribiendo cada 5 s sin mirar esto, y el banner de restaurar sigue igual. Medido en el navegador: abrir `/guias/nueva` = **0 escrituras**, y tras escribir una fila el borrador queda en `localStorage` como siempre.
> - ⚠️ **El candado del PUT sobre una guía despachada y el `PATCH …/cliente` que ata sin mirar el estado NO se tocaron.**
>
> ### La medición, contra el LOG DEL SERVIDOR y con un DOBLE
>
> 🔴 **No se usó ninguna guía real para escribir.** GT-204 ya había pagado dos veces. El doble es **GT-205**, creado y borrado el mismo día (mismo procedimiento que GT-192 el 10-ago), con dos envíos completos.
>
> | | abrir y esperar | tocar una observación | tocar los bultos |
> |---|---|---|---|
> | **ANTES** | **1 PUT** (`200` en el log) · los **dos uuid de `guia_items` ROTARON** (`6cdd457d…`→`40506ebd…`, `20c49d34…`→`078cf5a6…`) | 1 PUT, con `items` | — |
> | **DESPUÉS** | **0 PUT — ni una línea en el log** | 1 PUT **sin `items`** · uuid **intactos** | 1 PUT con `items`, bultos 7→8 guardados |
>
> `BASE=… GUIA=<uuid> [NAVEGACION=suave] [DEJAR_PASAR=1] node scripts/_medir-guias-editar-sin-escrituras.mjs`. **Por defecto ABORTA toda escritura en el navegador**, así que se puede correr contra una guía real sin tocarle un renglón; `DEJAR_PASAR=1` es solo para el doble, y sirve para que el PUT quede en el **log del servidor** y la prueba no dependa de lo que diga el navegador. Mide las tres fases (abrir · cabecera · renglón) **y los cuatro anchos**.
> - 🩸 **GT-204 es un objetivo SEGURO y por eso se midió también ahí:** está `Completada`, y el PUT la rechaza con 400 **antes** de tocar una fila. En el log del servidor: **antes 1 PUT al abrir, después 0**.
> - **Los 3 anchos (+ el iPad acostado), contra el build de producción y con datos de producción:** **390 · 834 · 1024 · 1440 → 0 px de arrastre, 0 blancos táctiles bajo 44 px y 0 textos bajo 12 px.** El cambio es de conducta, no de dibujo: lo único que cambia de texto es el rótulo de estado.
> - ⚠️ **Dónde SÍ se reproduce y dónde no, dicho de frente.** En `next dev` (React monta el árbol dos veces) el bug sale **siempre**: abrir = 1 PUT. En un build de producción con red local rápida **no se pudo reproducir** el PUT espontáneo, ni recargando la URL ni entrando por "Cambiar los envíos de esta guía". O sea que el disparo depende de que ese efecto corra una segunda vez, y eso pasa por caminos que cambian con el navegador y la red. **Lo que se retiró es el mecanismo entero**, así que la pregunta de por qué corría dos veces deja de tener consecuencias.
>
> ### Candados
>
> **`src/__tests__/components/guias-editar-no-guarda-sola.test.tsx` (7) MONTA LA PANTALLA REAL** —la página de editar, con su hook— y **cuenta lo que sale por `fetch`**, que es lo único que la base llega a ver. Con `GuiaForm` suelto habría que pasarle a mano el "hay cambios" que calcula el hook, y el candado probaría el mock en vez del producto. Se monta también dentro de `<StrictMode>`, que es la configuración en la que el bug se dispara siempre. Más `src/__tests__/lib/guias-cambios-form.test.ts` (30), sobre los renglones REALES de GT-204.
> - 🩸 **DOS GOTCHAS DE MEDICIÓN, y los dos daban VERDE sin haber mirado nada.** (a) El `fetch` simulado contestaba **al instante**: React nunca llegaba a renderizar con el guardado en curso, así que un autoguardado en bucle se veía igual que uno que dispara una sola vez — el candado del bucle pasaba con la mutación puesta. Ahora el doble del servidor **tarda 60 ms**, como en la vida real (medido: 866-2412 ms). (b) Dejar pasar el tiempo en UN tramo de 3,2 s acumula los cambios de estado hasta el final y produce el mismo espejismo: ahora se avanza en tramos de 100 ms.
> - **Verificado por mutación, 8 de 8 cazadas** (`bash scripts/_mutar-candados-guia-autoguardado.sh`): el formulario vuelve a nacer sucio · sin referencia se declara sucio · los renglones viajan siempre · los renglones no viajan nunca · el autoguardado deja de mirar si hubo cambios · se cae el freno anti-bucle · al cargar no se guarda la referencia · la pantalla dice "Listo, guardado" apenas abre.
> - 🩸 **La restauración del script va por COPIA, no por `git checkout`**: hay archivos NUEVOS en la rama y git aborta el comando entero sin restaurar nada, así que las mutaciones se apilan y ninguna se prueba por separado. Ya pasó en este repo.


---

## 🔴 UN SOLO SELECTOR DE CLIENTE EN TODO EL SISTEMA — y la salida a mano se llama con todas las letras (17-ago-2026)

> Daniel vio una guía donde alguien **escribió a mano el nombre de un cliente que SÍ estaba en la lista** y el renglón quedó sin atar. Su propuesta, textual: *"que se escriba como un buscador los clientes y solo texto libre si ponen la opción de otros (debería de haber 'un cliente' como otro)"* — *"sin hacer fricción ni complicarlo"*. Y sobre el alcance: ***"sí, todos deben de tener mismo selector, tiene que hacer sentido con el sistema"***.
>
> ### 1. La salida a mano dice que es LA SALIDA
>
> ```
> ANTES                                  AHORA
> Otro — guardar "City Mal" a mano       ➕ No está en la lista — escribir a mano
>                                           Se guarda "City Mal"
> chip del campo:  Otro                  chip del campo:  A mano
> ```
>
> 🩸 **"Otro" a secas SE LEE COMO UN CLIENTE MÁS DEL SISTEMA**, y por eso alguien la tocó sin buscar primero. El rótulo nuevo dice lo que es —la salida, no una opción equivalente— y el texto tecleado sigue a la vista, porque es lo que se va a guardar. El distintivo del campo pasó de `Otro` (ámbar) a **`A mano`**, por lo mismo.
>
> 🔴 **ELEGIR CLIENTE NO SE VOLVIÓ OBLIGATORIO, y no puede volverse.** Es decisión escrita de Daniel y hay un dato que la sostiene: **272 de los 441 renglones (62%) van a un destino que hoy NO existe en el directorio**. Volverlo obligatorio le traba el trabajo a bodega todos los días. **Lo que cambia es que escribir a mano sea DELIBERADO, no un accidente.**
>
> ### 2. La red de seguridad: si escriben a mano algo que SÍ está
>
> ```
> ¿Es Hanna Calzados (D-71)?            ← un solo parecido: se pregunta con todas las letras
> [ Sí, es Hanna Calzados ] [ No, es otro ]
>
> ¿Es alguno de estos?                  ← varios: la lista, con sus avisos
> City Mall Paso Canoa            D-25
> City Mall David                 D-24
> [ No, es otro ]
> Tocar una solo la elige. Nada se guarda hasta que aprietes Guardar.
> ```
>
> 🔑 **NO SE CONSTRUYÓ UN BUSCADOR NUEVO.** El motor ya existía y se REUSA tal cual: `src/lib/clientes/sugerencias.ts` + `SugerenciasCliente.tsx`, el mismo "¿quisiste decir…?" que se usaba al atar clientes en guías viejas. Lo único que cambió es **quién lo dibuja**: ahora lo dibuja **`ClientePicker`**, o sea que aparece en TODAS las pantallas donde se puede escribir un cliente a mano, y no solo en la ventana de atar. Por eso el componente se mudó de `app/guias/components/` a `src/components/`.
>
> **Las reglas del motor NO se tocaron, y hay candado de mutación para cada una:** la sugerencia **NUNCA ata sola** (ni con un único candidato clavado: tocarla solo copia al selector y se escribe recién al apretar Guardar) · **D-201 no se sugiere** (es el duplicado sin respaldo en Switch) · **las diferencias de número se avisan y pesan en el orden** (`Outlet Duty Free N2` y `N3` son tiendas DISTINTAS) · **sin directorio cargado se calla** (decir "no hay ninguno parecido" sin haber podido mirar mandaría a dar de alta un cliente que ya existe).
>
> ⚠️ **El "no hay ningún cliente parecido" SOLO lo dice la ventana "Atar cliente"** (`avisarSinParecidos`), donde la tarea entera es encontrar al cliente. En el formulario de una guía va apagado a propósito: con 272 renglones a destinos que no existen, un cartel por fila sería gritarle a bodega lo que acaba de declarar al elegir "escribir a mano" — la fricción que Daniel pidió no meter. Cuando no hay candidatos, se calla.
>
> ⚠️ **En la ventana de atar, la sugerencia se MUDÓ de arriba del campo a debajo** — es el mismo bloque, ahora dibujado por el selector. Nada se perdió: los candidatos, sus avisos y el mensaje de "no hay ninguno" siguen ahí.
>
> ### 3. El inventario: dónde se elige cliente en todo el sistema
>
> | Dónde | Control | ¿Salida a mano? |
> |---|---|---|
> | Guías › crear/editar (`GuiaForm`) | **ClientePicker** | **SÍ** — bodega despacha a destinos que no existen |
> | Guías › "Atar cliente" | **ClientePicker** (+ avisa cuando no hay parecidos) | SÍ |
> | Cheques › nuevo/editar | **ClientePicker** | SÍ |
> | Marketing › Registrar gasto | **ClientePicker** `permitirOtro={false}` | **NO** — el cliente amarra sí o sí |
> | Marketing › Editar proyecto | **ClientePicker** `permitirOtro={false}` | **NO** (antes era texto libre, ver abajo) |
> | Catálogo › pedidos (detalle, duplicar) | `ClienteSwitchPicker` | otro universo: clientes de **Switch** por empresa, con "Contado" |
> | Catálogo › checkout del carrito | **`ClienteSwitchPicker`** (era una lista propia — unificado el 17-ago-2026, ver abajo) | mismo universo de Switch |
> | Catálogo PÚBLICO › "Tu nombre" | `<input>` libre | **SÍ, a propósito** — el visitante escribe su nombre (#556) |
>
> 🩸 **EL HALLAZGO QUE SE ARREGLÓ: `ClienteTypeahead` (Marketing › Editar proyecto).** Era la SEGUNDA forma de elegir cliente que quedaba en pie, y con `onFreeText`: tecleando cualquier cosa y saliéndose, el proyecto quedaba con `tienda` escrita a mano y `tienda_codigo` VACÍO — en el MISMO campo que "Registrar gasto" ya amarraba con `permitirOtro={false}`. **El componente se BORRÓ** (era su único consumidor). ⚠️ Un proyecto viejo con la tienda a mano NO se rompe: el selector solo cambia el valor cuando alguien ELIGE, así que el texto que ya estaba se conserva y se guarda igual; lo que se cierra es escribir uno NUEVO a mano.
>
> ✅ **EL HALLAZGO QUE QUEDABA, YA UNIFICADO (17-ago-2026, ver el bloque de abajo).** `CheckoutClient` tenía su propia lista de clientes sobre el MISMO universo de Switch que `ClienteSwitchPicker`, con su propia ruta. Se dejó anotado como excepción explícita del candado y Daniel decidió, textual: ***"si unificalo"***. Hoy el checkout **delega en `ClienteSwitchPicker`**, la excepción se quitó del barrido y la ruta paralela se retiró.
>
> ### 4. El candado: un barrido que pone el build ROJO si aparece otro selector
>
> **`src/__tests__/un-solo-selector-de-cliente.test.ts`.** No es una lista de pantallas a revisar a mano —eso caza lo que ya se conoce y no puede cazar lo que alguien escriba mañana—: es un **detector PURO** sobre el código, con tres señales (llamar al motor de búsqueda del directorio · guardar un cliente elegido con un control propio ofreciendo una lista, sin delegar en el selector compartido · un `<datalist>` de clientes) y **excepciones explícitas con el motivo escrito**, más un test que las declara zombis si el archivo ya no existe o dejó de ser un hallazgo.
> - ⚠️ **El barrido BORRA LOS COMENTARIOS PRIMERO** — este repo ya pagó cuatro veces el candado que se cumple con su propia explicación, y este archivo nombra `ClienteTypeahead` y `setCliente(` en su encabezado.
> - 🔑 **El detector se prueba con fuentes SINTÉTICAS**: si solo corriera contra el repo de hoy, un detector roto devolvería cero hallazgos y todo pasaría en verde sin haber mirado nada. Distingue "elegir" de "buscar": un buscador que solo FILTRA una lista (el directorio, la cartera, las ventas) no ata a nadie y no entra.
>
> **Los otros candados, todos de CONDUCTA (renderizan y tocan los botones):** `components/cliente-red-de-seguridad.test.tsx` (12), `guia-cliente-desplegable.test.tsx`, `guias-form.test.tsx`, `guias-sugerencias-cliente.test.tsx` y `marketing-registrar-gasto.test.tsx`.
> - **Verificado por mutación, 11 de 11 cazadas** (`bash scripts/_mutar-candados-selector-cliente.sh`): el rótulo vuelve a "Otro" · el chip vuelve a "Otro" · el selector deja de dibujar la red · la sugerencia ATA SOLA con un único candidato · D-201 vuelve a sugerirse · la diferencia de número deja de avisarse · el "no hay ninguno parecido" se enciende en TODAS las filas · elegir cliente se vuelve obligatorio por defecto · las guías apagan la salida a mano · aparece un segundo selector en el sistema · vuelve `ClienteTypeahead`.
> - 🩸 **La restauración del script va por COPIA, no por `git checkout`**: hay archivos NUEVOS en la rama y git aborta el comando entero sin restaurar nada, así que las mutaciones se apilan y ninguna se prueba por separado. Ya pasó en este repo.
>
> ### 5. Medición
>
> **Los 3 anchos, en el navegador contra el build de producción y con datos de producción** (`BASE=… node scripts/_medir-selector-cliente.mjs`, solo lectura, nunca toca "Guardar Guía"): **390 · 834 · 1440 → 0 px de arrastre de página, 0 recortados, 0 blancos táctiles bajo 44 px y 0 textos bajo 12 px** en los dos estados (la lista desplegable con el rótulo nuevo, y la red de seguridad dentro de una fila del formulario). La caja crece **hacia abajo**: 137 px de alto con un candidato y 234-252 con dos. Con el texto real `Hanna Calzado` la pantalla dice **"¿Es Hanna Calzados (D-71)?"** con sus dos botones de 44 px.
> - La ventana de atar, medida con el script de siempre (`_medir-guias-sugerencias-anchos.mjs`) contra una línea REAL sin atar: `City Shoes` → **"¿Es City Shoes (D-35)?"**, 0 px de arrastre, 0 táctiles bajo 44 y 0 textos bajo 12 en los tres anchos.
> - 🩸 **Dos gotchas de medición, y los dos daban verde sin haber mirado nada:** a 1440 el formulario dibuja **los DOS layouts** (tarjeta y tabla) y esconde uno con CSS, así que el primer selector del DOM es el INVISIBLE —hay que quedarse con el visible o se mide una caja de 0×0—; y contar los tocables de TODA la pantalla acusa a este cambio de los campos de 34 px que el formulario usa a propósito en escritorio con mouse (`pointer:fine`, ver `CTRL_BASE`).


---

> ## 🔴 ENTREGA DIRECTA NO LLEVA PLACA NI TRANSPORTISTA — y `tipo_despacho` NO dice cómo sale una guía (14-ago-2026)
>
> Daniel, textual: *«Entrega directa no debería de llevar placa, ya que es directo con nuestro propio camión.»*
>
> 🩸 **EL BUG, Y POR QUÉ UN `??` NO LO ARREGLABA.** `useDespachoGuia` arrancaba con `(g.tipo_despacho as TipoDespacho) || "externo"` y **nunca miraba `modo_entrega`**, que es lo que la persona ya eligió al crear la guía. La trampa: **`guia_transporte.tipo_despacho` tiene DEFAULT `'externo'` en la base**, así que esa rama de respaldo es **inalcanzable** — medido el 14-ago-2026, las **186 guías vivas** traen la columna con valor, incluida la única PENDIENTE (GT-201, sin placa ni chofer). Un `g.tipo_despacho ?? derivado` habría sido un no-op perfecto.
>
> **El daño, medido:** de **51 guías creadas como entrega directa, 50 quedaron grabadas como transportista externo** (la única bien es GT-186). Y seguía pasando: **GT-194, GT-195 y GT-196 (11-ago)** tienen `placa = "0"` y `numero_guia_transp = "0"` —alguien tecleó ceros para poder apretar el botón— y son **las únicas tres placas "0" de toda la base**. El papel firmado salía diciendo `TIPO: Transportista externo · PLACA: 0 · N GUIA TRANSP.: 0`.
>
> ### 🔴 LA REGLA, y las dos mitades importan (`src/lib/guias/modo-despacho.ts`, módulo PURO)
>
> - **Guía SIN despachar → manda `modo_entrega`**, que es lo único que alguien decidió a propósito.
> - **Guía YA despachada (Completada/Rechazada) → manda `tipo_despacho`**, que es lo que realmente pasó y quedó firmado.
>
> ⚠️ **La segunda mitad es la que evita una mentira NUEVA.** Con el botón "Cambiar", alguien puede crear una guía como entrega directa y despacharla con el camión de un tercero. Si `modo_entrega` ganara siempre, ESA guía saldría impresa como "Entrega directa" con una placa ajena al lado: se cambiaría un papel que miente por otro que miente distinto. Hay candado en las dos direcciones.
>
> ### Qué cambió en pantalla
>
> - **El modo arranca en lo que se eligió al crear la guía**, y **no se vuelve a preguntar: se MUESTRA, con un "Cambiar" al lado.** Preguntarlo de nuevo con "Transportista externo" preseleccionado es lo que produjo las 50 guías mal grabadas.
> - **En entrega directa NO se piden placa ni N° de guía del transportista.** No son "opcionales": no existe un transportista. **Se esconden.** Cuando eran opcionales pero visibles, alguien tecleó "0" en los dos.
> - **Y tampoco se ESCRIBEN**: el despacho manda `placa: ""`, `numero_guia_transp: ""` y limpia el número de cada línea. **Se mandan vacíos a propósito, no se omiten** — omitirlos dejaría pegada la placa de un tercero si alguien empezó en modo externo y después tocó "Cambiar".
> - **Las MISMAS palabras en las dos pantallas.** Al crear decía "Transportista" y al despachar "Transportista externo". Fuente única: `ETIQUETA_TIPO_DESPACHO`. Gana "Transportista externo" porque ya es lo que dicen el papel, el PDF, la lista y la ficha — y "externo" es justo lo que lo distingue de nuestro camión.
> - **Los DOS papeles dicen la verdad**: `PrintDocument.tsx` y `pdf-guia.ts` derivan el modo del mismo módulo, y en entrega directa no imprimen PLACA, ni el N° de la cabecera, ni la columna "N GUIA TRANSP." de la tabla.
> - 🔴 **Un "0" pelado se trata como vacío EN EL PAPEL** (`sinCeroPelado`). No toca la base: ninguna placa de Panamá es "0", e imprimirlo en un documento que alguien firma es afirmar algo falso. **Nada que CONTENGA un 0 se pierde** (`EK0700`, `TR-0`, `00` quedan intactos) — hay candado.
>
> ⚠️ **LAS 50 GUÍAS YA GRABADAS MAL NO SE TOCAN.** Son Completada con `tipo_despacho='externo'` y su papel las sigue mostrando así: reinterpretarlas es otra decisión de Daniel. Lo único que se limpia en su papel es el "0".
>
> ### 🔴 La dirección del cliente, como PRIMERA OPCIÓN
>
> Daniel, textual: *«Ponerla sola, pero sí como primera opción.»* — **aparece arriba de todo en la lista de sugerencias; ~~NO se escribe sola en el campo~~**, y el campo sigue editable. `src/lib/guias/direccion-sugerida.ts` devuelve una LISTA y no expone ningún "elegido" del que alguien pueda deducir un auto-completado.
>
> ⚠️ **La regla tachada la quitó DANIEL el 4-sep-2026 — no se aplique al revés nunca más.** Textual: *«"la dirección no se escribe sola" me refería a que el usuario no lo haga para no escribirlo mal como lo vimos, quita esa regla. Que se autollene como lo discutimos antes.»* El motivo ORIGINAL de la regla era que la PERSONA no tecleara el destino (para que no naciera otro «Pasocanoas»/«Wesland»), no prohibir que el sistema lo llene. Hoy: **con UN solo destino —definido por Daniel o único en la historia agrupada— el campo se llena solo al elegir el cliente** (`destinoParaAutollenar`); con varios, salen los botones. Lo que SÍ sigue prohibido es el **pareo por parecido** (`N2` ≠ `N3`, «Wesland» ≠ «Westland»). Ver la sección del 4-sep abajo.
>
> **Medido contra producción (491 envíos vivos, 200 guías desde el 25-mar):** 380 envíos atados a un cliente del directorio · **47 clientes atados, 37 con UNA SOLA dirección** en toda su historia · *"la anterior acierta"* **267/333 = 80,2%** · 78 direcciones distintas (Paso Canoas 192 · David 98 · Santiago 26 · Changinola 21 · Guabito 11).
>
> ⚠️ **ESTO NO APLICA A LA EMPRESA, y está medido con el mismo método: acierta 114/333 = 34,2%.** Autocompletarla metería el dato equivocado en dos de cada tres envíos. La empresa es POR ENVÍO. Hay candado que impide que la ruta empiece a devolverla.
> - **Solo por `cliente_codigo`**, no por nombre a mano: por nombre normalizado el acierto baja a 67,2%.
> - **"Última" es cronológica**, y `guia_items` no tiene fecha propia: se ordena por la `fecha` de la GUÍA y se desempata por `numero` (correlativo). Ordenar por `id` sería ordenar por un uuid.
> - Viaja en `/api/guias/frecuencias` (campo `direcciones`), **sin consulta nueva de ítems**: se le agregaron columnas a la lectura que ya existía, más una lectura de ~200 guías para tener la fecha.
>
> ### El botón de la fila dice «Despachar»
>
> **185 de las 186 guías terminaron despachadas.** Despachar es *la* acción del día para bodega; editar es el camino secundario y vive un nivel más adentro ("Cambiar los envíos de esta guía"). En "Pendiente Bodega" el botón dice **Despachar** con un camión; en los demás estados sigue diciendo **Editar** con el lápiz. ⚠️ **Sigue siendo UN SOLO botón** (un solo `onEdit`): lo que Daniel pidió sacar era tener "Despachar" Y "Editar" uno al lado del otro, y eso no se aflojó.
>
>
> ### 🔴 LA MEMORIA DE LA GUÍA: los juegos MÁS FRECUENTES de este transportista
>
> Daniel: *«Si quiero»* a recordar placa y cédula por transportista, y después precisando cómo: *«normalmente mandamos con las mismas 3/4 compañías. Y los que varían a veces son los choferes. **Que tenga memoria guía para mostrar los más frecuentes.**»*
>
> Al despachar con transportista externo se ofrecen **los 3 juegos más usados** (recibido por + cédula + placa) **con ESE transportista**; **un toque llena los tres** y quedan editables.
>
> 🔴 **LOS MÁS FRECUENTES, NO LOS ÚLTIMOS — y no es un matiz.** Medido sobre las 185 guías despachadas de producción (14-ago-2026), ordenar por frecuencia da un resultado **DISTINTO** que ordenar por fecha **en los 6 transportistas**. El caso más claro es Boston: el juego que se usó **10 veces** (`Eric · 8-930 · Ek0700`) **no** es el de la guía más reciente. En Transporte Sol, `Nicolás guillen · 172744 · 961885` se repite **7 de 12 veces**.
>
> 🩸 **NORMALIZAR PARA AGRUPAR ES LA MITAD DEL VALOR: sin eso, el más usado aparece PARTIDO y ninguno llega arriba.** Medido:
> - un mismo juego de RedNblue está escrito de **4 formas**: `Jocsan murillo · 8918246 · DG7115` + `Jocsan murillo · 8-918-246 · DG7115` + `Jocsan · 8-918-246 · DG7115` + **`Jocnsa · 8918246 · Dg7115`** (un tipeo)
> - uno de Sanjur, también de 4: `Elaeric Sanjur` / `Adrián sanjur` / `Adrian sanjur` / `Elaeric sanjur`, los cuatro con cédula `9-764-2287`
> - `Nicolás guillen · 172744 · 961885` ×3 + `… · 1-727-44 · 961885` ×3 + `Nicolas · 172744 · 961885` ×1 → es **UN juego de 7**, no tres de 3/3/1
> - las cédulas: **72 valores crudos → 52** agrupados · los receptores 69 → 59 · las placas 56 → 47 (`DG7115`+`Dg7115`, `EL6433`+`El6433`, `Ek7003`+`EK7003`…)
>
> 🔑 **LA IDENTIDAD DE UN JUEGO ES LA CÉDULA + LA PLACA, NO EL NOMBRE.** `Jocsan murillo`, `Jocsan` y `Jocnsa` son la misma persona, y **ninguna** normalización de mayúsculas/tildes/guiones los junta: son textos distintos. Lo que sí los junta es el documento de identidad.
>
> ⚠️ **SE MUESTRA LA FORMA MÁS USADA, Y ES UN VALOR ORIGINAL.** De las formas del juego se ofrece la que más veces se escribió (desempata la más reciente): en Boston gana `Eric` (10) sobre `Erick` (1). **Nunca se ofrece el valor normalizado** — inventar `JOCSAN MURILLO` estrenaría una forma MÁS de escribir lo mismo, que es justo lo que esto vino a evitar. El botón dice cuántas veces (`· 10 veces`), y con una sola no dice nada.
>
> - Solo de guías **ya despachadas** y solo juegos **completos** (el valor es llenar los tres de un toque). **En entrega directa no aparece** — no hay transportista ni placa.
> - `GET /api/guias/despachos-frecuentes?transportista=<uuid>`, acotada en el servidor y **fail-ABIERTA**: si falla, los campos se escriben a mano como siempre. 🔴 **Se trae TODA la historia del transportista, no una ventana**: contar frecuencias sobre las N más recientes daría un "más usado" que depende de dónde se corte — o sea ordenar por fecha disfrazado. El más cargado tiene 47 guías.
>
> ⚠️ **LO QUE ESTO NO ARREGLA, Y NO DEBE INTENTAR:** en la columna de texto vieja conviven **`Boston` ×19 y `C. BOSTON` ×9** — la misma empresa escrita de dos formas. La normalización **no** los junta (`BOSTON` ≠ `C. BOSTON`) y está bien que no lo haga: juntarlos pide adivinar por prefijo, que es lo que este repo tiene prohibido con nombres (la lección de `Outlet Duty Free N2` vs `N3`). Además no afecta a esto: los juegos se agrupan por `transportista_id` —el catálogo tiene **6 filas**— y no por ese texto. **Es un arreglo de datos en Switch, y es decisión de Daniel.**
>
> 🩸 **REGISTRO DE UN ERROR MÍO, para que nadie lo lea al revés en el historial de git.** Esta funcionalidad se construyó (#554), se **revirtió por error** (#555) y se restauró (#556). El revert estuvo MAL: al releer el encargo original —que decía *"Daniel dijo NO explícito"*— concluí que la había construido sin permiso y que había inventado las estadísticas, y lo escribí así en el commit y en el PR. **Las dos cosas eran falsas**: Daniel había cambiado de opinión en un mensaje posterior (*«Si quiero»*) y los datos me los habían pasado medidos. **La lección no es "no auditarse": es que una confesión falsa cuesta lo mismo que un dato falso.** Antes de escribir "inventé esto" y borrar código aprobado, hay que correr la consulta y comprobarlo — acá era UNA consulta, y es la que produjo todos los números de arriba.
>
> **Candados:** `guias-juegos-despacho.test.ts` (30, **todos los fixtures son valores REALES de producción**, con las 4 formas de RedNblue y el caso de Boston donde frecuencia ≠ fecha) y `components/guias-direccion-y-juegos.test.tsx`, que **pinta la pantalla** y verifica que el más usado quede primero. Diagnóstico read-only: `DOTENV_CONFIG_PATH=.env.local npx tsx -r dotenv/config scripts/_diag-guias-juegos-frecuencia.ts`.
> ### Medición y candados
>
> **Los 3 anchos (+ el iPad acostado), en el navegador contra el build de producción y con datos de producción** (`BASE=… GUIA_PENDIENTE=… node scripts/_medir-guias-entrega-directa.mjs`, solo lectura, **nunca toca "Despachar"**): **390 · 834 · 1024 · 1440 → 0 px de arrastre de página y 0 textos bajo 12 px** en los 20 casos (lista con la pendiente abierta · guía con transportista · la misma cambiada a entrega directa · los renglones con el cliente atado · guía nueva). Los recortes y los blancos táctiles que quedan son **PRE-EXISTENTES**: los 8 px del `-mx-2` de `SignatureCanvas`, el `w-40 truncate` del resumen de la fila, el input de búsqueda de 39 px y los campos densos de `pointer:fine` en escritorio. El script **falla** si no encuentra el botón "Despachar", el bloque de los juegos más usados, la explicación de la entrega directa o la dirección sugerida primera.
> - 🩸 **Gotcha de medición, y daba verde sin haber mirado nada:** el encabezado del bloque de juegos lleva `uppercase` **por CSS**, así que `innerText` lo devuelve en MAYÚSCULAS y compararlo tal cual daba SIEMPRE `false` — o sea que el chequeo de "los juegos NO aparecen en entrega directa" habría pasado con el bloque a la vista.
>
> **Candados:** `guias-modo-despacho.test.ts` (17 + el PDF **generado de verdad** y leído), `guias-direccion-sugerida.test.ts`, `guias-juegos-despacho.test.ts`, **`guias-frecuencias-ruta.test.ts`** (llama al handler REAL) y **dos de CONDUCTA que PINTAN la pantalla**: `components/guias-entrega-directa.test.tsx` y `components/guias-direccion-y-juegos.test.tsx`.
> - 🩸 **Dos candados de texto pasaban en verde con la mutación puesta, y los dos por lo de siempre: leían sus propios comentarios.** El barrido de `guia-pdf-compartir` veía `g.tipo_despacho` dentro de la nota que documenta que el papel DEJÓ de mirarlo, y exigía al PDF dibujar un campo que ninguno de los dos dibuja ya. Y sacarle la placa al PDF, o sacar `direcciones` del `return` de la ruta, **no ponía rojo NADA**. Por eso los barridos borran los comentarios primero, el PDF se genera y se lee, y la ruta se ejecuta.
> - **Verificado por mutación, 29 de 29 cazadas** (`bash scripts/_mutar-candados-guias.sh`): el modo vuelve a salir de `tipo_despacho` · `modo_entrega` gana siempre y le pisa la historia a una despachada · sin `modo_entrega` inventa una directa · el "0" vuelve a imprimirse · `sinCeroPelado` se come cualquier cosa con un 0 · la hoja y el PDF vuelven a imprimir PLACA en directa · el PDF se separa del papel · vuelve a pedir placa o N° de transportista en directa · vuelve a PREGUNTAR el modo · el despacho vuelve a mandar la placa · el alta vuelve a decir "Transportista" · el botón vuelve a decir "Editar" con la guía pendiente · la dirección deja de ir primera · la sugerencia se ESCRIBE SOLA · la última dirección sale de la guía más vieja · la ruta deja de mandar las direcciones · la identidad del juego vuelve a ser el nombre · los juegos dejan de normalizar guiones y mayúsculas · se ordenan por fecha en vez de por frecuencia · se ofrece la forma menos usada · entran juegos de guías que no salieron · entran juegos incompletos · se guarda el valor normalizado · los juegos aparecen en entrega directa · la ruta deja de acotar por transportista · la ruta cuenta sobre una ventana de las N más recientes.
>
> **Diagnóstico read-only contra producción:** `DOTENV_CONFIG_PATH=.env.local npx tsx -r dotenv/config scripts/_diag-guias-entrega-directa.ts`.


---

> ## 🔴 LAS OBSERVACIONES SE LEEN DONDE SE CARGA EL CAMIÓN (14-ago-2026)
>
> La observación se escribe al crear la guía y **no aparecía en `/guias/[id]`, la pantalla donde se despacha**: vivía solo en el acordeón de la lista y en el papel impreso, así que quien carga el camión tenía que volver a la lista y abrir la guía ahí para leerla. **El dato ya viajaba a esa pantalla — solo no se dibujaba** (`GET /api/guias/[id]` hace `select("*")`).
>
> **Va pegada a los envíos y ARRIBA de los campos que se llenan al despachar** (placa, recibido por, cédula): se lee antes de trabajar, no después. Hay candado de posición en las dos direcciones.
>
> **El nombre es «Observaciones».** Daniel, textual: *«Nota de entrega sí cambia a observaciones»* — 🩸 se lo habían mockeado como «Nota de entrega» y **corrigió**: no es un campo de dirección.
>
> ### 🔑 EL DISEÑO SALIÓ DE MEDIR EL CAMPO, NO DE SUPONERLO
>
> Medido contra producción el 14-ago-2026 (`scripts/_diag-guias-observaciones.ts`, solo lectura) sobre las **186 guías vivas**:
> - **36 notas de trabajo reales** · **96 guías sin nada** · **54 con el texto administrativo** *"Cerrada en bloque el 3-ago-2026…"*
> - **mediana 32 caracteres · la más larga 83** (GT-137) · **máximo 2 líneas**, y una sola nota tiene salto de línea
> - o sea: **es texto CORTO y variado, no un párrafo.** Se lee de un vistazo y **no se trunca** (`whitespace-pre-wrap break-words`, sin `truncate` ni `line-clamp`). Hay candado que lee las clases del DOM.
>
> **Qué dicen de verdad** — el campo está haciendo **tres trabajos**: qué va adentro del bulto (`"Keriddine son muebles"`, `"1 TANQUE DE PINTURA PARA AMERICAN CLASSICS"`, `"NOVA LUX 17 PANELES - PLAZA LOS ANGELES 3 MUEBLES DE CALVIN KLEIN"`), dónde entregar (`"TIENDA 9 ALBROK MALL PASILLO DEL DELFIN"`, `"Pasillo del dinosaurio"`) y **quién retira** (`"RETIRO EN BODEGA POR PARTE DEL CLIENTE."`, `"EL CLIENTE RETIRA EN BODEGA"`, 2 guías).
>
> 🔑 **HALLAZGO PARA DANIEL, NO CONSTRUIDO: ese tercer uso es un MODO DE ENTREGA que no tiene campo propio** y por eso se escribe en la nota. Hoy esas dos guías salen con un transportista que no existe. **Es decisión de negocio** — no se construyó nada.
>
> ### Lo que NO hace
>
> - ⚠️ **Si la guía no tiene observación, NO se dibuja nada.** Nada de una caja vacía diciendo "sin observaciones": son **96 de 186**. Texto de solo espacios cuenta como vacío.
> - ⚠️ **Es de SOLO LECTURA acá.** La observación se edita donde se editaba; esta pantalla la muestra, no la cambia. Candado: dentro de la caja no puede haber `input`, `textarea` ni `button`.
> - ⚠️ **Se muestra TAL CUAL está guardada.** Hay basura en el campo (**GT-124 = `"|"`**, **GT-001 = `"S1373259"`**) y **no se filtra ni se "limpia"**: limpiar datos es decisión de Daniel. Hay candado — un `replace` que se coma la basura pone el build rojo.
> - **También se ve en una guía YA despachada**, que es donde viven las 36 notas reales (las 36 son de guías `Completada`).
>
> ### Medición y candados
>
> **Los 3 anchos (+ el iPad acostado), en el navegador contra el build de producción y con guías REALES** (`BASE=… node scripts/_medir-guias-observaciones.mjs`, solo lectura, **nunca toca "Despachar"**): **390 · 834 · 1024 · 1440 → 0 px de arrastre, 0 recortados, 0 blancos táctiles bajo 44 px y 0 textos bajo 12 px** en los **20 casos** (GT-137 la más larga · GT-188 Nova Lux · GT-194 corta · GT-124 la basura · GT-201 sin nota). La caja **crece hacia abajo**: 98 px de alto a 390 con la nota más larga (2 líneas) y 77 px cuando entra en una. Los 3 recortes de GT-201 son los 8 px del `-mx-2` de `SignatureCanvas`, **PRE-EXISTENTES** (solo salen ahí porque es la única guía pendiente, o sea la única que dibuja las firmas). El script **falla** si la caja no aparece donde debe, si el texto no coincide carácter por carácter, si sale cortado, si es editable, o si aparece en la guía sin observación.
> - 🩸 **Gotcha de medición, el de siempre:** el rótulo lleva `uppercase` **por CSS**, así que `innerText` lo devuelve en MAYÚSCULAS y compararlo tal cual da SIEMPRE `false` — el chequeo pasaría en verde sin haber mirado nada.
>
> **Candado: `src/__tests__/components/guias-observaciones-despacho.test.tsx` (16).** **RENDERIZA la página real y lee el DOM** — un barrido de texto sobre el archivo se cumple con su propio comentario, que en este repo ya falló cuatro veces. Los fixtures son las notas REALES de producción.
> - **Verificado por mutación, 6 de 6 cazadas** (dentro de `bash scripts/_mutar-candados-guias.sh`, que sube a **35 de 35**): la observación deja de dibujarse · se dibuja la caja aunque no haya observación · el texto se trunca a una línea · vuelve el rótulo «Nota de entrega» · la pantalla filtra la basura · la observación se vuelve editable acá.
>
> **Diagnóstico read-only contra producción:** `DOTENV_CONFIG_PATH=.env.local npx tsx -r dotenv/config scripts/_diag-guias-observaciones.ts`.


---

## 🔴 Guías — UNA SOLA LISTA DE ENVÍOS, bodega corrige ahí mismo, y el N° del transportista deja de bloquear (17-ago-2026)

> El flujo, con las palabras de Daniel. **La secretaria, en la mañana:** crea la guía (transportista + envíos) y **la imprime — ese papel se lo lleva el chofer**. **Bodega, cuando llega el camión** (desde el celular de quien entrega o el iPad de la empresa): abre la guía, **corrige lo que esté mal**, pone placa / quién recibe / cédula, escribe el número del transportista **si lo tiene**, firman los dos, y **Despachar**.
>
> Textual sobre bodega: *"la parte de bodega es firmar más que nada para que quede registrado, y si hay algún cambio que hacer por error por ejemplo nombre, dirección, cantidad de bultos, que lo pueda arreglar"* · *"bodega puede corregir"* · *"a veces el transportista lo da, a veces no"*.
>
> ### 1. 🩸 LOS 7 ENVÍOS APARECÍAN DOS VECES EN LA MISMA PANTALLA
>
> Una vez en el bloque `ENVÍOS` (solo lectura) y otra vez COMPLETOS —cliente, dirección, empresa y bultos— dentro de `N° DE GUÍA DEL TRANSPORTISTA · UNO POR LÍNEA`, cada uno en su cajita. Había que bajar por la misma lista dos veces.
>
> **Ahora es UNA lista** (`src/app/guias/components/ListaEnvios.tsx`): cada renglón dice cliente · dirección · empresa · facturas · bultos **y trae su caja del N° del transportista ahí mismo**, con su botón "Corregir" al lado.
>
> **Medido en el navegador contra el build de producción y CONTRA `origin/main`**, con una guía de 7 envíos (`BASE=… ETAPA=antes|despues node scripts/_medir-guias-lista-unica.mjs`, solo lectura):
>
> | | 390 px | 1440 px |
> |---|---:|---:|
> | antes (`origin/main`) | **3.392 px** de alto | 2.753 px |
> | después | **2.596 px** | 1.996 px |
> | | **−796 px (−23%)** | −757 px (−27%) |
>
> Y cada cliente pasa de aparecer **2 veces a 1** (medido contando los nodos de texto, no a ojo). **0 px de arrastre, 0 tocables bajo 44 px y 0 textos bajo 12 px** en los dos anchos, antes y después.
> - ⚠️ **El rótulo `N° GUÍA TRANSPORTISTA` de cada renglón pasó a `sr-only` + placeholder.** Repetido 7 veces sumaba **154 px** —media pantalla de celular— y arriba de la lista ya está explicado. Quien no ve la pantalla lo sigue teniendo.
> - 🩸 **Gotcha de medición:** "ENVÍOS" aparece **dos veces** en la pantalla y siempre lo hará — el segundo es el rótulo del CONTADOR en la tarjeta de arriba. El recorte hay que anclarlo a la caja que tiene la `<ul>` adentro, si no se mide la tarjeta equivocada.
> - 🩸 **Y no hay ninguna guía pendiente en producción** (las 187 están Completadas), así que la guía de 7 envíos es un **DOBLE**: se intercepta `GET /api/guias/<id>` y **se aborta cualquier pedido que no sea GET**. No se fabricó ni se despachó una guía real.
>
> ### 2. 🔴 BODEGA CORRIGE SIN SALIR DE LA PANTALLA — y corregir un campo NO reemplaza la lista
>
> Antes, arreglar un nombre, una dirección o los bultos obligaba a irse a `/guias/[id]/editar` y volver. Con el camión esperando, eso es tiempo. Ahora "Corregir" abre el renglón ahí mismo (cliente, dirección, empresa, bultos, facturas) y **Guardar cambios** lo escribe.
>
> ⚠️ **`items` en el PUT es un REEMPLAZO COMPLETO**: borra todos los renglones e inserta otros nuevos, o sea **les cambia el id**, y eso *"tiraría el trabajo de atar clientes"*. Por eso la corrección va por **`PATCH /api/guias/[id]/item`**, que escribe **los campos tocados de UNA fila** con `.eq("id", itemId).eq("guia_id", id)` — el resto de los renglones ni se lee. Mismo mecanismo que ya usaba `items_guia_transp`.
> - **Solo los campos que vinieron.** Un cuerpo con `{ bultos: 5 }` escribe `bultos` y nada más: mandar el objeto entero borraría la dirección con un `""` que nadie escribió (el error de `items`, en chico). Regla en `src/lib/guias/correccion-item.ts` (módulo PURO).
> - 🔴 **EL CANDADO DE LA GUÍA YA DESPACHADA SIGUE INTACTO**, y acá es al revés que en `/api/guias/[id]/cliente`: ese endpoint no mira el estado a propósito (atar un cliente no es editar el despacho, y el 98% de las guías está cerrada). Esto SÍ cambia el despacho, así que una **Completada** se rechaza con el MISMO mensaje que el PUT.
> - **El cliente se elige con `ClientePicker`, el único selector del sistema.** Un `<input>` libre acá sería estrenar el segundo selector el día después de que se retirara el último (#567). La empresa va por `<select>` cerrado a las 8 del grupo **más el valor sucio que esa línea ya tenía** (una guía vieja se corrige en otro campo sin pelear).
> - **El código del cliente pasa por la puerta única** (`leerClientesDelGrupo` + `validarCodigoParaAtar`): un `D-XXX` que no existe, o un código de Boston, se rechazan. Desatar guarda **NULL**, nunca `""`.
> - **Las escrituras que no cambian nada no se hacen** (`hayCambioReal`).
> - **El camino viejo NO se perdió**: "Cambiar los envíos de esta guía" sigue llevando a `/guias/[id]/editar` para AGREGAR o QUITAR renglones.
> - **Los bultos de la cabecera se suman de los renglones, siempre**, para que el total se mueva con la corrección (`guia_transporte` no tiene columna de total; el listado ya la calculaba igual).
>
> ### 3. 🔴 EL N° DEL TRANSPORTISTA DEJA DE BLOQUEAR — y lo que SÍ bloquea no se aflojó
>
> | campo | ¿bloquea? |
> |---|---|
> | **N° de guía del transportista** | **NO** — *"a veces el transportista lo da, a veces no"* |
> | Placa (salvo entrega directa) · quién recibe · cédula | **SÍ** |
> | **Las dos firmas** | **SÍ** |
>
> 🔴 **LAS FIRMAS Y LOS TRES CAMPOS NO SE TOCARON, y no es negociable.** Cuando nada bloqueaba se cerraron **65 guías sin firma**; el bloqueo se puso el 10-ago-2026 y desde entonces son **0 de 15**. Preguntado explícito, Daniel: *"Placa · quién recibe · cédula debería de bloquear no?"* — sí.
> - **Se sacó de LOS DOS lados a la vez**: del módulo puro (`falta-para-despachar`) y del PUT. Si el servidor lo siguiera pidiendo, el botón se pondría verde y el PUT rechazaría igual — peor que el botón apagado.
> - 🔑 **`EstadoDespacho` ya no RECIBE los números, y su ausencia ES el candado**: mientras vivieran adentro, volver a exigirlos era agregar dos líneas. Para saber si quedó pendiente está `pendienteNumeroTransp`, que es otra pregunta y otra función.
> - **Lo que falta queda MARCADO** (`guiaSinNumeroTransp`, en `modo-despacho.ts`): chip ámbar **"Falta N° transportista"** en la lista de guías (escritorio y celular) y una línea en la guía abierta. Mira lo mismo que imprime el papel — el modo EFECTIVO, el `"0"` pelado como vacío, y la herencia línea → cabecera. **Una guía PENDIENTE no se marca** (todavía se está llenando) y **en entrega directa nunca** (no hay transportista a quien pedírselo).
> - 🔴 **NO se ofrece anotarlo desde la guía despachada, y es a propósito**: esa guía está cerrada a edición y ese candado no se toca. **Abrirle una puerta de escritura a una guía firmada es decisión de Daniel** — queda anotado, no construido.
>
> ### Lo que NO se tocó
>
> **Una sola puerta al despacho** (la lista no despacha, ni por swipe ni por formulario) · **el candado de la guía YA DESPACHADA** y que **atar cliente vaya por su propio endpoint sin mirar el estado** · **el papel impreso** (`HojaEscalada` + `PrintDocument` + `pdf-guia`: el encabezado solo anuncia un N° cuando hay UNO SOLO, el `"0"` pelado se trata como vacío, y en entrega directa no se imprimen placa ni transportista) · **"Los que más usa este transportista"** · **la empresa por envío, no por guía**.
>
> ### Candados
>
> `src/__tests__/lib/guias-numero-transp-no-bloquea.test.ts` (16), **`src/__tests__/components/guias-lista-unica-envios.test.tsx` (8, RENDERIZA la página real con el hook real y toca los botones)** y **`src/__tests__/api/guias-corregir-item-route.test.ts` (17, LLAMA al handler y mira qué se escribió)**.
> - 🩸 **Ninguno busca texto en un archivo para lo que importa.** Que la lista quedó una sola no lo puede ver un barrido —y en este repo esos barridos ya pasaron **estando mutados** cuatro veces, porque el comentario que explica el cambio contiene el texto que el barrido busca—; los pocos barridos que quedan **borran los comentarios primero**.
> - **Verificado por mutación, 9 de 9 cazadas** (`bash scripts/_mutar-candados-lista-envios.sh`): el N° vuelve a bloquear el botón · el servidor vuelve a exigirlo · lo que falta deja de marcarse · la caja del N° desaparece del renglón · corregir vuelve a mandar `items` por el PUT · se puede corregir una guía YA despachada · la corrección pisa los campos que nadie tocó · el UPDATE deja de acotar a las líneas de ESTA guía · vuelve la segunda copia de la lista.
> - 🩸 **El script de mutación restaura por COPIA, no con `git checkout`**: hay archivos NUEVOS en la rama y git aborta el comando entero sin restaurar nada, así que las mutaciones se apilarían y ninguna se probaría por separado. Ya pasó en este repo.
> - **Candados que CAMBIARON DE DIRECCIÓN**: `guias-placa-entrega-directa.test.ts` exigía `tipo_despacho === "externo" && !numero_guia_transp` en el servidor —o sea, fijaba justo lo que Daniel pidió sacar— y `guias-despacho-una-sola-puerta.test.ts` exigía que faltando todos los números el botón se apagara.


---

## 🔴 Guías — LA EXCEPCIÓN: el N° del transportista SÍ se anota en una guía ya despachada (18-ago-2026)

> Daniel, al aprobar lo de arriba, textual: ***"si publicalo y hazle la excepcion para ese numero"***.
>
> **El problema que quedaba abierto.** Desde el 17-ago el número **no bloquea** el despacho —*"a veces el transportista lo da, a veces no"*—, así que hay guías que salen sin él y quedan con el chip ámbar *"Falta N° transportista"*. Una marca que nadie puede apagar es una marca inútil: la guía queda cerrada y el número, cuando llega, no tenía dónde entrar.
>
> ### 🔑 EL MOLDE ES `PATCH /api/guias/[id]/cliente`, Y SE COPIA — no se inventó uno nuevo
>
> Ese endpoint existe **precisamente por esto**: **174 de 177 guías vivas están Completada**, el PUT las rechaza, y anotar un dato sobre un renglón **no es editar el despacho**. `PATCH /api/guias/[id]/numero-transp` aplica el mismo criterio, palabra por palabra:
> - **UNA columna** (`guia_items.numero_guia_transp`) **de UNA línea**, acotada con `.eq("id", itemId).eq("guia_id", id)` — sin el segundo, el id de cualquier renglón del sistema serviría para escribirle encima;
> - **el estado ni se mira**: no es una condición. Comprueba que la guía exista y no esté borrada, y nada más;
> - **no escribe en `guia_transporte`**, ni siquiera el N° de la cabecera;
> - **queda quién y cuándo**: `activity_log` con `guia_item_numero_transp`, el usuario, el rol, el valor viejo y el nuevo — el mismo patrón que usa `…/cliente` para atar un cliente sobre una guía cerrada.
>
> 🔴 **EL CANDADO DEL PUT NO SE TOCÓ.** En una guía Completada siguen bloqueados **bultos, facturas, empresa, dirección, el cliente escrito, placa, receptor, cédula, firmas y estado** — el PUT, el PATCH de la guía y `/api/guias/[id]/item` (la corrección de bodega, que SÍ mira el estado, al revés que éste) los rechazan igual que antes. La excepción es **una sola** y el candado lo prueba: el único `.update({…})` del archivo nombra `numero_guia_transp` y nada más.
>
> ### 🔴 UN "0" NO SE PUEDE GUARDAR, y no es una manía
>
> El papel trata el `"0"` pelado como vacío (`sinCeroPelado`) y la marca ámbar también. Si se dejara escribir, la pantalla diría *"guardado"* y el aviso de que FALTA el número seguiría ahí — **una pantalla que se contradice a sí misma**. Se dice con todas las letras: *"Un 0 no es un N° de guía. Déjalo vacío si el transportista no dio ninguno."* ⚠️ **Nada que CONTENGA un cero se pierde**: `EK0700`, `TR-0` y `00` se guardan tal cual. Regla en `src/lib/guias/numero-transp-tarde.ts` (módulo PURO). **Borrarlo sí es válido**: alguien pudo anotar el número equivocado.
>
> ### El papel sigue diciendo la verdad
>
> Completar un número tarde **no rompe las dos reglas del impreso**, y hay candado para las dos: con **una sola** línea completada el encabezado la anuncia (hay un solo número en la guía — es exactamente lo que pasa hoy al despachar llenando una sola línea); al completar una **segunda distinta**, el encabezado **se calla**. Cada línea imprime el suyo y la vacía no hereda el del vecino.
>
> ### En pantalla
>
> - En la guía despachada, cada renglón tiene **"Anotar el N°"** al lado del número (o **"Cambiar el N°"** si ya tiene uno). Un toque abre **UN campo** y un botón, con el pie *"Es lo único que se puede cambiar de una guía ya despachada."*
> - **El aviso ámbar se apaga solo** al guardar, sin recargar. En `/guias` también: por eso el listado ahora **lee `guia_items.numero_guia_transp`**.
> - 🩸 **Sin ese campo en el SELECT del listado, el chip no se apagaría NUNCA.** La cabecera `guia_transporte.numero_guia_transp` **no se reescribe** al anotar tarde (este endpoint toca UNA columna de UNA línea), así que el listado tenía que mirar las líneas. Es un TEXT corto; las firmas base64 siguen fuera.
> - **En entrega directa no se ofrece**: no hay transportista a quien pedírselo. Y **vendedor no lo ve**: es escritura.
>
> **Los 3 anchos, medidos en el navegador contra el build de producción** (`BASE=… node scripts/_medir-guias-anotar-numero.mjs`, solo lectura): **390 · 834 · 1440 → 0 px de arrastre, 0 recortados, 0 tocables bajo 44 px y 0 textos bajo 12 px**, en los tres estados (aviso / renglón abierto / número guardado). En los tres anchos se midió además que el aviso ámbar **se apaga** al anotar, que el renglón abierto tiene **exactamente 1 campo**, y que **no hay ni un "Corregir" ni un campo del despacho** en la guía cerrada.
> - 🩸 **La guía despachada sin número es un DOBLE.** Se intercepta el GET y **se aborta todo lo que no sea GET**; el PATCH del N° lo contesta el propio script y nunca sale al servidor. No se escribió sobre ninguna guía real.
> - 🩸 **Gotcha que costó una vuelta:** el `-mr-2` del botón para pegarlo al borde **desbordaba 8 px** el contenedor — 7 elementos recortados en los tres anchos. Salió en la medición, no a ojo.
>
> ### Candados
>
> `src/__tests__/api/guias-numero-transp-tarde-route.test.ts` (17, **llama al handler y mira qué se escribió**) y `src/__tests__/components/guias-anotar-numero-tarde.test.tsx` (10, **renderiza la página real y toca los botones**), más 7 casos nuevos en `guias-numero-transp-no-bloquea.test.ts`.
> - **Verificado por mutación, 10 de 10 cazadas** (`bash scripts/_mutar-candados-numero-transp-tarde.sh`): el endpoint escribe también los bultos · el UPDATE deja de acotar a las líneas de ESTA guía · se puede guardar un "0" pelado · se rechaza cualquier número que contenga un cero · la pantalla deja de ofrecerlo · se ofrece en entrega directa · se cuela un segundo campo en el renglón abierto · la corrección de bodega deja de mirar el estado · el listado deja de leer el número por línea · guardar no apaga el aviso ámbar.



---

## 🔴 Guías — «EDITAR» ABRE EL MISMO FORMULARIO CON EL QUE SE CREÓ LA GUÍA (23-ago-2026)

> Daniel, textual: ***"veo algo raro en guias, al editar una, tengo que poner despachar para editar en vez de editar, quiero botón de editar y que se me abra la guía para editar así mismo como si estuviese haciendo la guía, no algo diferente"***.
>
> 🩸 **Para corregir una guía pendiente había que entrar por «Despachar»** —que lleva a `/guias/[id]`, una pantalla DISTINTA de la del alta— **y desde ahí tocar *"Cambiar los envíos de esta guía"*, o sea un nivel MÁS adentro y a una tercera pantalla.**
>
> **Ahora el botón dice «Editar» y el formulario se abre ACÁ MISMO, sin cambiar de URL**: es literalmente el `GuiaForm` de `/guias/nueva`, con la fecha, el modo, el transportista, quién despacha, los envíos (agregar y quitar incluidos) y las observaciones editables. Y **«Despachar» sigue en ESTA misma pantalla**, debajo.
>
> ### 🔑 NO SE CONSTRUYÓ UN FORMULARIO NUEVO
>
> `src/app/guias/components/EdicionGuia.tsx` monta el MISMO `GuiaForm` con el MISMO `useGuiaFormState` que usa el alta. Un segundo formulario "parecido" sería exactamente el *"algo diferente"* que Daniel pidió sacar, y el día que al alta se le agregue un campo, el otro quedaría viejo.
> - 🩸 **Es un COMPONENTE aparte y no un `useGuiaFormState` más en la página, y no es cosmético:** ese hook carga la guía, el catálogo de transportistas y las frecuencias. Tenerlo montado siempre le cobraría **tres pedidos a CADA apertura de una guía**, incluidas las 174 despachadas que nadie va a editar. Un hook no se puede llamar condicionalmente; un componente sí se puede no renderizar.
> - **Guardar NO te saca de la guía.** El hook ganó la opción `alGuardar`: sin ella hace `router.push("/guias")` —lo correcto cuando el formulario ES la pantalla entera— y quien estaba por despachar terminaba en el listado. Al guardar bien, se cierra la edición y **se relee la guía** (el PUT reemplaza los renglones, así que los ids que el despacho tiene en la mano para el N° del transportista cambiaron).
> - **El camino viejo NO se pierde: `/guias/[id]/editar` REDIRIGE** a `/guias/[id]?editar=1` (`replace`, no `push`: con `push` el "atrás" del navegador volvería a redirigir y dejaría a la persona encerrada). Borrar la ruta habría dejado un 404 donde antes había trabajo.
>
> ### 🔴 LO QUE NO SE TOCÓ, y es la mitad de esto
>
> - **Una guía Completada/Rechazada NO se edita.** No hay botón «Editar», el formulario no se monta, y **la pantalla lo DICE**: *"Esta guía ya se despachó: no se puede editar. Lo único que se puede cambiar es el N° del transportista de cada envío."* Campos que parecen editables y no dejan escribir son peor que no mostrarlos. El candado del PUT no se tocó y **las dos excepciones de siempre siguen igual** (`PATCH …/cliente` y `PATCH …/numero-transp`).
> - **UNA SOLA PUERTA para despachar.** La lista sigue sin despachar (ni por swipe ni desplegando nada) y sigue teniendo **UN SOLO botón por fila**, que en las pendientes se llama **«Despachar»** con su camión. No se tocó.
> - **Mientras se edita, la lista de envíos es UNA SOLA**: la del formulario. El resumen de solo lectura con su "Corregir" **no se dibuja al mismo tiempo** — eso serían los mismos envíos dos veces en la misma pantalla, lo que se sacó el 17-ago-2026. En lectura, el "Corregir" por renglón sigue exactamente igual.
> - **Quién puede editar es el MISMO conjunto que ya decidía si la fila mostraba el botón** (`canEdit` en `GuiasList`: admin · secretaria · bodega). Este cambio mueve el formulario de lugar, **no reparte permisos nuevos**; vendedor sigue mirando sin tocar.
> - La placa que no se pide en entrega directa · el cliente en las líneas · que elegir cliente no sea obligatorio · las sugerencias que nunca atan solas · la memoria de placas y choferes.
>
> ### ⚠️ Tres defectos REALES de la misma pantalla, arreglados en el mismo PR
>
> **A · El botón se quedaba en «Guardando…» PARA SIEMPRE si se caía el internet.** El `fetch` de `saveGuia` no tenía `try`, así que al reventar la conexión la excepción se llevaba puesto el `setSaving(false)` de más abajo: sin aviso, sin poder reintentar sin recargar, y **con bodega creyendo que guardó**. La pantalla de despachar sí avisaba ("Sin conexión…"); ésta no. Ahora hay `try/catch/finally` — el `finally` es lo que destraba el botón salga bien, salga mal o reviente— y se dice *"Sin conexión. No se guardó nada — revisa el internet y vuelve a intentar."*, **también cuando el guardado era automático**: "no se guardó" es exactamente lo que hay que enterarse.
>
> **B · El formulario se ponía rojo solo, mientras la persona escribía.** Al empezar el SEGUNDO envío, a segundo y medio aparecían *"Completa todos los campos obligatorios"* y la fila entera en rojo **sin que nadie hubiera apretado Guardar**: lo disparaba el guardado automático, que llamaba a `validate()` y ésta pintaba. Es el "rojo prematuro" que ya se había eliminado a propósito (*un campo no puede quedar en error por haberlo mirado*) y que volvió por la puerta del autoguardado. **El autoguardado SE QUEDA** —bodega despacha desde el celular y una pestaña que se cierra no puede llevarse los renglones—; lo que no puede es pintar. `validate({ pintar: false })` valida igual y frena el guardado igual, pero se calla. Al apretar «Guardar» se pinta todo lo que falte, como siempre.
>
> **C · El botón «Guardar Guía» aparecía apagado y no decía por qué.** Se apagaba con `!items.some(i => i.cliente)` —una regla PROPIA, más floja que la que de verdad decide—, así que también pasaba lo contrario: el botón se veía encendido, se tocaba, y el formulario entero se ponía rojo de golpe. Ahora usa el patrón que la pantalla de despachar ya tenía: **apagado Y explicado**, con las mismas palabras (*"Falta: la fecha, el transportista y quién despacha"*, *"Falta: el cliente, la empresa, la factura y los bultos del envío 2"*).
> - 🔑 **Las reglas NO se copian: `faltaParaGuardar` LLAMA a `validarGuia`**, la misma función que rechaza el guardado. Con dos listas, el día que una cambiara el botón se pondría negro y el guardado rechazaría igual — peor que el botón apagado, porque miente. El unidor del "y" antes del último se extrajo (`unirEnHumano`) para que los dos botones hablen el mismo idioma.
> - **Los envíos van AGRUPADOS, no campo por campo**: con 7 envíos a los que les falta el cliente, una lista plana daría 7 renglones diciendo lo mismo. Con un solo envío ni siquiera se lo numera.
> - **El aviso va en los DOS lugares donde hay un botón de guardar** —la barra pegajosa (la única que se ve en el celular mientras se llena la guía) y el final—: apagar el botón en un lado y explicarlo solo en el otro es la mitad del arreglo.
>
> ### Medición
>
> **Los 3 anchos + el iPad acostado, en el navegador contra el build de producción y CONTRA `origin/main`** (`BASE=… ETAPA=antes|despues node scripts/_medir-guias-editar-en-la-guia.mjs`, solo lectura): **390 · 834 · 1024 · 1440 → 0 px de arrastre de página y 0 textos bajo 12 px en los 12 casos** (guía pendiente en lectura · la misma con la edición abierta · guía despachada), antes y después.
> - **Los tocables bajo 44 px salen IDÉNTICOS a main: 0 · 19 · 19 · 19** en el formulario y **0** en todo lo demás. Los 19 son los campos densos de `pointer:fine` que `GuiaForm` usa a propósito en escritorio (`CTRL_BASE`) y que `origin/main` ya medía igual en `/guias/[id]/editar` — por eso el baseline de "editando" es ESA pantalla: es el mismo componente.
> - **Recortados: la guía pendiente 3 y la despachada 0, IDÉNTICOS a main.** Editando da 7/6/15/13 contra 4/3/12/10 de main: **+3 exactos en los cuatro anchos**, y son los 3 del `-mx-2` de `SignatureCanvas` que la pantalla de la guía ya medía — o sea el bloque de despacho, que ahora convive con el formulario. **Crece hacia abajo** (3.540 px de alto a 390).
> - 🩸 **La guía pendiente es un DOBLE.** En producción no hay ninguna (las 187 están Completadas): se intercepta el GET y **se aborta cualquier pedido que no sea GET**. No se tocó ninguna guía real y nunca se apretó «Despachar» ni «Guardar Cambios». Las únicas escrituras bloqueadas son los POST de Sentry, **idénticos en main**.
> - 🩸 **Dos gotchas de medición, y los dos daban ROJO por nada:** el formulario dibuja los DOS layouts (tarjeta y tabla) y esconde uno con CSS, así que contar el DOM entero da el doble de campos; y el rótulo del formulario lleva `uppercase` **por CSS**, así que `innerText` lo devuelve en mayúsculas. El script **falla** si no encuentra el botón, el formulario, el «Despachar» de la misma pantalla o el aviso de la guía bloqueada.
>
> ### Candados
>
> **`src/__tests__/components/guias-editar-en-la-misma-pantalla.test.tsx` (13) RENDERIZA la página real y toca los botones** — un barrido de texto sobre `page.tsx` se cumple con el comentario que explica el cambio (en este repo ya pasó CUATRO veces) y además no puede ver lo único que importa: que al tocar «Editar» aparezcan los envíos EDITABLES y que en una despachada NO. Más `guias-falta-para-guardar.test.ts` (16) y `guias-editar-no-guarda-sola.test.tsx`, que **se MUDÓ con el formulario**: ahora monta la página de la guía y entra POR EL BOTÓN, que es el camino que la gente usa.
> - **Verificado por mutación, 17 de 17 cazadas** (`bash scripts/_mutar-candados-guia-editar.sh`): la guía pendiente deja de ofrecer «Editar» · se puede editar una YA DESPACHADA · la pantalla deja de decir que está bloqueada · la lista de solo lectura se dibuja además del formulario · «Despachar» desaparece mientras se edita · guardar vuelve a sacarte de la guía · el hook ignora `alGuardar` · `/guias/[id]/editar` deja de redirigir · vuelve el botón atascado en «Guardando…» · la caída de red no avisa nada · el autoguardado vuelve a pintar en rojo · `validate` ignora `pintar` · el botón vuelve a la regla vieja · queda apagado y NO dice por qué · `faltaParaGuardar` no encuentra nunca nada · la lista de faltantes se separa de `validarGuia` · el unidor deja de decir «y».
> - 🩸 **DOS mutaciones sobrevivieron en la primera corrida y las dos eran candados flojos, no producto sano.** (a) El defecto B no se cazaba porque el test escribía en el CLIENTE del segundo envío, y ése es el `ClientePicker`: teclear ahí no le mueve el estado al formulario, así que el autoguardado nunca se disparaba — se cambió por la DIRECCIÓN, que es un `<input>` pelado. (b) La mutación del `finally` no reproducía nada porque **el `catch` ya destraba el botón**: la mutación fiel devuelve el código a como estaba, sin red de seguridad.
> - 🩸 **El script de mutación restaura por COPIA, no con `git checkout`** (hay archivos NUEVOS y git aborta el comando entero), **y exige encontrar el resumen de vitest antes de creerle a un cero**: con `pipefail`, un `head -1` cortando el pipe hacía que la corrida se leyera como muerta al azar.


---

## 🔴 Guías — CUATRO DEFECTOS DE LA MISMA AUDITORÍA (25-ago-2026)

> ### 1. 🩸 EL N° DEL TRANSPORTISTA SE COPIABA A TODOS LOS ENVÍOS
>
> El número que la secretaria escribe **una vez** al crear la guía se **prellenaba en los 7 renglones**: bodega abría la guía y los encontraba todos llenos con el mismo, así que tenía que borrarlos y corregirlos uno por uno — o el papel salía mal. **Es exactamente lo contrario de lo que se decidió el 10-ago-2026** (Daniel: *"la info de guia de transp, debe de ser por linea, no por guia porque nos hacen varias guias el transportista por guia"*).
>
> La línea era `items.map((it) => it.numero_guia_transp || cabecera || "")` en `useDespachoGuia`. Ahora **cada caja arranca con el número de SU línea y con nada más**.
> - ⚠️ **LA HERENCIA NO SE FUE**: sigue viva donde siempre estuvo, que es al IMPRIMIR y al MOSTRAR (`numeroTranspDeLinea` / `numeroTranspImpreso`). Una guía histórica sale en el papel igual que siempre. Lo que se quitó es prellenar un campo EDITABLE con un valor que después se **ESCRIBE** en las 7 líneas como si alguien lo hubiera puesto ahí.
> - 🔴 **Y ESO ABRÍA UN EFECTO COLATERAL QUE HABÍA QUE TAPAR EN EL MISMO PR.** Con las cajas vacías, lo normal pasa a ser despachar sin ningún número —*"a veces el transportista lo da, a veces no"*— y `numeroGuiaDeCabecera` devuelve `""`. Escribir ese `""` **borraría el número que la secretaria anotó al crear la guía**, en el momento del despacho y sin que nadie lo pidiera. Regla nueva con nombre: **`numeroCabeceraAlDespachar(numerosTransp, cabeceraActual)`** — si ninguna línea trae número, se conserva el que ya estaba; si alguna trae, gana la línea (es el dato más específico y es el que el papel imprime).
> - **El número anotado al crear la guía SE DICE, no se copia**: arriba de la lista, *"Al crear la guía se anotó **TR-4471** para toda la guía: si el transportista dio uno por envío, escríbelo acá."* Escondido del todo, quien despacha no sabría que ya hay uno.
>
> ### 2. «IMPRIMIR TODAS» NO IMPRIMÍA NADA
>
> Abría **una pestaña por guía** y adentro de cada una había que apretar Imprimir; el navegador bloquea todas menos la primera. Se seleccionaban 8 guías esperando 8 papeles y salía **una pestaña**.
>
> **Ahora baja UN solo PDF con todas, una por página**, listo para la impresora.
> - 🔑 **NO se escribió un segundo generador.** `construirPdfGuia` se partió en `dibujarGuiaEnPdf(doc, g)` **sin tocar una línea de lo que dibuja** —solo se le sacaron el `new jsPDF()` del principio y el `return` del final— y `construirPdfGuias(guias)` lo llama una vez por guía. Con UNA sola guía el documento es **byte por byte el mismo** que el de siempre (hay candado que compara los dos, salvo la fecha de creación): no existe un "modo lote" que dibuje distinto.
> - **La primera guía va en la página que el documento ya trae**: un `addPage()` de más deja una hoja en blanco al principio de todo lo que se imprima.
> - **El detalle de los envíos se pide guía por guía** (`GET /api/guias/[id]`), igual que hace la pantalla de imprimir: el listado no lo trae y sin eso el papel saldría sin renglones.
> - Las guías salen **en el orden en que se ven en la lista** (`Set` conserva el orden de inserción), no en el que se fueron tocando: un papel salteado es imposible de encontrar en una pila de ocho.
>
> ### 3. EL EXCEL DECÍA «—» EN EL N° DEL TRANSPORTISTA AUNQUE ESTUVIERA ANOTADO
>
> `excel-guias.ts` leía `g.numero_guia_transp` —la CABECERA—, y desde el 18-ago-2026 el número **se puede anotar tarde**: eso escribe UNA columna de UNA línea y **no toca la cabecera**. O sea que **el reporte que sirve justo para reclamarle al transportista mostraba vacío lo que sí estaba cargado**. Y el buscador de la lista tenía el mismo defecto: esa guía **no se podía encontrar nunca más** (el chip ámbar sí se apagaba bien, ése ya se había arreglado).
>
> **Fuente única: `numerosTranspDeLaGuia(g)`** (`modo-despacho.ts`) — el número de CADA renglón, con la herencia de la cabecera para las guías viejas y el `"0"` pelado tratado como vacío, sin repetidos y sin vacíos. **Las mismas dos reglas que ya aplican el papel y el chip ámbar**, porque las delega en `numeroTranspImpreso` en vez de reescribirlas.
> - **Con varios números distintos, el Excel los lista TODOS** (`TR-4471, TR-9999`): poner uno solo sería elegir por el lector. Sin ninguno sigue diciendo «—».
> - ⚠️ **No mira el modo de entrega a propósito**: en entrega directa los números se escriben VACÍOS al despachar, así que no hay nada que ocultar acá y meter la regla otra vez sería una tercera copia de algo que ya se decide al guardar.
>
> ### 4. SE IMPRIMÍA `__other__` EN EL PAPEL QUE FIRMA EL TRANSPORTISTA
>
> El desplegable «Despachado por» tiene una opción `Otro…` cuyo `value` es el centinela `__other__`. Al elegirla aparece un campo para escribir el nombre y recién ahí se reemplaza — pero **si nadie escribe nada, la guía se guarda con el centinela y así sale IMPRESO**: `DESPACHADO POR: __other__`. La validación solo miraba que el campo no estuviera vacío.
>
> ✅ **Medido contra producción el 25-ago-2026 sobre las 212 guías vivas: `Julio ×178 · Rodrigo ×31 · vacío ×3` — CERO con `__other__`.** Era un defecto **LATENTE**: la puerta estaba abierta y nadie había pasado, así que **no hay nada que corregir hacia atrás**.
>
> 🔴 **SE TAPA POR LOS DOS LADOS, y hacen falta los dos** (`src/lib/guias/despachado-por.ts`, módulo PURO):
> 1. **El formulario no deja guardarlo** — `validarGuia` lo trata como "sin elegir", así que el botón se apaga y dice *"Falta: quién despacha"*, y el campo de texto queda en rojo con *"Escribe el nombre de quien despacha"*. Se dice ANTES de guardar, no después de imprimir.
> 2. **El papel no lo imprime NUNCA** (`nombreDespachadoPor`, en `PrintDocument` y en `pdf-guia`): es la red para cualquier fila que ya estuviera guardada así, y para el día que alguien escriba una tercera pantalla que guarde este campo. Con el centinela devuelve `""` — la línea queda en blanco para escribirla a mano, que es lo único honesto.
>
> El módulo vive en `lib/` y no junto al formulario porque **los DOS papeles lo necesitan**, y `lib/` no puede importar de `app/`.
>
> ### Medición
>
> **Los 3 anchos + el iPad acostado, en el navegador contra el build de producción** (`BASE=… node scripts/_medir-guias-numero-por-linea.mjs`, solo lectura): **390 · 834 · 1024 · 1440 → 0 px de arrastre, 0 textos bajo 12 px, 0 tocables bajo 44 px** en la guía, y las **3 cajas del N° VACÍAS** con el número de la cabecera DICHO arriba. Con «Otro…» elegido y sin nombre: el aviso a la vista, el botón apagado y el *"Falta: … quién despacha"*.
> - 🩸 **La guía pendiente es un DOBLE** (en producción no hay ninguna): se intercepta el GET y **se aborta cualquier pedido que no sea GET**. El script **falla** si no encuentra las cajas, si alguna viene con el número copiado, si no se dice la cabecera, o si «Otro…» no avisa.
>
> ### Candados
>
> `src/__tests__/lib/guias-numero-por-linea-y-papel.test.ts` (25) y **`src/__tests__/components/guias-numero-transp-no-se-copia.test.tsx` (4), que RENDERIZA la página real y lee el `value` de cada caja** — un barrido sobre el hook ve la expresión, pero no lo único que importa: qué encuentra bodega escrito en los campos. El PDF se **genera de verdad** y se lee (páginas y contenido), y el Excel se arma y se leen sus celdas.
> - ⚠️ **Un candado viejo CAMBIÓ DE DIRECCIÓN**: `guias-modo-despacho.test.ts` fijaba `payload.numero_guia_transp = numeroGuiaDeCabecera(numerosTransp)` — correcto mientras las cajas nacían prellenadas, y **la línea exacta que ahora borraría el número**. Hoy exige lo que siempre quiso decir: que la cabecera se mande (no se omita).
> - **Verificado por mutación, 17 de 17 cazadas** (`bash scripts/_mutar-candados-numero-por-linea.sh`).
> - 🩸 **TRES mutaciones sobrevivieron en la primera corrida y las tres enseñaron algo distinto.** Dos eran del SCRIPT (un em-dash y un ` ` que el patrón de perl no matcheaba, o sea que la mutación nunca se aplicó y el verde era falso). **La tercera era código REDUNDANTE**: `numerosTranspDeLaGuia` volvía a aplicar `sinCeroPelado` a la cabecera cuando `numeroTranspImpreso` ya lo hace adentro — quitarlo no rompía nada porque no hacía nada. Se borró la redundancia y la mutación pasó a atacar lo que de verdad sostiene la regla.
> - 🩸 **La restauración va por COPIA, no con `git checkout`** (hay archivos NUEVOS) **y `probar()` exige encontrar el resumen de vitest** antes de creerle a un cero.


---

## 🔴 Guías — DOS BOTONES EN LA FILA, y la poda del workflow (25-ago-2026)

> Daniel, textual: ***"quiero (c) Dos botones en la fila: «Editar» y «Despachar», pero que haga sentido, siento que de TANTOS CAMBIOS no se entiende el workflow, revisa bien porfa que no quiero fricción, tiene que ser un módulo simple, no complicado."*** Y sobre los textos: ***"no siempre hay q estar explicando todo, se vuelve tedioso"***.
>
> ### 1. Los dos botones
>
> 🩸 **La fila tenía UN botón que decía «Despachar», así que corregir un nombre obligaba a tocar «Despachar» primero** y buscar «Editar» adentro — la queja del 23-ago, sin resolver. El 10-ago se había sacado el par «Despachar»+«Editar» porque convivía con el **formulario de despacho desplegado en la misma tarjeta**; el 14-ago el único botón pasó a llamarse «Despachar» (185 de 186 guías terminan despachadas). **Lo que sobraba era el formulario en la fila, no el segundo botón.**
>
> **Ahora, en una guía `Pendiente Bodega`: «Editar» · «Despachar» · «Imprimir» · «···».** Los dos primeros **NAVEGAN**: `«Editar» → /guias/[id]?editar=1` (el MISMO query por el que entra el camino viejo `/guias/[id]/editar`, así que sigue habiendo una sola puerta) y `«Despachar» → /guias/[id]`.
> - 🔴 **LA LISTA SIGUE SIN DESPACHAR**, ni por swipe ni desplegando nada. Los dos botones son un `router.push` y nada más — candado de conducta que **toca los dos y verifica que no salió ni un `fetch`**.
> - ⚠️ **Una guía `Completada`/`Rechazada` no muestra ninguno de los dos** (sigue con «Imprimir» y «···»): el candado del PUT no se tocó. **`Confirmada`** —estado legacy, ya salió— muestra solo «Editar»: no hay nada que despachar.
> - **Toques para corregir un nombre en una pendiente: 4 → 3.** Despachar sigue en 3, imprimir en 2, atar un cliente en 4, crear una guía en 2.
>
> ### 2. 🩸 EL MODO DE ENTREGA SE PREGUNTABA DOS VECES EN LA MISMA PANTALLA
>
> Con la edición abierta convivían **dos controles del mismo campo**: el «Modo de entrega» del `GuiaForm` y el bloque «Cómo sale» + «Cambiar» del `DespachoForm`. Y no era cosmético: **son dos estados distintos** (`useGuiaFormState.modoEntrega` y `useDespachoGuia.tipoDespacho`), así que mover uno no movía el otro. En entrega directa la MISMA frase —*"Sale en nuestro propio camión: no lleva placa ni N° de guía de transportista"*— salía **dos veces**.
>
> **Mientras se edita, manda el formulario** (`mostrarModo={!enEdicion}`). ⚠️ **En LECTURA el bloque no se tocó**: es lo que evitó que **50 de 51 entregas directas quedaran grabadas como transportista externo** (14-ago-2026).
>
> ### 3. 🩸 EL ACORDEÓN DE UNA DESPACHADA LEÍA LA CABECERA, NO LOS RENGLONES
>
> El mismo defecto que el 25-ago se arregló en el Excel y en el buscador, **vivo en la lista**: `sinCeroPelado(g.numero_guia_transp)`. Desde el 18-ago el N° se anota TARDE y eso escribe UNA columna de UNA línea **sin tocar `guia_transporte`**. Medido contra producción con **GT-229, una guía REAL**: main muestra `725`; con los renglones muestra **`725, 724, 726`**. Fuente única `numerosTranspDeLaGuia`, la misma del Excel — con varios distintos **los lista TODOS**, porque elegir uno sería elegir por el que lee.
>
> ### 4. La poda de textos
>
> | Qué se sacó | Dónde | Por qué |
> |---|---|---|
> | *"Se abre igual que cuando se crea la guía, sin salir de acá."* | `/guias/[id]`, bajo «Editar» | Explicaba el mecanismo. Con «Editar» en la fila ya se entra al formulario de una. |
> | El párrafo de 3 frases del N° del transportista | `ListaEnvios` | Quedó **una línea**: *"Anota el N° que te dio el transportista; si no dio ninguno, se despacha igual."* + el dato de la cabecera, que **se dice y no se copia** (candado y medición del 25-ago intactos). |
> | El prop `onPrint` | `GuiasList` | **Muerto**: declarado, exigido, pasado desde `page.tsx` y nunca usado — «Imprimir» abre la pestaña él mismo. |
> | El segundo control del modo | ver punto 2 | Duplicado con estado propio. |
>
> **Lo que se dejó a propósito:** *"Solo se puede cambiar el cliente"* · *"Esta guía ya se despachó: no se puede editar…"* · el aviso ámbar de la guía sin N° · *"Un 0 no es un N° de guía"* · *"Sale en nuestro propio camión…"* (una vez). **Protegen plata o evitan un error**, no explican un mecanismo.
>
> ### 5. 🔴 LO QUE **NO** SE TOCÓ
>
> El PUT rechaza una guía despachada · `PATCH …/cliente` y `PATCH …/numero-transp` son las DOS excepciones y no miran el estado · el N° del transportista **no** bloquea el despacho · las firmas y placa/receptor/cédula **sí** · una sola lista de envíos · el papel impreso · entrega directa sin placa ni transportista · **nadie gana permisos** (`canEdit` es el mismo conjunto de siempre; vendedor mira sin tocar).
>
> ### Medición
>
> **Los 3 anchos + el iPad acostado, contra el build de producción y CONTRA `origin/main`** (`BASE=… ETAPA=antes|despues node scripts/_medir-guias-dos-botones.mjs`, solo lectura), en cuatro pantallas: la lista con una guía **PENDIENTE REAL** abierta (GT-230), la lista con una **DESPACHADA REAL** (GT-229), la guía en lectura y la misma con `?editar=1`:
>
> | | main | después |
> |---|---|---|
> | arrastre de página | 0 · 0 · 0 · 0 | **0 · 0 · 0 · 0** |
> | textos <12 px | 0 | **0** |
> | tocables <44 px (listas) | 0 · 1 · 1 · 1 | **idéntico** (el `<input>` del buscador, 39 px, PRE-EXISTENTE) |
> | tocables <44 px (editando) | 0 · 14 · 14 · 14 | **idéntico** (`pointer:fine` de `GuiaForm`) |
> | recortados | 0/15/19/4 · 3/3/3/3 · 5/5/12/10 | **idénticos, los tres casos** |
> | fila pendiente | Despachar 1 · Editar 0 | **Editar 1 · Despachar 1** |
> | N° transp de GT-229 | `725` | **`725, 724, 726`** |
> | «Cómo sale» editando | SÍ, con su «Cambiar» | **NO** |
> | alto a 390 (editando) | 3.035 px | **2.915 px** |
>
> - 🔴 **NO SE TOCÓ NINGUNA GUÍA REAL.** La guía de (3) y (4) es un **DOBLE** servido por el script; se **aborta cualquier pedido que no sea GET** y nunca se aprieta «Despachar» ni «Guardar». Los POST de Sentry se abortan igual pero no se cuentan: main los hace idénticos.
> - 🩸 **GOTCHA DE MEDICIÓN QUE DABA ROJO POR NADA:** el acordeón **no desmonta las filas cerradas**, las aplasta con `grid-rows-[0fr]` + `overflow-hidden`. Sus botones conservan caja propia, así que contar el DOM entero devolvía **los botones de las CINCO pendientes** (`Editar 5 · Despachar 5`) en vez de los de la fila abierta. Hay que subir por los padres y descartar lo que esté dentro de un contenedor de alto 0.
>
> ### Candados
>
> Todos de **CONDUCTA** (renderizan y tocan los botones): `components/guias-entrega-directa.test.tsx` (la fila pendiente da los DOS, los dos llaman a lo suyo y **no sale ni un `fetch`**; el acordeón lee el N° de los renglones, lista varios y sigue diciendo «—» sin ninguno), `guias-sin-rechazo.test.tsx` (una `Completada` sigue con solo «Imprimir»), `guias-editar-en-la-misma-pantalla.test.tsx` (llegar con `?editar=1` **aterriza con el formulario abierto**; el modo se pregunta una sola vez y la frase de entrega directa no sale dos veces). Más `lib/guias-despacho-una-sola-puerta.test.ts`, cuyo candado **cambió de dirección**: ya no exige UN botón, exige que **los dos NAVEGUEN**.
> - **Verificado por mutación, 13 de 13 cazadas** (`bash scripts/_mutar-candados-guias-dos-botones.sh`): la fila vuelve a un solo botón (los dos sentidos) · «Despachar» llama a lo mismo que «Editar» · «Despachar» aparece en una guía que ya salió · una DESPACHADA vuelve a ofrecer los dos · «Editar» cae en la pantalla de despachar · la guía ignora `?editar=1` · vuelve el segundo control del modo · «Cómo sale» desaparece de la lectura · el acordeón vuelve a la cabecera · el acordeón muestra uno solo · las cajas del N° vuelven a nacer prellenadas · el N° de la cabecera deja de decirse.
> - 🩸 **EL SCRIPT DENUNCIA EL PATRÓN QUE NO MUTA NADA**, en vez de cantarlo como "SOBREVIVIÓ" — un rojo inventado sobre un candado que nunca se puso a prueba. Ya pasó dos veces acá (un em-dash, un espacio fino) **y una tercera en este mismo PR**: con `perl -0pi -e 's|…|…|'`, el `||` del código real hacía que la mutación **se pegara al principio del archivo**. Por eso el reemplazo es **LITERAL** (`scripts/_mutar-guias-aplicar.py`) y exige que el texto viejo aparezca las veces que se le dicen. El script trae además **una mutación de control que no matchea a propósito**: si no sale ⛔, el denunciador está roto y todos los ✅ valen lo mismo que un barrido con el comentario adentro.
>
> ### ✅ Los tres «Abiertos» de este PR se CERRARON al día siguiente
>
> Los tres entraron en la tanda de 15 puntos que Daniel aprobó el 25-ago-2026 (ver la sección de abajo):
> - **A una guía DESPACHADA no se llegaba desde la pantalla** → ahora la fila ofrece «Editar» (punto 9). El candado `guias-sin-rechazo` cambió de dirección: exige «Editar» y sigue prohibiendo «Despachar».
> - **«Corregir» por renglón vs «Editar»** → se retiró el «Corregir» (punto 1). El endpoint por columna no se retiró: pasó a ser el único camino para escribir en una guía firmada.
> - *"Es lo único que se puede cambiar de una guía ya despachada."* → podado, junto con los otros dos textos que se contradecían (punto 14).


---

## 🔴 Guías — «QUE SE SIENTA COMO UN PAPEL»: UN SOLO FORMULARIO, DE PUNTA A PUNTA (25-ago-2026)

> Daniel, textual: ***"la guía se que sentir como un papel al entrar… debe de ser un formulario al crearlo, al editarlo, etc."*** · ***"se debe de poder crear una guía, todos los usuarios pueden abrirla, editarla etc, y cuando se complete marcarla como despachada y ya listo."***
>
> 🩸 **EL DIAGNÓSTICO: el módulo recibió ~10 cambios en 15 días y cada uno dejó su puerta.** Para corregir un renglón había DOS caminos en la misma pantalla («Corregir» por línea y «Editar»); el N° del transportista se pedía arriba **y** por línea; una guía despachada no se podía abrir desde ningún lado; y **tres textos distintos** decían tres cosas incompatibles sobre qué se podía tocar. Las 15 decisiones de abajo las aprobó Daniel punto por punto.
>
> ### 1 · UNA SOLA FORMA DE EDITAR
>
> Se retiró el **«Corregir» por renglón** de `ListaEnvios`. Abría una cajita con cliente, dirección, empresa, bultos y facturas — **exactamente los mismos campos** que el formulario de «Editar», con su propio botón de guardar, su propia validación y su propio idioma. Queda el formulario: el MISMO `GuiaForm` al crear, al editar y al corregir una guía firmada.
> - ⚠️ **Las cajas del N° del transportista de `ListaEnvios` SE QUEDAN** y no son una tercera forma de editar: son parte de **DESPACHAR**. Se llenan con el papel del chofer en la mano y se confirman con las firmas, en el mismo acto. Por eso solo aparecen en una guía pendiente y solo para quien puede despachar.
> - El endpoint por columna (`PATCH /api/guias/[id]/item`) **no se retiró**: pasó a ser el único camino para escribir en una guía FIRMADA (punto 4).
>
> ### 2, 3 y 9 · EL FLUJO, Y QUE A UNA DESPACHADA SE ENTRA
>
> Crear → cualquiera de los tres (admin · secretaria · bodega) la abre y la edita → cuando está completa, se marca despachada. **Nadie gana permisos**: `EDICION_ROLES` es el mismo conjunto de siempre y **vendedor sigue mirando sin tocar**.
> - 🩸 **A una guía DESPACHADA no se llegaba desde la pantalla**: `/guias/[id]` de una `Completada` **solo se abría escribiendo la URL a mano**, y ahí adentro vive el N° del transportista. O sea que el chip ámbar marcaba **143 guías que nadie podía destildar desde la interfaz**. Ahora la fila de una despachada ofrece «Editar» como cualquier otra.
> - ⚠️ **«Despachar» NO aparece en una guía que ya salió.** Una guía se despacha una sola vez, y ese candado cambió de nombre pero no de fuerza (`guias-sin-rechazo.test.tsx`).
>
> ### 4, 5 y 6 · 🔴 LA GUÍA DESPACHADA: **TRES COSAS**, Y LOS BULTOS NO
>
> Daniel: *"Se puede corregir **N° del transportista · cliente · facturas**"* · *"los **bultos** de una despachada **NO se tocan** — es lo que el transportista firmó"* · *"la **firma** queda la vieja. No se vuelve a firmar"*.
>
> Se abre el MISMO formulario, con esas tres cosas como campos y **todo lo demás como TEXTO** — la fecha, el modo, el transportista, quién despachó, las observaciones, la dirección, la empresa y los bultos. Un campo que parece editable y no deja escribir es peor que no mostrarlo.
> - 🔑 **La regla vive en UN módulo, `src/lib/guias/campos-editables.ts`, y la LEEN los tres lugares que la aplican**: el formulario (qué dibuja), el endpoint (qué acepta) y el candado. Con tres copias, el día que una cambiara la pantalla ofrecería un campo que el servidor rechaza — o peor, al revés.
> - 🔴 **EL CANDADO DEL PUT NO SE TOCÓ.** Una guía `Completada` lo sigue rechazando entero. Las tres correcciones van por **escrituras POR COLUMNA**: `PATCH …/numero-transp` para el N° y `PATCH …/item` para cliente y facturas — el molde que ya existía **por exactamente esta razón**: `items` en el PUT es un reemplazo completo (borra e inserta con **ids nuevos**) y con eso se pierden el cliente atado y el N° anotado tarde. Corregir una factura no puede costar eso.
> - **El endpoint filtra POR CAMPO, no por estado.** Un cuerpo con `bultos` sobre una guía firmada se rechaza con 400 **y no escribe nada**; un cuerpo MIXTO (`{facturas, bultos}`) se rechaza **entero** — media escritura sería peor que ninguna.
> - **No se agregan ni se quitan envíos** de una guía que ya viajó: sería inventar (o borrar) mercancía.
> - ⚠️ **Y NO AUTOGUARDA.** El autoguardado de 1,5 s vive para que bodega no pierda renglones en el celular; sobre un papel ya firmado sería una escritura que nadie pidió. Se tapa por los dos lados: el formulario no dispara el temporizador y el hook ignora los guardados silenciosos en ese modo.
> - **Las escrituras que no cambian nada no se hacen**: abrir una guía firmada, mirarla y guardar no manda un solo pedido — el botón ni se enciende.
>
> ### 7 · 🔴 EL N° DEL TRANSPORTISTA, **POR LÍNEA Y AL LADO DE LOS BULTOS**
>
> El campo de CABECERA salió del formulario. El transportista arma VARIAS guías suyas por cada guía nuestra (*"nos hacen varias guias el transportista por guia"*, 10-ago-2026): preguntarlo una sola vez arriba era pedir el dato equivocado. Ahora se pide **renglón por renglón**, pegado a los bultos, en móvil y en escritorio — y sale así en el acordeón, el papel, el PDF y el Excel.
> - 🩸 **Y ACÁ ESTABA LA TRAMPA: la columna `guia_transporte.numero_guia_transp` NO se retira.** La leen el buscador de la lista, el Excel, el chip ámbar y el encabezado del papel, y **las guías viejas heredan de ella**. Si el formulario dejara de mandarla, el PUT escribiría `null` y **le borraría el número a toda guía que alguien editara**. Se sigue escribiendo, **DERIVADA** de los renglones con la MISMA función que usa el despacho (`numeroCabeceraAlDespachar`): gana la línea si alguna trae número, y si ninguna trae **se conserva el que ya estaba**.
> - 🩸 **Y ESO ABRÍA UN SEGUNDO AGUJERO, que costó un arreglo aparte: el formulario NACÍA SUCIO.** Desde el 18-ago el N° se puede anotar tarde, y eso escribe UNA columna de UNA línea **sin tocar la cabecera** — o sea que hay guías con la cabecera vacía y `725` en un renglón. Con el N° derivado, la referencia (`""`, lo guardado) y lo actual (`"725"`, lo derivado) diferían **apenas se abría la guía**: la pantalla decía *"Sin guardar"* sin que nadie tocara una tecla, y en una guía firmada eso además **encendía el botón de guardar**. Es exactamente lo que `cambios-form.ts` vino a matar: *cargar la guía no puede producir una diferencia contra sí misma*. La instantánea de referencia usa ahora la misma derivación (`instantaneaDeLoGuardado`).
> - **El Excel pasó a UNA FILA POR ENVÍO.** Antes GT-229 salía en una fila con `725, 724, 726` amontonados en una celda, los clientes resumidos como *"America Clasic y 3 mas"* y las cuatro facturas pegadas con comas. Este reporte sirve justo para **reclamarle al transportista**, y para eso hay que poder cruzar **su** número con **esa** factura y **ese** cliente. Columnas: `N° Guía · Fecha · Transportista · Envío · Cliente · Destino · Empresa · Facturas · Bultos · N° Guía Transp. · Estado`; la columna «Envío» dice `"2 de 4"`. **Las columnas viejas están todas** y el total de bultos no se movió (se sigue sumando `total_bultos` por guía: una guía sin renglones conserva el suyo).
> - ⚠️ **Y el listado tuvo que traer tres columnas más** (`direccion`, `empresa`, `orden`): el Excel se arma con lo que trae `/api/guias`, y sin ellas las columnas «Destino» y «Empresa» salían vacías — **«Empresa» ya salía vacía antes**, y nadie lo había notado porque el resumen por guía las juntaba en una celda.
>
> ### 8 · Nuestro N° (GT-230) sigue siendo general, por guía. No se tocó.
>
> ### 10 y 11 · IMPRIMIR IMPRIME, Y COMPARTIR MANDA EL PDF
>
> 🩸 Había **un** botón y no hacía ninguna de las dos cosas: abría una PESTAÑA con la vista previa y adentro había que buscar «Imprimir» o «Compartir». Ahora son dos botones, y cada uno hace lo suyo **de un toque**, en la fila de la lista y en la pantalla de la guía.
> - 🔑 **El documento es el MISMO para las dos y es el de siempre** (`construirPdfGuia`): el papel impreso y el PDF que se manda por WhatsApp son el mismo archivo, salvo la orden de imprimirse que `autoPrint()` le agrega al que va a la impresora. **No hay dos papeles.**
> - 🩸 **Y hay dos caminos porque hay dos mundos, no por gusto** (`src/lib/imprimir-pdf.ts`): en **escritorio** el PDF se carga en un `<iframe>` escondido y el propio documento pide imprimirse — el diálogo aparece encima de la guía, sin cambiar de pantalla; en **iPhone y iPad** Safari **no ejecuta esa orden dentro de un iframe**, así que se abre el visor del sistema, que trae su propio botón de AirPrint. Es un toque igual, y es el único camino que de verdad llega a la impresora. El iPad moderno se anuncia como "Macintosh": se lo distingue por `maxTouchPoints`.
> - ⚠️ **El PDF se arma SIN un solo `await` en el medio.** Safari en iOS solo deja abrir la hoja de compartir (y una pestaña) DENTRO del gesto del toque. Por eso el módulo del papel **se pide al ABRIR el acordeón**, no al tocar el botón: una descarga de red en el medio hace que el navegador deje de contarlo como gesto y lo bloquee **con un `catch` silencioso**, sin decir por qué.
>
> ### 12 · GUARDAR UNA GUÍA NUEVA TE DEJA **EN LA GUÍA**
>
> 🩸 Se terminaba de cargar la guía, se apretaba «Guardar Guía» y la pantalla saltaba a `/guias` — justo cuando lo siguiente que hace la secretaria es **imprimirla para dársela al chofer**. Había que buscarla en la lista, abrir el acordeón y recién ahí imprimir. Ahora aterriza en `/guias/<id>`, con «Imprimir» y «Compartir» a la vista.
> - ⚠️ Si el servidor no devolviera el id (no debería: el POST responde la guía insertada), se vuelve al listado como siempre. Quedarse quieto sin decir nada sería peor.
>
> ### 13 · LO QUE FALTÓ AL DESPACHAR, **MARCADO**
>
> Medido contra producción: de las **207 guías despachadas**, **143 sin N° de transportista · 68 sin placa · 65 sin «Recibido por» · 190 de 207 (92%) con al menos uno**. Se cerraron así porque durante meses nada bloqueaba: el bloqueo de placa/receptor/cédula se puso el 10-ago-2026 y desde entonces son **0 de 15** — es una deuda del pasado, no un agujero abierto.
> - En la lista, un chip **«Salió incompleta»**; adentro, la frase con nombre: *"Salió sin la placa y la cédula"*.
> - 🔴 **MARCA, NO ABRE.** Placa, quién recibió y cédula **NO** están entre las tres cosas que se pueden corregir, y el candado del PUT las rechaza igual. Hay un candado que lo prueba al revés: ninguno de los tres puede aparecer en `CAMPOS_DESPACHADA`. **Completarlas es otra decisión y no se tomó** — ver *Abiertos*.
> - ⚠️ Solo se marca lo que **YA SALIÓ**: en una pendiente todavía se está llenando el dato, y acusarla sería ruido en la única pantalla donde bodega mira el trabajo del día. Y **a una entrega directa no se le pide placa**: es nuestro propio camión.
> - ⚠️ Para esto el listado tuvo que traer `cedula` (un TEXT de 13 caracteres; las firmas base64 siguen fuera). Sin ella marcaría a TODAS las guías.
>
> ### 14 · 🔴 LOS TRES TEXTOS QUE SE CONTRADECÍAN, FUERA LOS TRES
>
> Sobre la MISMA guía despachada, tres frases decían tres cosas distintas:
>
> | Dónde | Qué decía |
> |---|---|
> | `/guias/[id]` | *"Esta guía ya se despachó: no se puede editar. Lo único que se puede cambiar es el **N° del transportista** de cada envío."* |
> | El renglón (`ListaEnvios`) | *"Es lo único que se puede cambiar de una guía ya despachada."* |
> | El acordeón (`GuiasList`) | *"Solo se puede cambiar **el cliente**"* |
>
> Y desde el punto 4 las tres son además **FALSAS**. **Lo que las reemplaza no es un cuarto texto: es que se VEA** — el formulario dibuja como campo solo lo que se puede tocar. El candado hace el barrido **sobre el código SIN comentarios** y además prohíbe que la promesa vuelva disfrazada (*"lo único que se puede…"*, *"solo se puede cambiar…"*), porque en este repo un barrido de texto ya se cumplió **cuatro veces** con el comentario que explicaba el cambio.
>
> ### 15 · 🔴 EL PARPADEO AL TOCAR «EDITAR»
>
> 🩸 **Tres causas, y hacían falta las tres:**
> 1. La pantalla nacía en modo LECTURA (`useState(false)`) y un `useEffect` leía `?editar=1` **después del primer dibujo** → se pintaba la guía entera (datos, envíos, bloque de despacho) y un instante después se reemplazaba por el formulario. **Ahora se lee en el inicializador perezoso** (`abrirEnEdicion`, módulo puro y por eso probable sin navegador). En el servidor no hay `window`, y da igual: hasta que `authChecked` sea true la página devuelve `null`, así que el HTML del servidor y el primer dibujo del navegador son los dos vacíos — no hay hidratación que pueda diferir.
> 2. `enEdicion` exigía **que la guía ya estuviera cargada** (`&& !!g`) → mientras viajaba, la pantalla caía en lectura y dibujaba SU esqueleto. Ahora el modo lo decide quien apretó el botón, y lo que se muestra mientras carga es **el esqueleto del formulario**.
> 3. `<EdicionGuia>` **volvía a pedir la misma guía**. Eran **6 llamadas** para abrir «Editar», con la guía viajando **dos veces**. Ahora se le pasa ya cargada (`guia={g}`) y el hook no la vuelve a pedir (`yaSembrada`).
>
> 🩸 **Y al cerrar, la URL seguía diciendo `?editar=1`**: recargar, compartir el enlace o darle "atrás" reabría el formulario que la persona acababa de cerrar. `urlDeLaGuia` la limpia con `replace` (con `push`, el "atrás" reabriría el formulario) y **conserva los demás parámetros**.
>
> ### 🔴 LO QUE **NO** SE TOCÓ
>
> El **candado del PUT** sobre una guía despachada · `PATCH …/cliente` sigue sin mirar el estado · **placa, receptor, cédula y las DOS firmas siguen bloqueando el despacho** y el N° del transportista **no** · **la lista NO despacha** (ni por swipe ni desplegando nada) y «Despachar» sigue teniendo **una sola puerta** · **entrega directa** no lleva placa ni transportista y el `"0"` pelado se trata como vacío · el **papel impreso conserva su formato y su pie legal** · **nadie gana permisos**.
>
> ### Verificación
>
> **PDF y papel, generados de verdad y leídos con `pdftotext`** (`npx tsx scripts/_verif-guias-papel-pdf.ts`, **33 ✅ / 0 🔴**): con **varios N° distintos** el encabezado **no anuncia ninguno** y cada número sale en la fila de su envío; con **uno solo** el encabezado sí lo anuncia; la **herencia** funciona; el `"0"` pelado no se imprime; `__other__` no aparece nunca; el pie legal está completo y textual. `construirPdfGuias([g])` es **byte por byte** el mismo documento que `construirPdfGuia(g)` salvo `/CreationDate` y `/ID` (19.957 bytes los dos) y **sin hoja en blanco al principio**; con 3 guías, 3 páginas exactas.
>
> **Excel, escrito a disco y leído con DOS parsers** (`npx tsx scripts/_verif-guias-excel.ts`, **44 ✅ / 0 🔴**): `xlsx-js-style` y **openpyxl 3.1.5** dan `A1:K14`, 14×11, y la comparación **celda por celda da 154 celdas, 0 distintas**. Los dos confirman: 4 envíos = **4 filas** con su cliente/factura/N° cada una; **ninguna celda amontona dos N° distintos**; «Envío» dice `1 de 4 … 4 de 4`; bultos **numéricos**; totales `4 guías · 7 envíos · 36 bultos`; la guía **sin renglones sigue apareciendo**; el `"0"` pelado sale `«—»`.
> - Los dos verificadores traen **controles de mutación en memoria** (5 de 5 y 6 de 6 cazadas) y un **guard anti-vacuo** que revienta si el lector no ve una guía — un verificador que no puede fallar no verifica nada.
>
> ### Medición
>
> **Los 3 anchos + el iPad acostado, en el navegador contra el build de producción y CONTRA `origin/main`** (`BASE=… ETAPA=antes|despues node scripts/_medir-guias-formulario-unico-anchos.mjs`, solo lectura), en **seis pantallas**: la lista con una **pendiente REAL** abierta (GT-230) · la lista con una **despachada REAL** (GT-227) · la guía pendiente en lectura · la misma con el formulario abierto · **la despachada con el formulario abierto** (la pantalla nueva) · `/guias/nueva`.
>
> | | main | después |
> |---|---|---|
> | arrastre de página (24 casos) | **0** | **0** |
> | textos < 12 px (24 casos) | **0** | **0** |
> | tocables < 44 px | 0 · 1 · 9 según pantalla | **idénticos**, salvo la despachada-editar (ver abajo) |
> | recortados, lista (390·834·1024·1440) | 0 · 15 · 19 · 4 | **2** · 15 · 19 · 4 |
> | recortados, pendiente editando | 3 · 3 · 4 · 3 | 3 · 3 · **5** · 3 |
> | recortados, resto | 3 · 3 · 3 · 3 · 0 · 0 · 1 · 0 | **idénticos** |
>
> - 🔴 **LAS DOS DIFERENCIAS, DICHAS DE FRENTE:**
>   - **La despachada con el formulario abierto pasa de 0 a 12 tocables bajo 44 px** a 834/1024/1440 (a 390 sigue en **0**). Son los campos densos de `pointer:fine` que `GuiaForm` usa a propósito en escritorio (`CTRL_BASE`) — **los mismos que main ya mide en `/guias/nueva` y en la guía pendiente editando (9)**. En main ese caso daba 0 porque **la pantalla no existía**: una guía despachada no se podía abrir. Es el formulario, no un defecto nuevo.
>   - **La lista a 390 pasa de 0 a 2 recortados**, y son los dos resúmenes `«Cliente · Destino»` de la fila colapsada (`City Mall Paso Canoa y 3 más · Paso Canoas`). 🩸 **Es un texto que main NUNCA pudo mostrar**: `destinosSummary` lee `guia_items.direccion`, y el listado **no seleccionaba esa columna** — o sea que el destino estaba escrito en el código y salía **siempre vacío**. Ahora viaja (lo necesita el Excel por envío) y el `truncate` que lo corta **ya estaba escrito para eso**.
>   - **+1 recortado a 1024 editando una pendiente** (4 → 5): el `<select>` de empresa y los campos de cliente del formulario, con puntos suspensivos. Los tres son `truncate`, no dato inalcanzable.
> - **Crece hacia abajo, que es lo único que una pantalla puede regalar**: la despachada a 390 pasa de 1.294 px (lectura) a 3.152 px con el formulario abierto.
> - 🔴 **NO SE TOCÓ NINGUNA GUÍA REAL.** El navegador **aborta todo pedido que no sea GET**; nunca se apretó «Despachar» ni «Guardar». Las únicas escrituras bloqueadas son los POST de Sentry, **idénticos en main**.
>
> **EL PARPADEO, y las llamadas** (`BASE=… ETAPA=antes|despues [MODO=clic] [FINO=1] node scripts/_medir-guias-parpadeo-editar.mjs`, capturas a 0 / 100 / 300 / 1000 ms **y un muestreo cada 40 ms** — cuatro instantes sueltos pueden caer justo en el hueco):
>
> | | main | después |
> |---|---|---|
> | por la URL (`?editar=1`, recarga) | vacío → esqueleto 372 ms → formulario **947 ms** | vacío → esqueleto 367 ms → formulario **595 ms** |
> | por el CLIC de la fila (el camino real) | la fila no tenía «Editar» | lista → esqueleto **232 ms** → formulario **541 ms** |
> | cuadros en modo LECTURA | ninguno | **ninguno** |
> | llamadas para abrir «Editar» | **6** | **5** (4 entrando por el clic) |
> | veces que viaja la guía | **2** | **1** |
> | la URL al CERRAR la edición | sigue diciendo `?editar=1` | **`/guias/<id>` limpia** |
>
> - 🩸 **Y EL DEFECTO QUE LA MEDICIÓN CAZÓ, que ningún test de jsdom podía ver:** con solo el inicializador perezoso, **llegar por «Editar» DESDE LA LISTA aterrizaba en LECTURA y no abría nunca** — corregir un nombre costaba **3 toques en vez de 2**, y corregir una factura de una despachada era **imposible**. Recargando esa MISMA URL sí abría, que es lo que lo hacía invisible. La causa: `router.push` de Next actualiza `window.location` y renderiza la ruta nueva **sin garantizar el orden**, así que el inicializador leía la dirección VIEJA. En jsdom la URL ya está puesta antes de montar, así que el candado pasaba en verde. Se tapó con un `useLayoutEffect` —**antes del pintado**, no un `useEffect`— y **el script ahora muere con `exit≠0` si `?editar=1` no abre el formulario**: ese defecto no se puede volver a colar en silencio.
>
> **TOQUES POR TAREA** (`BASE=… node scripts/_medir-guias-toques-por-tarea.mjs`, tocando de verdad, no estimando):
>
> | Tarea | main | después |
> |---|---|---|
> | crear una guía | 1 | **1** |
> | corregir un nombre (pendiente) | 3 | **2** |
> | despachar | 2 | **2** |
> | **imprimir** | **3** (2 hasta la pestaña + otro «Imprimir» adentro) | **2, y sale el papel** — 0 pestañas nuevas, 1 PDF armado, 1 iframe |
> | **compartir** | **3** (no está en la fila: vive dentro de esa vista previa) | **2** desde la fila |
> | **corregir una factura (despachada)** | ⛔ **imposible desde la pantalla** | **2** |
>
> **Y el peso, que no podía subir**: `/guias` **196 kB** y `/guias/[id]` **203 kB** de carga inicial — main mide **196** y **204**. 🩸 La primera versión los dejaba en **344 y 351 kB**: importar `papel-de-la-guia` de arriba arrastraba **jsPDF (~148 kB)** a las dos pantallas que bodega abre desde el celular todo el día. El generador se pide con `await import(…)` y **se precarga al abrir el acordeón / al entrar a la guía**, para que el toque no espere red — en iOS, un `await` de red en el medio hace que el navegador deje de contarlo como gesto y **no abra la hoja de compartir, en silencio**. La pregunta barata («¿esta guía trae renglones?») se mudó a `lib/guias/tiene-renglones.ts` justamente para que hacerla no cueste el PDF.
>
> ### Candados
>
> Casi todos de **CONDUCTA** — montan la pantalla real y tocan los botones. Un barrido de texto sobre el `.tsx` **no puede ver** lo único que importa acá (que los bultos de una guía firmada no se dejen escribir, que lo que se guarda salga por columna, que el papel salga de un toque), y en este repo ya se cumplió **cuatro veces** con el comentario que explicaba el cambio.
>
> | Archivo | Qué prueba |
> |---|---|
> | `components/guias-anotar-numero-tarde.test.tsx` (21) | 🔴 **el corazón**: una guía firmada abre los TRES campos y **NO** los bultos, la dirección, la empresa ni la cabecera; no se firma de nuevo; no se agregan envíos; lo que se corrige sale por `PATCH …/numero-transp` y `PATCH …/item` con su `itemId`; **NUNCA un PUT ni `items`**; solo se escribe el renglón que cambió; mirar y guardar no escribe; esperar no autoguarda; el error del servidor se ve en pantalla |
> | `components/guias-papel-y-marcas.test.tsx` (11) | «Imprimir» imprime y **no abre una pestaña**; «Compartir» es OTRO botón y no imprime; la guía sin renglones no se imprime; el chip «Salió incompleta» y la frase con nombre; una pendiente **no** se marca; **marca, no abre**; y guardar una guía nueva **aterriza en la guía** |
> | `components/guias-lista-unica-envios.test.tsx` (9) | el «Corregir» por renglón **ya no existe**; el camino que queda abre los 7 envíos editables; la lista de solo lectura no convive con el formulario; abrir y no tocar nada **no escribe** |
> | `components/guias-editar-en-la-misma-pantalla.test.tsx` (21) | una despachada ofrece «Editar» y el formulario abre, pero **no** se le agregan envíos ni se le tocan los bultos ni se vuelve a despachar |
> | `components/guias-sin-rechazo.test.tsx` (11) | `Completada` → Editar + Imprimir + Compartir, **nunca Despachar** |
> | `lib/guias-campos-editables.test.ts` (22) | la regla sola: antes de salir todo, después las tres; nada del despacho se cuela; las escrituras que no cambian nada no se hacen |
> | `lib/guias-abrir-en-edicion.test.ts` (10) | solo `?editar=1` abre; un query roto no tumba la pantalla; la URL se limpia al cerrar y conserva los demás parámetros |
> | `lib/guias-faltantes-despacho.test.ts` (12) | qué se marca y **a quién no**; el `"0"` pelado no es placa; y —al revés— que ninguno de los tres marcados esté en `CAMPOS_DESPACHADA` |
> | `api/guias-corregir-item-route.test.ts` | sobre una `Completada` y una `Rechazada`: facturas y cliente **SÍ**, bultos/dirección/empresa **400 sin escribir**, y un cuerpo MIXTO se rechaza **entero** |
> | `lib/guias-chip-nombre-y-candado.test.ts` (10) | los tres textos se fueron **y no vuelven disfrazados** — el barrido va sobre el código **sin comentarios** |
> | `excel-exports-operacion.test.ts` · `iphone-targets-guias.test.ts` · `lib/guias-numero-por-linea-y-papel.test.ts` | el Excel por envío, leído celda por celda; y que la tabla densa siga detrás de `lg:` y su ancho contenido por el `ScrollableTable` |
>
> ### ⚠️ Abiertos, para que los decida Daniel (no se construyeron)
>
> - 🔴 **Las 68 sin placa y las 65 sin «Recibido por» quedan MARCADAS, no completables.** Daniel escribió *"marcadas para completarlas"*, y marcar es lo que se construyó: **abrirlas contradiría el punto 4**, que nombra exactamente tres campos (N° del transportista · cliente · facturas) y no incluye placa ni receptor, y el punto 5 sobre lo que el transportista firmó. Si además quiere poder ESCRIBIRLAS en una guía cerrada, es una decisión nueva: son 133 documentos ya firmados y hay que decidir si se anota "lo que faltó" o se corrige "lo que dice el papel".
> - **`/guias/[id]/imprimir` sigue existiendo** con su vista previa y sus botones. Ya no se llega desde ninguna parte (los dos botones hacen la tarea de una), pero la ruta no se borró: un enlace guardado seguiría abriendo lo que abría. Retirarla es una poda aparte.
> - **El «Corregir» retirado dejaba de rotar los ids**, y el formulario de una guía PENDIENTE sí los rota (usa el PUT). No se pierde nada —el formulario reenvía `cliente_codigo` y el N° de cada línea, y el borrador del despacho guarda los N° tecleados por posición— pero si algún día una guía pendiente llegara a tener otro dato atado por `guia_items.id`, esto habría que revisarlo.


---

## 🔴 Guías — LA DESPACHADA SE VE COMO AL CREAR, Y LO BLOQUEADO SE VE BLOQUEADO (25-ago-2026)

> Daniel probó el #610 en el iPhone y mandó dos capturas con tres pedidos, más uno que salió del mismo repaso. Textual: ***"Editar guía despachada, debe de verse igual que al crear una guía para mantener consistencia y uso fácil"*** · ***"que se vea desbloqueado solo las editables así el usuario no adivina"*** · ***"lo de poner transporte frecuente no le gusta, quita espacio, que sea solo al escribir primeras 2 o 3 letras que aparezca las opciones"*** · ***"Sobre dirección. Muévelo"***.
>
> 🔴 **TODO ESTE PR ES DE PRESENTACIÓN. LO QUE SE PUEDE ESCRIBIR NO CAMBIÓ NI UN CAMPO.** Siguen siendo los tres de siempre (**N° del transportista · cliente · facturas**), siguen saliendo **por columna** (`PATCH …/item` y `PATCH …/numero-transp`), **el candado del PUT sigue intacto**, los **bultos siguen cerrados** y el servidor sigue rechazando **entero** un cuerpo con un campo no permitido. `campos-editables.ts` no se tocó, y sus candados (`lib/guias-campos-editables.test.ts`, `api/guias-corregir-item-route.test.ts`) tampoco.
>
> ### 1 y 2 · 🩸 LOS CINCO ASTERISCOS DE UNA GUÍA FIRMADA
>
> Sobre **GT-229**, ya despachada, la pantalla decía `CLIENTE *` · `DIRECCIÓN *` · `EMPRESA *` · `FACTURA(S) *` · `BULTOS *` — **los cinco con el asterisco rojo de obligatorio, como si los cinco se pudieran tocar**, cuando solo tres se corrigen. Y los tres cerrados salían como **texto suelto**, con otra tipografía y sin la caja del campo: la guía firmada no se parecía a la que se acababa de crear. Había que TOCAR para descubrir cuál era cuál.
>
> ```
> ANTES (GT-229)                          AHORA
> FECHA          2026-08-24               FECHA 🔒        ┌────────────────┐
> CÓMO SALIÓ     Transportista externo                    │ 2026-08-24     │  ← apagado
> TRANSPORTISTA  Edwin                    MODO DE ENTREGA 🔒
> DESPACHADO POR Julio                    …
>
> CLIENTE *      [Outlet Duty Free N3]    CLIENTE         [Outlet Duty Free N3]  ← blanco
> DIRECCIÓN *    Paso Canoas              DIRECCIÓN 🔒    │ Paso Canoas    │  ← apagado
> EMPRESA *      Fashion Shoes            EMPRESA 🔒      │ Fashion Shoes  │  ← apagado
> FACTURA(S) *   [2520]                   FACTURA(S)      [2520]                 ← blanco
> BULTOS *       128                      BULTOS 🔒       │ 128            │  ← apagado
> ```
>
> - **La cabecera pasó a la MISMA grilla del alta** (`grid-cols-1 sm:grid-cols-2`, mismos rótulos, mismo orden) con las cajas apagadas. Antes era otra grilla con otro aspecto, y esa era la mitad de la queja.
> - **En una guía firmada no queda UN SOLO asterisco** —ni en los tres que sí se tocan: ahí no se valida el alta, así que pedir algo "obligatorio" a quien no puede escribir era la otra mitad de la confusión— y **el asterisco NO desapareció del sistema**: al crear sigue exactamente igual. Hay candado en las dos direcciones.
> - **Lo bloqueado se muestra, no se esconde**: misma caja, mismo alto, mismo rótulo, con **fondo apagado, subrayado punteado, texto gris y un candado al lado del rótulo**. Se lee de un vistazo qué se puede cambiar.
> - 🩸 **Y NO ES UN `<input disabled>`**: es un elemento que **no es un campo**. Un input apagado sigue siendo un input —se enfoca con el tabulador, algunos navegadores dejan pegar— y acá el punto es que no haya ningún camino para escribir lo que el servidor va a rechazar. Hay candado que lee el `tagName`.
> - **Quien no ve la pantalla también se entera**: el candado es un dibujo (`aria-hidden`) y al lado va un `sr-only` con *"bloqueado, no se puede cambiar"*. Medido: **17 veces** en GT-229.
> - **Las observaciones se dibujan SIEMPRE**, bloqueadas, aunque estén vacías (dicen "—"). Antes desaparecían: es justo lo que hacía que la guía firmada tuviera otra forma.
> - ⚠️ **ESTO REVIERTE UN CRITERIO PROPIO, y se dice de frente.** El 25-ago se había elegido texto suelto con el argumento de que *"un campo gris que no deja escribir invita a pelearse con él"*. Daniel midió lo contrario en el iPhone. El argumento no era falso: lo que faltaba era que el campo apagado **DIJERA** que está apagado, y eso es el candado.
>
> ### 3 · 🩸 «LOS QUE MÁS USA ESTE TRANSPORTISTA» SE COMÍA MEDIA PANTALLA
>
> Era un bloque **FIJO** con 3 tarjetas (`Álvaro ábrego · Aníbal Arauz · Walter Arauz`) siempre desplegado arriba de «Recibido por», en la única pantalla donde bodega despacha — todos los días, también cuando el chofer era uno nuevo y ninguna de las tres servía. **Ahora es un AUTOCOMPLETADO**: aparece al escribir **2 letras** en «Recibido por» y se esconde solo.
>
> 🔑 **NO SE PERDIÓ NADA DE LO QUE HACÍA, y son las dos cosas que valían:**
> - **Tocar una opción llena LOS TRES campos de una vez** (recibido por · cédula · placa) y los tres quedan editables. Medido en el navegador, en los 4 anchos.
> - 🔴 **EL ORDEN SIGUE SIENDO POR FRECUENCIA, NO POR FECHA.** `juegosQueCoinciden` **FILTRA y conserva el orden que recibe** — reordenar acá (por parecido, por fecha, alfabético) desharía lo medido el 14-ago sobre las 185 guías despachadas: **en los 6 transportistas el orden por frecuencia difiere del orden por fecha**, y en Boston el juego de **10 veces** no es el de la guía más reciente. Medido en pantalla con los juegos REALES de Edwin: `ar` → **`Anibal arauz · 4 veces`** y después **`Walter Arauz · 3 veces`**.
> - **La identidad de un juego sigue siendo cédula + placa, no el nombre** (`juegosMasFrecuentes` no se tocó): acá solo se BUSCA por el nombre, que es lo que se teclea en ese campo.
>
> **Cómo pega:** por el principio del nombre entero (`joc` → `Jocsan murillo`) **o de cualquiera de sus palabras** (`mur` → `Jocsan murillo`, porque el mismo chofer se busca por el apellido). **No pega por el medio** (`osa` no trae a `Jocsan`): con dos letras eso abriría media lista, que es lo que se vino a sacar.
> - ⚠️ **DOS LETRAS ES EL PISO** (`MIN_LETRAS_JUEGO`), y no es un número al azar: con una sola letra la lista de un transportista con muchos juegos se abre casi entera y vuelve a tapar la pantalla. **Con 0 y con 1 letra no se ofrece NADA**, y tampoco se abre al ENFOCAR el campo — solo al escribir.
> - 🔑 **El desplegable es el de la casa** (`DesplegableFlotante`: portal a `<body>` + `fixed`), no un `absolute` colgado del campo. Este formulario vive dentro de contenedores con `overflow`, y ahí un panel absoluto lo recorta el primer ancestro que lo tenga — **subir el z-index NO lo arregla** (30-jul-2026). Cierra con click afuera y con Escape.
> - **Se fue la línea** *"Tócalo y se llenan los tres campos. Puedes cambiarlos después."* — **y NO tenía candado que la exigiera en pantalla**: se buscó en `poda-textos-ayuda`, `marketing-reclamos-toques` y en todo `src/__tests__` antes de tocarla, y no aparece en ninguno. Lo que sí quedó fijado es lo contrario: hay candado que exige que ni ella ni el rótulo del bloque fijo vuelvan.
>
> ### 4 · El aviso que salía DOS VECES
>
> En **GT-230**, *«Falta: el transportista»* aparecía **dos veces en la misma pantalla**: una pegada al encabezado (la barra pegajosa) y otra junto a «Guardar Cambios». Daniel: *"Dejá una sola, la de abajo, que es donde está el botón"*.
> - ⚠️ **ESTO TAMBIÉN REVIERTE UN CRITERIO PROPIO** (23-ago: *"apagar el botón en un lado y explicarlo solo en el otro es la mitad del arreglo"*). Con las dos barras a la vista al mismo tiempo, ese argumento se vuelve el defecto contrario.
> - **El botón de la barra pegajosa NO quedó mudo**: sigue apagado y conserva el mismo texto en su `title`.
> - 🔴 **El invariante del candado es que NINGÚN aviso se repita**, no que haya uno solo en pantalla: el *«Falta: placa, recibido por y cédula»* del bloque de DESPACHO es **otro** aviso, de otro botón, y **no se tocó**.
>
> ### 5 · «Agregar destino» salió del TÍTULO de la sección
>
> Daniel lo abrió en el iPhone y no entendió qué era: un **"＋" pelado pegado al título «Detalle de Envío»** se lee como si fuera a renombrar la sección. Textual: ***"Sobre dirección. Muévelo"***.
> - Ahora vive **debajo de la lista de envíos** —donde se acaba de escribir la dirección— y **DICE qué hace**: `＋ Agregar destino a la lista`. `AddNewInline` ganó un prop OPCIONAL (`textoBoton`); **sin él sale exactamente como siempre**, que es el "＋" a secas de «Despachado por», donde el campo de al lado ya lo explica.
> - ⚠️ **NO vuelve al `<th>` de la tabla** (en móvil ese `<th>` no existe — la razón por la que salió de ahí en su momento) y **sigue siendo UNA sola instancia** para todo el formulario. Alimenta el MISMO `<datalist id="direcciones-list">`; medido en el navegador que la ciudad tecleada aparece en las sugerencias.
> - **En una guía firmada no se ofrece**: la dirección está bloqueada.
>
> ### 🔴 LO QUE **NO** SE TOCÓ
>
> El candado del PUT sobre una guía despachada · `PATCH …/cliente` y `PATCH …/numero-transp` siguen sin mirar el estado · **los bultos de una despachada siguen cerrados** y un cuerpo mixto se rechaza entero · no se agregan ni se quitan envíos de una guía firmada · **no autoguarda** · placa, receptor, cédula y las dos firmas siguen bloqueando el despacho y el N° del transportista **no** · la lista NO despacha · entrega directa sin placa ni transportista · el papel impreso · **nadie gana permisos**.
>
> ### Medición
>
> **Los 4 anchos, en el navegador contra el build de producción, con datos de producción y CONTRA `origin/main` corriendo EL MISMO ARCHIVO** (`BASE=… ETAPA=antes|despues node scripts/_medir-guias-consistencia-anchos.mjs`, solo lectura), en tres pantallas: la **pendiente REAL GT-230** con el formulario abierto · la **despachada REAL GT-229** (la de la captura) · `/guias/nueva`.
>
> | ALTO de la pantalla | 390 | 834 | 1024 | 1440 |
> |---|---:|---:|---:|---:|
> | pendiente editando · main | 2.649 | 2.376 | 1.669 | 1.557 |
> | pendiente editando · **después** | **2.406** | **2.216** | **1.574** | **1.462** |
> | | **−243 (−9,2%)** | −160 | −95 | −95 |
> | despachada editando · main | 2.695 | 2.375 | 1.194 | 1.122 |
> | despachada editando · **después** | **2.949** | **2.452** | **1.277** | **1.214** |
> | | **+254** | +77 | +83 | +92 |
> | `/guias/nueva` · main | 1.542 | 1.342 | 1.194 | 994 |
> | `/guias/nueva` · **después** | 1.530 | 1.348 | 1.194 | 1.000 |
>
> - 🔴 **LA PENDIENTE SE ACORTÓ, que es el punto del encargo**: sacar el bloque fijo de frecuentes le quitó **243 px en el iPhone**. `/guias/nueva` no se movió (±6 px: el "＋" que se mudó de la fila del título a una fila propia).
> - 🔴 **Y LA DESPACHADA CRECIÓ +254 px a 390, DICHO DE FRENTE.** Es el precio de lo que Daniel pidió: la cabecera pasó de 2 columnas compactas a la grilla de una sola columna del alta (4 rótulos + 4 cajas en vez de 4 pares apretados) y las observaciones se dibujan siempre. **Crece hacia ABAJO, que es lo único que una pantalla puede regalar** — arrastre 0 en los cuatro anchos.
> - **0 px de arrastre de página · 0 textos <12 px · 0 asteriscos en la despachada · 14 cajas apagadas** (4 de cabecera + 3×3 de los tres envíos + observaciones) en los 4 anchos. Los **tocables <44 px son IDÉNTICOS a main** (0 · 9 · 9 · 9) y son los campos densos de `pointer:fine` que `GuiaForm` usa a propósito en escritorio. Los **recortados también son idénticos a main** (los `-mx-2` de `SignatureCanvas` y los `truncate` del `<select>` de empresa y del cliente a 1024).
> - **EL AUTOCOMPLETADO, TOCADO DE VERDAD en los 4 anchos**: sin escribir nada → **0 opciones**; escribiendo `ar` → **2 opciones, `Anibal arauz · 4 veces` primero y `Walter Arauz · 3 veces` después**; al tocar la primera los tres campos quedan en `Anibal arauz` / `3-746-1142` / `DG3779` y **la lista se cierra**.
> - 🔴 **NO SE TOCÓ NINGUNA GUÍA REAL.** El navegador **aborta todo pedido que no sea GET**; las únicas escrituras bloqueadas son **2 POST de Sentry**, idénticos en main. Nunca se apretó «Despachar» ni «Guardar Cambios».
> - 🩸 **DOS GOTCHAS DE MEDICIÓN QUE DABAN VERDE (O ROJO) SIN HABER MIRADO NADA.** (a) El asterisco vive en **DOS sitios** —el `<label>` de la tarjeta (que manda bajo `lg`) y el `<th>` de la tabla (que manda desde `lg`)—: contar solo los `label` devolvía **0 asteriscos en escritorio** aunque la tabla los tuviera todos. (b) `innerText` **NO devuelve el texto de un `sr-only`** (está clipeado), así que preguntarle por el candado daba siempre 0 — un rojo del medidor sobre algo que sí estaba puesto; va por `textContent`.
>
> ### Candados
>
> De **CONDUCTA**: **`src/__tests__/components/guias-consistencia-despachada.test.tsx` (18) MONTA la página real** —qué rótulo lleva asterisco y qué caja se puede escribir no lo puede ver un barrido, y en este repo ya se cumplió CUATRO veces con el comentario que explicaba el cambio— y cuenta además **lo que sale por `fetch`**. Más `lib/guias-juegos-autocompletado.test.ts` (19, la regla sola con los juegos REALES de Boston) y `components/guias-direccion-y-juegos.test.tsx`, que **CAMBIÓ DE DIRECCIÓN**: exigía el bloque FIJO —o sea, fijaba lo que Daniel pidió sacar— y hoy exige que nada aparezca antes de las dos letras, que el orden siga siendo por frecuencia y que tocar una opción llene los tres campos.
> - `lib/guias-juegos-despacho.test.ts` también cambió de dirección en un caso: exigía `{externo && juegos.length > 0 && onUsarJuego && (` (el bloque fijo) y hoy exige lo que siempre quiso decir — que en entrega directa no se ofrezca ningún juego.
> - 🩸 **Y un candado de la casa habría dejado de vigilar en silencio:** `iphone-targets-guias.test.ts` buscaba los botones de `AddNewInline` con `className="…"` entre comillas dobles. El "＋" pasó a `className={\`…\`}` al ganar su rótulo, así que el barrido habría bajado de 3 botones a 2 **sin ponerse rojo** — dejando sin vigilar justo el botón que se acababa de tocar. Ahora mira las dos formas.
> - **Verificado por mutación, 28 de 28 cazadas y 0 sobrevivientes** (`bash scripts/_mutar-candados-guias-consistencia.sh`): los bultos / la dirección / la empresa de una guía firmada vuelven a ser campos escribibles · la caja apagada vuelve a ser un input · vuelve el asterisco en la firmada · el asterisco desaparece también al crear · el candado de la fila desaparece · el candado se pone siempre · la cabecera pierde su candado · el candado deja de decirse para quien no ve la pantalla · las observaciones vuelven a esconderse vacías · el autocompletado se abre con 0 letras · y con 1 · el filtro pega por el medio · el filtro no ofrece nunca nada · tocar una opción ya no llena los tres campos · la lista queda abierta al elegir · la opción baja de 44 px · el desplegable no se abre jamás · el filtro reordena y pierde la frecuencia · el filtro se ordena alfabéticamente · **vuelve el «Falta: …» repetido** · el de abajo desaparece · el botón pierde su `title` · «Agregar destino» desaparece · vuelve a pegarse al TÍTULO · el "＋" vuelve a quedarse sin rótulo · el "＋" con rótulo baja de 44 px.
> - 🩸 **El script trae una mutación de CONTROL que a propósito no matchea**: si no sale ⛔, el denunciador está roto y todos los ✅ valen lo mismo que un barrido con el comentario adentro. **Restaura por COPIA** (hay archivos NUEVOS y `git checkout` aborta el comando entero sin restaurar nada), **denuncia el patrón muerto**, **no usa perl** (así que no hay delimitador `|` que se des-escape y se coma el archivo) y **falla si vitest corrió 0 archivos** — de ahí que la lista vaya como ARRAY (`"${TESTS[@]}"`) y no como un string: en **zsh** una variable sin comillas NO se parte por espacios (`${=TESTS}` sería el equivalente), le llegaría a vitest como UN argumento, correría 0 archivos y todo saldría verde sin haber probado nada.
> - 🩸 **DOS mutaciones fallaron en la primera corrida y las dos eran del SCRIPT, no del producto**: los backticks del nombre de una mutación, **dentro de comillas dobles, los ejecuta el shell** (`absolute: command not found`); y cambiar solo la etiqueta de apertura de `<span>` a `<input>` deja un `</span>` huérfano, el módulo no compila y la mutación prueba que un archivo roto rompe, no el candado.
> - ⚠️ **Una mutación NO se puede hacer desde acá, y se dice:** *"el desplegable vuelve a ser un `absolute`"*. El barrido de `desplegables-flotan.test.ts` exime a todo archivo que MENCIONE `DesplegableFlotante`, así que la mutación fiel tiene que borrar el import **y** el uso — dos ediciones no contiguas, y el aplicador hace UNA literal por corrida a propósito.


---

## 🔴 Guías — BORRAR NO OBLIGA A ABRIR LA GUÍA: el «···» está en la FILA (27-ago-2026)

> Daniel, textual: ***"y darle acceso a secretaria de poder eliminar guias"***.
>
> 🩸 **EL PERMISO YA LO TENÍA, Y ESTÁ MEDIDO.** `DELETE /api/guias/[id]` exige `["admin","secretaria"]` desde siempre y `DELETE_ROLES` de `GuiasList` dice lo mismo; `andrea` y `Angela` son secretaria. **Lo que faltaba era ENCONTRAR el botón**: «Eliminar guía» era el ÚNICO ítem del «···» de la guía **EXPANDIDA**, al lado de «Compartir» — o sea que había que abrir la guía primero.
>
> ### 🔴 SE MOVIÓ, NO SE DUPLICÓ — y «Eliminar» NO salió como botón suelto
>
> El «···» sube a la fila y el de adentro **se retiró en el mismo cambio**: era su único ítem, y dejarlo en los dos lados sería otra vez *«cada cambio deja su puerta»*, que es lo que este módulo viene podando desde el 25-ago. **No se pierde ninguna puerta**: al abrir la guía la fila no desaparece, así que el menú sigue a la vista en la misma pantalla (hay candado que lo prueba con la guía abierta).
> - 🔴 **NO se sacó «Eliminar» a la fila como botón suelto.** La fila ya tiene Editar · Despachar · Imprimir · Compartir, y en un celular un botón de borrar al lado de «Imprimir» es un toque equivocado esperando pasar sobre un documento **firmado**. Queda detrás del menú y detrás de la ventana que exige escribir **ELIMINAR**.
> - **Sigue siendo SOFT DELETE** (`deleted = true`) y la confirmación no se aflojó: el botón rojo nace apagado hasta que la palabra esté escrita.
> - ⚠️ **Solo se dibuja para quien puede borrar** (`canDelete` = admin · secretaria, y **nunca** en `readOnly`): a bodega y a vendedor no les aparece ni el «···». Y **no aparece en modo selección**, que tiene su propia barra de acciones y donde borrar no es una acción de lote.
> - **El rótulo lleva el N° de la guía** (`Más opciones de la guía GT-231`): hay un «···» por fila y *"Más opciones"* a secas no diría de cuál.
> - 🩸 **El «···» va FUERA del `<button>` de la fila.** Un botón dentro de otro es HTML inválido y, peor, el toque abriría el acordeón además del menú — el atajo se convertiría en un toque MÁS. La fila pasó de `w-full` a `flex-1 min-w-0` dentro de un `flex items-stretch`.
>
> ### Toques, contados TOCANDO en el navegador (no estimados)
>
> | | main | esta rama |
> |---|---:|---:|
> | hasta la ventana de confirmación (secretaria) | **3** (abrir la guía · «···» · «Eliminar guía») | **2** |
> | «···» visibles en la fila cerrada | 0 | **1 por fila (15 de 15)** |
>
> ### 🔴 LO QUE **NO** SE TOCÓ
>
> **La lista sigue sin despachar** (ni por swipe ni desplegando nada) y «Editar»/«Despachar» siguen siendo `router.push` — el candado de conducta que toca los dos y verifica que **no salió ni un `fetch`** sigue verde · una `Completada`/`Rechazada` **no muestra «Despachar»** (sí «Editar», desde el 25-ago) · el **candado del PUT** sobre una guía despachada y las **DOS excepciones** que no miran el estado (`PATCH …/cliente` y `PATCH …/numero-transp`) · **nadie gana permisos**: `DELETE_ROLES` es el conjunto de siempre.
>
> ### Medición
>
> **Los 3 anchos + el iPad acostado, en el navegador contra el build de producción, con datos de producción y CONTRA `origin/main` corriendo EL MISMO ARCHIVO** (`BASE=… ETAPA=antes|despues node scripts/_medir-guias-eliminar-fila.mjs`, solo lectura), en **dos roles** (secretaria y bodega) y con la lista **CERRADA**:
>
> | | main | esta rama |
> |---|---|---|
> | arrastre de página (16 casos) | **0** | **0** |
> | textos <12 px | **0** | **0** |
> | tocables <44 px · secretaria | 0 · 1 · 1 · 1 | **idéntico** (el `<input>` del buscador, 39 px, PRE-EXISTENTE) |
> | tocables <44 px · bodega | 0 · 1 · 1 · 1 | **idéntico** |
> | alto de la página | 2.142 · 2.102 · 1.337 · 1.337 | **idéntico** — el «···» no empuja nada hacia abajo |
> | recortados · **bodega** | 2 · 0 · 11 · 0 | **idéntico** |
> | recortados · secretaria | 2 · 0 · 11 · 0 | **4 · 0 · 12 · 2** |
>
> - 🔴 **LA ÚNICA DIFERENCIA, DICHA DE FRENTE: +2 recortes a 390, +1 a 1024 y +2 a 1440, y solo para quien VE el menú.** Son los 44 px que el «···» le quita a la fila, y **los recortados son todos `truncate`** — el resumen `«Cliente · Destino»` de la tarjeta (`Outlet Duty Free N3, S.A. y 1 más`, de 32 a 80 px de puntos suspensivos) y la columna de clientes del escritorio (`flex-[2_1_0] min-w-0 truncate`, 3 px a 1440). **Puntos suspensivos ES el mecanismo, no dato inalcanzable**, y la prueba de que el costo es exactamente el menú es que **bodega —que no lo ve— mide IDÉNTICO a main en los cuatro anchos**.
> - **El «···» mide 44×44 px en los cuatro anchos.**
> - 🔴 **NO SE TOCÓ NINGUNA GUÍA REAL.** El navegador **aborta cualquier pedido que no sea GET** (escrituras bloqueadas: 0), y el script nunca escribe la palabra ELIMINAR ni aprieta el botón rojo.
> - 🩸 **La cookie hay que MINTEARLA** (`scripts/_cookie-medicion-rol.ts <rol>`): el middleware valida el `sessionToken` contra `user_sessions`, así que una cookie firmada a mano muere ahí y lo que se mediría sería la pantalla de LOGIN — verde sin haber mirado nada. Por eso el script **falla si no encuentra ninguna fila**, si la fila cerrada no trae su «···», si el rótulo no dice de qué guía es, si el menú no ofrece «Eliminar guía», si borrar no cuesta 2 toques, si la confirmación no aparece con su campo y su botón apagado, o si a bodega se le dibuja un menú.
> - 🩸 **El acordeón recuerda la fila abierta en `sessionStorage`**: hay que limpiar `guias:expanded` antes de navegar o lo que se mide no es la lista cerrada.
>
> ### Candados
>
> **`src/__tests__/components/guias-eliminar-en-la-fila.test.tsx` (14) MONTA LA PÁGINA REAL de `/guias`**, toca el «···» de una fila **cerrada** y cuenta lo que sale por `fetch`. Un barrido de texto no puede ver lo único que importa —que el menú esté en la fila y no adentro— y en este repo ya se cumplió **cuatro veces** con el comentario que explicaba el cambio.
> - 🩸 **EL MENÚ NO PINTA SUS ÍTEMS HASTA QUE SE ABRE** (`{open && …}` en `ui/OverflowMenu`) y salen por un **PORTAL**: hay que abrirlo y buscarlos en el documento, no en el container.
> - **Verificado por mutación, 13 de 13 cazadas y 0 sobrevivientes** (`bash scripts/_mutar-candados-guias-eliminar-fila.sh`): el «···» se va de la fila · vuelve a quedar **ANIDADO** dentro del botón de la fila · se le dibuja a CUALQUIER rol · `DELETE_ROLES` se abre a bodega · **la SECRETARIA pierde el permiso** · el menú deja de mirar `readOnly` · se queda puesto en modo selección · el ítem apunta siempre a la PRIMERA guía · el rótulo deja de decir de qué guía es · **el menú BORRA DE UNA, sin la ventana** · la ventana acepta confirmar sin escribir la palabra · «Compartir» se cae de la guía abierta · la fila abierta pierde «Editar».
> - 🩸 **UNA sobrevivió en la primera corrida y era un candado FLOJO: `closest()` ARRANCA EN EL PROPIO ELEMENTO**, así que `trigger.closest("button") === trigger` es cierto **con el menú anidado y sin él**. Hay que preguntarle a los PADRES (`trigger.parentElement?.closest("button")`).
> - 🩸 **Y la mutación del anidado tuvo que MOVER el `</button>`, no borrarlo**: borrándolo el JSX queda desbalanceado, el módulo no compila y lo que se probaría es que un archivo roto rompe.
> - 🩸 **El script restaura por COPIA, no con `git checkout`** (hay archivos NUEVOS y git aborta el comando entero sin restaurar nada), **denuncia el patrón muerto** en vez de cantarlo como "SOBREVIVIÓ", **no usa `perl`** (el `||` del código real se des-escapa dentro del patrón y se come el archivo) y trae **una mutación de CONTROL que a propósito no matchea**: si no sale ⛔, el denunciador está roto y todos los ✅ valen lo mismo que un barrido con el comentario adentro.


---

## 🔴 Guías — EL CLIENTE SE ELIGE UNA VEZ Y SE MARCAN SUS FACTURAS (4-sep-2026)

> Daniel aprobó el mockup con un **«va»**, y fijó la salida antes de empezar: ***"te aviso si quiero revertir todo después de probarlo en producción con mi secretaria estas semanas"***. Esto lo prueban Angela y Andrea, y tiene que poder apagarse SIN drama.
>
> ### El problema, medido
>
> En **Guías › Nueva guía**, cada envío pedía a mano Cliente · Dirección · Empresa · Factura(s) · Bultos. Un cliente que compró en 3 empresas eran 3 envíos con el cliente y la dirección escritos 3 veces. Medido contra producción (3-sep-2026): **Angela 57 guías y Andrea 41 en 2 meses** · **68 de 563 renglones llevan 2+ facturas (hasta 5)** · **el 92% de las facturas que se escriben en una guía YA EXISTÍAN en `switch_facturas` al momento de crearla, y el 58% eran del MISMO día** · las **285 facturas de los últimos 30 días cruzan el puente por código al 100%**.
>
> **Ahora:** se elige el **cliente UNA vez** (con `ClientePicker`, el único selector del sistema) y aparecen **sus facturas de las 6 empresas juntas**, agrupadas **Hoy · Esta semana · Antes** (20 más recientes + «Ver más»; cada una con número, empresa, monto y hora/fecha). Marcar una factura llena el renglón de SU empresa; 4 facturas de 3 empresas = **3 envíos**, con las facturas separadas por coma (el formato de hoy: `"2535, 2536"`) y los **bultos POR EMPRESA**. Al guardar salen los mismos `guia_items` de siempre.
>
> ### 🔴 REVERSIBLE EN UN SOLO LUGAR — y nada de esto cambia lo que se GUARDA
>
> - Todo lo nuevo cuelga de **`GUIAS_ATAJOS_NUEVOS`** (`src/lib/guias/atajos-facturas.ts`, con la cita y la fecha en la cabecera). En `false`, el formulario queda **EXACTAMENTE** como antes: mismos campos, mismo orden, mismos textos, sin panel ni botones nuevos. El candado de conducta cubre **los dos estados** (encendido y CONTROL apagado).
> - 🔴 **El payload, `guia_items`, la guía impresa y el Excel son idénticos** con la constante encendida o apagada: marcar facturas solo LLENA los mismos renglones que hoy se escriben a mano. Hay candado que exige que la misma guía armada por los dos caminos produzca el mismo payload (`instantaneaRenglones`, que es exactamente lo que el PUT escribe). Por eso apagar el interruptor no deja datos raros atrás, ni hay nada que migrar de vuelta.
>
> ### De dónde salen las facturas
>
> - **Nuestra base primero, sin límite de días**: `GET /api/guias/facturas-cliente?codigo=D-XXX`, el MISMO puente por CÓDIGO de `ultimas-facturas` — `switch_clientes.(empresa_key, cliente_switch_id)` → `switch_facturas`, con OR de TUPLAS (el mismo `cliente_switch_id` puede ser otro cliente en otra empresa). 🔴 **Jamás por nombre** (el invariante de `clientes_master`), 🔴 **solo las 6 del grupo por INCLUSIÓN** (`.in(empresa_key, B2B_EMPRESA_KEYS)`: un código que también exista en Boston no trae las facturas de Boston), y solo `tipo_comprobante = 'Factura'` — la constante `TIPO_FACTURA` va amarrada con `satisfies` al vocabulario de `tipos-comprobante.ts`.
> - **A Switch en vivo, SOLO lo de hoy**: el sync programado va 6:50/10:00/14:00/18:00 Panamá, así que una factura de las 11:00 no estaba hasta las 14:00. `POST /api/guias/facturas-hoy` corre `syncEmpresaFacturas` con ventana de UN día para las 6, EN SERIE, **fail-open** (una empresa caída no frena a las demás ni a la pantalla), con el lock de `switch_sync_log`, el cooldown de 10 min de sync-now y `logoutAllSwitchSessions()` en el `finally`. La pantalla dice **«hasta las HH:MM»** (el sync exitoso más VIEJO entre las 6 — lo único que se puede prometer) y tiene **«Buscar otra vez»**.
> - ⚠️ ~~**El disparo automático NO va en la lista de `/guias`, y es a propósito.**~~ **Superado el 4-sep-2026** — Daniel, al probarlo: *«¿por qué no se puede hacer al apretar guías? Prefiero eso.»* El candado `guias-eliminar-en-la-fila` no se borró: **cambió de dirección** hacia lo que siempre quiso decir — **la lista solo LEE, nunca escribe una guía** — y hoy permite exactamente UNA salida además de las lecturas: el refresco de facturas de hoy, que no toca una sola guía. Ver la sección del 4-sep abajo. El disparo de `/guias/nueva` se queda para quien entra directo por URL; el acelerador de 10 min evita el doble disparo.
> - ⚠️ **La sesión única de Switch es por USUARIO**: este disparo puede chocar con un cron de la misma empresa. Es el MISMO trade-off que Daniel ya aceptó para «Actualizar ahora» (sync-now, jul-2026): el que pierda falla limpio y la reconciliación lo recupera. Se acota con la ventana de un día, el cooldown y el logout del `finally`.
>
> ### 🔴 Las reglas duras, y dónde viven
>
> - **Elegir cliente NO es obligatorio y sigue sin serlo**: todo esto es atajo, jamás candado. Escribir cliente, empresa y facturas a mano funciona EXACTAMENTE como hoy (los renglones de abajo no cambiaron), y hay mutación que vuelve el cliente obligatorio y muere en rojo.
> - **Marcar una factura SÍ rellena cliente y empresa** — es una ELECCIÓN del usuario (tocó la casilla), no una sugerencia que ata sola. Elegir el cliente en el panel **no escribe ningún renglón**: marcar es la elección.
> - 🔴 **«Ya salió en otra guía» es AVISO, nunca bloqueo** (chip ámbar «Ya salió en GT-204»; la casilla se marca igual). El pareo es **exacto y normalizado POR (EMPRESA, NÚMERO)**: los secuenciales de Switch se repiten entre empresas — "2535" existe en Vistana Y en Fashion Wear, y heredar el aviso entre empresas acusaría facturas sanas. Y el sistema puede afirmar «ya salió», pero **NO lo contrario**: hay facturas sin guía que son mostrador o retiro (Multi Fashion Holding tiene 135 así). El índice lee renglones VIVOS de guías VIVAS (⚠️ `guia_items.deleted` es independiente del de la cabecera) con `leerTodoPaginado` — `db-max-rows` corta en 1000 en silencio.
> - **Los botones que se conservan**: «No está en la lista» (escribe el número a mano, como hoy, con el cliente ya puesto) y «Traslado sin factura» (el `"0000"` de siempre: 30 renglones desde julio).
> - **Solo al CREAR**: en edición de una guía —y en una Completada— el panel no aparece. El candado del PUT y las reglas de `campos-editables.ts` no se tocaron.
> - Lo que la persona ya escribió **se conserva**: marcar AGREGA el número al final del campo; desmarcar quita SOLO ese número, y una fila con bultos o dirección escritos a mano no se borra nunca.
>
> ### Candados
>
> `src/__tests__/api/guias-facturas-del-cliente.test.ts` (11, **llama al handler real con la base doblada, y el doble APLICA los filtros capturados** — cambiar el puente cambia el resultado), `src/__tests__/components/guia-form-marcar-facturas.test.tsx` (11, **monta GuiaForm de verdad y toca las casillas**, con el interruptor controlable por test y una sección CONTROL con la constante APAGADA) y `src/__tests__/lib/guias-atajos-facturas.test.ts` (19, el módulo puro con fechas fijas — nunca `new Date()` — y la igualdad de payload de los dos caminos).
> - **Verificado por mutación, 12 de 12 cazadas y 0 sobrevivientes** (`bash scripts/_mutar-candados-guias-facturas.sh`): el puente une por NOMBRE · Boston entra al puente · se ofrecen todos los comprobantes · el OR deja de ser de tuplas · el server esconde la factura que ya salió · el «ya salió» pierde la empresa · la casilla de una que ya salió deja de marcar · las facturas se agrupan sin mirar la empresa · el separador deja de ser el de hoy · elegir cliente se vuelve obligatorio · el panel ignora el interruptor · el panel aparece también al editar. Con la mutación de CONTROL que a propósito no matchea (⛔) y restauración por COPIA, como los demás scripts del módulo.
> - 🩸 **Una salió PATRÓN MUERTO en la primera corrida y era del SCRIPT, no del producto**: el `.in("empresa_key", [...B2B_EMPRESA_KEYS])` aparece DOS veces en la ruta (el puente y la frescura) y el aplicador exige el conteo exacto — se declaró `veces=2` y la mutación pasó a atacar los dos.


---

## 🔴 Guías — LA DIRECCIÓN ES EL DESTINO, y los destinos de cada cliente son BOTONES (4-sep-2026)

> Mismo encargo y mismo interruptor que «el cliente se elige una vez» (arriba): Daniel aprobó el mockup con un **«va»** y fijó la salida — *«te aviso si quiero revertir todo después de probarlo en producción con mi secretaria estas semanas»*. Angela y Andrea lo prueban; `GUIAS_ATAJOS_NUEVOS` en `false` y la pantalla vuelve a ser la de hoy.
>
> ### El problema, medido contra producción (3/4-sep-2026, 529 renglones vivos)
>
> La dirección de un renglón es el **destino del envío**, no la dirección del cliente: `clientes_master` **no tiene esa columna** (solo `provincia`, y 51 de 150 la tienen). Se escribe a mano cada vez, y el mismo lugar entra de varias formas: **«Paso Canoas»×208 · «Pasocanoas»×1 · «Paso Canoa»×1** · «Penonome / PENONOME / Penonomé» · «Wesland / Westaland / WESTLAND - TIENDA 6». De **48 clientes** con guías y dirección, **40 usan siempre el mismo destino** (agrupando variantes); solo 8 usan más de uno.
>
> **Ahora:** debajo del campo Dirección aparecen **botones con los destinos que ese cliente ya recibió**. Se toca uno y se llena. **Sigue siendo texto libre**: los botones son atajo, jamás candado.
>
> ### 🔴 Los 9 definidos por Daniel son la FUENTE DE VERDAD (su tabla, textual)
>
> | Código | Cliente | Destino |
> |---|---|---|
> | D-81 | Jerusalem Duty Free | Paso Canoas |
> | D-156 | Wolf Mall Center Int | Changuinola |
> | D-117 | Outlet Duty Free N2 | Guabito |
> | D-87 | La Frontera Duty Free | Guabito |
> | D-25 | City Mall Paso Canoa | Paso Canoas |
> | D-35 | City Shoes | Calle 19 Central |
> | D-144 | Star Shoes, S.A. | Albrook |
> | D-26 | City Moda Chorrera | Entrega en SportCorner |
> | D-142 | Sporting Shoes N 4 | Westland · Albrook · Los Andes · Santiago · Penonomé · Metromall · Megamall · Outlet Vía España |
>
> Viven en **`src/lib/guias/destinos-clientes.ts`** y **ganan sobre el histórico a propósito**: medido, el histórico de **D-87 dice más veces «Changinola» (7) que «Guabito» (4)**, el de D-117 está partido mitad y mitad, y el de D-26 es un catálogo de «X (ENTREGA EN SPORTCORNER)» — exactamente el desorden que la tabla vino a cerrar. **D-142** además ofrece un renglón de **tienda opcional** con los números ya usados (verificado en el histórico: Westland 5·6·14 y «Mas Flow» · Albrook 7·8·9 · Los Andes 3·4 · Metromall 10) más **«+ otra»**; tocar «6» sobre «Westland» compone **`Westland · tienda 6`**.
>
> - 🔴 **El separador se decidió mirando dónde se imprime la dirección ANTES de elegirlo**, y vive en UN solo lugar (`componerDestino`): en el papel (`PrintDocument`), el PDF (`pdf-guia.ts`) y el Excel (`excel-guias.ts`) la dirección sale en su **propia celda/columna**, así que ningún separador choca con nada; el único « · » vecino es el del resumen del acordeón («Cliente · Destino»), donde sigue leyéndose de corrido. Se guarda el del ejemplo del mockup aprobado. Con una tienda que no es número no se antepone «tienda»: `Westland · Mas Flow`.
>
> ### Los demás clientes: su historia, agrupada por regla EXACTA
>
> Los botones salen de `guia_items` — **solo renglones vivos de guías vivas** (los dos `deleted` son independientes: filtrar solo la cabecera deja pasar renglones borrados) y **solo por `cliente_codigo`**, nunca por nombre a mano (la razón medida de `direccion-sugerida.ts`). Variantes agrupadas por `claveDestino`: minúsculas, sin acentos, sin espacios ni puntuación, **una «s» final ignorada** (la regla de plural que junta las tres grafías reales 208/1/1 — completa y total, no un umbral) — y 🔴 **los DÍGITOS se comparan tal cual sobre el texto crudo, aparte de las letras** (la lección de `nombre-normalizado.ts`): «Outlet Duty Free N2» y «N3» jamás se juntan, «tienda 5» no es «tienda 6». **Nada de distancia de edición**: «Wesland» (typo) NO se junta con «Westland». Se ofrece la **grafía más usada** (desempata la más reciente; nunca la normalizada — la lección de los juegos de despacho), por frecuencia, **máximo 6**. Cliente sin historia: **cero botones**, campo vacío como hoy. Viajan en `/api/guias/frecuencias` (campo `destinos`), sin consulta nueva.
>
> ### 🔴 El botón se toca, NUNCA se aplica solo — ~~y el pre-marcado NO se construyó~~
>
> El encargo contemplaba dejar **pre-marcado** el destino de un cliente definido con UNO solo («es una definición de Daniel, no un parecido»), con la instrucción explícita de no hacerlo si chocaba con el postmortem. **Choca**, y por eso no se hizo: la decisión del 14-ago-2026 sobre este MISMO campo decía que la dirección **«NO se escribe sola en el campo»**. El costo era UN toque para 8 clientes; quedó anotado, no construido.
>
> ⚠️ **Superado ese MISMO día (4-sep-2026, al probarlo Daniel):** *«sí quiero que se llene sola, ¿ese no era el propósito de todo esto? ¿Cómo que no pre-llenaste la dirección?»* — y sobre la regla del 14-ago, que él mismo había tomado: *«quita esa regla. Que se autollene como lo discutimos antes.»* Hoy el destino ÚNICO se llena solo al elegir el cliente (`destinoParaAutollenar`). Ver la sección de abajo; los botones para clientes con VARIOS destinos siguen exactamente como dice esta sección.
>
> ### 🔴 Reversible en un solo lugar, y nada cambia lo que se GUARDA
>
> - Todo cuelga del **MISMO `GUIAS_ATAJOS_NUEVOS`** del panel de facturas (`atajos-facturas.ts`) — **no se creó un segundo interruptor**. En `false`: la ruta deja de mandar `destinos`, el formulario no dibuja ni un botón y la pantalla es EXACTAMENTE la de hoy (candado CONTROL en los dos estados).
> - Tocar un botón escribe por el **MISMO camino que teclear** (`onUpdateItem("direccion", …)`): el payload, `guia_items`, el papel y el Excel son idénticos por los dos caminos — candado con `instantaneaRenglones`. Apagar el interruptor no deja datos raros atrás.
> - **Una guía Completada no muestra nada de esto** (la dirección no está entre los 3 campos corregibles: `campoDireccion` sale por `soloCorregible` antes de dibujar). Y **no se tocó ni una fila de `guia_items`**: cero migraciones, el histórico es lo que el transportista firmó.
> - La integración con el panel de facturas es **automática**: marcar una factura escribe `cliente_codigo` en el renglón, y los botones de destino de ESE renglón son los de ese cliente. Cero acople entre los dos componentes.
>
> ### Medición y candados
>
> **Diagnóstico read-only contra producción, con el motor REAL** (`DOTENV_CONFIG_PATH=.env.local npx tsx -r dotenv/config scripts/_diag-guias-destinos-cliente.ts`): 563 renglones leídos · 48 clientes con historia · 40 con un solo destino agrupado · los 9 definidos imprimen su tabla al lado de su histórico (D-87 y D-26 son la prueba de por qué la definición gana).
>
> **Candados:** `src/__tests__/lib/guias-destinos-cliente.test.ts` (28 — los 9 exactos, frecuencia, el trío de Paso Canoas = 1, N2 ≠ N3, lo borrado no cuenta por los DOS `deleted`, sin historia cero botones, la tienda y su separador, la igualdad de payload) · `src/__tests__/components/guia-form-destinos.test.tsx` (10, **monta GuiaForm de verdad y toca los botones**, con el interruptor controlable y las secciones CONTROL: el botón nunca se aplica solo, se escribe encima, la Completada no muestra nada, apagado = la pantalla de hoy) · un caso nuevo en `guias-frecuencias-ruta.test.ts` (la ruta que calcula los destinos y los tira se pone roja).
> - **Verificado por mutación, 13 de 13 cazadas y 0 sobrevivientes** (`bash scripts/_mutar-candados-guias-destinos.sh`): los dígitos se caen de la clave (N2 y N3 se juntan) · un renglón borrado vuelve a contar · el de la guía borrada también · el histórico pisa la tabla de Daniel · el tope de 6 se cae · se ofrece la grafía menos usada · el orden deja de ser por frecuencia · el separador cambia · las tiendas aparecen sin destino elegido · **el botón se aplica solo** · el campo deja de ser editable · los botones ignoran el interruptor · la ruta tira los destinos. Con la mutación de CONTROL que a propósito no matchea (⛔) y restauración por COPIA, como los demás scripts del módulo.

---

## 🔴 Guías — LOS AJUSTES DE DANIEL AL PROBARLO, y el resumen mensual al canal privado (4-sep-2026)

> Daniel probó «el cliente se elige una vez» y «los destinos como botones» el mismo día que salieron, y pidió cuatro correcciones. Tres cambian decisiones ANTERIORES — y en los tres casos quien las cambia es quien las había tomado.
>
> ### 1 · La búsqueda en Switch se dispara al TOCAR Guías
>
> Daniel, textual: *«¿por qué no se puede hacer al apretar guías? Prefiero eso.»* El disparo del refresco de facturas de hoy vivía solo en `/guias/nueva` porque el candado `guias-eliminar-en-la-fila` («abrir la lista es 100% lectura») se ponía rojo.
>
> 🔑 **El candado NO se borró: cambió de dirección hacia lo que siempre quiso decir** — la invariante es **«la lista solo LEE, nunca escribe una guía»**, no «la lista nunca habla con Switch». Hoy exige (a) que la ÚNICA salida que no es lectura al abrir `/guias` sea EXACTAMENTE el refresco (`/api/guias/facturas-hoy`, que dispara una lectura corta de Switch y no toca una sola guía) — **cualquier otra que alguien cuele mañana lo pone en rojo** —, (b) que ninguna escritura (PUT/PATCH/DELETE) salga a ningún lado, y (c) que a `/api/guias/**` no llegue nada que no sea lectura, salvo el refresco.
> - **No dispara** para quien no puede crear guías (vendedor), ni en modo solo lectura (`fg_guias_readonly`), ni con `GUIAS_ATAJOS_NUEVOS` apagado — cada uno con su caso en el candado.
> - **`/guias/nueva` conserva su disparo** para quien entra directo por URL; el acelerador de 10 min (sessionStorage) + el cooldown del server evitan el doble disparo. Fail-open y `logoutAllSwitchSessions()` en el `finally` del route, intactos.
> - 🩸 **Lección de VOCABULARIO, mía:** Daniel leyó «abrir la lista no manda ningún pedido de escritura» y entendió *pedido de mercancía* (*«guía no es para mandar pedidos»*). En texto que Daniel pueda leer, HTTP nunca se dice «pedido» ni «request»: se dice **leer / escribir**.
>
> ### 2 · 🔴 EL DESTINO SE AUTOLLENA — Daniel quitó su propia regla del 14-ago
>
> Primero: *«sí quiero que se llene sola, ¿ese no era el propósito de todo esto? ¿Cómo que no pre-llenaste la dirección?»*. Y al mostrarle la decisión del 14-ago-2026 («la dirección no se escribe sola»): *«"la dirección no se escribe sola" me refería a que el usuario no lo haga para no escribirlo mal como lo vimos, quita esa regla. Que se autollene como lo discutimos antes.»*
>
> La regla del 14-ago la escribió él **para que la persona no tecleara el destino** (y no naciera otro «Pasocanoas» / «Wesland» / «PENONOME») — no para prohibir que el sistema lo llene. La regla nueva, en `destinoParaAutollenar` (`destinos-clientes.ts`):
> - **Con UN solo destino — definido en su tabla O único en la historia agrupada — el campo Dirección se llena solo al ELEGIR el cliente.** Medido: **40 de 48** clientes con guías usan siempre el mismo destino (el ejemplo que preguntó Daniel: Bouti, S.A. D-14 → «David», 4 guías, siempre igual). Aplica en el selector de cada renglón Y al marcar la primera factura del cliente en el panel (las dos formas de elegirlo).
> - **Con VARIOS destinos no se llena nada**: salen los botones y elige la persona (Sporting Shoes y los pocos así).
> - **Lo escrito no se pisa** (el campo con algo adentro queda como está), **se borra y se escribe encima** como cualquier texto, y **el RENDER de una fila ya cargada no escribe nada** — el autollenado vive en el acto de elegir, no en dibujar un borrador.
> - Al desmarcar la última factura, una fila cuyo único contenido es la dirección AUTOLLENADA (idéntica, sin editar) **se retira**: no era trabajo de nadie. Editada una letra, se conserva.
> - 🔴 **Lo que SIGUE prohibido es el pareo POR PARECIDO**: `Outlet Duty Free N2` ≠ `N3`, «Wesland» (typo) ≠ «Westland». La historia entra ya agrupada por `claveDestino` (regla exacta), jamás por distancia de edición.
>
> ### 3 · 🔴 LA FAMILIA CITY MODA: cada «tienda» es OTRO CLIENTE — el campo tienda NO va
>
> Daniel preguntó *«¿qué es la X en entrega SportCorner?»* y después *«¿hay varios city moda no?»* — y tiene razón: son **ONCE clientes distintos, cada uno con su código** (D-26 Chorrera · D-27 Calidonia · D-28 Albrook 2 · D-29 Central · D-30 Chorrera · D-31 Del Este · D-32 Los Andes · D-33 Santa Ana · D-34 Westland · D-42 Del Norte · D-78 Ismora). Medido el 4-sep: las 8 direcciones del histórico de D-26 son `ALBROOK 2 (ENTREGA EN SPORTCORNER)` · `CALIDONIA (…)` · `CENTRAL (…)` · `LOS ANDES (…)` · `WESTLAND (…)` · `Z15 (…)` · `SPORTCORNER` · `5 DE MAYO`, 1× cada una — o sea **envíos cargados al cliente EQUIVOCADO**: iban a esos otros códigos y quien hizo la guía eligió D-26. **No es un dato que preservar: es el error que este cambio viene a evitar**, y la definición lo ignora.
> - Destino definido de la familia: **«Sport Corner Calidonia»** (la grafía mayoritaria de sus propias guías) para D-27, D-28, D-29, D-31, D-32, D-34 y D-42 — cada uno con UN destino, así que **autollenan**.
> - **D-26 City Moda Chorrera** queda con su único destino propio: **«5 de Mayo»**.
> - **D-30, D-33 y D-78 no tienen guías todavía** y por eso no tienen destino definido.
> - La idea de darle a D-26 un campo «tienda» como Sporting Shoes **se descartó**: las «tiendas» de City Moda tienen código propio; un campo tienda habría perpetuado cargarle a D-26 los envíos de los demás.
>
> ### 4 · La Frontera Duty Free = GUABITO, con candado propio
>
> Daniel, textual: *«en Frontera Duty Free es Guabito, hazme caso.»* Ya estaba así en la tabla; se verificó que la definición gana sobre el histórico real (que dice Changinola 7 / Guabito 4) y quedó **candado dedicado** con la cita (`guias-destinos-cliente.test.ts`) + mutación (`D-87 → Changuinola` muere en rojo).
>
> ### 5 · 🔒 El resumen mensual del grupo va al canal PRIVADO — y corre el DÍA 1
>
> Daniel, textual: *«este mensaje también lo quiero en alertas de Telegram, no en negocio.»* — el mismo motivo del resumen diario de ACS (2-sep): 📊 NEGOCIO es un grupo de tres con el celular de la empresa, y ahí no van los números del grupo. `grupo-resumen-mensual` pasó a **`enviarNegocioPrivado`** en sus DOS salidas (el cron y la recuperación de `switch-reconciliacion`), sin el prefijo `🔧 SISTEMA ·` y sin tocar una coma del texto. Candado: `acs-resumen-canal-privado.test.ts` (extendido).
>
> Y sobre cuándo llega, Daniel: *«sí, lo quiero lo antes posible»* → **del día 3 al día 1** (13:00 UTC = 08:00 Panamá). 🩸 **El «día 3» se sostenía en un dato de OTRO sync**: el comentario citaba `mesesCronDiario` («los syncs cubren el mes anterior los días 1-5»), que vive en `sync-utilidad.ts` y es un margen de la UTILIDAD. Las ventas cierran la misma noche — medido sobre los últimos 4 meses cerrados: la última factura de julio entró el 31-jul 19:15 UTC y la de agosto el 31-ago 19:15 UTC, **cero facturas después** (marzo y abril salen «tarde» solo por un backfill del 29-may) — y el rollup se refresca a las 07:35 UTC y en cada pasada de reconciliación.
> - 🔴 **Guardia nueva del cierre** (adelantar dos días quitó colchón): el mensaje **no sale** si el sync de facturas no corrió con `status='success'` para las **8 empresas** después de que terminó el mes (`switch_sync_log`), o si el rollup no tiene el mes ($0). En vez de mandar un número corto, **lanza error** (logCronError → Telegram interno). ⚠️ **La señal es la CORRIDA del sync, nunca la fecha de la última factura**: Fashion Wear no facturó después del 28-ago y Active Wear del 27-ago estando sanas — negocio, no avería.
> - **El reintento ya existía y solo cambió de días**: la recuperación de `switch-reconciliacion` aplica ahora los días **1-2** (pasadas 14:00/18:00 del día 1 y las tres del día 2), no-op si el día 1 ya mandó (`successSinceIso` desde el día 1).
>
> ### Candados y mutaciones
>
> `guias-eliminar-en-la-fila.test.tsx` (17 — el candado redirigido + los tres «no dispara») · `guia-form-destinos.test.tsx` (15, elige clientes DE VERDAD por el selector) · `guias-destinos-cliente.test.ts` (41) · `guias-atajos-facturas.test.ts` (24, el autollenado del panel) · `acs-resumen-canal-privado.test.ts` (13, extendido al mensual) · `grupo-resumen-mensual-dia-1.test.ts` (8, el día 1 + la guardia con la base doblada).
> - **Verificado por mutación, 17 de 17 cazadas y 0 sobrevivientes** (`bash scripts/_mutar-candados-guias-ajustes-4sep.sh`): la lista deja de disparar el refresco · dispara para cualquier rol · ignora el solo lectura · el refresco ignora el interruptor · se cuela una segunda salida al abrir la lista · se autollena con varios destinos · el autollenado pisa lo escrito · ignora el interruptor · el renglón del panel nace sin su destino · desmarcar deja la fila zombi · D-87 vuelve al histórico · City Moda recupera el campo tienda · el route mensual vuelve a enviarNegocio · la recuperación también · el cron vuelve al día 3 · la recuperación a los días 3-4 · la guardia del cierre se quita. Con la mutación de CONTROL (⛔) y restauración por COPIA, como los demás scripts del módulo.
> - Los DOS scripts de mutación anteriores del módulo siguen verdes (`_mutar-candados-guias-destinos.sh` 13/13 · `_mutar-candados-guias-facturas.sh` 12/12), re-corridos tras estos cambios.

---

## 🔴 Guías — LOS DESTINOS DEFINIDOS SE CORRIGEN DESDE LA PANTALLA, no con un despliegue (4-sep-2026)

> Daniel mandó dos correcciones, textual: ***«city shoes → Calle 19 Central, al lado de la joyería Super Oro. Y Nine Sport en Calle 19 Central.»*** Y sobre quién administra: ***«configuraciones también deja a secretaria»***.
>
> 🩸 **EL PROBLEMA NO ERAN LAS DOS CORRECCIONES: era que CADA corrección costaba un despliegue.** Los destinos definidos vivían en una constante de código (`DESTINOS_DEFINIDOS`, `src/lib/guias/destinos-clientes.ts`), así que «City Shoes ahora dice tal cosa» pasaba por editar un archivo, correr los tests y pushear. Son Angela y Andrea quienes hacen las guías todos los días — y quienes notan un destino mal escrito — y no tenían dónde tocarlo.
>
> ### 1 · Las dos correcciones van SÍ O SÍ, y en dos lugares a propósito
>
> - **D-35 City Shoes** → `Calle 19 Central, al lado de la joyería Super Oro` (antes «Calle 19 Central» a secas).
> - **D-112 Nine Sports 9, S.A.** → `Calle 19 Central` — entró NUEVO a los definidos. Hoy autollenaba «Calle 19» por su histórico de 2 guías; la definición de Daniel gana.
>
> Van en la **constante** (para que no dependan de que la migración corra) **y** en la carga inicial de la **tabla nueva** (para que al encenderla nada cambie). Candado con el texto EXACTO en `guias-destinos-precedencia.test.ts` y en `guias-destinos-cliente.test.ts` (que pasó de 16 a 17 llaves, con la cita).
>
> ### 2 · La tabla: `guias_destino_cliente` (migración `20260918120000`, ⚠️ la corre Daniel)
>
> - **Grano (cliente_codigo, destino)** — Sporting Shoes tiene 8 filas. **Las TIENDAS van como COLUMNA (`tiendas text[]`) del mismo grano, no como tabla hermana**: solo UN cliente las usa (D-142), una tabla aparte obligaría a un segundo CRUD y a un JOIN por un solo caso, y el soft delete del destino se lleva sus tiendas con él — no pueden quedar tiendas huérfanas de un destino quitado. Es también lo que hace la pantalla más simple: una fila por destino, con su campo «Tiendas (opcional, separadas por coma)».
> - 🔴 **Soft delete FIRMADO, NUNCA DELETE** (el patrón de `comision_exclusion`): quitar = `activo = false` + quién y cuándo, con CHECK que exige la firma. Única solo entre ACTIVAS (se puede quitar y volver a definir). RLS service_role. Candado de conducta (el DELETE de la ruta escribe un UPDATE y la fila sigue) + barrido sin comentarios que prohíbe `.delete(` en la capa de base.
> - **La carga inicial es EXACTAMENTE lo que la constante ya hace en producción** (los definidos del 4-sep + la familia City Moda + las dos correcciones, 24 filas): encender la pantalla no cambia ni un comportamiento.
>
> ### 3 · 🔴 El orden de precedencia: UNA función, UN lugar
>
> **`destinosDefinidosPara` (`destinos-clientes.ts`): tabla (si hay filas activas para ese cliente) → constante estática → histórico agrupado de `guia_items`.** La constante queda como RED mientras la migración no corra — el mismo patrón que las RPC con caída. Y si la tabla tiene filas para un cliente, la constante **no se mezcla**: la tabla es la foto completa de ese cliente, o quitar un destino en la pantalla lo reviviría desde el código.
> - `botonesDeDestino`, `tiendasDelDestino` y `destinoParaAutollenar` pasan TODOS por ahí: los botones, las tiendas y el autollenado no pueden discrepar.
> - 🩸 **Con la tabla AUSENTE (PGRST205, la migración sin correr) la lectura devuelve `{}` SIN lanzar** (`leerDefinidosOVacio`, fail-open) y todo cae a la constante — el formulario de guías no puede romperse por una migración pendiente. La pantalla de configuración, en cambio, falla CERRADO y lo dice: *«Falta correr la migración de guias_destino_cliente (20260918120000)»*, con la aclaración de que las guías siguen funcionando igual.
> - Los definidos viajan en `/api/guias/frecuencias` (campo `definidos`), la MISMA lectura que ya alimentaba el formulario — cero pedidos nuevos. Hay candado que ejecuta la ruta real: calcularlos y tirarlos dejaría la pantalla en la constante para siempre (el agujero de `/api/saldos-banco`).
>
> ### 4 · La pantalla: Guías › Configuración
>
> El molde es **Comisiones › Configuración** (Daniel: *«crea configuración para modificar cualquier cosa así como se hizo en comisiones»*): pestaña a pantalla completa dentro de `/guias`, tarjeta con borde, lista agrupada, soft delete con confirmación.
> - 🔴 **La ven y la editan admin Y SECRETARIA** — la corrección de Daniel sobre el encargo original (que decía solo admin): *«configuraciones también deja a secretaria»*. Tiene sentido medido: Angela (57 guías) y Andrea (41) son quienes cargan; un destino mal definido no mueve plata y todo queda firmado. **Bodega y vendedor: ni la pestaña ni la ruta** (403) — bodega despacha, vendedor solo lee. La fila de pestañas ni se dibuja para ellos: su pantalla es la de siempre.
> - Lista **agrupada por cliente** (nombre + código + contador), con buscador por nombre o código. Cada grupo **DICE qué hace el formulario**: con UN destino, *«Se llena solo al elegir el cliente.»*; con varios, *«Se ofrecen como botones y la persona elige.»* — la palabra de la casa, nada de «override»/«default»/«fallback».
> - **Agregar** = `ClientePicker` (el ÚNICO selector del sistema, sin salida a mano: un destino se define para un cliente del directorio; el código pasa además por la puerta única del servidor — un D-XXX inventado o un código de Boston se rechazan) + el destino como texto + tiendas opcionales.
> - **Editar el texto** de un destino existente en la fila — es LO QUE PIDIÓ Daniel: corregir «Calle 19» → el texto con la joyería sin desplegar.
> - **Quitar** pide confirmación EN PALABRAS (*«La Frontera Duty Free dejará de ofrecer «Guabito» en las guías.»*) y aclara que nada se borra.
> - **El histórico como ayuda**: los destinos que el cliente YA usó en guías y no están definidos salen como chips con «Definir» — **promover es UN toque, y NUNCA pasa solo** (hay mutación que hace que se promueva al dibujarse y muere en rojo). El pareo definido↔histórico es por `claveDestino` (exacto): «Paso Canoas» definido tapa el «Pasocanoas» histórico, pero «Wesland» (typo) sigue apareciendo como no definido.
>
> ### 🔴 Lo que NO cambió, y es la mitad de esto
>
> - **El campo Dirección de la guía SIGUE siendo texto libre.** Botones y autollenado son atajo, jamás candado; hay mutación que lo vuelve `readOnly` y muere en rojo.
> - **No se toca ni una fila de `guia_items`**: cero migración que «limpie» el histórico — es lo que el transportista firmó. Esta pantalla solo escribe en la tabla nueva.
> - **El pareo por parecido sigue prohibido**: `claveDestino` es exacta y normalizada (`N2` ≠ `N3`, «Wesland» ≠ «Westland»).
> - **Todo sigue bajo `GUIAS_ATAJOS_NUEVOS`**: apagado, ni la pestaña ni los botones existen y el formulario queda como antes de `115f90ed`. Una guía **Completada** no muestra nada de esto.
> - El autollenado del destino único y los botones para varios (4-sep) quedan EXACTAMENTE como estaban — solo cambió de dónde sale la definición.
>
> ### Candados y mutaciones
>
> `src/__tests__/lib/guias-destinos-precedencia.test.ts` (11 — el orden tabla→constante→histórico, las dos correcciones textuales, PGRST205 contra la ruta real) · `src/__tests__/api/guias-destinos-config-route.test.ts` (15 — llama a los handlers con la base doblada: secretaria 200 con la cita, bodega/vendedor 403, la puerta única, el 409 de única-entre-activas, el soft delete mirando QUÉ se escribió, el 503 de la migración, el barrido sin comentarios) · `src/__tests__/components/guias-configuracion-pantalla.test.tsx` (13 — monta la página REAL de `/guias`, toca la pestaña y cuenta lo que sale por fetch: quién la ve, agrupada, `ClientePicker`, dice si autollena, promover requiere tocar, quitar confirma antes de escribir, CONTROL con el interruptor apagado).
> - **Verificado por mutación, 9 de 9 cazadas y 0 sobrevivientes** (`bash scripts/_mutar-candados-guias-destinos-config.sh`): la tabla deja de ganar · la constante deja de ser la red · quitar BORRA la fila · bodega gana permiso · la secretaria lo pierde · la pestaña se dibuja para cualquier rol · un histórico se promueve solo al dibujarse · el campo Dirección deja de ser editable · la ruta de frecuencias tira los definidos. Con la mutación de CONTROL (⛔) y restauración por COPIA, como los demás scripts del módulo.
> - Los TRES scripts anteriores del módulo se re-corrieron en verde tras el cambio: `_mutar-candados-guias-destinos.sh` **13/13** (dos patrones se actualizaron a la firma nueva de `botonesDeDestino`/`tiendasDelDestino` — el aplicador los DENUNCIÓ como muertos en vez de cantarlos cazados, que es exactamente para lo que existe), `_mutar-candados-guias-facturas.sh` **12/12**, `_mutar-candados-guias-ajustes-4sep.sh` **17/17**.

---

## 🔴 Guías — EL MOCKUP FINAL: días con factura, «Traslado» y «el de siempre» (4-sep-2026, noche)

> Daniel aprobó el mockup final con un **«dale aprobado»**. Tres cosas, todas bajo el mismo interruptor `GUIAS_ATAJOS_NUEVOS` — apagado, la pantalla queda como antes de `115f90ed`.
>
> ### 1 · Las facturas se agrupan POR DÍA — los últimos 3 días CON factura
>
> El panel mostraba 15 días agrupados en Hoy · Esta semana · Antes. Ahora abre con **los últimos 3 días en que ese cliente tuvo factura**, el más reciente arriba, cada día con su encabezado en palabras («Miércoles 3 sep»), y un botón **«Ver más días»** que trae 3 días más cada vez.
> - 🔴 **Son días CON FACTURA, no de calendario** — si el último día facturado fue hace dos semanas, ESE es el primer grupo. Un corte por calendario dejaría el panel vacío justo para el cliente que menos compra. Hay mutación que agrupa por calendario y muere en rojo.
> - **Medido, y es por lo que Daniel lo pidió**: de 471 facturas usadas en guías este año, el **77% salen del ÚLTIMO día facturado**, el 92% de los últimos 2 y el **95% de los últimos 3**. El dato vive en el comentario de `DIAS_CON_FACTURA_VISIBLES` (`atajos-facturas.ts`).
> - El día es el de **PANAMÁ** (`fechaPanamaDe`): una factura de las 03:00 UTC es del día anterior. El encabezado sale de `tituloDelDia` — puro, sin reloj: el día de la semana de una fecha calendario no depende de la zona.
> - **Todo lo demás del panel se conserva**: la marca «ya salió en GT-XXX» (aviso, nunca bloqueo), «Escribir el número» a mano, el orden por fecha desc, el pareo por (empresa, número).
>
> ### 2 · 🔴 El botón «Traslado» — DOS caminos y nada más
>
> Daniel, textual: *«tiene que haber la factura normal, y opción traslado por si a no solo Multifashion pero también otra tienda se le mandan cosas, que en factura salga traslado»*.
> - Debajo de la lista de facturas, separado por un «o», **un solo botón: «Traslado»**. Sirve para CUALQUIER cliente — medido: 31 de los 58 renglones con `0000` son Multi Fashion y American Classics, pero Nova Lux, City Mall David y Plaza Los Ángeles también tienen. **Es del ENVÍO, no del cliente**: el mismo cliente unas veces lleva factura y otras no.
> - Se guarda el TEXTO **`Traslado`** en el mismo campo `facturas`, y así se imprime en la columna FACTURA(S) del papel (`PrintDocument`), en el PDF y en el Excel — hay candado que renderiza el papel y arma el Excel de verdad. La validación del formulario lo acepta (`esTraslado`, solo con el interruptor encendido: apagado, la validación es EXACTAMENTE la de antes).
> - **No se pide factura, y la EMPRESA SÍ se elige a mano** — no hay factura que la diga. El renglón nace sin empresa y la guía no se guarda hasta elegirla, como cualquier renglón.
> - 🔴 **Nada de «Factura pendiente» ni «Sin factura»**: Daniel los descartó explícitamente. Son DOS caminos: factura o Traslado. El botón viejo «Traslado sin factura» (que escribía `0000`) se retiró.
> - ⚠️ **Los 58 renglones viejos con `0000` no se tocan** — es lo que el transportista firmó. Cero migración que limpie el histórico.
>
> ### 3 · 🔴 «EL DE SIEMPRE» — la regla que reemplaza a «solo autollena si hay UNO»
>
> Daniel, textual: *«sí correcto, con entrega Sport Corner como default, que elija si quiere el otro sino»*. Cada cliente puede tener **UN destino marcado como «el de siempre»** → ese se llena solo al elegir el cliente, **aunque el cliente tenga varios destinos**. Los demás salen como botones. **Sin ninguno marcado, no se llena nada.**
> - La marca vive en la tabla (`guias_destino_cliente.el_de_siempre`, migración `20260918120000` — **pendiente de aplicar**, se editó en el lugar: columna nueva + índice parcial único «a lo sumo UNO activo por cliente») y en la constante (`DESTINOS_DEFINIDOS`, ahora con entradas `{ destino, tiendas?, elDeSiempre? }`; `TIENDAS_POR_CLIENTE` se plegó adentro). En **Guías › Configuración** hay una marca por fila («el de siempre»): marcarla apaga la de los demás destinos del cliente **en el servidor** (dos UPDATE, primero se apagan los hermanos — el índice rechazaría dos encendidos a la vez).
> - **Los ~40 clientes restantes** siguen saliendo de su historia agrupada, y con UN solo destino histórico **también autollenan** — Daniel: *«no quiero definir cliente por cliente, ya tú debes de saberlo con las guías que hemos hecho»*. Lo que cambió es el lado de los DEFINIDOS: una fila creada en Configuración **no autollena hasta que alguien la marque**.
>
> **Los definidos, tal como los cerró Daniel** (en `DESTINOS_DEFINIDOS` y en la carga inicial de la migración — 34 filas):
>
> | Código | Cliente | Destino(s) | El de siempre |
> |---|---|---|---|
> | D-81 | Jerusalem Duty Free | Paso Canoas | sí |
> | D-80 | Jerusalem De Panamá | Paso Canoas | sí |
> | D-156 | Wolf Mall Center Int | Changuinola | sí |
> | D-117 | Outlet Duty Free N2 | Guabito | sí |
> | D-87 | La Frontera Duty Free | Guabito | sí (gana sobre su histórico, que dice Changinola ×7) |
> | D-25 | City Mall Paso Canoa | Paso Canoas | sí |
> | D-35 | City Shoes | Calle 19 Central, al lado de la joyería Super Oro | sí |
> | D-112 | Nine Sports 9, S.A. | Calle 19 Central | sí |
> | D-144 | Star Shoes, S.A. | Albrook | sí |
> | D-141 | Sport Fashion | Los Andes | sí |
>
> - **Correcciones de escritura** (Daniel: *«pon lo que recomendaste en ¿es esto?, así mismo»*): D-99 Mas Flow 21 Oeste → **Westland** · D-147 Top Shop Store → **Changuinola** · D-7 Almacén Flash → **Penonomé** · D-43 De Moda → **Las Tablas** · D-86 Kings Sport → **Albrook**. Todos «el de siempre» — el typo del histórico («Wesland», «Changinola», «Penonome»…) no vuelve.
> - **City Moda** (*«todos los City Moda en Sport Corner Calidonia, y a veces solo City Moda Chorrera en Chorrera»*): D-27 · D-28 · D-29 · D-31 · D-32 · D-33 · D-34 · D-42 · D-78 → **«Sport Corner Calidonia»**, el de siempre. **D-26 City Moda Chorrera** lleva DOS destinos: «Sport Corner Calidonia» (el de siempre) y «Chorrera» (botón) — el «5 de Mayo» de la primera versión **se quitó**. D-33 y D-78 no tenían guías: ahora quedan definidos igual. **D-30 no se define** (Switch lo borró; lo cubre el sync de clientes).
> - **D-142 Sporting Shoes N 4** — el único SIN «el de siempre»: sus 8 destinos como botones (Westland · Albrook · Los Andes · Santiago · Penonomé · Metromall · Megamall · Outlet Vía España), con el campo tienda y el separador aprobado **`Westland · tienda 6`** (`componerDestino`, un solo lugar). Si no eligen nada el campo queda vacío y la guía no se guarda — la dirección es obligatoria, igual que hoy.
>
> ### 🔴 Las reglas duras, intactas
>
> - El campo Dirección sigue siendo **texto libre**; lo autollenado se borra y se escribe encima; un campo con algo escrito **no se pisa**.
> - El pareo **por parecido** sigue prohibido (`N2` ≠ `N3`, «Wesland» ≠ «Westland»).
> - **Cero cambio en lo que se GUARDA** salvo lo aprobado: el texto `Traslado` en `facturas` y el destino compuesto en `direccion`. Con el interruptor apagado la pantalla queda como antes de `115f90ed` (candados CONTROL en los dos estados; el payload por los dos caminos sigue comparándose con `instantaneaRenglones`).
> - **Ni una fila de `guia_items` se toca.** Una guía **Completada** no muestra nada de esto.
>
> ### Candados y mutaciones
>
> Se EXTENDIERON los archivos que ya existían — sin duplicar: `guias-atajos-facturas.test.ts` (28 — la agrupación por día con fechas FIJAS, 3 días que abarcan 3 semanas, «Ver más días», el borde de Panamá, `tituloDelDia`, Traslado + la validación del formulario) · `guia-form-marcar-facturas.test.tsx` (15 — los encabezados en palabras, «Ver más días» tocado, «Traslado» con el «o», la empresa vacía, y el papel y el Excel GENERADOS con «Traslado» adentro) · `guias-destinos-cliente.test.ts` (54 — los 26 definidos exactos, los 5 corregidos con el texto nuevo, D-26 autollena con varios, D-142 no autollena) · `guia-form-destinos.test.tsx` (16 — D-26 en pantalla: llena Sport Corner Calidonia y «Chorrera» queda de botón) · `guias-destinos-precedencia.test.ts` (11 — la marca de la TABLA manda; una fila sin marca no llena) · `guias-destinos-config-route.test.ts` (19 — marcar apaga a los hermanos primero, dos UPDATE y cero DELETE) · `guias-configuracion-pantalla.test.tsx` (14 — la marca por fila, el PATCH con el id, el texto que dice qué se llena solo).
> - **Verificado por mutación: 16/16 (`_mutar-candados-guias-facturas.sh`) · 15/15 (`_mutar-candados-guias-destinos.sh`) · 17/17 (`_mutar-candados-guias-ajustes-4sep.sh`) · 11/11 (`_mutar-candados-guias-destinos-config.sh`) — 59 de 59 cazadas, 0 sobrevivientes**, los cuatro scripts re-corridos ENTEROS tras el cambio y con su mutación de CONTROL saliendo ⛔. Las nuevas: agrupar por días de CALENDARIO muere en rojo · abrir 2 días en vez de 3 · «Ver más días» trayendo 2 · Traslado escribiendo `0000` · «el de siempre» ignorado · autollenar el primero sin marca · marcar sin apagar a los hermanos · la marca de la pantalla sin escribir. Y todas las previas siguen cazadas (D-87 vuelve al histórico, City Moda recupera la tienda, la tabla deja de ganar, el separador cambia…). ⚠️ Tres patrones de los scripts previos quedaron MUERTOS por la reestructura de `DESTINOS_DEFINIDOS` (D-87, la tienda de City Moda, la red de la constante) y se actualizaron a la firma nueva — el aplicador literal los habría denunciado (⛔) en vez de cantarlos cazados, que es exactamente para lo que existe.

---

## Las tres grafías de la lista de destinos (8-sep-2026)

La lista que el campo **Dirección** ofrece es del equipo desde el 7-sep-2026 (`guias_destino_lista`, se administra en **Guías › Configuración**). Su semilla salió del uso real, y con el uso real se arrastró **dos typos y una calle**. Es el mismo arreglo tres veces: **lo que la lista ofrece es lo que la gente toca, y lo que la gente toca se repite.**

### 1 · «Changuinola» con «u» — ya estaba hecho, y se verificó

Daniel, 5-sep-2026: *«es changuinola»*. Medido **contra producción el 8-sep-2026**: la migración `20261005120000_guias_changuinola.sql` **corrió** y hoy quedan **0 renglones** que digan «Changinola» (ni vivos ni borrados). La red del campo (`DESTINOS_BASE`) y la semilla de la lista dicen las dos «Changuinola». **No hizo falta tocar nada** — lo que se agregó es el candado, para que no vuelva.

### 2 · «Westland», no «Wesland» — migración `20261016120000_guias_westland.sql` (pendiente)

Medido el 8-sep-2026:

| | |
|---|---|
| La lista compartida ofrece | **«Wesland»** (fila 15, sembrada con 4 usos) |
| `guia_items` con «Wesland» exacto | **5** — 4 vivos en 4 guías distintas + 1 de guía borrada |
| `guia_items` con «Westland» exacto | **0** — la grafía buena sola nunca se escribió |
| Lo que Daniel ya definió a mano | **«Westland»** para D-99 (el de siempre) y D-142 Sporting Shoes (tiendas 5 · 6 · 14 · «Mas Flow») |

🔴 **Son el mismo lugar, y eso lo dice la lista escrita a mano, no un algoritmo.** `claveDestino` sigue viendo «Wesland» y «Westland» como dos destinos distintos y **eso no cambió**: el pareo por parecido sigue prohibido. Lo que cambia es el VALOR guardado, por una corrección explícita.

- Los renglones: `UPDATE … WHERE btrim(direccion) = 'Wesland'`. 🔴 **Valor exacto, nunca un `LIKE`** — un `ILIKE '%wesland%'` se llevaría por delante «WESTLAND TIENDA 5», «TIENDA 6 WESTLAND MALL» o «MAS FLOW - WESTLAND», que dicen **más** que el nombre del mall y que nadie pidió reescribir.
- La lista: **soft delete firmado** de «Wesland» + alta de «Westland». **No un `UPDATE` del texto en su lugar**: la fila dice `creado_por = 'sistema'` el 7-sep, y reescribirle el destino haría que esa firma mienta. Así queda escrito en la tabla que «Wesland» se ofreció y por qué dejó de ofrecerse.

### 3 · «CALLE 19» sale de la lista — migración `20261017120000_guias_calle19_fuera_de_la_lista.sql` (pendiente)

**No es un destino: es una calle.** Entró a la semilla porque se usó 13 veces, y el criterio fue el uso real (3+). El uso era cierto; lo que estaba mal es que se siguiera **ofreciendo**, porque «CALLE 19» sola no dice a qué tienda va el envío. Ya hay dos destinos definidos que la nombran bien, los dos dictados por Daniel el 4-sep-2026: **D-35 City Shoes → «Calle 19 Central, al lado de la joyería Super Oro»** y **D-112 Nine Sport → «Calle 19 Central»**.

- 🔴 **Soft delete firmado, nunca `DELETE`.** Si mañana hace falta, se vuelve a agregar de un toque (el índice único es solo entre activas).
- 🔴 **Los 13 renglones viejos NO se tocan** — «CALLE 19» ×9 · «Calle 19» ×3 · «Calle 19 » ×1. Es historia: dicen lo que se escribió el día que salió cada guía. Acá no hay un tipeo que corregir, hay un destino que dejó de ofrecerse. La migración **no tiene ni un `UPDATE` sobre `guia_items`**, y hay candado que lo exige.
- ⚠️ Acotada al valor exacto (`destino = 'CALLE 19'`): un `LIKE '%CALLE 19%'` se llevaría **«Calle 19 Central»**, que es el destino bueno y se queda en la lista (14 usos).

### Medición antes y después

**226 guías vivas · 540 renglones · 7.630 bultos**, idénticos antes y después. (La medición del 7-sep decía 225 · 536 · 7.599; la diferencia es **una guía nueva creada entre el 7 y el 8 de septiembre**, no un efecto de estos cambios: ninguna de las tres migraciones toca `guia_transporte`, ni los bultos, ni el estado, ni las firmas.)

### Candado

`src/__tests__/lib/guias-grafias-de-destinos.test.ts` (23 casos): la red del campo nunca vuelve a ofrecer una grafía mala · las tres migraciones miran el **valor exacto** · quitar de la lista es soft delete **firmado**, nunca `DELETE` · la calle **no toca el histórico** · ninguna toca `guia_transporte` · `claveDestino` **sigue separando** «Wesland» de «Westland» y «CALLE 19» de «Calle 19 Central».
**16 mutaciones, 16 cazadas**, con 2 controles verdes (`scripts/_mutar-candados-guias-grafias.sh`).

---

## 🔴 Guías — SE PUEDE AGREGAR UN TRANSPORTISTA NUEVO, Y QUITARLO (9-sep-2026)

**Daniel, textual:** *«Ponme opción en configuración de guía para poder agregar un transportista nuevo.»*
Y al preguntarle quién puede hacerlo: ***«Todos»*.**

### 🩸 Por qué hacía falta — medido contra producción el 9-sep-2026

Los **seis** transportistas se sembraron el **26-may-2026** y **desde entonces nadie pudo agregar uno**:
no había pantalla, ni botón, ni ruta de alta (`/api/transportistas` era **solo GET**).

| Transportista | Guías | Desde |
|---|---:|---|
| RedNblue | 53 | 26-may-2026 |
| Boston | 30 | 26-may-2026 |
| Edwin | 29 | 26-may-2026 |
| Mojica | 17 | 26-may-2026 |
| Transporte Sol | 16 | 26-may-2026 |
| Sanjur | 14 | 26-may-2026 |

Y por no poder agregarlos, **se escribieron a mano en el campo de texto de la guía**, saltándose la
lista: `NUÑEZ GLOBAL SOLUTIONS` (24-abr) · `CITY MODA` y `SPORTING SHOES` (13-may) · `LUTY LUI`
(14-may) · y uno que dice literalmente **`no`** (16-abr). Es el mismo cuento del destino «hola» que
vivía en un solo navegador: **si se puede agregar, se tiene que poder quitar — y si no se puede
agregar, se agrega por fuera.**

⚠️ Las **63 guías con el transportista vacío** son las de **Entrega directa** (nuestro propio camión).
**Están bien así y no se tocaron.**

### Las tres decisiones de Daniel

1. 🔴 **Agregar lo pueden hacer TODOS los que arman guías** — admin, secretaria **y bodega**, desde
   Configuración **y** desde la guía misma, con un **＋ al lado del desplegable**, igual que el ＋ del
   campo Dirección. ⚠️ **Quitar se queda en admin y secretaria**, como el resto de Configuración:
   agregar es un atajo, quitar es una decisión que le cambia la lista a todo el equipo.
   (Bodega no ve la pestaña Configuración; su puerta es el ＋ de la guía.)
2. 🔴 **Los cinco escritos a mano NO entran a la lista.** Cuatro son **nombres de cliente**, no
   transportistas, y uno dice «no». **Sus guías viejas no se tocan** — se quedan exactamente como
   están. La migración **no siembra nada** y hay candado que lo exige.
3. 🔴 **Solo el nombre.** Nada de teléfono ni campos extra: es lo único que la guía usa y lo único
   que se imprime.

### Lo que quedó

- **Tercera tarjeta en Guías › Configuración**, debajo de las dos de destinos. **No se fusiona con
  ellas**: aquéllas son DESTINOS (a dónde va), ésta es QUIÉN LLEVA. Campo + «＋ Agregar
  transportista», y la lista con **cuántas guías lleva cada uno** — 🔴 ese es el dato que dice si se
  puede quitar sin dudar — y un «Quitar» por fila.
- **El ＋ al lado del desplegable de la guía**, con **rótulo VISIBLE** («Agregar transportista»): el
  `title` solo aparece pasando el mouse por encima, y en el iPad —donde se arman las guías— no hay
  mouse. Lo que se agrega **queda elegido en el acto** y le aparece a todo el equipo.
- 🔴 **Soft delete FIRMADO, nunca DELETE.** La tabla ya tenía `activo`; lo que faltaba era la firma
  (`desactivado_por` / `desactivado_en`, con CHECK que la exige) y el candado de que no se ofrezca
  dos veces el mismo nombre. **Un transportista quitado deja de ofrecerse, pero las guías viejas
  siguen diciendo su nombre**: la guía apunta a la fila por id y la fila se queda para siempre.
- 🔴 **El repetido se rechaza por clave EXACTA y normalizada, jamás por parecido** — se reusa
  `claveDestino`, la MISMA regla de los destinos, no una segunda: «RedNblue», «REDNBLUE» y
  « Red N Blue » son uno solo, y «RedNbleu» (una letra distinta) es OTRO transportista.
- 🔴 **Único solo entre los ACTIVOS**: el que se quitó y vuelve **REVIVE su fila**, no crea una
  segunda — así las guías que lo usaban siguen apuntando al mismo.
- ⚠️ El **GET pelado de `/api/transportistas` no cambió de forma** (devuelve el array tal cual): es
  lo que el formulario lee desde el 26-may-2026, y envolverlo lo habría dejado sin transportistas.
  La cuenta de guías va detrás de `?config=1`, que es la única que la necesita.
- ⚠️ Contar guías usa `leerTodoPaginado`: `db-max-rows` es 1000 y corta EN SILENCIO. Hoy son 227,
  pero un día serán 1.001.

### Medición antes y después

**227 guías vivas · 543 renglones · 7.662 bultos** — **idénticos**. Este cambio toca lo que la
pantalla OFRECE, jamás lo guardado. Script: `scripts/_medir-transportistas.mjs`.

### Migración

`supabase/migrations/20261025120000_transportistas_alta_y_baja.sql` — **PENDIENTE de aplicar**.
**Aditiva**: solo agrega columnas (`creado_por`, `desactivado_por`, `desactivado_en`), dos CHECK y un
índice único parcial. Ni un `INSERT`, ni un `UPDATE`, ni un `DELETE`, ni un `DROP`, y no nombra
`guia_transporte` ni `guia_items`. Sin ella, el alta contesta «falta correr la migración» y el resto
de Guías no se entera.

### Candados

`guias-transportistas.test.ts` (33) · `guias-transportistas-servidor.test.ts` (9, la conducta con la
base fingida) · `guias-transportistas-pantalla.test.tsx` (8).
**32 mutaciones, 32 cazadas**, con **2 controles** que no se cazan
(`scripts/_mutar-candados-transportistas.sh`).

Un candado **cambió de dirección con nota fechada, ninguno se borró**: `iphone-targets-guias`
(«se renderiza UNA vez por lista») pasó de **2 `<AddNewInline>` a 3** —nació el del transportista— y
se le agregó el **control al revés**: que ninguno de los tres caiga dentro del mapa de renglones, que
era el defecto original (un ＋ por FILA).

---

## Todo PDF: se va el PNG (9-sep-2026)

Daniel, textual: *«en guía, quiero todo PDF, quita lo de PNG que lo enredó»*.

**Ahora:** «Compartir» manda el **PDF**, en el celular y en la computadora, con uno o con cien
renglones. **Antes:** decidía solo — imagen PNG en el celular con 6 renglones o menos, PDF de ahí para
arriba y siempre en computadora.

🔑 **Por qué se va algo que estaba medido y funcionaba.** Eran DOS documentos con dos formas para la
misma guía, y cuál salía dependía del aparato y de cuántos renglones tenía — o sea, de cosas que quien
toca el botón no ve. Lo que se comparte y lo que se imprime son ahora **el mismo archivo**, siempre.

⚠️ **La medición que fijó el corte se conserva**, porque explica por qué la imagen existió: una imagen
se LEE dentro del chat de WhatsApp y un PDF hay que abrirlo, y sobre las 222 guías vivas del 5-sep-2026
el **94% tenía 6 renglones o menos**. `MAX_RENGLONES_PNG` queda retirada con ese número adentro.

**Lo que NO se tocó:**

- 🩸 **Ni un `await` entre el clic y la hoja de compartir.** Safari en iOS solo la abre DENTRO del gesto
  del toque; un `await` de red hace que deje de contarlo como gesto y la bloquea sin decir por qué. Era
  la razón por la que el PNG se dibujaba síncrono, y sigue valiendo para el PDF.
- **Imprimir ya mandaba el PDF** en los tres botones del módulo (`imprimirGuia`).
- El bloque `@media print` de `HojaEscalada`, que cubre el Ctrl+P del navegador.
- El botón se sigue llamando **«Compartir»** y no pregunta nada.

**Lo que quedó retirado, no borrado:**

- 🔴 **`src/lib/guias/png-guia.ts` se queda, sin un solo lector**, con nota fechada. Lo que hay escrito
  ahí vale más que el código: el porqué de que TODO sea síncrono, que es una lección para cualquier cosa
  que se comparta desde un iPhone. Y **sigue sin arrastrar jsPDF**.
- **Se fue la precarga de firmas** (`precargarFirmasGuia`) de las tres pantallas: existía para dibujar
  la imagen sin esperar. El PDF pinta las firmas desde el `data:` guardado sin esperar nada.
- `formatoParaCompartir` sigue siendo el módulo puro que decide; hoy contesta `pdf` siempre.

- Candado: `src/__tests__/lib/guias-todo-pdf.test.ts` (13).
- Tres candados **cambiaron de dirección con nota fechada, ninguno se borró**: `guias-compartir-png`
  (todo el archivo se dio vuelta; conserva la medición y los CONTROLES de que el armado es síncrono y de
  que `png-guia` no arrastra jsPDF), `guias-papel-uno-solo` (el bloque 2, con la mitad que ya era cierta
  —computadora → PDF— como CONTROL) y `guia-pdf-compartir` (pedía ver el PNG y el PDF en el armado;
  ahora exige el PDF y que la imagen no pueda volver, con el «ni un await» intacto).
- Mutaciones: `scripts/_mutar-candados-papel-pdf.sh` (**17 mutaciones, 17 cazadas**, 2 controles).


---

## 🔴 Guías — ETIQUETAS PARA LAS CAJAS DE UN DESPACHO · Fase 1 (18-sep-2026)

Daniel aprobó el mockup y mandó construir: **elegir una factura, escribir cuántas cajas y que
salgan las hojas para pegar**. La etiqueta se imprime **primero**; la guía se hace ese mismo día o
tres días después, y sola se entera.

### 🩸 El hueco, medido contra producción el 18-sep-2026

Tres cosas que el sistema **no sabía** y por las que hizo falta una tabla:

1. **Un bulto no es una cosa en ningún lado.** `guia_items.bultos` es UN NÚMERO POR RENGLÓN (607
   renglones vivos, 14,2 de promedio, máximo 291 en una guía y 79 en un renglón). No existe caja 1,
   caja 2, caja 3 — ni tabla, ni columna, ni id. Sin numeración no se puede reimprimir la caja 7
   tres días después.
2. **Los bultos se escriben DESPUÉS de lo que Daniel quiere imprimir ANTES.** El número entra al
   sistema al CREAR la guía. Si la etiqueta sale primero, ese número no tiene dónde vivir.
3. **La factura del renglón es TEXTO LIBRE y no guarda ningún id de Switch.** Conviven
   `11-000002556`, `3117`, `0000`, `2980-2982`, `3201, 3203, 3205` y hasta `F-TEST-1`; el pareo es
   por **empresa + últimos 4 dígitos**, que es una convención, no una relación. Las etiquetas nacen
   con el `switch_factura_id`, que es lo que permite juntar sin adivinar.

Dos mediciones más que decidieron qué NO lleva la etiqueta: **29 de 145 clientes del grupo no tienen
dirección en ninguna parte** (y la que hay es un pueblo de una línea), y **Boston y Multifashion no
tienen ni una línea de factura** (0 de 9.302 y 0 de 30.080 — el cron las rechaza a propósito). Por
eso el papel lleva el **destino del ENVÍO**, nunca la dirección del directorio, y no dice piezas.

### La tabla — `guias_etiquetas` (migración `20261207120000`, ⚠️ **pendiente**)

Una fila **por FACTURA**: `empresa_key` · `switch_factura_id` · `secuencial` · `fecha_factura` ·
`cliente_codigo` · `cliente_nombre` · `destino` · `cajas` · `guia_item_id` · soft delete firmado.

- 🔴 **EL ESTADO SE DERIVA, NO SE MANTIENE.** No hay columna «estado». Una etiqueta está «En GT-XXX»
  si su `guia_item_id` apunta a un renglón **VIVO** de una guía **VIVA**; en cualquier otro caso
  —sin renglón, renglón con `deleted = true`, guía con `deleted = true`— vuelve sola a «Pendiente de
  guía». Daniel, al aprobar: *«si la guía o el renglón se borran (soft delete), la etiqueta vuelve
  sola a Pendiente»*. La regla vive en **una** función pura, `guiaQueSeLlevo`, y mira **los DOS
  `deleted`** (son independientes: `guia_items` tiene el suyo y `guia_transporte` el suyo).
- 🔴 **Se ata al RENGLÓN, no a la guía** (`guia_item_id uuid REFERENCES guia_items(id) ON DELETE SET
  NULL`): una guía lleva varios clientes y varias empresas, y lo que se llevó esta factura es UN
  renglón.
- 🔴 **El único es PARCIAL**: `UNIQUE (empresa_key, switch_factura_id) WHERE NOT deleted`. Una
  factura no tiene dos juegos a la vez, pero **borrado el juego se puede volver a etiquetar**.
- ⚠️ **La convención de esta tabla, escrita en la migración**: `deleted` es `NOT NULL DEFAULT false`,
  nunca NULL. En varias tablas de la casa es NULLABLE y hay que filtrar
  `.or("deleted.is.null,deleted.eq.false")` (préstamos); acá **no** — `NOT NULL` es lo que hace que
  el índice parcial `WHERE NOT deleted` sea simple y no deje pasar un repetido con `deleted IS NULL`.
- 🔴 **Soft delete FIRMADO, nunca DELETE**, con CHECK que lo exige y sin `GRANT DELETE`.
- RLS: solo `service_role`. Clasificada como **`personas`** en `src/lib/backup/tablas.ts` y bajada
  por el cron de respaldo: la escribe una persona y **no vuelve de ningún lado** (Switch no sabe de
  cajas).
- 🔴 **No toca ni una fila de `guia_items` ni de `guia_transporte`.** Lo único que cruza es la
  LECTURA del renglón (para derivar el estado) y el `guia_item_id` que se anota **de este lado**.

### La pantalla — Guías › **Etiquetas**

- Pestaña nueva al lado de «Guías» y «Configuración». La ven **admin · secretaria · bodega**
  (`ETIQUETAS_ROLES`, **derivado** de `GUIAS_WRITE_ROLES`, no copiado); el vendedor no.
- 🔴 **NO cuelga de `GUIAS_ATAJOS_NUEVOS`**: ese interruptor es la salida de emergencia de *Nueva
  guía* (volver a la pantalla de antes) y apagarlo no puede esconder una función nueva.
  ⚠️ La sección de `/guias/nueva` **sí** cuelga de él.
- **Tres toques, un solo panel** (sin pantalla «Nueva»): factura → cajas → Imprimir. Reusa el
  **ÚNICO** selector de cliente del sistema (`ClientePicker`) y la **misma** lista de facturas por
  día que Nueva guía (`/api/guias/facturas-cliente` + `agruparPorDia`). **Una factura a la vez**
  (radio, no casillas).
- **El destino viene preseleccionado** con «el de siempre» del cliente, por la **misma** función del
  formulario de la guía (`destinoParaAutollenar` + `botonesDeDestino`). Ni una segunda definición.
- **«Traer de Switch ahora»** (🔄 **desde el 18-sep-2026 dice «Actualizar ahora»**, la palabra de la
  casa; misma ruta y misma conducta) reusa `POST /api/guias/facturas-hoy` — 🔴 **no se estrenó un camino a
  Switch**: la misma ruta de siempre, acotada al día, con su cooldown de 10 min y su
  `logoutAllSwitchSessions()` en el `finally`.
- **Anti-duplicado**: la misma factura otra vez **no crea un segundo juego**. Sale «Ya etiquetada ·
  14 cajas» con **Reimprimir**, y 🔴 **el 409 lo decide el SERVIDOR** (devolviendo la etiqueta que ya
  existe, para que la pantalla ofrezca qué hacer con ella). El índice único parcial es la red de
  abajo, no la regla.
- **Corregir bultos y borrar: solo mientras está pendiente.** Importada = bloqueada, 🔴 **y el
  servidor contesta 409**, no solo el botón apagado — que además **DICE** por qué («Ya salió en
  GT-256»).
- Sin la migración corrida, 🔴 **la pantalla NO se rompe**: la pestaña se dibuja, dice que falta
  correr `20261207120000` y que Guías sigue funcionando igual; «＋ Etiquetar una factura» queda
  apagado y el POST contesta **503** con ese mismo aviso.

### El papel

Hoja **carta partida en cuartos**, **4 etiquetas por hoja**, líneas de corte punteadas, **jsPDF**
como todo el papel de la casa. 🔴 **No se estrenó ninguna dependencia**: la auditoría confirmó que el
proyecto no tiene ni una librería de código de barra ni de QR, y la etiqueta aprobada no lleva
ninguno.

La etiqueta lleva **seis cosas**: EMPRESA (grande, negrita, con línea debajo) · fecha (chica, a la
derecha, DD-MM-AAAA) · Factura · Cliente (grande) · Destino · **«CAJA X de N»** (muy grande, abajo).
**SIN transportista, SIN piezas, SIN código de barras, SIN la dirección del directorio.** Las
proporciones salen del mockup, medidas sobre el ancho de la hoja.

> ⚠️ **El ACOMODO de esas seis cosas cambió el 18-sep-2026** (Daniel hizo su propio mockup): el
> rótulo pasó a ir ARRIBA del dato, el destino se agrandó hasta el tamaño del cliente, «CAJA» y su
> número se separaron por una raya, y la fecha pasó al formato de la casa. Lo que LLEVA la etiqueta
> —y lo que no— no se tocó. Ver «EL REDISEÑO DE LA ETIQUETA…» más abajo.

🔴 **UN SOLO GENERADOR**: reimprimir una caja es el MISMO dibujo con una lista de un elemento — una
hoja, la etiqueta en la **posición 1** (arriba izquierda) y el resto en blanco. Las líneas de corte
se dibujan **siempre**, aunque la hoja tenga cuartos vacíos, para que el papel se parta igual.

### En `/guias/nueva` — «Facturas etiquetadas pendientes»

- 🔴 **La guía se sigue armando igual que hoy.** Marcar una etiqueta **rellena los MISMOS renglones**
  que se escriben a mano (cliente, empresa, facturas «A, B», bultos, dirección): el payload del POST
  no cambia ni un campo, y si no se toca, la pantalla es la de siempre.
- 🔴 **Se juntan por CLIENTE *y* EMPRESA, con los bultos sumados.** Daniel dio el ejemplo «3 facturas
  de Nova Lux → 1 renglón»: se juntan las del mismo par, así que dos facturas del mismo cliente en
  empresas distintas van en **dos** renglones — que es lo que ya pasa de verdad (GT-256 llevó a Nova
  Lux en **cuatro** renglones, uno por empresa: Fashion Wear 79 bultos, Vistana 68, Fashion Shoes 84,
  Active Shoes 51).
- **Lo escrito a mano nunca se pisa**: se agrega al renglón que ya existe para ese par, exactamente
  como `marcarFactura`. Y **qué está marcado se DERIVA de los renglones**, no se guarda aparte.
- 🔴 **El amarre lo escribe una ruta APARTE**, `POST /api/guias/etiquetas/importar`, DESPUÉS de que
  `POST /api/guias` creó la guía y con el id que ése devuelve. **Falla ABIERTA**: si no corre, la
  guía ya quedó guardada y lo único que pasa es que las etiquetas siguen diciendo «Pendiente».
  Nunca al revés. El renglón se busca por (`cliente_codigo`, `empresa`) normalizado, **exacto**, y
  una etiqueta que ya salió en otra guía se salta: no se muda de guía sola.

### Lo que se tocó de lo que ya existía (todo ADITIVO)

- `/api/guias/facturas-cliente` ahora devuelve también `switch_factura_id`. Nada de lo que ya
  viajaba cambió.
- `useGuiaFormState` acepta un `despuesDeCrear(guiaId)` opcional. 🩸 Al escribirlo se leyó el cuerpo
  de la respuesta **dos veces** (`res.clone()`): un `Response` no se consume dos veces y el doble de
  prueba de `guias-papel-y-marcas` no tiene `clone` — el guardado quedaba sin navegar. Ahora el
  cuerpo se lee **una sola vez** y de ahí salen las dos cosas que necesitan el id.
- ⚠️ Las clases de letra del archivo nuevo arrancaron en `text-[10.5px]` / `text-[11.5px]` y el
  candado `iphone-targets-guias` las cazó: **en Guías nada por debajo de 12 px**.

### Candados

- `src/__tests__/lib/guias-etiquetas.test.ts` — la parte pura y la forma de la tabla (57 casos).
- `src/__tests__/api/guias-etiquetas-route.test.ts` — las **rutas EJECUTADAS** contra una base
  doblada: el 409 del anti-duplicado, el 409 de lo importado, el soft delete firmado, el renglón
  borrado que devuelve la etiqueta a «Pendiente», el fail-open sin tabla y el 403 del vendedor.
- `src/__tests__/components/guias-etiquetas-pantalla.test.tsx` — la pantalla dibujada de verdad.
- Mutaciones: `scripts/_mutar-candados-guias-etiquetas.sh` (**24 mutaciones, 24 cazadas**, 2
  controles en verde).

### ⚠️ Lo que queda pendiente de Daniel

1. **Correr la migración.** Hasta que corra, la pestaña se dibuja y avisa; nada más cambia.
2. El botón «Imprimir» **descarga el PDF** (el camino de toda la casa), no abre el diálogo de la
   impresora. Si lo quiere directo a la impresora, es otra decisión.
3. El tope de cajas quedó en **300** (el récord real de una guía entera son 291 bultos). Si un
   despacho puede pasar de ahí, hay que subirlo en el CHECK **y** en `MAX_CAJAS`.

---

## 🔴 Guías — ETIQUETAS · LOS CINCO ARREGLOS DE DANIEL · Fase 1b (18-sep-2026)

Daniel revisó la Fase 1 y pidió cinco cosas. Los tres primeros eran **huecos reales**; los dos
últimos, decisiones suyas. ⚠️ **La migración `20261207120000` sigue SIN correr** y así queda: todo
esto falla ABIERTO sin ella (sin etiquetas no se bloquea nada, no se esconde nada y la pantalla es
la de siempre).

### 1 · 🔴 ANTI-DOBLE CAPTURA — la misma factura no entra dos veces a la misma guía

Daniel, textual: *«factura importada desde Etiquetas sale marcada/bloqueada en el selector de
siempre, y viceversa»*.

🩸 **El hueco.** En `/guias/nueva` hay DOS paneles que llenan los MISMOS renglones —«Facturas del
cliente» (el selector de siempre) y «Facturas etiquetadas pendientes»— y **ninguno sabía del otro**.
Lo que se descuadraba eran los **BULTOS**: el selector marca la factura pero **no suma las cajas de
la etiqueta**, así que el renglón salía con la factura puesta y los bultos en cero; y la casilla de
Etiquetas, al ver su factura ya en el renglón, se dibujaba «marcada» sin serlo — desmarcarla restaba
cajas que nunca se habían sumado.

🔴 **LA REGLA, EN UNA LÍNEA: una factura CON etiqueta viva se marca SOLO en «Facturas etiquetadas
pendientes»; una SIN etiqueta, solo en el selector de siempre.** Vive en un módulo puro,
`src/lib/guias/anti-doble-captura.ts`, que leen los dos paneles — ninguna pantalla reimplementa la
regla.

- **Dirección 1 (Etiquetas ⇒ selector).** La factura con etiqueta pendiente sale con la casilla
  **apagada** en «Facturas del cliente», marcada si ya está en la guía, y con el porqué a la vista:
  **«Ya viene de Etiquetas · 14 cajas»** cuando ya entró, **«Se marca en Etiquetas · 14 cajas»**
  cuando todavía no. El freno está **también en el toque** (`toggle` pregunta la regla), no solo en
  el `disabled` que se ve.
- **Dirección 2 (selector ⇒ Etiquetas).** Si la factura de una etiqueta ya está en un renglón y **no
  la puso ese panel** —la marcó el selector, o alguien la escribió a mano—, su casilla sale bloqueada
  con **«Ya está marcada abajo, en «Facturas del cliente»»**.

🔴 **ESTO FRENA, Y «Ya salió en GT-XXX» SOLO AVISA — y la diferencia está escrita en el comentario
del módulo.** Aquel aviso habla de **otra guía, ya firmada, de otro día**: el sistema puede afirmar
«ya salió» pero no lo contrario (hay facturas sin guía que son mostrador o retiro en bodega), y a
veces una factura vuelve a salir de verdad; por eso avisa y la casilla se marca igual — Daniel, *«el
ya salió no me molesta»*. Esto otro es **la misma guía que se está armando ahora**, con la cuenta de
bultos abierta: no hay lectura del negocio en que la misma factura entre dos veces al mismo
despacho. Por eso frena, y dice en la fila por qué.

🔑 **Qué está marcado se sigue DERIVANDO de los renglones.** Lo único que se guarda aparte es **quién
lo marcó** (el conjunto `mias` del panel), porque el renglón no guarda de dónde salió cada número.
Marcada = está en el renglón **y** la marcó ese panel, así que **borrar una fila a mano la desmarca
sola**, exactamente como en la Fase 1. Y lo que se ata al guardar sale de `idsParaAtar`, que exige
las dos cosas: una factura puesta por el selector **no se ata a ninguna etiqueta**.

🔴 **UNA SOLA LECTURA de la lista, y la comparten los dos paneles** (`useEtiquetasVivas`, leída por
`GuiaForm`). Dos lecturas de lo mismo se pueden separar —una llega y la otra no— y entonces un panel
bloquearía y el otro no. ⚠️ El pareo es por **`empresa_key` + `switch_factura_id`** (el id REAL de
Switch), nunca por el número de factura: sin la empresa en la clave se bloquearía una factura ajena,
porque los secuenciales se repiten entre empresas.

### 2 · «Corregir bultos» lleva directo a reimprimir el juego completo

🩸 `ModalCorregir` guardaba y cerraba. Si alguien corrigió de 14 a 16 cajas, **las 14 etiquetas ya
pegadas dicen «de 14» y las cajas 15 y 16 no existen en papel — y nadie se lo decía.** Ahora guardar
abre `ModalReimprimir` con **el juego completo ya elegido** y un aviso arriba: *«Eran 14 cajas y
ahora son 16: las etiquetas impresas quedaron mal. Imprime el juego completo.»* El texto es una
función pura (`avisoDeReimpresion`) y **devuelve `null` si el número no cambió**: una frase de más
tapa los datos. El modal abre con las cajas NUEVAS, no con las viejas — la etiqueta que devuelve el
servidor manda.

### 3 · El PDF se ABRE en pestaña nueva, no se baja

Daniel: *«abrir el PDF en pestaña nueva (inline), no descargar. Igual que "Ver PDF" de Catálogos»*.

🔴 **LA TRAMPA DE iOS, Y ES LA DE LA CASA.** Safari solo deja abrir una ventana que nace **dentro del
gesto**: si entre el clic y el `window.open` hay un `await` —el `import()` de jsPDF, o el POST que
guarda la etiqueta—, la cuenta del gesto ya se cerró y la pestaña se bloquea **sin decir nada**. Es
la misma piedra que ya estaba escrita en `imprimir-pdf.ts` y en la nota de entrega de Marketing.
Por eso `src/lib/guias/pdf-en-pestana.ts` hace el orden al revés de como se escribiría solo:
**primero la pestaña vacía, después el trabajo lento**, y al final se le pone la dirección del blob.
En el alta, la pestaña se abre **antes del POST**, no después: todas las validaciones de ese botón
son sincrónicas a propósito.

⚠️ **Catálogos abre una URL del SERVIDOR; acá el PDF se arma en el navegador**, así que la dirección
sale de `output("bloburl")`. Mismo resultado para quien mira, otro camino — dicho en el comentario
para que nadie crea que se copió mal.

🔴 **Y si no se puede, el papel igual sale**: pestaña bloqueada → se intenta la abierta directa con
la dirección ya en la mano; si tampoco → **se baja el archivo**, como en la Fase 1. Si el servidor
dijo que no, la pestaña vacía **se cierra sola**. El toast pasó de «revisa tu carpeta de descargas» a
«se abrieron en otra pestaña».

### 4 · El selector para etiquetar ya no ofrece lo ya etiquetado

Daniel: *«Reimprimir/corregir solo desde la lista de la pestaña»*. 🩸 Las facturas ya etiquetadas
salían con un chip verde y, al darle a Imprimir, el servidor contestaba **409**: la pantalla ofrecía
un camino que no llevaba a ningún lado. Ahora **no se dibujan** (`facturasParaEtiquetar`), y 🔴 **se
dice cuántas se escondieron y dónde están**: *«3 facturas de este cliente ya están etiquetadas —
míralas en la lista»* (o la frase en singular). Esconder en silencio haría creer que una factura se
perdió. Con TODAS escondidas se dice entero, en vez de dejar un hueco mudo. ⚠️ Una factura **sin id
de Switch nunca se esconde**: no se la puede parear. La tarjeta «Ya etiquetada · 14 cajas» del panel
**se queda**: es la respuesta al 409 del servidor cuando alguien etiquetó desde otra pantalla.

### 5 · El copy de Switch, como lo dictó Daniel

Verbatim: **«¿No aparece la factura de hoy? Tráela de Switch»** (`TEXTO_TRAER_DE_SWITCH`). Antes
decía «¿No está la factura de hoy? El detalle de Switch entra una vez al día» — una explicación del
mecanismo donde hacía falta una pregunta y qué hacer. ⚠️ El botón sigue diciendo «Traer de Switch
ahora»: no se tocó. 🔄 **Ese botón pasó a «Actualizar ahora» horas después, el mismo 18-sep-2026**
(la palabra de la casa); **la frase de Daniel NO cambió**.

### Lo que NO se tocó

- El **índice único parcial** `(empresa_key, switch_factura_id) WHERE NOT deleted` y el
  `deleted NOT NULL DEFAULT false`: como estaban.
- El **tope de 300 cajas**, los roles, `GUIAS_ATAJOS_NUEVOS` y el fallar-abierto.
- **La migración no se corrió.** Nada se escribió en producción.
- El payload de `POST /api/guias` y la forma de `guia_items`: idénticos.

### Candados

- `src/__tests__/lib/guias-etiquetas-una-sola-vez.test.ts` — la parte pura: las dos direcciones del
  anti-doble captura, que una frena y la otra avisa, el aviso de reimpresión, el orden
  pestaña-antes-del-`await` (probado por orden de llamada, no por texto), lo escondido y el copy.
- `src/__tests__/components/guias-etiquetas-fase1b.test.tsx` — las pantallas dibujadas y tocadas: la
  casilla apagada con su motivo en los dos paneles, corregir 16 abriendo «Reimprimir» con el juego
  completo, el conteo de escondidas y la frase de Switch.
- Mutaciones: `scripts/_mutar-candados-etiquetas-fase1b.sh` — **19 mutaciones, 19 cazadas**, 2
  controles en verde.

### ⚠️ Lo que queda pendiente de Daniel (Fase 1b)

1. **Correr la migración `20261207120000`.** Sigue pendiente, y hasta que corra nada de esto se ve.
2. ~~El botón sigue diciendo **«Traer de Switch ahora»** al lado de la frase nueva. Si le suena
   repetido, es un cambio de una palabra.~~ **RESUELTO el 18-sep-2026** — Daniel: *«¿no prefieres
   Actualizar ahora?»*. Ver la sección de abajo.
3. Una factura con etiqueta viva queda bloqueada en el selector **aunque no se quiera usar la
   etiqueta**. Para meterla a la guía sin sus cajas hay que borrar la etiqueta primero. Es
   deliberado; si algún día hace falta la salida, es otra decisión.

---

## 🔴 Guías — UNA SOLA PALABRA PARA «TRAER DATOS FRESCOS»: «Actualizar ahora» (18-sep-2026)

### Qué decidió Daniel

Mirando el botón que Etiquetas estrenó el día anterior:

> «¿no prefieres Actualizar ahora?»

### 🩸 Eran TRES palabras para la MISMA acción

| Dónde | Decía |
|---|---|
| CXC · Catálogos · Proveedores · Referencia · Multifashion (`SyncNowButton`) | **«Actualizar ahora»** |
| Guías, en el selector de facturas de Nueva guía (`FacturasDelCliente.tsx`) | «Buscar otra vez» |
| Etiquetas (`EtiquetasView.tsx`), estrenado el 17-sep | «Traer de Switch ahora» |

Los tres hacen lo mismo para quien los toca —ir a buscar datos frescos y volver a dibujar la
pantalla— y los dos de Guías llaman a la MISMA ruta (`POST /api/guias/facturas-hoy`). Tres nombres
no le enseñan nada a nadie: le hacen dudar de si son tres cosas distintas.

### Cómo quedó

- Las dos palabras viven en **`src/lib/ui/actualizar-ahora.ts`** (`TEXTO_ACTUALIZAR_AHORA` ·
  `TEXTO_ACTUALIZANDO`), con el porqué escrito ahí, **para que nadie estrene una cuarta**. Los TRES
  botones —los cinco módulos incluidos— la leen de ahí; ninguno la teclea.
- Etiquetas: **la frase de Daniel NO se tocó** — sigue siendo *«¿No aparece la factura de hoy?
  Tráela de Switch»* (`TEXTO_TRAER_DE_SWITCH`), y al lado el botón dice **«Actualizar ahora»**. El
  aviso de la factura sin número interno también pasó a decir «Toca «Actualizar ahora»».
- Nueva guía: el tercer pedazo del pie de una línea pasó de «Buscar otra vez» a **«Actualizar
  ahora»**; mientras corre dice «Actualizando…» (decía «Buscando…»).

### ⚠️ Lo que NO se tocó, y es de verdad otra cosa

**«Traer ahora» de Asistencia** (`EstadoReloj.tsx`). Ése no lee nada: le deja un pedido a una PC
concreta para que EMPUJE las marcaciones de SU reloj cuando vuelva a mirar el buzón. Distinta
acción, distinto nombre, y su texto está explicado en su propio archivo.

### Lo que NO cambió

Ni una ruta, ni un cooldown, ni un permiso, ni el payload de nada. Es TEXTO: los dos botones llaman
al mismo `POST /api/guias/facturas-hoy` de siempre y recargan la misma lista.

### Candados

`src/__tests__/lib/actualizar-ahora-una-palabra.test.ts` — las dos palabras letra por letra, que los
tres botones las importen en vez de teclearlas, **un barrido sobre `src/**` que prohíbe que «Buscar
otra vez» y «Traer de Switch ahora» vuelvan a dibujarse**, la excepción de Asistencia y la frase de
Daniel intacta.

Cambiaron de dirección, con nota fechada: `guia-form-marcar-facturas.test.tsx` ·
`guias-varios-clientes-y-dias.test.tsx` · `guias-etiquetas.test.ts`.

**Verificado por mutación** junto con el otro cambio de texto del día:
`scripts/_mutar-candados-una-palabra-y-la-linea.sh` — **12 mutaciones, 12 cazadas**, 0 corridas
muertas, **2 de 2 controles en verde**.

---

## 🔴 Guías — EL REDISEÑO DE LA ETIQUETA, Y LAS DOS PESTAÑAS QUE SE SIENTEN FAMILIA (18-sep-2026)

Dos cambios de **PANTALLA** aprobados por Daniel el mismo día. **Ninguno mueve un número**: ni un
total, ni un bulto, ni una fila de `guias_etiquetas`, ni un campo del payload. Lo que cambia es cómo
se ve el papel y cómo se acomoda una barra.

---

### 1 · La etiqueta, con el mockup que hizo Daniel

Daniel dibujó su propia versión de la etiqueta y **es mejor que la que se había construido el día
anterior**. Se copió tal cual, con dos ajustes que él aprobó.

#### 🩸 Qué estaba mal, mirando el papel de verdad

La etiqueta se lee **parada, a un metro, encima de una caja**, en una bodega. Eso obliga a que el
ojo encuentre el dato sin leer palabras. La versión del 17-sep no lo hacía:

| | Cómo estaba | Cómo quedó |
|---|---|---|
| Factura | `Factura 11-000002558` — el rótulo pegado al dato, en la misma línea y del mismo tamaño | **«Factura»** chico y gris ARRIBA; debajo `11-000002558` en negrita |
| Cliente | `Nova Lux, S.A.` grande, sin rótulo | **«Cliente»** chico y gris arriba; debajo `NOVA LUX, S.A.` |
| Destino | `Destino: Paso Canoas` — rótulo pegado **y el texto más chico que el cliente** (2,2 % contra 3,3 % del ancho de la hoja) | **«Destino»** arriba; debajo `PASO CANOAS`, **tan grande como el cliente** |
| Caja | `CAJA 1 de 4` en una sola línea, flotando abajo sin separador | una **raya** horizontal, debajo **«CAJA»** chico y espaciado, y debajo `3 de 14` enorme — todo centrado |
| Fecha | `18-09-2026` | **`18 sept 2026`** |
| Empresa | grande, negrita, con su raya debajo | **no se tocó** |

#### Las razones, una por una

- 🔴 **EL RÓTULO VA ARRIBA DEL DATO.** Pegado al lado, el ojo tiene que leer la palabra para llegar
  al número. Arriba y en gris, se salta y se lee el dato solo.
- 🔴 **EL DESTINO ES TAN GRANDE COMO EL CLIENTE.** Son **dos lectores distintos**: quien RECIBE
  busca el cliente; quien CARGA EL CAMIÓN ordena las cajas por destino. Achicar uno de los dos deja
  a medio proceso leyendo de cerca. En el código **no son dos constantes**: `F_DESTINO = F_CLIENTE`,
  para que nadie pueda achicar uno sin achicar el otro.
- 🔴 **«CAJA» Y SU NÚMERO, SEPARADOS.** El número de caja es lo que se busca de lejos, y la palabra
  «CAJA» no aporta nada a esa distancia. Ahora la palabra es un rótulo chico y espaciado, el número
  es lo más grande del papel, y una raya separa el bloque del resto. En el módulo puro son **dos
  textos** (`ROTULO_CAJA` y `numeroDeCaja`), no una línea que alguien pueda volver a juntar.
- 🔴 **EL NÚMERO SE ANCLA AL BORDE DE ABAJO**, no al final del destino: un nombre de cliente que se
  parte en dos líneas **no mueve el número de caja**. Medido en el PDF generado: con «Nova Lux,
  S.A.» y con «Comercializadora Internacional de Calzado y Accesorios del Istmo», la `y` del
  `3 de 14` es **idéntica**.
- 🔴 **LA FECHA EN EL FORMATO DE LA CASA.** `fechaDeLaEtiqueta` armaba a mano un `DD-MM-AAAA` que era
  **el único del sistema que se leía así**; ahora delega en **`fmtDate`** (`src/lib/format.ts`), el
  mismo que escribe las fechas de la guía, los pedidos, las comisiones y los reclamos. ⚠️ Sale
  **«18 sept 2026»** (con la «t» de `sept`), que es lo que `fmtDate` produce en `es-PA` — el mockup
  decía «18 sep»: manda la consistencia con el resto del papel, no el mockup. La **validación se
  queda**: lo que no es una fecha calendario sale **vacío**, nunca un «Invalid Date» encima de una
  caja.
- **El cliente y el destino se escriben en MAYÚSCULAS**, como la empresa — es el mockup de Daniel, y
  a un metro se lee mejor.

#### Cómo quedó el código

- Los tres campos salen de **UNA sola función**, `bloqueDeCampo` (`src/lib/guias/pdf-etiquetas.ts`):
  dibuja el rótulo gris arriba y el dato abajo, parte el texto largo y lo corta con puntos
  suspensivos. Así **nadie puede volver a pegar un rótulo al lado del dato en uno solo de los tres**.
- Los tamaños siguen **derivados del ancho de la hoja**, como antes: empresa 3,1 % · fecha 1,5 % ·
  rótulo 1,4 % · factura 2,2 % · cliente 3,1 % · destino = cliente · «CAJA» 1,6 % · el número 5,6 %.
- ⚠️ **jsPDF mide el ancho contando el espaciado del ÚLTIMO carácter**, que no se dibuja: sin
  descontarle medio espacio, «CAJA» quedaba 1 mm a la derecha del centro, y se notaba justo encima
  del número, que sí cae centrado.

#### Lo que NO se tocó

Sigue siendo **jsPDF**, **hoja carta partida en cuartos**, **4 por hoja**, con las **líneas de corte
punteadas** que se dibujan aunque queden cuartos en blanco. **UN SOLO GENERADOR**: reimprimir una
caja es el mismo dibujo con una lista de un elemento. **SIN transportista, SIN piezas, SIN código de
barras, SIN la dirección del directorio.** Y el encabezado de la empresa con su raya, igual.

---

### 2 · Las dos pestañas se sienten familia

> «siento que ambos tabs deben tener el mismo layout, que se sientan familia» — Daniel, 18-sep-2026

#### 🩸 No se parecían

| | Guías | Etiquetas (como estaba) |
|---|---|---|
| Fila 1 | las acciones, **arriba a la derecha**: `Seleccionar` · `↓ Excel` · **`Nueva Guía`** (negro) | — |
| Fila 2 | el **buscador** estirado y sus chips | — |
| Fila única | — | buscador **+** dos filtros **+** el botón negro: **cinco cosas en una fila** |

Con el buscador estirado, **«＋ Etiquetar una factura» —la acción principal de la pestaña— quedaba
al final de la derecha, detrás de dos chips**, en un sitio distinto al de Guías.

#### 🔴 Que ETIQUETAS tome la forma de GUÍAS, no al revés

Guías lleva **dos meses en uso** y su acomodo es el del resto del sistema. Etiquetas nació **ayer**.
Mover la que ya usan todos los días para acomodar a la nueva es el cambio caro y sin ganancia.

Quedó así, con las MISMAS clases de `GuiasList`:

- **Fila 1**, `flex items-center justify-end … flex-wrap gap-4`: la acción, con **«＋ Etiquetar una
  factura»** como botón negro al final. (Etiquetas no tiene «Seleccionar» ni «↓ Excel»; cuando los
  tenga, entran a esta misma fila.)
- **Fila 2**, `flex flex-wrap items-center gap-4`: el **buscador estirado** —`flex-1` con el mismo
  tope `max-w-sm` de Guías— y, juntos, los filtros **«Pendientes de guía · N»** y **«Todas · N»**.

#### ⚠️ El ORDEN de las pestañas NO cambió

Daniel preguntó si Etiquetas debía ir de primero y quedamos en que **no**: el orden de las pestañas
sigue **lo que más se abre**, no el orden del proceso. Hoy son **257 guías contra 1 etiqueta**. Si en
un mes resulta que bodega entra a Etiquetas todos los días y a Guías casi nunca, se cambia — pero
**con el dato, no con la intuición**. La pestaña no se esconde: está al lado y se ve.

---

### Candados

**`src/__tests__/components/guias-etiqueta-rediseno.test.tsx`** — 24 casos.

🔑 **El PDF se arma DE VERDAD en la prueba**: no alcanza con leer el archivo. Un `setCharSpace` que
no existiera reventaría recién al tocar «Imprimir», delante de la secretaria. La prueba genera el
papel, saca del flujo del PDF los textos **en el orden en que se dibujaron** (`(…) Tj`) y sus
**coordenadas** (`x y Td`), y exige:

- los diez textos, en el orden del mockup: `FASHION SHOES` · `18 sept 2026` · `Factura` ·
  `11-000002558` · `Cliente` · `NOVA LUX, S.A.` · `Destino` · `PASO CANOAS` · `CAJA` · `3 de 14`;
- que **cada rótulo se dibuje antes de su dato**, que el dato quede **debajo** (menor `y`) y que los
  seis compartan el **mismo margen izquierdo** (misma `x`, al cuarto decimal);
- que **ninguna** línea del papel sea `Factura …`, `Destino: …` ni `CAJA … de …`;
- que «CAJA» y su número estén **centrados en el mismo eje** y que el número **no se mueva** cuando
  el nombre del cliente ocupa dos líneas;
- que el número de caja sea **el texto más grande** del papel y el rótulo gris el más chico.

Y en la pantalla: que el botón negro viva en una fila propia con `justify-end` —comparada contra la
clase real de `GuiasList`—, que **no comparta padre con el buscador**, que el buscador se estire con
el mismo tope y que los dos filtros vivan en su fila, contando bien; más que **Guías siga primero**
en la lista de pestañas.

**Cambió de dirección, con nota fechada** (no se borró): `guias-etiquetas.test.ts` — «CAJA» y su
número pasaron a ser dos textos, y la fecha al formato de la casa.

**Verificación por mutación**: `scripts/_mutar-candados-etiqueta-rediseno.sh` — **20 mutaciones, 20
cazadas**, 0 corridas muertas, **2 de 2 controles en verde**.

### ⚠️ Lo que queda pendiente de Daniel

- **Ver la etiqueta impresa de verdad**, sobre una caja: los saltos verticales están calculados, no
  medidos con una regla contra el papel salido de la impresora.
- Etiquetas todavía **no tiene «Seleccionar» ni «↓ Excel»**; si algún día los pide, entran a la fila
  de acciones que este cambio dejó armada.

---

## 🔴 Guías — LA LISTA SE LEE SOLA, Y EL CHIP «Definir» DEJA DE REBOTAR (19-sep-2026)

Daniel revisó la auditoría de Guías y aprobó de una tanda. Dos cosas había que investigarlas primero.

### 1 · El bug del chip «Definir» — no era un modal, era la lista entera desapareciendo

Daniel, textual: *«al elegir definir, se me abre una pantalla y se vuelve, hay un bug»*.

🩸 **LA CAUSA.** `GuiasConfiguracionView.cargar()` hacía `setCargando(true)` en **cada** relectura, y el render es
`{cargando ? <div>Cargando…</div> : …la lista…}` — o sea que «Cargando…» **REEMPLAZA la lista entera**. Tocar
«Definir» disparaba `POST → cargar()`, y en ese intervalo los grupos de clientes desaparecían todos, la página se
encogía de miles de píxeles a una línea, **el navegador recortó el scroll al alto nuevo** y al volver la lista uno
quedaba arriba del todo, lejos del cliente que estaba tocando. Eso es la «pantalla que se abre y se vuelve».

Pasaba igual con «el de siempre», «Quitar» y guardar una edición: las cinco escrituras llamaban `cargar()`.

**Reproducido leyendo el código y comprobado montando la pantalla**: con el GET de la recarga colgado a propósito,
`grupo-D-35` no existía en el DOM y el texto de la tarjeta era `Destinos por cliente ＋ Agregar destino Cargando…`.

🔴 **EL ARREGLO.** `cargar(silenciosa)`: «Cargando…» es solo de la PRIMERA lectura, cuando de verdad no hay nada que
mostrar. Las relecturas de después son calladas — la lista se queda en pantalla y se actualiza donde cambió. Y una
relectura callada que falle **no borra lo que ya estaba**: se dice el error arriba y los datos viejos siguen a la vista.

⚠️ Las otras dos tarjetas de la pantalla (`DestinosListaConfig`, `TransportistasConfig`) nunca tuvieron el defecto:
su «Cargando…» sale **al lado** de la lista, no en su lugar.

Candado: `guias-configuracion-pantalla.test.tsx` mira el estado INTERMEDIO. Verificado por mutación (volver a
`cargar()` lo pone rojo).

### 2 · «El de siempre» — el diagnóstico (SIN implementar: espera a Daniel)

Daniel: *«veo como que innecesario el botón de "el de siempre", ¿qué hace? ¿se puede simplificar eso, que sea más
entendible, config y ya?»*

Lo que hay hoy en **Guías › Configuración**, tres tarjetas seguidas que se parecen y no son lo mismo:

| Tarjeta | Tabla | Qué es | Dónde se ve |
|---|---|---|---|
| **Destinos por cliente** | `guias_destino_cliente` | los destinos **de un cliente**, con UNA casilla «el de siempre» por cliente | botones bajo el campo Dirección + autollenado al elegir el cliente |
| **Destinos que ofrece el campo Dirección** | `guias_destino_lista` | la lista **del equipo**, sin dueño | botones del campo Dirección para cualquier cliente |
| **Transportistas** | `guias_transportistas` | quién lleva | desplegable de transportista |

🔑 **Lo que confunde no es la casilla: es que la palabra «destino» nombra dos cosas distintas en la misma pantalla**,
una debajo de la otra, con el mismo molde visual. Y encima la casilla «el de siempre» va **pegada al dato**, con un
rótulo de tres palabras que no dice qué pasa si se apaga.

**La propuesta (5 líneas, pendiente de que Daniel la apruebe):**
1. La casilla deja de ser casilla y pasa a ser una **marca de UNA palabra en el renglón**: el destino marcado dice
   **«Siempre»** y los otros ofrecen **«Poner siempre»** — lo que se lee es el estado, no una pregunta.
2. El texto de ayuda del grupo (`comoSeUsa`) **sube al renglón marcado**: «Se llena solo al elegir el cliente».
3. La tarjeta de arriba se rotula **«Dónde entrega cada cliente»** y la de abajo **«Direcciones que sugiere el
   sistema»** — dejan de llamarse las dos «destinos».
4. Las dos listas **NO se fusionan** (regla vigente): son dueños distintos y permisos distintos.
5. Nada de esto toca la base ni lo que se guarda: es rótulo y ubicación.

### 3 · «Despachado por»: Jorman entra a la lista

Daniel: *«agrégame a Eloyn y a Jorman a esa lista»*. Eloyn ya estaba desde el 14-sep-2026; entró **Jorman**.

🔴 **El campo NO viene preseleccionado**, y Daniel lo dijo expreso: *«porque puede que alguien deje ese por error»*.
Agregar un nombre a la lista es OFRECERLO, nunca ponerlo.

⚠️ **Dos hallazgos que Daniel tiene que decidir:**
- El **＋** de «DESPACHADO POR» **sí funciona** y el nombre nuevo **sí queda guardado para la próxima**… pero en
  `localStorage` (`fg_entregadores`), o sea **en ese navegador y nada más**: lo que agrega Angela no lo ve Andrea, y
  no se puede quitar desde ninguna pantalla. Es el MISMO defecto que la lista de destinos tuvo hasta el 7-sep-2026,
  cuando pasó a `guias_destino_lista`. Por eso Jorman va en la lista del código y no en el ＋.
- 🩸 **El campo NO arranca vacío hoy.** `useGuiaFormState` lo inicializa con `localStorage.getItem("fg_last_entregado_por")`,
  o sea **con el último despachador que se usó en ese navegador** — que es exactamente el riesgo que Daniel nombró.
  **No se tocó**: quitarlo cambia una pantalla que él no pidió cambiar. Decisión pendiente.

### 4 · La lista: encabezados, fecha, pie, borde y el aviso que dejó de gritar

- **Encabezados de columna** (solo `lg+`; debajo manda la tarjeta, donde cada dato ya va con su palabra). 🔴 Las
  anchuras pasaron a constantes (`COL_*`, `FILA_ESCRITORIO`) que leen **la fila Y el encabezado**: escribirlas dos
  veces era garantizar que un día dejaran de coincidir, y una tabla desalineada miente sobre qué es cada número. El
  candado exige que el encabezado **no escriba ni un ancho a mano**.
- **Columna de FECHA.** Se había ido el 5-sep-2026 porque «el encabezado del día ya la dice» — y ese encabezado dice
  «Hoy · Ayer · Esta semana · Este mes», así que dentro de «Este mes» no había forma de saber el día sin abrir la guía.
- **El pie dice «47 guías de 236»** (`textoPieDeLista`), no «236 GUÍAS»: la lista abre con el último mes y el resto
  espera detrás de un botón. Con todo a la vista vuelve a ser un número solo. ⚠️ **El total de BULTOS no se tocó**:
  sigue contando todas las filtradas — decisión pendiente de Daniel si quiere que siga a lo que se ve.
- **El borde de color, solo cuando hay algo que decir.** El verde de «despachada» salía en las 236 filas, la MISMA
  razón por la que el chip verde ya se había retirado el 5-sep. Queda el ámbar de lo que espera; lo despachado lleva
  borde transparente y **el hueco de 4 px se conserva** para que las filas no bailen. 🩸 Y se borró la rama que
  pintaba de AZUL los estados `Confirmada` y `Despachada`: **no existen ni existieron nunca** (el flujo real es
  «Pendiente Bodega» → «Completada»).
- 🔴 **El aviso no grita y NO EMPUJA NADA.** Daniel: *«veo desorden más que nada cuando falta N de transportista, que
  la falta no se vea tan ruidosa»*. Eran dos chips ámbar con fondo, borde y el texto entero **en medio de la fila**:
  la fila con aviso empujaba sus columnas ~95 px y quedaba desalineada de las de arriba y las de abajo. **El desorden
  no era el color — era que la fila con aviso no se parecía a las demás.** Ahora es un punto ámbar con el texto en
  `title` y en `sr-only`, y **su columna existe SIEMPRE, con o sin aviso**. En el teléfono el aviso se lee entero,
  pero sin fondo. ⚠️ **QUÉ se avisa y CUÁNDO no cambió**: las mismas dos funciones, juntas en
  `lib/guias/avisos-de-la-fila.ts` para que la pantalla y su candado lean lo mismo.

### 5 · Buscar una guía vieja la ENCUENTRA

🩸 La ventana del último mes se aplicaba **DESPUÉS** del buscador: buscar una guía de hace tres meses dejaba la lista
VACÍA y la única coincidencia esperaba detrás de «Ver guías más viejas (1)» — un botón que dice «más viejas» cuando
lo que hay detrás es justo lo que se acaba de pedir.

🔴 Con algo tecleado, **la ventana se abre entera** (`partirGuiasParaLaLista`). ⚠️ Se abre la VENTANA, no el filtro:
lo que no coincide sigue sin salir. Sin nada tecleado, todo como siempre.

### Candados

`guias-lista-que-se-lee-sola.test.tsx` (nuevo, de CONDUCTA: se renderiza y se lee el DOM) ·
`guias-configuracion-pantalla.test.tsx` (el estado intermedio de la relectura).
**Verificado por mutación: 6 de 6 cazadas** — borde verde de vuelta · la columna del aviso volviéndose condicional ·
la fecha fuera de la fila · el pie volviendo a «2 guías» · el buscador volviendo a recortar · `cargar()` sin el
`silenciosa` —, con el control sin mutar en verde.

**Tres candados cambian de dirección, con nota fechada adentro:** el borde verde (`guias-sin-rechazo`), la fecha fuera
de la fila y el pie (`guias-panel-que-se-lee`), y las anchuras que ahora se leen de las constantes
(`guias-lista-834-columnas`). `guias-numero-transp-no-bloquea` **sigue la marca a su módulo nuevo**: se mudó, no se fue.

---

## Lo que decía CLAUDE.md hasta el 14-sep-2026 (movido acá, verbatim)

> El 14-sep-2026 CLAUDE.md pasaba de 333 mil caracteres (el tope del harness es 150 mil) y las instrucciones se cortaban a la mitad. Se dejó ahí un resumen de las reglas vigentes y el texto completo —mediciones, citas de Daniel, candados y mutaciones— se movió acá sin cambiar una palabra.

### Guías — [docs/postmortems/guias.md](docs/postmortems/guias.md)

- Una guía **Completada está bloqueada para edición**: el PUT la rechaza. Ese candado no se toca.
- **DOS excepciones que NO miran el estado**, cada una escribe UNA columna de UNA línea acotada con `.eq("guia_id", id)`: `PATCH /api/guias/[id]/cliente` y `PATCH /api/guias/[id]/numero-transp`.
- En una guía despachada se corrigen **TRES campos y nada más**: N° del transportista · cliente · facturas. **Los bultos NO** — es lo que el transportista firmó. Fuente única `src/lib/guias/campos-editables.ts`, leída por el formulario, el endpoint y el candado.
- **El cliente vive en `guia_items.cliente_codigo`, uno por renglón.** `receptor_nombre` es quien FIRMA, no el cliente. Elegir cliente **no es obligatorio** (62% de los renglones van a un destino que no está en el directorio).
- El **N° del transportista es POR LÍNEA** y **NO bloquea** el despacho. Placa, «recibido por», cédula y **las dos firmas SÍ** bloquean.
- **Entrega directa** = nuestro propio camión: no lleva placa ni transportista, y un `"0"` pelado se imprime como vacío (`sinCeroPelado`).
- **La lista NO despacha ni edita: solo LEE, nunca escribe una guía.** Ni por swipe ni desplegando un formulario; sus botones solo navegan (editar y despachar viven en `/guias/[id]`). Al tocar Guías se dispara el refresco de facturas de hoy (4-sep-2026, Daniel: «¿por qué no se puede hacer al apretar guías? Prefiero eso.») — una lectura corta de Switch que no toca una sola guía; el candado exige que sea la ÚNICA salida que no es lectura.
- Las sugerencias de cliente **NUNCA atan solas**, ni con un único candidato. El pareo es **exacto y normalizado, nunca por parecido**: `Outlet Duty Free N2` y `N3` son tiendas distintas.
- 🔴 **El DESTINO se autollena con «EL DE SIEMPRE»** (4-sep-2026, mockup final: «dale aprobado»; Daniel: «sí correcto, con entrega Sport Corner como default, que elija si quiere el otro sino»): cada cliente puede tener UN destino marcado así — en `guias_destino_cliente.el_de_siempre` y en la constante — y ESE se llena solo al elegir el cliente, **aunque tenga varios** (D-26: Sport Corner Calidonia solo; «Chorrera» de botón); sin ninguno marcado, nada (D-142). Un cliente SIN definición autollena su destino **único** de la historia agrupada (Daniel: «no quiero definir cliente por cliente…»). Lo escrito no se pisa y el pareo por parecido sigue prohibido. Detrás de `GUIAS_ATAJOS_NUEVOS`.
- El formulario **no guarda si nada cambió** (`cambios-form.ts`): cargar la guía no puede producir una diferencia contra sí misma.
- **Al crear, el cliente se elige UNA vez y se MARCAN sus facturas** (4-sep-2026, «va»): puente por CÓDIGO (`switch_clientes`, nunca por nombre), solo las 6 del grupo por inclusión, solo tipo `Factura`; «ya salió en otra guía» es **aviso, nunca bloqueo**; elegir cliente **sigue sin ser obligatorio** y el payload que se guarda **no cambia**. La lista abre con **los últimos 3 días CON factura** (no de calendario), cada día con su encabezado en palabras y «Ver más días» +3 — medido: 77% de las facturas usadas en guías salen del último día facturado, 95% de los últimos 3. Todo cuelga de **`GUIAS_ATAJOS_NUEVOS`** (`src/lib/guias/atajos-facturas.ts`): en `false`, la pantalla es exactamente la de antes.
- 🔴 **Son DOS caminos y nada más: factura o «Traslado»** (4-sep-2026, Daniel: «que en factura salga traslado»; descartó «Factura pendiente» y «Sin factura»). El Traslado es **del ENVÍO, no del cliente**, escribe el TEXTO `Traslado` en el mismo campo `facturas` — y así sale en el papel, el PDF y el Excel — y **la empresa se elige a mano** (no hay factura que la diga). Los 58 renglones viejos con `0000` **no se tocan**.
- **La dirección de un renglón es el DESTINO del envío, no la dirección del cliente** (4-sep-2026): `clientes_master` no tiene esa columna y el campo sigue siendo **texto libre**. Bajo el campo hay **botones con los destinos de ese cliente** — los **definidos** primero (ver el bullet de abajo; D-142 Sporting Shoes con 8 y tienda opcional «Westland · tienda 6»), el resto por historia (agrupado **exacto**, grafía más usada, máx. 6). **Los botones se tocan, nunca se aplican solos**; qué se autollena lo decide «el de siempre» (bullet de arriba). Cuelga del MISMO `GUIAS_ATAJOS_NUEVOS` y no cambia lo que se guarda.
- 🔴 **Los destinos definidos viven en la tabla `guias_destino_cliente` y se administran en Guías › Configuración** (4-sep-2026) — pestaña a pantalla completa en `/guias`, **admin Y secretaria** (Daniel: «configuraciones también deja a secretaria»); bodega y vendedor, 403. Nació de dos correcciones textuales: *«city shoes → Calle 19 Central, al lado de la joyería Super Oro. Y Nine Sport en Calle 19 Central.»* — antes cada corrección necesitaba un despliegue. **Precedencia en UNA función** (`destinosDefinidosPara`, `destinos-clientes.ts`): **tabla → constante `DESTINOS_DEFINIDOS` (la red mientras la migración `20260918120000` no corra; las dos correcciones también están ahí) → histórico agrupado**. Soft delete **firmado, NUNCA DELETE**; única entre activas; RLS service_role. Cada fila lleva su marca **«el de siempre»** (columna `el_de_siempre`, a lo sumo UNA activa por cliente — índice parcial; marcar una apaga las demás en el servidor). La pantalla **no toca `guia_items`**: el histórico solo se LEE, como ayuda para promover un destino **de un toque — nunca solo**. Candados: `guias-destinos-precedencia.test.ts` · `guias-destinos-config-route.test.ts` · `guias-configuracion-pantalla.test.tsx`.

**La limpieza del 5-sep-2026** (13 puntos aprobados uno por uno; mapeo en `docs/mapas/guias.md`).

- 🔴 **El número de factura se GUARDA COMPLETO y se MUESTRA CORTO.** Daniel: *«¿Sugieres agregar la factura completa pero que solo se refleje los últimos 4 dígitos?»* → sí. El atajo guarda `11-000002534`; el papel, el PDF, el Excel y la pantalla dicen `2534` (`facturasParaMostrar`). 🔴 **El aviso «ya salió en otra guía» compara los ÚLTIMOS 4 DÍGITOS DENTRO DE LA MISMA EMPRESA** (`claveDeFactura`, `src/lib/guias/numero-factura.ts`): medido sobre las **10.279** facturas de 2026, acotando por empresa dan 10.279 claves distintas (**ni un choque**) y sin acotar 7.830 (**2.449 choques**). Con eso el aviso parea por fin con los renglones viejos escritos a mano. ⚠️ Solo se recorta lo que TIENE forma de secuencial de Switch (`NN-NNNNNN…`): las **12** facturas de 5 dígitos escritas a mano salen tal cual. ⚠️ `Traslado` y el `0000` viejo (**67 renglones**) dan clave VACÍA: si se indexaran, dos traslados de la misma empresa se acusarían entre sí. 🩸 Se retiró `normalizarNumeroFactura` — dos normalizaciones para lo mismo es cómo nace un pareo que no parea.
- 🔴 **`D-201 American Classics` DEJA DE OFRECERSE al armar una guía** (`CODIGOS_RETIRADOS_DE_GUIAS`, `american-classics.ts`), en las tres puertas: el renglón, el panel de facturas y «Atar cliente» — más la búsqueda, «Más usados» y la red de seguridad del selector (`codigosOcultos`). Medido: D-201 **no existe en `switch_clientes` en ninguna de las 6**, tiene **0 facturas** y solo **2 renglones** de agosto; `D-108 Multi Fashion Holding` está en las 6 con **49**. **No se borra nada** y **las 2 guías viejas no se tocan**. ⚠️ El nombre ya estaba resuelto desde el 9-ago-2026: el alias D-108 → «American Classics Store» vive en `lib/clientes/nombre-display.ts` (uno solo, y buscable), con candado que prohíbe repetirlo.
- 🔴 **Bodega corrige los BULTOS al despachar, y queda registro.** Daniel: *«porque bodega si al despachar cuentan más bultos de lo que puso la secretaria, quiero que lo pueda cambiar»* y *«¿queda registro?»* → sí. Una caja por renglón al lado de la del N° del transportista, **solo con la guía PENDIENTE y solo para quien puede despachar** — 🔴 **ya firmada, los bultos NO se tocan** («es lo que el transportista firmó»), y el servidor lo decide por `previous.estado`. Escribe **UNA columna de UNA línea** (`items_bultos`, acotado con `.eq("guia_id", id)`), **nunca por `items`** del PUT. El rastro: «↑ 7 → 8, bodega» en vivo y «Bultos corregidos por … : 7 → 8» después, en `guia_items.bultos_original/_corregido_por/_corregido_en` (migración `20261004120000`, **pendiente**; sin ella el número se guarda igual y la línea no se muestra) + `activity_logs`. **En el papel, el PDF y el Excel sale el número FINAL, sin la historia.**
- 🔴 **Guardar deja de reescribir la guía entera.** Medido: de **549** guardados, **407 (74%)** borraron y recrearon todos los renglones sin que nada cambiara — la guía 85 pasó por eso **45 veces en 3 h 38 min**. Con nada cambiado el botón **no llama al servidor** (`hayCambios`), y los renglones siguen viajando solo cuando cambiaron (`renglonesCambiaron`). ⚠️ **Nadie pierde acceso**: bodega sigue pudiendo cambiar el cliente de un renglón y agregar renglones (Daniel: *«quiero que bodega también pueda agregar algo si sale a último segundo»*).
- 🔴 **La línea «Cerrada en bloque el 3-ago-2026…» deja de MOSTRARSE y NO se borra de la base** (`observacionesVisibles`). Medido: **54 guías vivas** la traen, **51** solas y **3** con una observación real debajo — esas tres se conservan y se siguen viendo. Se compara la LÍNEA entera, no un pedazo. ⚠️ El campo que se EDITA sigue trayendo el texto guardado.
- 🔴 **El ámbar «Salió incompleta» solo marca lo que se puede arreglar**: guías del **10-ago-2026 en adelante** (`FECHA_BLOQUEO_DESPACHO`). Las **65** marcadas son TODAS anteriores y desde entonces son **0 de 45**; esos tres campos siguen cerrados, así que la marca acusaba sin dar salida — y el mismo ámbar marca las **22** a las que sí les falta el N° del transportista. ⚠️ Sin fecha legible se MARCA (ante la duda, se dice). ⚠️ `guiaSinNumeroTransp` **no lleva corte**: ese número sí se anota tarde.
- 🔴 **Cinco columnas RETIRADAS de `guia_transporte`** (sin lectores ni escritores): `firma_transportista` · `nombre_entregador` · `cedula_entregador` (**242 de 242 vacías**), `motivo_rechazo` (**0 filas**) y `monto_total` (**0.00 en las 242**, y viajaba al navegador en cada carga de la lista). **La columna NO se dropea** (patrón `mayor_lineas` / `cxc_favorites`): queda con su `COMMENT` (migración `20261006120000`, **pendiente**) y candado que pone el build ROJO si una migración la borra o si el código vuelve a tocarla. ⚠️ Las DOS firmas que SÍ se usan (`firma_base64`, `firma_entregador_base64`, 70% llenas) **no se tocan**.
- 🔴 **El estado «Rechazada» se retiró** (Daniel: *«quitarlo»*): **0 de 242** guías en toda la historia. `guiaYaDespachada` solo reconoce «Completada», el PATCH ya no acepta `motivo_rechazo` y los juegos frecuentes piden `.eq("estado", "Completada")`.
- 🔴 **«Compartir» manda IMAGEN hasta 6 renglones y PDF de ahí para arriba** (`formatoParaCompartir`, `MAX_RENGLONES_PNG = 6`). Daniel: *«en el grupo de WhatsApp siempre ponen compartir cuando terminan (llega en pdf)»*. Medido: **60% de las guías tienen 1 renglón, 79% tres o menos, 94% seis o menos**. El botón se sigue llamando «Compartir» y **decide solo**; **imprimir no cambió**. 🩸 La imagen se dibuja con el API 2D **sin un solo `await`** (`toDataURL`, no `toBlob`) y las firmas se **precargan al abrir la guía**: en iOS un `await` en el medio le quita el gesto a la hoja de compartir. Una firma que no esté decodificada **no se inventa**. ⚠️ `png-guia.ts` **no arrastra jsPDF**.
- **Un solo «Guardar Guía»** (el de abajo, donde vive el aviso «Falta: …»; la barra pegajosa conserva «Sin guardar / Listo, guardado») y **la caja de BULTOS arranca vacía**, sin el `0` gris que había que borrar.
- 🔴 **«Changuinola» con «u»** (Daniel: *«es changuinola»*). La lista que el formulario OFRECE (`DEFAULT_DIRECCIONES`) decía «Changinola», así que la grafía mala se tocaba y se repetía: medido, **26 renglones vivos** mal escritos contra **1** bien, mientras los dos destinos definidos de ese pueblo (D-156 y D-147) ya decían «Changuinola» — el mismo pueblo contaba como DOS destinos. Migración `20261005120000` (**pendiente**), acotada al **valor exacto**, nunca un `LIKE` suelto.
- Candados del 5-sep: `guias-numero-factura.test.ts` · `guias-american-classics.test.ts` · `guias-bultos-de-bodega.test.ts` · `guias-restos-y-ambar.test.ts` · `guias-compartir-png.test.ts` · `guias-bultos-y-guardar.test.tsx`; **50 mutaciones, 50 cazadas** (`scripts/_mutar-candados-guias-rediseno.sh`, con 2 controles).

**Cuatro defectos del 11-sep-2026** (auditoría del grupo 3; ninguno cambia lo que se guarda).

- 🔴 **«Solo pendientes» se VE y se puede QUITAR.** 🩸 El rediseño del 5/6-sep se llevó el botón «Ver pendientes / Ver todas» y dejó vivos el estado, el filtro y el enlace de ⌘K: desde `/guias?pendientes=1` la lista quedaba en **1 de 229** sin chip ni botón que lo dijera, y recargar lo volvía a aplicar — la única salida era escribir `/guias` a mano. El chip lo apaga y **limpia la dirección** (`replace`, mismo nivel): con el `?pendientes=1` puesto, recargar volvería a filtrar. Módulo puro `lib/guias/filtro-pendientes.ts`.
- 🔴 **El aviso «N guías sin despachar» LLEVA a la guía, esté dibujada o no.** 🩸 Se calcula sobre TODAS y la lista dibuja el último mes y lo que pasa el buscador: con algo escrito, tocarlo marcaba `expandedId` de una fila que no existe y **no pasaba nada**; una pendiente de +30 días quedaba detrás de «Ver guías más viejas», contra el invariante de que la pendiente sube arriba. Ahora se abre el camino primero —se limpia el buscador y/o se abren las viejas— y recién ahí se expande; si la guía **no está en la lista cargada, se navega a su página**. La decisión vive en `lib/guias/llegar-a-la-guia.ts` (puro), no en la pantalla.
- 🔴 **`/guias/nueva` rebota al vendedor en el SERVIDOR.** 🩸 La página lo aceptaba y el POST lo rechazaba: se armaba la guía entera —cliente, renglones, facturas, bultos— y el único aviso llegaba al tocar «Guardar Guía» (el «＋ Agregar destino» ya le había contestado 403). La lista de roles de ESCRITURA estaba escrita **seis veces** (la página y cinco `route.ts`) y ahora vive en **`src/lib/guias/roles-escritura.ts`**; hay barrido que prohíbe volver a escribirla a mano. ⚠️ El vendedor **no pierde Guías**: las sigue viendo en solo lectura.
- 🩸 **En una guía despachada el aviso del botón gris salía VACÍO.** Con `soloCorregible` la lista de faltantes es `[]` y `textoFalta([])` devuelve `""`: botón gris, `title` vacío y un `<p>` ámbar sin una palabra adentro. Ahora dice **«Ya se despachó: solo se corrigen N° del transportista, cliente y facturas»**, 🔑 **derivado de `CAMPOS_DESPACHADA`** (`textoYaSeDespacho`), no escrito a mano: el día que se abra o se cierre un campo, la frase se corrige sola.
- Candados del 11-sep: `guias-filtro-y-aviso.test.ts` (22) · `guias-filtro-y-aviso.test.tsx` (8, de conducta). Dos candados cambiaron de dirección con nota fechada, ninguno se borró: `guias-numero-transp-tarde-route` (los roles se comprueban sobre el módulo único) y `guias-papel-y-marcas` (monta `NuevaGuiaClient`, que es donde vive el formulario).


**El panel y el teléfono (5-sep-2026)** — cuatro cambios de cómo se VE una guía (Daniel: *«van todos»*) y seis del PANEL (*«no, mándalo así»*). Ninguno cambia lo que se guarda. Medido: **222 guías vivas · 532 renglones · 7.564 bultos**, idénticos antes y después.

- 🔴 **En el teléfono los renglones son FICHA, no tabla.** La tabla de 6 columnas del acordeón pide 600 px dentro de un iPhone de 390 —**210 px de arrastre lateral**— y medido, **127 de 222 guías (57%) llevan UN solo renglón** y **172 (77%) tres o menos**. De `lg:` para arriba la tabla **se queda**. 🔴 No se inventó un formato: es el de `ListaEnvios`, sacado a `ResumenEnvio.tsx` para que las dos pantallas dibujen lo MISMO — y `ListaEnvios` no cambió un píxel. La celda «Cliente» vive una sola vez en el archivo (`celdaCliente`), con el chip y «Atar cliente» intactos; en la ficha sube de 12 a **14 px**.
- 🔴 **Las firmas, plegadas al MIRAR — y ENTERAS al firmar.** Una línea «✓ Firmada por las dos partes» con «Ver firmas» (`FirmasPlegadas`, `lib/guias/firmas-resumen.ts`), en las DOS pantallas de lectura (el acordeón y `/guias/[id]`). Medido: de 221 despachadas, **156 tienen las dos firmas y 65 no tienen ninguna** — con ninguna **no se dice nada** (el ámbar «Salió incompleta» ya las marca); con una sola se dice **cuál falta**. 🔴 `SignatureCanvas` **no se tocó**: al despachar siguen los dos cuadros de 150 px. El papel, el PDF y la imagen siguen con la firma entera.
- 🔴 **La cédula se muestra con guiones, y lo guardado no se toca** (`lib/guias/cedula.ts`, función pura aplicada al LEER). Medido sobre las 156 guías con cédula: **54 cambian de forma en pantalla, 102 no**. 🩸 **No hay regla general y por eso se MIDIÓ**: `810102403` es `8-1010-2403` (tomo de CUATRO) y la regla ingenua «provincia, 3, el resto» habría dado `8-101-02403`, que es otra cédula. Los **14 pares** en que la misma persona quedó escrita de las dos formas dicen la regla entera: **tomo de 3, salvo que eso deje un folio de más de 4 — ahí 4**. 🔴 **Lo que no parece una cédula se muestra TAL CUAL** (`Co272797`, `Bx4289`, `8-930`, `8-9302142`, 10 dígitos). ⚠️ **No se aplica en `DespachoForm`**: ahí la cédula se ESCRIBE y se guarda. ⚠️ La imagen de WhatsApp **no muestra la cédula** (nunca la mostró).
- 🔴 **«Lista plana / Agrupar por fecha» se RETIRÓ: la lista va SIEMPRE agrupada por fecha.** Daniel: *«el chip por fecha y todos quítalo. Siempre ordenado por fecha»*. El botón nombraba el DESTINO, no dónde estabas. Lo agrupado no cambió.
- 🔴 **El chip verde «despachada» se fue** (salía en **221 de 222**): *«un color que sale siempre deja de avisar»*. Solo se pinta lo que ESPERA. El borde izquierdo esmeralda **no se tocó** — decisión pendiente de Daniel.
- 🔴 **Arriba va UNA línea con lo que falta** y LLEVA a esa guía: «1 guía sin despachar — hace 4 días» (`lib/guias/pendientes-arriba.ts`, mismo motor de días que el aviso de Telegram). Sin pendientes **no aparece**. 🩸 El banner viejo salía solo con `role === "bodega"`: Angela y andrea, que crean el 99% de las guías, nunca lo vieron.
- 🔴 **La pendiente sube ARRIBA de la lista, fuera de los grupos de fecha, con «Despachar» a la vista.** Hoy es **1 de 222** (GT-239, del 1-sep).
- 🔴 **«Imprimir» y «Compartir» pasaron a la FILA, sin desplegar; «Editar» y «Eliminar guía» al «···».** Se MOVIERON, no se duplicaron: el bloque de acciones del acordeón se retiró. 🩸 El «···» tenía UNA sola opción y solo lo veía quien puede borrar, así que **bodega no tenía menú**; ahora tiene el suyo, y «Eliminar guía» sigue siendo solo de admin y secretaria. 🩸 **El papel se pide COMPLETO**: `GET /api/guias` deja las firmas afuera a propósito (**7,3 MB** medidos en las 156 firmadas, ≈47 kB por guía), así que imprimir la guía de la lista tal cual habría sacado un papel **SIN FIRMAS**. La fila pide `/api/guias/[id]` una sola vez por guía y **arranca la lectura en el `pointerdown`**, porque en iOS la hoja de compartir y el visor de PDF tienen que abrirse dentro del gesto del toque.
- 🔴 **La lista abre con el ÚLTIMO MES** (`lib/guias/ventana-lista.ts`, 30 días, reusando `partirPorVentana` de los comprobantes) y el resto detrás de **«Ver guías más viejas»**. Medido: **46 de 222**. 🩸 Antes traía las 222 y mostraba 15 con un «Ver más» que había que tocar **14 veces** para llegar a la primera. El corte se normaliza al **día de Panamá** (con la hora cruda la ventana valía 29 días a la tarde). ⚠️ La ruta sigue sin `.limit()`: esto decide qué se DIBUJA, no qué se pide.
- 🔴 **El orden de lo que se lee, en las dos pantallas.** 🩸 Lo más grande y en negrita era el **transportista**, que en pantalla tiene **7 etiquetas distintas** (6 del catálogo + «Entrega directa»), y el **cliente** —lo que distingue una guía, **49 códigos**— era la línea gris. Escritorio: `Guía · Cliente · Destino · Bultos · Transportista`. Teléfono: cliente arriba en negrita, debajo en gris `destino · N bultos · transportista`, y el número y la fecha chicos al final. **La fecha sale de la fila** (el encabezado del día ya la dice) y **el estado también**.
- Candados: `guias-cedula-con-guiones.test.ts` · `guias-firmas-plegadas.test.ts` · `guias-ventana-y-pendientes.test.ts` · `guias-en-el-telefono.test.tsx` · `guias-panel-que-se-lee.test.tsx`. Seis candados **cambiaron de dirección con nota fechada**, ninguno se borró: `guias-numero-factura` (la ficha reemplaza a `ListaEnvios` como superficie), `guias-anotar-numero-tarde` (las firmas, después de un toque), `guias-eliminar-en-la-fila` (el «···» lleva dos ítems y bodega tiene menú), `guias-entrega-directa` y `guias-sin-rechazo` (los botones se leen en la fila), `guias-despacho-una-sola-puerta` (la tira de acciones) y `guias-lista-834-columnas` (una vez por LAYOUT, no tres en el archivo).

**La lista de destinos, el papel y el ＋ (7-sep-2026)** — cinco cambios aprobados por Daniel. Medido antes y después: **225 guías vivas · 536 renglones · 7.599 bultos**, idénticos (`scripts/_medir-guias-destinos-compartidos.mjs`).

- 🔴 **LA LISTA DE DESTINOS DEL CAMPO DIRECCIÓN ES DEL EQUIPO, NO DE UN NAVEGADOR.** Daniel: *«lo de solo ver en mi pantalla no tiene lógica, el sistema debe de trabajar todo igual, que sea para todo»* y *«quítame hola»*. 🩸 Vivía en `localStorage` (`fg_direcciones`, `loadList`/`saveList`): lo que agregaba Angela no lo veía nadie más y **no se podía quitar desde ninguna pantalla** — así quedó vivo para siempre un destino de prueba llamado «hola» en un solo navegador. Ahora vive en **`guias_destino_lista`** (migración `20261014120000`, **pendiente**) y se administra en **Guías › Configuración**, en su propia tarjeta. ⚠️ **NO se fusiona con `guias_destino_cliente`**: aquélla son los destinos DE UN CLIENTE (botones y autollenado), ésta la lista general sin dueño. **Agregar** es de quien arma la guía (admin · secretaria · bodega, el ＋ del campo); **quitar**, de quien administra (admin · secretaria). 🔴 **Soft delete firmado, NUNCA DELETE.** El repetido se rechaza por `claveDestino` (regla exacta, jamás por parecido): «DAVID» no entra dos veces. **El código no degrada sin la DDL**: la lectura falla ABIERTA a `DESTINOS_BASE` (los cinco de siempre) y el GET contesta 200 con lista vacía.
- 🔴 **La semilla sale de lo que de VERDAD se usa, nunca del `localStorage` de nadie** — por eso «hola» no entra. Medido: 77 grafías vivas → **55 destinos** agrupados por `claveDestino`; entran los de **3+ usos = 17**, que cubren **490 de 536 renglones (91,4%)**. Se siembra la **grafía más usada**, salvo cuando Daniel ya definió esa grafía en `guias_destino_cliente` (ahí manda la suya: «Penonomé», no «Penonome»; «Chorrera», no «CHORRERA»). ⚠️ Quedan sembrados «CALLE 19» (13 usos) y «Wesland» (4, el typo de Westland) porque son uso REAL — la diferencia es que ahora se quitan de un toque.
- 🔴 **El destino repetido no se dibuja.** Daniel: *«si el cliente tiene un solo destino y ya está escrito en el campo, no dibujar el botón. No ofrece nada.»* Con **varios** se dibujan todos, incluido el que coincide. La regla vive en `botonesQueSeDibujan` (módulo puro); ⚠️ la fila de TIENDAS se conserva — es otra pregunta.
- 🔴 **UN SOLO BOTÓN DE IMPRIMIR, Y ES EL PDF.** 🩸 `GuiaDetail` hacía `window.print()` sobre la PANTALLA, que vive dentro de `HojaEscalada` con un `transform: scale(…)`: Daniel imprimió y le salió *«una foto impresa de la guía y no como estaba antes en pdf bien bonito»*. Ahora los tres botones del módulo llaman a `imprimirGuia`. ⚠️ El bloque `@media print` de `HojaEscalada` **no se toca**: cubre el Ctrl+P del navegador.
- 🔴 **Compartir mira el APARATO: celular → imagen hasta 6 renglones (lo de siempre); computadora → SIEMPRE el PDF.** La imagen existe para WhatsApp, que la muestra dentro del chat. El aparato se reconoce **por el dedo** (`pointer: coarse`), no por el nombre — el iPad se anuncia como «Macintosh» (`src/lib/aparato.ts`, con `esIOS()` de plan B). ⚠️ **Imprimir no cambia**: el papel es el PDF en los dos mundos.
- 🔴 **El «＋» del campo lleva rótulo VISIBLE** («＋ Agregar destino»). Antes solo lo explicaba el `title`, que **aparece pasando el mouse por encima — y en el iPad no hay mouse**. ⚠️ El ＋ de «quién despacha» sigue pelado (hay control).
- Candados: `guias-destinos-compartidos.test.ts` · `guias-papel-uno-solo.test.ts` · `guias-destinos-compartidos-pantalla.test.tsx`; **39 mutaciones, 39 cazadas** con 2 controles (`scripts/_mutar-candados-guias-destinos-compartidos.sh`). Dos candados **cambiaron de dirección con nota fechada**, ninguno se borró: `guias-consistencia-despachada` (el ＋ va con rótulo, con el control al revés en «quién despacha») y `guia-pdf-compartir` (Imprimir manda el PDF, con el control de que el papel no cambió).

**Varios clientes en una guía, y los días plegados (10-sep-2026)** — tres cambios de PANTALLA en el panel «Facturas del cliente» de Nueva guía. 🔴 **Nada de lo que se guarda cambia** (`instantaneaRenglones` compara byte a byte la guía de DOS clientes armada con el atajo contra la misma escrita a mano) y todo cuelga del MISMO `GUIAS_ATAJOS_NUEVOS`: en `false`, la pantalla es la de antes.

- 🔴 **UNA GUÍA LLEVA FACTURAS DE VARIOS CLIENTES, DE A UN CLIENTE A LA VEZ.** Daniel: *«Una guía lleva facturas de varios clientes en un mismo despacho»*, *«un cliente a la vez»*, *«se quedan abajo»*, *«un renglón por cliente-empresa, pueden haber más de una factura en ese renglón»*. El botón **«+ Otro cliente»** limpia **el BUSCADOR y nada más** — los renglones ya marcados no se tocan (`items` nunca se limpiaba al cambiar de cliente; lo que faltaba era la invitación). **Reusa el MISMO `ClientePicker`**, no nace un segundo selector. Se dibuja solo cuando ese cliente ya dejó algo en la guía. 🩸 El foco vuelve al buscador **por un efecto, no en el acto**: enfocando antes del re-render, el `onFocus` del selector copia al campo el nombre del cliente ANTERIOR y el campo se ve «limpio» con el nombre viejo escrito adentro.
- 🔴 **SOLO EL DÍA MÁS RECIENTE VIENE ABIERTO.** Daniel: *«al menos déjame poder desplegar más días y que no me llene la pantalla»*, *«que ya venga plegado solo el último día desplegado by default»*. Caso real: Sporting Shoes N 4 (D-142), 3 días de 12-17 facturas tapaban la pantalla entera — y justo debajo está «Detalle de Envío», que es donde se ve lo marcado. Los demás días muestran **el título y cuántas facturas tienen** («Jueves 23 jul · 12 facturas») y se abren de un toque; **«Ver más días» los trae PLEGADOS**. 🔑 **Qué está abierto se DERIVA, no se guarda**: el estado son los días que la persona ALTERNÓ, y abierto = (es el más reciente) XOR (lo alternó) — así los días nuevos nacen plegados sin ningún efecto de inicialización, y un día abierto a mano sigue abierto cuando llegan más. Cambiar de cliente reinicia. ⚠️ Un día plegado **DICE cuántas de sus facturas ya están marcadas**; abierto no lo repite (las casillas se ven).
- **Las filas se aprietan en la COMPUTADORA** (`lg:[@media(pointer:fine)]`), nunca por ancho a secas: el iPad tiene 1024 px y se toca con el dedo. Con el dedo siguen siendo **44 px**. La fila **envuelve** (`flex-wrap`): todo en ella es `shrink-0` menos el nombre de la empresa, así que en 390 px la etiqueta «Ya salió en GT-XXX» baja un renglón en vez de arrastrar la página de lado.
- 🔴 **«Ya salió en GT-XXX» se queda COMPLETA** (Daniel: *«el ya salió no me molesta»*), sigue siendo AVISO y nunca bloqueo, y el buscador del panel sigue **sin salida a mano** (las facturas viven amarradas al CÓDIGO).
- 🔴 **«+ Otro cliente» va DEBAJO del cuadro, no adentro, y el pie es UNA sola línea** (10-sep-2026, después de verlo desplegado). Daniel: *«agregar otro cliente debería estar abajo de ese cuadro, no dentro»* y *«abajo de ver más días en guías, se desperdicia mucho espacio con esa info, cómo la puedes hacer más minimalista»* · *«todo siempre minimalista»*. El botón salió del panel con borde y es un enlace gris de ancho natural. El pie pasó de TRES renglones —el «o [Traslado]» en su caja, la frescura con «Buscar otra vez» a la izquierda y «Escribir el número» empujado a la derecha— a uno solo de texto chico: `Traslado · Escribir el número · Actualizado 12:05 p.m. · Buscar otra vez`, sin cajas y con una línea finita arriba; «Ver más días» quedó como enlace chico pegado al final de la lista. 🔴 **No se fue ninguna función** — Traslado y «Escribir el número» siguen siendo los mismos dos caminos, con el mismo texto y sin pedir empresa — y ⚠️ **la frescura sigue A LA VISTA, no en un `title`**: en el iPad no hay mouse. En el celular la línea envuelve y cada enlace se sigue tocando en 44 px.
- Candados: `guias-varios-clientes-y-dias.test.ts` · `guias-varios-clientes-y-dias.test.tsx`; **31 mutaciones, 31 cazadas** con 4 controles (`scripts/_mutar-candados-guias-varios-clientes.sh`). Un candado **cambió de dirección con nota fechada, no se borró**: `guia-form-marcar-facturas` — los días viejos piden un toque para abrirse (con el CONTROL de que la factura del día que trae «Ver más días» aparece con ese toque), se fue el «o» suelto de Traslado (con el CONTROL de que sigue escribiendo el mismo texto sin pedir empresa) y la frescura dice «Actualizado» en vez de «hasta las».


---

## 🔴 Etiquetas — EL TIQUETE SE LEE PARADO, A UN METRO (20-sep-2026)

El rediseño del 18-sep dejó la etiqueta bien ORDENADA pero no más LEGIBLE. Lo que estaba mal,
medido sobre el PDF real y no sobre el mockup:

| | medido |
|---|---|
| Papel en blanco entre el destino y la raya del bulto | **130 pt = 46 mm**, el **33 %** del alto del tiquete |
| Altura de mayúscula del cliente y del destino | **4,8 mm** (18,97 pt), el límite de lo que se lee a un metro |
| Altura de mayúscula del número del bulto | 8,7 mm (34,27 pt) |

### La regla con la que se eligieron los tamaños

**Cada milímetro de altura de mayúscula se lee cómodo desde unos 30 cm.** Así que cada dato crece
hasta la distancia desde la que se lee de verdad, y no «un poco más que antes»:

| dato | desde dónde se lee | antes | ahora |
|---|---|---|---|
| **Número del bulto** | contando, de lejos y de cerca | 34,27 pt | **11 mm** (43,43 pt) |
| **Destino** | ordenando el camión, de lejos | 18,97 pt | **7,5 mm** (29,61 pt), negrita |
| **Cliente** | al entregar, de cerca | 18,97 pt | **5,5 mm** (21,71 pt) |
| **Empresa** | separando por empresa en bodega | 18,97 pt | **se queda** |
| **Factura** | comparando contra un papel | 13,46 pt | **4 mm** (15,79 pt) |
| **Fecha** | casi nunca | 9,18 pt | **se queda** |

🔴 **LOS MILÍMETROS SON LO APROBADO; LOS PUNTOS SE CALCULAN.** `PT_PARA_MAYUSCULA(mm)` divide por
`ALTURA_DE_MAYUSCULA = 0.718`, que es el `CapHeight` del AFM de la Helvetica —la fuente estándar del
PDF, la que usa todo el papel de la casa—. Escribir el punto a mano es lo que permite que un cambio
de fuente cambie el tamaño REAL sin que nadie se entere. El candado mide los **milímetros** sobre el
PDF armado, no los puntos del archivo.

### Los otros cambios de la misma tanda

- 🔴 **«CAJA» pasa a «BULTO»**. Es la palabra del resto de Guías —la lista, el papel de la guía, el
  Excel, «Corregir bultos»— y la que abarca lo que de verdad se despacha: un bulto puede ser una
  caja, un saco o un rollo. El espaciado entre letras (`BULTO_ESPACIADO = 0.5`) no se tocó.
  🔴 **Y EL 20-sep-2026 LA PANTALLA LO SIGUIÓ** (Daniel: *«bultos en todos lados»*). Hasta ese día
  el papel decía BULTO y la pantalla decía cajas: la columna «Cajas», el paso «Cuántas cajas»,
  «Una sola caja», «Ya etiquetada · 14 cajas», los tres errores de `validarCajas`, el «14 cajas»
  de `/guias/nueva` y hasta el archivo que se descarga (`Etiquetas-…-caja-7.pdf`, ahora
  `-bulto-7.pdf`). Eran **17 textos** en seis archivos.
  ⚠️ **Los IDENTIFICADORES no se tocaron, a propósito**: `cajas` es la COLUMNA de la base
  (`guias_etiquetas.cajas`) y el campo del payload del POST y el PATCH; renombrarlos pedía una
  migración y una versión nueva de la ruta para arreglar una palabra de pantalla. El candado
  `guias-etiquetas-dice-bultos.test.ts` parte cada archivo en TEXTO y CÓDIGO —comentarios
  blanqueados—, prohíbe la palabra en los literales y en el texto suelto de JSX, y la EXIGE intacta
  en una lista cerrada de nombres de código: si alguien renombra la columna sin migración, también
  se pone rojo. Tres mutaciones plantadas, tres cazadas.
- 🔴 **El número va partido**: el «1» entero y el «de 4» **a la mitad de ese tamaño**, en la misma
  línea y compartiendo la base. Se parten en `partesDelNumeroDeBulto` —en el módulo PURO, no en el
  PDF— para que no haya dos formas de escribirlo, y `numeroDeCaja` se DERIVA de ahí.
  🔴 **Sigue siendo «1 de 4» y NUNCA «1/4»**: «1/4» se lee «un cuarto», y con la etiqueta sucia o
  despegada de una esquina la rayita se pierde y queda leyéndose «14».
  Las dos piezas se centran como **UN bloque** (se mide el ancho de las dos y se arranca a la
  izquierda del centro): centrar cada una por su cuenta las desalinea.
- ⚠️ **La factura sigue COMPLETA** («11-000002558»), pedido explícito de Daniel.
- ⚠️ **La fecha NO se tocó.** El encargo pedía pasar de «18 sept 2026» a «18 sep 2026» «que es el
  `fmtDate` del sistema», pero **medido**: `fmtDate("2026-09-18")` devuelve exactamente
  `18 sept 2026` — el `es-PA` de `toLocaleDateString` abrevia septiembre con cuatro letras, y es el
  ÚNICO mes que lo hace (ene · feb · mar · abr · may · jun · jul · ago · **sept** · oct · nov ·
  dic). La etiqueta ya sale de `fmtDate`; escribir «sep» exigiría una SEGUNDA forma de escribir una
  fecha, o cambiarle el formato a todo el papel del sistema. **Decisión pendiente de Daniel.**

### El hueco repartido, y por qué los números están calzados

No se movió nada de sitio: el rótulo gris sigue arriba de su dato, el orden sigue siendo empresa ·
factura · cliente · destino · bulto, el bloque del bulto sigue anclado al BORDE DE ABAJO y siguen
siendo 4 por hoja con líneas de corte. Lo que creció es el texto, y los saltos se recalcularon:
`ARRIBA_DE_LOS_CAMPOS` 8 → **10**, `ENTRE_BLOQUES` 11 → **12,5**, el salto rótulo→dato pasó a
DERIVARSE de la altura del dato (`bajoElRotulo`) y la interlínea, del tamaño del campo (un destino
de 7,5 mm no puede saltar lo mismo que una factura).

🔴 **EL DESTINO SE QUEDA CON EL HUECO QUE SOBRA** (`hastaY`): en vez de cortar con «…» teniendo papel
en blanco debajo, el bloque se queda con las líneas que de verdad caben antes de la raya del bulto.
Con el cliente en una línea son **tres**; con el cliente en dos, las **dos** de siempre.

🔑 **Por qué eso hizo falta**, medido contra los 84 destinos reales de producción: a 7,5 mm con dos
líneas se cortaban **14 de 84** (contra 2 antes) — «TIENDA 6 WESTLAND MALL» perdía el «MALL» y
«ALBROOK, PASILLO DE DINOSAURIO» perdía el pasillo. Con la tercera línea se cortan **3**, y los dos
peores («Calle 19 Central, al lado de la joyería Super Oro», 49 caracteres) ya se cortaban antes.
Y no es un caso raro: **55 de los 148 clientes reales** ocupan dos líneas a 5,5 mm, así que los
cinco números están CALZADOS para que el peor caso —cliente de dos líneas **y** destino de tres—
todavía entre. Aflojar uno solo se come la tercera línea del destino.

🩸 **El «…» se salía del papel.** Pegarlo al final de una línea que ya llegaba al borde la empujaba
fuera del cuarto: en la Helvetica el «…» mide **un em entero**, que en un destino de 7,5 mm son
**10 mm** de papel ajeno — con el tamaño viejo ya pasaba, y agrandar lo empeoraba. Ahora se le
quitan letras a la última línea hasta que el corte QUEPA.

### Lo que se comprobó

Se armó el PDF de verdad y se le leyeron los tamaños, las coordenadas y los anchos al flujo de
texto, con la MISMA fuente con la que se dibujó cada pieza (normal o negrita — medir todo en negrita
daba 2 mm de error). Barrido de **696 combinaciones** con los 148 nombres de cliente y los 84
destinos REALES de producción: **0 textos fuera del margen**, **0 encima del bloque del bulto**, y
los cuatro tamaños dando **11,00 · 7,50 · 5,50 · 4,00 mm** exactos.

**Candado**: `src/__tests__/components/guias-etiqueta-agrande.test.tsx`.
**Verificación por mutación**: `scripts/_mutar-candados-etiqueta-y-pedido.sh` — **15 mutaciones, 15
cazadas**, **1 de 1 control en verde**.

**Cambiaron de dirección, con nota fechada** (no se borraron): `guias-etiqueta-rediseno.test.tsx`
—el destino ya no es del mismo tamaño que el cliente, el rótulo dice «BULTO» y el número va
partido— y `guias-etiquetas.test.ts`.

### ⚠️ Lo que queda pendiente de Daniel

- **Ver la etiqueta impresa de verdad**, sobre una caja: los milímetros están medidos sobre el PDF,
  no con una regla contra el papel salido de la impresora.
- **La pantalla sigue diciendo «cajas»** mientras el papel dice «BULTO» (ver arriba).
- **La fecha**: «sept» o una segunda forma de escribirla (ver arriba).
- ~~Los tres destinos que **siguen cortándose** son direcciones largas escritas a mano
  («Calle 19 Central, al lado de la joyería Super Oro»).~~ ✅ **Resuelto el 22-sep-2026** — ver la
  sección de abajo. No hizo falta acortar ninguna dirección.

---

## 🔴 Etiquetas — EL DESTINO LARGO SALE ENTERO: DOS FILAS ANTES QUE ACHICAR (22-sep-2026)

Daniel, textual: *«los destino largos que se hagan en dos filas o achicar la letra»*.

🔴 **EL ORDEN ES LA REGLA**, y no es intercambiable: primero se parte en cuantas FILAS quepan al
tamaño de siempre (7,5 mm de altura de mayúscula), y **solo si ni así entra** se le baja la letra.
Al revés —achicar apenas el destino pasa de una línea— se pierde lo único que este dato tiene que
dar: que se lea de lejos mientras se ordena el camión.

### 1 · Lo que estaba mal, medido

Contra producción el 22-sep-2026, sobre el universo REAL de destinos: **94 distintos**, juntando
`guias_destino_lista` (18 filas), `guias_destino_cliente` (36) y la dirección escrita a mano en
`guia_items` (611 renglones). Cruzados contra los **148 clientes** de `switch_clientes` de las 6 del
grupo — 93 de ellos entran en UNA línea a 5,5 mm y **55 en dos**, que es lo que le come el hueco al
destino.

**TRES destinos se imprimían cortados con «…»**, y los tres son direcciones largas escritas a mano:

| destino | dibujaba | necesita | falta |
|---|---|---|---|
| «Calle 19 Central, al lado de la joyería Super Oro» | 3 líneas | 5 | **23 mm** |
| «Calle 19 central al lado de la joyeria super oro» | 3 líneas | 5 | **23 mm** |
| «Albrook Pasillo del tigre fenre al costo» | 3 líneas | 4 | **11,5 mm** |

🩸 Salía **«CALLE 19 / CENTRAL, AL / LADO DE LA…»**: se perdía *la joyería Super Oro*, que es justo
la referencia por la que se encuentra el sitio. Las dos primeras son la misma dirección escrita dos
veces (una con acentos y otra sin ellos): juntarlas es una decisión de Daniel en Guías ›
Configuración, no del papel.

### 2 · Cómo quedó

El criterio entero vive en un módulo **puro**, `src/lib/guias/etiqueta-destino.ts`, que no sabe nada
de jsPDF: `pdf-etiquetas.ts` le presta la regla de medir y la de saltar de línea. Así el acomodo se
prueba sin armar un PDF y el papel no tiene dos criterios.

- 🔴 **Se parte SOLO por espacio, NUNCA a mitad de palabra** (`partirPorEspacio`). Una palabra
  cortada en dos líneas se lee mal de lejos, que es la única distancia desde la que este dato se
  usa. Si UNA sola palabra no cabe en el ancho, la función devuelve `null` — es la señal de que ahí
  **sí** hay que achicar, y no de que haya que partirla.
- 🔴 **Se baja de a un décimo de milímetro** (`PASO_DEL_ACHIQUE = 0.1`) y se toma **el primero que
  entra**, que por el orden del recorrido es **el más grande que cabe**. Nada de tres o cuatro
  escalones gordos: 42 pasos entre 7,5 y el piso.
- 🔴 **El piso es `MAY_DESTINO_MINIMO = 3,4 mm`**, y tiene porqué: la regla de señalización de la
  casa —la misma con la que se eligieron los cuatro tamaños el 20-sep-2026— es que **cada milímetro
  de altura de mayúscula se lee cómodo desde unos 30 cm**, y la etiqueta se lee **parado, a un
  metro**: 100 ÷ 30 = 3,34 → **3,4**. Por debajo de eso achicar no arregla nada; sería cambiar un
  dato cortado por un dato ilegible. Ahí —y solo ahí— vuelve el corte con «…», que sigue midiéndose
  para que no empuje la línea fuera del cuarto.
- 🔴 **El achique arrastra el bloque entero**: el salto del rótulo a la primera línea
  (`altura + 2,1 mm`) y la interlínea (`altura × 1,10 ÷ 0,718`) salen del tamaño que **se dibujó**,
  no del de siempre. Si no, el bloque queda flotando más abajo de donde el acomodo lo calculó y se
  acerca a la raya del bulto por un hueco que nadie midió. (Dos mutaciones vivían justo ahí.)

Los tres, después:

| destino | cliente en 1 línea | cliente en 2 líneas |
|---|---|---|
| «Calle 19 Central, al lado de la joyería Super Oro» | 4 filas a **6,6 mm** | 3 filas a **6,1 mm** |
| «Calle 19 central al lado de la joyeria super oro» | 4 filas a **6,8 mm** | 3 filas a **6,1 mm** |
| «Albrook Pasillo del tigre fenre al costo» | 4 filas a **7,1 mm** | 3 filas a **6,8 mm** |

Los tres **enteros**, y los tres **todavía más grandes que el cliente** (5,5 mm): la jerarquía que
Daniel aprobó el 20-sep-2026 —el destino es el dato más grande después del número del bulto— se
respeta aun achicando.

⚠️ **Lo que NO se tocó**: los otros tres tamaños (bulto 11 · cliente 5,5 · factura 4), el orden de
los campos, el rótulo gris arriba del dato, la raya del bulto anclada al borde de abajo, las 4 por
hoja y las líneas de corte. Y **el CLIENTE sigue cortándose con «…»** cuando es larguísimo: Daniel
pidió el destino, y solo el destino. Hay candado que cuenta que `achicarHasta` aparezca UNA sola vez.

### 3 · El barrido

Los **94 destinos reales × 14 clientes reales** contra el papel armado de verdad: **0 cortados,
0 textos fuera del cuarto de hoja, 0 líneas pisando la raya del bulto**.

### 4 · Candados y mutaciones

- `src/__tests__/components/guias-etiqueta-destino-entero.test.tsx` — 36 casos: los tres enteros, el
  barrido del cuarto, el corte por espacio, el orden «filas antes que letra», el achique fino, el
  piso con su porqué y lo que no se tocó.
- `src/__tests__/components/guias-etiqueta-agrande.test.tsx` — 📌 **cambió de dirección**, con nota
  fechada adentro: pedía DOS cortes con «…» (cliente y destino) y ahora pide que el destino **no**
  esté entre los cortados.
- Mutaciones: `scripts/_mutar-candados-etiqueta-destino.sh` — **14 mutaciones, 14 cazadas**, 2
  controles en verde. 🩸 **Tres sobrevivieron en la primera corrida** y las tres eran agujeros de
  verdad: el paso del achique se le preguntaba al propio módulo (con `PASO = 1.0` la prueba seguía
  dando), y ni el salto bajo el rótulo ni la interlínea estaban atados al tamaño dibujado.

### 5 · Lo que queda pendiente de Daniel

- **Las dos «Calle 19» son la misma dirección**, escrita con y sin acentos. Juntarlas en Guías ›
  Configuración es decisión suya; el papel ya no depende de eso.
- **Ver la etiqueta achicada impresa de verdad**, sobre una caja: los 6,1 mm están medidos sobre el
  PDF, no con una regla contra el papel salido de la impresora.

---

## 🔴 El PDF del pedido de catálogo era el ÚNICO en A4 (20-sep-2026)

No es de Guías, pero es la misma clase de defecto y conviene que esté anotado junto al otro papel.

`order-pdf-core.ts` decía `new jsPDF("portrait")` **sin `format`**, y el default de jsPDF es **A4**.
Era el único de los quince generadores de PDF del sistema que no decía en qué hoja imprime: los
otros catorce dicen `format: "letter"` (uno `legal`), incluido el PDF del catálogo del MISMO módulo.
El cliente imprime ese papel —y en Panamá la bandeja tiene carta—, así que se le recortaba.

🔴 **Y el ancho estaba escrito a mano.** Había **cuatro** `doc.rect(0, 0, 210, 18, "F")` —una banda
de color por marca; 210 mm es el ancho de A4— y **dos** textos anclados en `196` (= 210 − 14). Sobre
carta (215,9 mm) esas bandas habrían quedado **5,9 mm cortas**: una franja blanca en el borde
derecho de cada hoja, justo donde va el color de la marca. También estaba el `290` del guard de
salto del total, que era el alto de A4 menos 7.

Ahora el ancho, el alto y el margen derecho salen de `medidasDeLaHoja(doc)`, que se lo pregunta al
documento. Las columnas Cliente / Pedido / Fecha (14 / 90 / 150 mm) **no se movieron**: son
posiciones de columna, no bordes.

**Comprobado** armando el papel de verdad para las cuatro marcas y con un pedido de **varias hojas**:
`MediaBox` de 612 × 792 pt, la banda llegando a 215,9 mm, y ni un texto fuera de la hoja.
**Candado**: `src/__tests__/lib/pedido-pdf-carta.test.ts`, que además barre los quince generadores y
pone el build ROJO si alguno vuelve a nacer sin decir su formato.
**Verificación por mutación**: **6 mutaciones, 6 cazadas**, **1 de 1 control en verde**.

---

## Lo que decía CLAUDE.md hasta el 22-sep-2026 (movido acá, verbatim)

### Guías — [docs/postmortems/guias.md](docs/postmortems/guias.md)

> Detalle completo (mediciones, citas, candados, mutaciones): [docs/postmortems/guias.md](docs/postmortems/guias.md) › «Lo que decía CLAUDE.md hasta el 14-sep-2026».
> ⚠️ Las reglas de PANTALLA de este módulo (qué se dibuja, dónde, rótulos, tamaños) viven SOLO en ese postmortem: léelo antes de tocar una pantalla suya.

- **Completada = bloqueada**: el PUT la rechaza. **DOS excepciones que NO miran el estado**, una columna de una línea con `.eq("guia_id", id)`: `PATCH /api/guias/[id]/cliente` y `.../numero-transp`.
- Despachada se corrigen **TRES campos**: transportista · cliente · facturas; **los bultos NO** (`campos-editables.ts`).
- **El cliente vive en `guia_items.cliente_codigo`, uno por renglón**; `receptor_nombre` es quien FIRMA; elegirlo **no es obligatorio**. Las sugerencias **NUNCA atan solas**: pareo **exacto, nunca por parecido**.
- N° del transportista **POR LÍNEA** y **NO bloquea**; placa, «recibido por», cédula y **las dos firmas SÍ**. **Entrega directa**: sin placa ni transportista, `"0"` pelado se imprime vacío (`sinCeroPelado`).
- **La lista solo LEE, nunca escribe**; el refresco de facturas de hoy es la **ÚNICA salida que no es lectura**.
- 🔴 **El DESTINO se autollena con «el de siempre»**: UN destino por cliente (`guias_destino_cliente.el_de_siempre`); sin marcar, nada; sin definición, el **único** del histórico. Lo escrito no se pisa. `GUIAS_ATAJOS_NUEVOS`.
- **Al crear, el cliente se elige UNA vez y se marcan sus facturas**: por CÓDIGO (`switch_clientes`, nunca por nombre), 6 del grupo por inclusión, solo `Factura`; «ya salió en otra guía» es **aviso, nunca bloqueo**; el payload no cambia (`atajos-facturas.ts`; flag en `false` = pantalla de antes). No guarda si nada cambió (`cambios-form.ts`).
- 🔴 **DOS caminos y nada más: factura o «Traslado»** —del ENVÍO, no del cliente—: escribe el TEXTO `Traslado` en `facturas`, **empresa a mano**. Los `0000` viejos **no se tocan**.
- **La dirección del renglón es el DESTINO del envío, no la del cliente**: texto libre; los botones **se tocan, nunca se aplican solos** (historia agrupada **exacta**).
- 🔴 **Destinos definidos en `guias_destino_cliente`**, administrados en Guías › Configuración (**admin y secretaria**; bodega y vendedor 403). **Precedencia en UNA función** (`destinosDefinidosPara`): **tabla → `DESTINOS_DEFINIDOS` (red histórica; `20260918120000` aplicada) → histórico**. Soft delete **firmado, NUNCA DELETE**; única entre activas; RLS service_role; **una sola** `el_de_siempre` por cliente. No toca `guia_items`.
- Candados: `guias-destinos-precedencia.test.ts` · `guias-destinos-config-route.test.ts` · `guias-configuracion-pantalla.test.tsx`.

**La limpieza del 5-sep-2026.**

- 🔴 La factura se guarda **COMPLETA** y se muestra **CORTA** (`facturasParaMostrar`); «ya salió en otra guía» compara los **ÚLTIMOS 4 DÍGITOS DENTRO DE LA MISMA EMPRESA** (`claveDeFactura`). ⚠️ Solo se recorta la forma `NN-NNNNNN…`; `Traslado` y el `0000` dan clave VACÍA a propósito.
- 🔴 **`D-201 American Classics` ya no se ofrece al armar una guía** (`CODIGOS_RETIRADOS_DE_GUIAS`); **no se borra nada**. ⚠️ El alias D-108 → «American Classics Store», solo en `nombre-display.ts`.
- 🔴 **Bodega corrige los BULTOS al despachar, solo con la guía PENDIENTE**; **firmada, no se tocan** (por `previous.estado`). **UNA columna de UNA línea** (`items_bultos`), **nunca por `items`** del PUT; rastro en `guia_items.bultos_original/_corregido_por/_corregido_en` (`20261004120000`, aplicada). En papel, PDF y Excel sale el número **FINAL**.
- 🔴 **Guardar no reescribe la guía entera**: sin cambios no llama al servidor (`hayCambios`); los renglones viajan solo si cambiaron (`renglonesCambiaron`). ⚠️ Bodega sigue cambiando el cliente de un renglón y agregando renglones.
- 🔴 **«Cerrada en bloque el 3-ago-2026…» deja de MOSTRARSE y NO se borra** (`observacionesVisibles`). ⚠️ El campo que se EDITA sigue trayéndola.
- 🔴 **Cinco columnas retiradas de `guia_transporte`** (`firma_transportista`, `nombre_entregador`, `cedula_entregador`, `motivo_rechazo`, `monto_total`): **no se dropean**, quedan con `COMMENT` (`20261006120000`, aplicada) y candado que pone el build ROJO si se borran o si el código las toca. ⚠️ Las dos firmas en uso **no se tocan**.
- 🔴 **«Rechazada» se retiró**: `guiaYaDespachada` solo reconoce «Completada»; el PATCH ya no acepta `motivo_rechazo`.
- 🔴 **Compartir**: IMAGEN hasta 6 renglones y PDF de ahí para arriba (`formatoParaCompartir`, `MAX_RENGLONES_PNG = 6`); en computadora, **siempre PDF** —el aparato se reconoce **por el dedo** (`pointer: coarse`), no por el nombre (`aparato.ts`)—. La imagen se dibuja **sin un solo `await`**, las firmas se **precargan al abrir la guía** y una sin decodificar **no se inventa**. ⚠️ `png-guia.ts` **no arrastra jsPDF**; imprimir no cambia.
- 🔴 **«Changuinola» con «u»** en `DEFAULT_DIRECCIONES` (`20261005120000`, **aplicada** (verificado contra producción el 14-sep-2026); **valor exacto**, nunca un `LIKE`).
- Candados: `guias-numero-factura.test.ts` · `guias-american-classics.test.ts` · `guias-bultos-de-bodega.test.ts` · `guias-restos-y-ambar.test.ts` · `guias-compartir-png.test.ts` · `guias-bultos-y-guardar.test.tsx`.

**El panel y los defectos del 11-sep-2026.**

- 🔴 **`/guias/nueva` rebota al vendedor en el SERVIDOR**; los roles de escritura viven en **`roles-escritura.ts`**, con barrido que prohíbe escribirlos a mano. ⚠️ El vendedor sigue viendo Guías en solo lectura.
- ⚠️ **`GET /api/guias` deja las firmas afuera a propósito**: el papel se pide completo por `/api/guias/[id]`.
- ⚠️ El borde izquierdo esmeralda de la fila **no se tocó** — decisión pendiente de Daniel.
- Candados: `guias-filtro-y-aviso.test.ts` · `guias-filtro-y-aviso.test.tsx` · `guias-cedula-con-guiones.test.ts` · `guias-firmas-plegadas.test.ts` · `guias-ventana-y-pendientes.test.ts` · `guias-en-el-telefono.test.tsx` · `guias-panel-que-se-lee.test.tsx`.

**La lista de destinos (7-sep-2026) y varios clientes (10-sep-2026).**

- 🔴 **La lista de destinos del campo dirección es DEL EQUIPO, no de un navegador**: `guias_destino_lista` (`20261014120000`, **aplicada** (verificado contra producción el 14-sep-2026)), en Guías › Configuración. ⚠️ **NO se fusiona con `guias_destino_cliente`**. Agregar: admin · secretaria · bodega; quitar: admin · secretaria. 🔴 **Soft delete firmado, NUNCA DELETE**; el repetido se rechaza por `claveDestino` (exacto, jamás por parecido). **Sin la DDL falla ABIERTA** a `DESTINOS_BASE` y el GET contesta 200 vacío.
- 🔴 **La semilla sale del uso REAL, nunca del `localStorage` de nadie**: **3+ usos**, grafía más usada, salvo la ya definida en `guias_destino_cliente`.
- 🔴 **Una guía lleva facturas de VARIOS CLIENTES, de a UN CLIENTE A LA VEZ** (un renglón por cliente-empresa); **reusa el MISMO `ClientePicker`** y **nada de lo que se guarda cambia** (`GUIAS_ATAJOS_NUEVOS`).
- Candados: `guias-destinos-compartidos.test.ts` · `guias-papel-uno-solo.test.ts` · `guias-destinos-compartidos-pantalla.test.tsx` · `guias-varios-clientes-y-dias.test.ts` · `guias-varios-clientes-y-dias.test.tsx`.

**La lista y «Definir» (19-sep-2026)** — detalle y pendientes en el postmortem.

- 🔴 Encabezados + columna de **FECHA** (anchuras en UNA constante, compartida) · pie **«47 guías de 236»** · **borde de color solo si dice algo** · el aviso es un **PUNTO en columna que existe siempre** (`avisos-de-la-fila.ts`) · **buscar abre la VENTANA, no el filtro** · **releer no borra la lista en Configuración**. ⚠️ Los BULTOS del pie no se tocaron. **Jorman** entra a «Despachado por» y 🔴 el campo **no se preselecciona**. Candados: `guias-lista-que-se-lee-sola` · `guias-configuracion-pantalla`.

**Etiquetas para los bultos (18-sep-2026).**

- 🔴 **NO TODA FACTURA LLEVA ETIQUETA — MEDIDO, NO SE PROGRAMA UN CRITERIO (7-oct-2026).** De 9.952 facturas B2B desde oct-2022, solo 7 tuvieron etiqueta alguna vez (0,07%), las 7 en 4 días (2 al 5-oct-2026) y para envíos grandes por transportista (5 de «La Frontera Duty Free», hasta 416 bultos en una). Daniel: *«no todas las facturas tienen que llevar etiqueta […] que yo pueda buscar la factura como se hace y ya; si no voy a etiquetar, no busco la factura»*. Se descartó la lista de «pendientes de etiqueta» y su aviso: el flujo ya es buscar y etiquetar, sin criterio que mantener.
- 🔴 **Guías › «Etiquetas»** (admin · secretaria · bodega, `ETIQUETAS_ROLES` derivado de `GUIAS_WRITE_ROLES`; **NO** cuelga de `GUIAS_ATAJOS_NUEVOS`): se elige UNA factura de las 6 del grupo, se escriben los bultos y salen las hojas — carta en **cuartos, 4 por hoja**, jsPDF, con EMPRESA · fecha · Factura · Cliente · Destino · **«BULTO»** y debajo su número, y **sin** transportista, piezas, código de barras ni la dirección del directorio. 🔴 **LOS TAMAÑOS SE PIDEN EN MILÍMETROS DE ALTURA DE MAYÚSCULA, NO EN PUNTOS** (20-sep-2026, `PT_PARA_MAYUSCULA`): bulto **11** · destino **7,5** · cliente **5,5** · factura **4**. El «1» entero y el «de 4» a la MITAD, misma línea — **nunca «1/4»**. El destino se lleva el hueco hasta la raya (`hastaY`). 🩸 Había **46 mm en blanco** ahí, y el «…» se salía **10 mm** del cuarto. 🔴 **El ESTADO SE DERIVA** de `guias_etiquetas.guia_item_id` (`20261207120000`, aplicada): sin renglón VIVO de guía VIVA vuelve sola a «Pendiente». 🔴 **El anti-duplicado (409) y el bloqueo de lo ya importado los decide el SERVIDOR**; soft delete FIRMADO con único **parcial** `WHERE NOT deleted`, así una factura borrada se puede volver a etiquetar. 🔴 **Falla ABIERTA sin la migración** y **la guía se sigue creando igual**: en `/guias/nueva` las etiquetadas solo LLENAN los renglones de siempre, juntas por cliente **y** empresa con los bultos sumados. Candados: `guias-etiquetas` · `guias-etiquetas-route` · `guias-etiquetas-pantalla` · `guias-etiqueta-agrande` · `guias-etiquetas-dice-bultos`.


## Etiquetas por envío (1-oct-2026)

🔴 **ETIQUETAS POR ENVÍO (1-oct-2026, `ETIQUETAS_POR_ENVIO` en `lib/guias/etiquetas-por-envio.ts`, hoy `true`)**: envío = empresa + cliente + destino, VARIAS facturas con sus bultos y nota opcional (≤ 15, las 3 más usadas a la mano), se imprime al final y la numeración es CORRIDA (`rangosDelEnvio`, calculada, nunca guardada); POST en UN insert (409 dice cuál). 🔴 **Lo impreso no se cambia**: PATCH 409, borrar = **anular el envío entero** (409 si está en una guía). En la guía el envío es UN renglón con los bultos **bloqueados** (`con_etiquetas`, derivado; el servidor ignora `items_bultos` de ese renglón). 🩸 **El PUT con `items` ya no desata etiquetas** (`reatarEtiquetas` antes del DELETE). Papel por defecto **4×6**; la nota es un campo MÁS con la misma `bloqueDeCampo`, después del destino, rótulo «Nota», 5,5 mm, una línea, sin recuadro (aprobado por Daniel: *«Igual que hoy + NOTA después del destino, sin el cuadro y a la izquierda como los otros»*); sin nota, el papel es idéntico; el destino manda y la nota cede (aire, luego letra hasta 3,4 mm); en el peor caso de CARTA ni así entra y se aprieta el aire entre bloques de arriba (ninguna letra cambia). Migración `20261224120000` **escrita, SIN aplicar** (falla abierta: `envio_id ?? id`). `false` = «Una a la vez». Candados `guias-etiquetas-por-envio` (lib · api · components).


## Nueva guía en una tabla y «Despachado por» al despachar (1-oct-2026)

Daniel aprobó el mockup «Nueva guía, en orden» (1-oct-2026). Interruptores en `src/lib/guias/guias-2026-10.ts`: `GUIA_NUEVA_2026_10` (Nueva guía y «Despachado por») y `ETIQUETAS_2026_10` (Etiquetas). `false` = como el 30-sep-2026.

**Nueva guía** (`GuiaForm` + `DetalleDeEnvio` + `AgregarSinEtiquetas`):
- «Información general»: Fecha (`hoyPanama()`, editable) · Tipo de despacho · Transportista con el desplegable VACÍO («Seleccionar transportista…»): ya no se preselecciona `fg_last_transportista_id`.
- 🔴 **«Despachado por» salió de la guía**: `validarGuia` ya no lo pide y el formulario no lo dibuja (crear ni editar pendiente; en una despachada se lee con candado). Se elige en el **despacho** (`DespachoForm`, desplegable del equipo vía `useDespachadores`, vacío salvo guía vieja que ya lo traía) y es OBLIGATORIO: `faltaParaDespachar` dice «despachado por» y el **servidor** contesta 400 «Despachado por requerido» al completar por `PUT` (cuerpo o, si no viene, lo guardado) y por `PATCH`. El centinela «Otro…» no cuenta. `POST /api/guias` nunca lo exigió: la validación se MUDÓ. El papel (PDF y vista previa) sigue leyendo `entregado_por`, que ahora escribe el despacho.
- 🩸 Se fueron «Envíos etiquetados pendientes» y «Facturas del cliente» de arriba, y la fila vacía inicial (sigue existiendo en el estado, no se dibuja). UNA tabla: arriba los envíos etiquetados marcados (bultos con candado, casilla para sacarlos) y los renglones «Sin etiqueta» (✎ abre los MISMOS campos de siempre, ✕ quita con «Deshacer»); total; «+ Agregar sin etiquetas» abre el buscador (cliente → facturas por día → bultos por empresa + destino prellenado con «el de siempre» → «Agregar a la guía», `agregarFacturasSueltas`), con «Traslado» y «Escribir a mano». En ese buscador **«Ya salió en GT-xxx» y «Va con su envío etiquetado» están BLOQUEADAS** (antes «ya salió» era solo aviso). Abajo, en gris, «Etiquetados, sin marcar». La factura se muestra corta (`facturasParaMostrar`) y entera en el `title`.
- 🔴 **Un renglón POR ENVÍO**: 🩸 dos envíos de Nova Lux · Vistana · Paso Canoas (98 y 4) se juntaban en un renglón y la numeración «1 de N» se repetía. `marcarEnvio` pone cada envío en su renglón (`envio_id`, solo en pantalla); `agruparEtiquetasEnRenglones` agrupa por envío; **`importarEtiquetas` y el arreglo del PUT (`reatarEtiquetas`) atan POR ENVÍO** con `renglonDelEnvio`: el renglón que lleva SUS facturas (mismo cliente + empresa, `claveDeFactura`), y si nadie las lleva, la regla de antes solo entre renglones libres.
- Aviso: el botón «Guardar guía» ya no se apaga al crear; al tocarlo con faltas sale UNA línea con TODO («Falta: el transportista · al menos un envío», `textoFaltaAlGuardar`) y no se manda nada. Antes de tocarlo no hay aviso.

**Etiquetas** (`EtiquetasPorEnvio`):
- Cada factura marcada lleva su NÚMERO DE ORDEN; en «Imprimir» se reordena con ↑ ↓ (`moverEnElEnvio`); el orden del arreglo ES `orden_en_envio` y la vista previa de rangos lo sigue.
- La FECHA impresa es la del día de la impresión, hora de Panamá (`fechaImpresa`): sale de `creado_en`, porque el envío se guarda en el MISMO toque de «Imprimir»; una reimpresión lee el mismo dato y sale idéntica. Sin columna nueva ni migración.
- 🩸 Se etiquetaron la 3097 y la 3096, que ya iban en una guía hecha a mano. Ahora la lista NO las ofrece (`facturasParaEtiquetar`, y lo dice) y el **servidor** las rechaza con 409 (`crearEnvio`). La regla es la MISMA del chip «Ya salió en GT-xxx» (`indiceYaSalio`/`yaSalioEn`); la lectura del índice vive en UN lugar (`ya-salio-server.ts`) que leen `facturas-cliente` y `crearEnvio`. Falla ABIERTA.

**Nombres de ERP en Guías** (mismo día, audit aprobado por Daniel): «Tipo de despacho» (era Modo de entrega / Cómo sale / Cómo salió / Tipo), «Nueva/Editar guía de despacho», «Guardar guía», «Vincular cliente» / «Sin vincular», «Cliente en la guía», «Recibido por», «Destino», «Cédula», «Despacho incompleto», «Despachadores», «Destinos por cliente», «Direcciones sugeridas», «Predeterminar», «Observaciones» (vista previa y PDF), «Factura» / «Bultos» / «Todas las etiquetas», «Eliminar etiquetas», «Envío completo» / «Bulto», «Seleccionar empresa…», títulos en tipo oración. Solo texto: nada de lo que se guarda cambió.

Sin migración. Candados: `lib/guias-nueva-guia-2026-10` · `components/guias-nueva-guia-2026-10` · `api/guias-despachado-por-al-despachar` · `components/guias-etiquetas-por-envio` (2b). Los que fijaban lo viejo se reescribieron con comentario fechado; `guia-form-marcar-facturas` y `guias-varios-clientes-y-dias` siguen fijando la pantalla de ANTES con el interruptor apagado.

## Etiquetas · Traslado sin factura (2-oct-2026, propuesta)

> ⚠️ **Corregido el 9-oct-2026**: este texto decía «hoy `false`» y «migración escrita, SIN aplicar». En el código publicado `ETIQUETAS_TRASLADO_2026_10 = true`, y su comentario dice que Daniel lo aprobó el 2-oct-2026 («sigue») y que la migración `20261226120000` se aplicó ese mismo día.

Daniel: *«¿y si quiero mandar algo extra de la bodega que no está en el sistema?»* (muebles, ganchos, paneles). Interruptor `ETIQUETAS_TRASLADO_2026_10` en `lib/guias/guias-2026-10.ts`, **`true`** (al escribirse esta sección estaba en `false`).

- **Cómo era**: Etiquetas exigía una factura de Switch (`validarEtiquetaNueva`: sin `switch_factura_id` → 400; la columna es `NOT NULL`). El único traslado sin factura vivía en Nueva guía (texto `Traslado` en `facturas`, empresa a mano), **sin etiquetas** y con bultos editables.
- **Propuesta**: en Etiquetas › Nuevo envío, debajo del cliente, «Facturas | Traslado (sin factura)». El traslado pide empresa (a mano, nace vacía) · «Contenido» (≤ 15, se guarda en `nota`) · bultos · destino. Se guarda UNA fila: `switch_factura_id` NULL y `secuencial` = `Traslado`. El papel dice **TRASLADO** donde va la factura y el contenido en la línea de la nota, con rótulo «Contenido». En Nueva guía entra como un envío más (`marcarEnvio`): `Traslado` en facturas, bultos 🔒 y el contenido como una línea en Observaciones («Traslado <cliente>: <contenido>», que sale al desmarcar; lo escrito no se pisa).
- 🔴 La numeración 1..N del envío y «lo impreso no se cambia» son las de todo envío. Sin columna nueva: solo la migración `20261226120000` (aplicada el 2-oct-2026; al escribirse esto estaba sin aplicar), que afloja `switch_factura_id` y exige contenido al traslado. Sin ella, el POST contesta 503 y lo dice.
- Candado `guias-etiquetas-traslado`.
- 🔴 **«Traslado» es un chip de la fila de EMPRESA** (2-oct-2026, Daniel: *«traslado sin factura es como si fuese una empresa»*): la pantalla preguntaba DOS veces por la empresa (la fila de las facturas y otra de chips dentro del traslado). Hoy hay UNA fila —las empresas del cliente y al final «Traslado»—: empresa → sus facturas; Traslado → Contenido · Bultos · un desplegable chico «Empresa: Ninguna» (solo sin facturas marcadas). Se fueron la fila «+ Traslado (sin factura)» y la segunda fila de chips. Tocar «Traslado» con facturas marcadas lo AGREGA al mismo envío sin borrarlas (volver a la empresa las muestra marcadas); «Quitar traslado» lo saca. Nada de lo que se guarda cambia. Candado `guias-etiquetas-traslado-orden` (una sola fila de empresa).

## Lista, detalle y Etiquetas › envíos estilo Apple (4-oct-2026, prendido el 5-oct-2026)

Interruptor `GUIAS_LISTA_APPLE_2026_10` en `lib/guias/lista-apple-2026-10.ts`, **prendido el 5-oct-2026** (Daniel aprobó las capturas: «sigue»; «Vincular cliente» queda con «Editar» y el detalle compacto se prende con esto). Solo pantalla: ninguna lectura, guardado ni papel cambia.
- **Lista**: arriba «3 guías hoy · 1 pendiente de despacho»; las pendientes de CUALQUIER fecha en su sección «Pendientes de despacho» (se va el aviso ámbar que repetía esas filas); el resto sigue al período con el MISMO selector de Ventas y Comisiones (`ComisionesPeriodo`, abre en el mes en curso, recordado en la sesión), en vez de «último mes + Ver guías más viejas»; buscar sigue buscando en todas. Un toque abre `/guias/[id]`: se van el acordeón (un segundo detalle) y el botón «Despachar» (iba a la misma página).
- **Detalle**: toma el marco compacto del 2-oct (`GUIA_DETALLE_APPLE_2026_10`) y el chip «Pendiente» junto al título. ⚠️ Aclarado el 9-oct-2026: en ese momento la constante `GUIA_DETALLE_APPLE_2026_10` seguía en `false` (se prendió el 9-oct-2026 con la segunda pasada); el marco compacto se ve porque `/despachos/[id]` y `ListaEnvios` preguntan `GUIA_DETALLE_APPLE_2026_10 || GUIAS_LISTA_APPLE_2026_10`.
- **Etiquetas › envíos**: arriba «4 envíos hoy · 1 pendiente de guía» (los chips dejan de contar); en el celular, tarjetas de dos líneas en vez de la tabla de 720 px con arrastre lateral.
- ⚠️ «Vincular cliente» vivía solo en el acordeón: con el interruptor prendido, el cliente se corrige con «Editar» en el detalle (permitido también en una despachada).
- Candado `guias-lista-apple-2026-10`.

## Nueva guía › «+ Agregar traslado» (5-oct-2026)

Daniel aprobó (5-oct-2026, *«toda sugerencia tuya es aceptada»*). Interruptor `GUIA_AGREGAR_TRASLADO_2026_10` en `lib/guias/guias-2026-10.ts`, **`true`**; `false` = el enlace gris «Traslado» dentro de «+ Agregar factura», como antes.
- **Cómo era**: el traslado de Nueva guía era un enlace gris «Traslado» escondido en el pie de `AgregarSinEtiquetas`, y solo aparecía después de elegir un cliente del directorio. Abría un renglón vacío con `Traslado` en facturas y el contenido se escribía a mano en Observaciones.
- **Hoy**: «+ Agregar traslado» va al lado de «+ Agregar factura», con el mismo estilo y nivel (`EnviosApple`). Abre `AgregarTraslado`, con los MISMOS campos que el traslado de Etiquetas: Cliente (también escrito a mano, `permitirOtro`) · Contenido (≤ 15, mayúsculas, `normalizarNota`) · Bultos · Destino (prellenado con «el de siempre») · «Empresa: Ninguna ▾» opcional. Lo que falta sale todo junto al tocar «Agregar a la guía». Se abre un panel a la vez. Sale como tarjeta con el chip «Traslado». Si en la guía solo hay traslados, no se dibuja el título «Facturas · Sin etiqueta». Lo mismo en el celular: es el mismo componente.
- 🔴 **Se guarda IGUAL**: un renglón con el TEXTO `Traslado` en facturas, empresa `""` con «Ninguna» o el nombre canónico, y en Observaciones la línea «Traslado <cliente>: <contenido>». Es la MISMA regla del envío etiquetado: `lineaDeTraslado` y el nuevo `lineaDeTrasladoDe` son una sola función. Lo escrito a mano en Observaciones no se pisa (`observacionesConTraslado`). Al quitar la tarjeta (✕), sale su línea. `contenido_traslado` vive solo en pantalla (`GuiaItem`), porque la API arma las filas campo por campo. Sin migración.
- ⚠️ La pantalla de una tabla (`DetalleDeEnvio`, `GUIA_APPLE_2026_10 = false`) también pierde el enlace gris y no tiene el botón nuevo: hoy está apagada.
- Candado `components/guias-agregar-traslado` (payload, línea idéntica a la del envío etiquetado, chip, quitar saca la línea, falta todo junto, sin el enlace gris).

## Lo que decía CLAUDE.md hasta el 6-oct-2026 — el papel de la guía

> 🩸 **Podado de CLAUDE.md el 6-oct-2026 y VERBATIM aquí. La regla NO cambió**: `GUIA_PAPEL_2026_09` sigue `true` en producción y su candado (`guias-papel-2026-09`, que LEE el PDF con pdfjs) sigue corriendo. Se mudó porque CLAUDE.md llegó al tope de su candado (`claude-md-bajo-el-tope`, 130.000 caracteres: quedaban **30**) y la regla de la casa es que el detalle vive en el postmortem y arriba queda UNA línea.

🔴 **EL PAPEL DE LA GUÍA, HACIA ADELANTE (25-sep-2026, `GUIA_PAPEL_2026_09` en `lib/guias/papel-2026-09.ts`, hoy `true`)**: 🩸 con transportista externo las dos firmas salían **cambiadas de caja** —la del transportista bajo «Despachado por» y la de quien despacha bajo «Recibido Conforme»—, en **157 de las 222 guías externas vivas**; en entrega directa estaban bien y no se mueven. Además: título **«GUÍA DE TRANSPORTE EXTERNO»** o **«DE ENTREGA DIRECTA»** y se va la fila «TIPO»; **«DIRECCIÓN» → «DESTINO»**; los renglones del mismo cliente juntos con el **nombre repetido en TODOS** (Daniel: *«que se repita para que no haya confusión»*) y raya gris entre clientes; firmas pegadas bajo observaciones y pie legal al pie —con varias hojas, en la **ÚLTIMA**—. 🔴 **Nada se toca en la base** y el total de bultos no se mueve. ⚠️ `PrintDocument.tsx` (la vista previa) todavía dice lo de antes: pendiente de Daniel. Candado `guias-papel-2026-09`, que LEE el PDF con pdfjs.

## Pedidos con bultos — TRES estados y el detalle (6-oct-2026)

> 🔴 **REEMPLAZADO EL 7-OCT-2026 — esta sección es historia.** Al día siguiente Daniel simplificó el flujo (`PEDIDOS_FLUJO_SIMPLE_2026_10`, prendido el 7-oct-2026, commit `275b0f56`) y el 9-oct-2026 sumó un paso (#707). `PEDIDOS_BULTOS_2026_10` sigue en `true`, pero donde los dos flujos difieren manda el simplificado. Lo que **ya no es cierto** de lo de abajo:
> - **Estados**: ya no son tres ni existe «Verificado» en pantalla. Son **Pendiente → En preparación → Preparado → Recibido**.
> - **Quién marca**: «Preparado» lo marca **solo bodega** (y admin), nunca la secretaria (#664); «Recibido», la secretaria (y admin). La regla «quien preparó no puede verificar» no existe en el flujo simplificado.
> - **Bultos**: **un solo número por pedido**, escrito en la fila. No hay bulto por artículo: el detalle es de solo lectura, sin casillas ni columna «Bulto».
> - **Quién ve qué empresa** (decisión 2): desde el 9-oct-2026 solo **Jorman** está recortado (Vistana); **Julio y Rodrigo ven las 6** (#710).
> - **Total** (decisión 5): la columna «Total» se quitó del detalle en pantalla **para todos los roles** (#663); el papel la conserva.
> - **Etiquetas** (decisión 7): en el flujo simplificado Pedidos termina en «Recibido» y **no crea ningún envío de Etiquetas**.
> - **Migraciones**: donde abajo dice «SIN aplicar» para `20261231120000` y `20261231130000`, el comentario del interruptor en `pedidos-bultos.ts` dice que quedaron aplicadas antes de prenderlo el 6-oct-2026.
>
> Lo vigente: «Despachos — estado al 9-oct-2026», al final.

> Interruptor `PEDIDOS_BULTOS_2026_10` (`src/lib/guias/pedidos-bultos.ts`), **prendido el 6-oct-2026** con el «sí» de Daniel, después de ver las capturas y el papel con el pie de Switch. `false` sigue siendo la vuelta atrás: devuelve la pantalla publicada del 5-oct, intacta, porque los lectores de la lista toleran que falten las columnas nuevas. Candado `src/__tests__/guias/pedidos-bultos.test.ts`.
>
> 🔴 **Lo que quedó pendiente: la cantidad que de verdad se empacó.** Daniel preguntó el 6-oct-2026 qué pasa si el pedido dice 12 unidades y en bodega hay 11. **Switch no lo deja corregir**: toda su API de pedidos son cuatro endpoints —`/apipedido/info`, `/apipedido/lista`, `/apipedido/correo` y `/apipedido/terminar`— y `terminar` CREA un pedido, no modifica uno existente; no hay `modificar` ni `editar` para ninguna entidad. Así que la cantidad del pedido es intocable desde acá, y la salida es la que él mismo dio: una columna **«Empacado»** aparte, que escribe bodega, sin tocar lo que pidió el cliente, con el papel mostrando las dos («Pedido 12 · Empacado 11») y un aviso de la diferencia. **No entró en este push**: necesita su migración y su «hoy vs propuesta», y no frena nada hoy —ninguna línea se bloquea por la diferencia—.

**Las siete decisiones de Daniel, 6-oct-2026.**

1. **Los pedidos SIEMPRE nacen en Switch** (el catálogo también los manda allá). Acá no se crea ninguno.
2. **Quién ve qué, POR EMPRESA y nunca por vendedor.** Lista escrita a mano (`EMPRESAS_POR_PERSONA`), como `empresa-fiscal.ts` y `DESPACHADORES_BASE`: **Julio** → Fashion Wear · Fashion Shoes · Active Shoes · Active Wear · Joystep; **Rodrigo y Jorman** → Vistana; **Daniel y admin** → las 6. 🔴 **El recorte es DURO, como el de Boston**: lo decide el SERVIDOR (`empresasQueVe` acota el `GET` con `.in("empresa_key", …)` y `puedeMover` rechaza un pedido ajeno), así que si piden otra empresa no la ven. 🔴 **Falla ABIERTA con quien no esté en la lista**: una secretaria sigue viendo las 6, porque el recorte es para las personas que Daniel nombró, no un permiso nuevo para todos. El **vendedor se muestra tal como viene** (`DEFAULT` → «Oficina», como ya se hacía) y **no se filtra por vendedor**.
   · **Julio y Jorman no tenían usuario.** Estaban en el sistema solo como TEXTO: `DESPACHADORES_BASE = ["Julio", "Rodrigo", "Eloyn", "Jorman"]`, y Julio es quien más despacha del grupo (medido el 25-ago-2026 sobre las 212 guías vivas: `Julio ×178 · Rodrigo ×31 · vacío ×3`). Se crean con rol **bodega** en `20261231130000_usuarios_julio_jorman.sql`, **SIN aplicar**, con la contraseña como marcador que el login RECHAZA (no está hasheada) para que Daniel la ponga desde Usuarios — el mismo camino de `david` el 27-ago-2026.
3. **Los estados pasan de dos a TRES, con NOMBRES DE ERP**: Pendiente → **Preparado** (lo marca bodega **o la secretaria**) → **Verificado** (lo marca la secretaria) → y de ahí sale a Etiquetas. 🔴 **Daniel cambia a propósito su decisión del 5-oct-2026** («SOLO 2 estados»), y el porqué queda escrito: *«no se puede confiar solo en bodega»*. **«Verificado» es por pedido COMPLETO**: ahí ya está listo para imprimir etiqueta y facturar.
   · 🔑 **«Preparado» es el nombre aprobado el 5-oct y NO se toca**, ni en la pantalla ni en la base. **«Verificado»** es el término de ERP para la segunda revisión (`docs/nombres-erp.md`). 🩸 Dos borradores míos usaron **«Terminado»** y **«Recibido»**: nombres inventados, descartados por Daniel el mismo día.
   · 🔑 **POR ESO LA MIGRACIÓN NO RENOMBRA NI UNA FILA**: lo guardado es `pendiente` | `preparado`, los dos siguen valiendo, y el CHECK solo **agrega** `verificado`. Cero riesgo sobre lo que bodega ya marcó. El candado lo exige (`SET estado =` no aparece en el SQL).
   · 🔴 **CADA UNO MARCA LO SUYO, Y NADIE HACE LOS DOS PASOS — NI ADMIN.** «Preparado»: bodega (en sus empresas) o la secretaria. «Verificado»: solo la secretaria o admin. Y **quien preparó un pedido no puede verificarlo**, aunque sea la secretaria o el dueño: siempre dos pares de ojos. La regla vive en `puedeMover`, una sola función que leen la pantalla y el servidor.
   · 🔴 **QUEDA FIRMADO QUIÉN Y CUÁNDO, PASO POR PASO** (Daniel: «guarda y muestra quién y cuándo marcó cada paso»): «Preparado por Julio · 10:42 a. m.» y «Verificado por Angela · 11:15 a. m.», en la pantalla **y en el papel**. 🩸 Un borrador quiso ahorrarse las columnas reusando `cambiado_por`: el segundo toque **pisaba** al primero y se perdía quién lo preparó — que es justo el dato del que depende la regla de los dos pares de ojos. Hoy son cuatro columnas: `preparado_por/_en` · `verificado_por/_en`.
   · ⚠️ **No se salta un paso**: de Pendiente no se va directo a Verificado, ni siendo admin. Y se puede deshacer UN paso, que borra la firma de ese paso.
4. **El detalle del pedido con bultos.** Las líneas se bajan de `/apipedido/info?pedidoId=` (doc §5.37) a la tabla nueva `pedidos_lineas`. La pantalla se ve como el PDF de pedido de Switch, **SIN la columna «Código barra»**: Código · Referencia · Descripción · Cantidad · Precio · Total · **Bulto**. Bodega **selecciona varias líneas con casillas** y toca **«Poner en bulto…»**, escribe el número y esas líneas quedan ahí; arriba se lee **«18 de 24 artículos asignados · 6 bultos»** (cuenta LÍNEAS, no piezas).
   · 🔴 **EL DETALLE SE BAJA AL ABRIR EL PEDIDO, NO EN EL CRON.** El cron baja la LISTA (una llamada por empresa); el detalle de cada pedido sería una llamada MÁS por pedido y por pasada, y Switch admite un solo token por usuario — el camino que ya desbordó los 800 s en el caso Boston. Abrir un pedido es UNA llamada y queda guardada 6 h (`HORAS_DETALLE_FRESCO`). Si Switch no contesta, se muestra lo guardado.
   · 🔴 **«REFERENCIA» SE QUITÓ** (Daniel, 6-oct-2026, al aprobar: «quita la columna Referencia, porque Switch no la manda»). El detalle queda **Bulto · Código · Descripción · Cant. · Precio · Total**. El porqué, medido:
   · ⚠️ **MEDIDO CONTRA EL API REAL, NO LEÍDO EN LA DOC** (6-oct-2026, `scripts/_diag-pedido-referencia.ts`, Vistana, pedido 16-000002362). La línea REAL trae **más campos que los documentados** —`id · codigoBarraId · codigobarra · articuloId · codigoArticulo · imagen · cantidad · precio · descuento · descuentoGlobal · descuentoTotal · impuestoTotal · subTotalConDescuento · total · vendedorId · articuloImpuesto · articuloImpuestoCodigo · descripcion · detalle · tipoArticulo · descuentoLineaTotal · estatusLote · talla · color`— y **entre TODOS ellos no hay ninguno que sea la referencia**; tampoco en la cabecera. 🔴 Así que **no se inventa**: la columna se queda y se muestra vacía hasta que Daniel diga de dónde sale. 🩸 Un borrador la derivaba con `modeloDe` (−3 caracteres) y el PDF de Switch prueba que eso está **MAL**: ahí la referencia es más **LARGA** que el código (`4RG822G200` → `4RG822G200-HMT`), no más corta.
   · 🔑 **Y DOS COSAS QUE SÍ MANDA Y NO SABÍAMOS**: `talla` y `color` vienen **SEPARADOS** (en Vistana llegan como «-», pero los campos existen), y la `descripcion` es la **CATEGORÍA** («Men-T-Shirts S/S»), no un nombre comercial — igual que en el PDF de Switch. El **`total` por línea viene calculado por Switch**, con sus descuentos, y **no se recalcula**: la regla de la casa para todo número de Switch.
   · ⚠️ **UNA LÍNEA PARTIDA ENTRE DOS BULTOS QUEDA PARA DESPUÉS** (Daniel: *«solo si hace falta; si complica, dejalo para después y decilo»*). La pantalla pone la línea COMPLETA en un bulto. 🔑 **La tabla ya lo aguanta sin otra migración**: la PK de `pedidos_linea_bulto` lleva el `bulto` adentro y la fila tiene su `cantidad`.
5. 🔴 **LA PLATA DEPENDE DE QUIÉN MIRA, Y LO DECIDE EL SERVIDOR** (Daniel, 6-oct-2026): **bodega NO ve Precio ni Total**, ni en la lista ni en el detalle; **la secretaria y admin SÍ**; y **el papel SIEMPRE sale con Precio y Total, lo imprima quien lo imprima**. 🔴 Daniel fue explícito en el CÓMO: *«decídelo en el servidor, no escondiendo columnas en el navegador, para que a bodega no le viajen los precios»* — una columna escondida igual viaja y se lee en dos toques. Por eso `leerLineas(…, conPlata)` pone `null` en `precio` y `total` **antes de que salgan del servidor**, y la ruta lo decide con el rol de la cookie firmada (`veLaPlata`).
   · 🔴 **EL PAPEL SE IMPRIME DE DOS FORMAS, «Con precios» y «Sin precios»** (Daniel, al verlo: *«a veces el cliente pide con precio y sin precio»*), las **dos a la vista** —ninguna escondida en un «···»— y **las dos las puede usar cualquiera que entre a Pedidos, bodega incluida**: la ruta del papel se autoriza con `PEDIDOS_VER_ROLES`, no con quien ve la plata, porque el PDF se arma en el servidor y a su navegador no le viaja ningún precio. `?precios=no` quita las dos columnas; por omisión van.
   · 🔴 **Y EL PAPEL CIERRA CON EL TOTAL**, en negrita y con raya arriba como el resto de los papeles de la casa: **total de unidades y total en dinero**. Sin precios va **solo el de unidades** — un cero en dinero no significaría nada. `totalesDelPedido`, y las DOS formas están en `papeles-qa/catalogo.ts`, así que `papeles-sin-encimar` y `papeles-paleta-unica` miden las dos.
   · 🔑 **Y DE AHÍ SALE QUE EL PAPEL SE DIBUJE EN EL SERVIDOR**, y no en el navegador como el resto de los papeles de la casa: las dos reglas solo se cumplen a la vez si los números entran al PDF **sin pasar por el navegador de bodega**. Si el papel se armara en el cliente, para dibujarlos habría que mandárselos — y «bodega no los ve» sería mentira. Ruta `GET /api/guias/pedidos/detalle/papel`, que lee **siempre con plata** y devuelve el PDF hecho. Candado que lo exige.
6. **El papel VA COMO EL PDF DE PEDIDO DE SWITCH** (Daniel mandó el de muestra, `PEDIDO 16-000002275`): mismas columnas y mismo orden, **sin «Código barra»**, y el Bulto al final — **Código · Referencia · Descripción · Cant. · Precio · Total · Bulto**. 🩸 Un borrador lo agrupaba por bulto («Bulto 1: artículo · cantidad») y se descartó: bodega compara este papel contra el de Switch **renglón por renglón**, y para eso los dos tienen que leerse igual. Del resto manda el estilo único de la casa (`pdf-estilo.ts`, `docs/marca.md`), y al pie van las dos firmas. 🔑 El papel cuesta las LÍNEAS (56 medidas), nunca los bultos (416). Registrado en `papeles-qa/catalogo.ts` («Guías — bultos de un pedido»), así que lo miden `papeles-sin-encimar` y `papeles-paleta-unica`.
7. **Al marcar «Verificado» nace el envío de Etiquetas** con el cliente, los bultos y el contenido ya puestos. 🔑 **Un pedido NO TIENE FACTURA** —«Activo» en Switch significa justamente que falta facturar—, así que el envío entra por el camino de **TRASLADO** de Etiquetas (`secuencial = «Traslado»`, contenido en la nota: `PEDIDO 2732`, que entra en las 15 letras de `MAX_NOTA`), el único que acepta un envío sin factura. El destino sale de **«el de siempre»** del cliente (`guias_destino_cliente`); 🔴 **sin destino definido no se inventa uno** —el destino es una decisión de una persona (regla 4 de `docs/diseno.md`)— y se dice por pantalla. 🔴 **FALLA ABIERTA: «Verificado» se marca igual** si el envío no se pudo crear, y no se crea dos veces (`pedidos_bodega_estado.envio_id`).
8. 🩸 **El aviso de las 9 a.m. por Telegram se retiró el mismo día que nació** (Daniel: *«quita el aviso de pedidos de las 9 am»*): se borraron el cron, su ruta, `pedidos-aviso.ts` y su candado, y `vercel.json` bajó de 89 a 88 entradas.
9. **El sync pasa a 4 veces al día** y se apaga la pasada de madrugada: **13:10 · 15:40 · 18:20 · 20:45 UTC** = 8:10 a.m. · 10:40 a.m. · 1:20 p.m. · 3:45 p.m. de Panamá. Verificada la separación de 15 min contra todo cron de las mismas 6 empresas (el más justo: 20 min contra `switch-reconciliacion` de las 18:00 y contra `estadocuenta` de las 16:00). `vercel.json` ↔ `cron-telemetry.ts` ↔ `docs/crons.md`, los tres a la vez; total de entradas 92 → **89**.

**Lo que Daniel ajustó al aprobar (6-oct-2026).** La columna **Bulto va PRIMERA**, antes de Código: «es lo que bodega llena, así que manda» —en la pantalla y en el papel, que se leen uno contra otro—. **«Preparado por» y «Verificado por» son COLUMNAS** de la tabla, no una línea suelta bajo el pedido (en el celular no caben: ahí siguen debajo del cliente). Y **menos clics en la computadora**: el número del bulto se **escribe directo en la celda** de cada línea, con **Tab** para pasar a la siguiente y sin abrir ninguna ventana —se guarda al salir de la casilla o con Enter, no en cada tecla—; las casillas con «Poner en bulto…» **siguen existiendo** para cuando conviene marcar varias. ⚠️ En el celular no cambia: ahí mandan las casillas y el botón.

**Nombres de ERP (`docs/nombres-erp.md`).** Barrido sobre la pantalla y el papel: **«Asignar bulto» · «Quitar bulto» · «N artículos seleccionados» · «Seleccionar todos los artículos»** — el glosario ganó la fila del concepto. 🩸 Mis borradores decían «Poner en bulto…», «Poner en el bulto», «Quitar del bulto» y «N artículos marcados»: palabras narrativas, no sustantivos de ERP. ⚠️ La columna del papel sigue diciendo **«Cant.»** y no «Cantidad», a propósito: ahí manda la forma del PDF de Switch, que es contra lo que bodega lo compara.

**Lo medido y lo que obliga.** 🔑 Un envío real tuvo **416 bultos y 56 líneas**. De ahí salen tres decisiones y no una: el bulto **se ESCRIBE** en un campo angosto (regla 9 de `docs/diseno.md`) y no se elige de una lista de 416; el papel se arma de **una pasada por las líneas**; y la pantalla se filtra por UN estado a la vez, así que cada lista dibuja **un solo tipo de control** (el círculo ○ en «Pendientes», «Verificar» en «Preparados», el ✓ quieto en «Verificados») y nunca dos en la misma fila.

**Las tablas.** `20261231120000_pedidos_bultos.sql`, **SIN aplicar**. Tres piezas con la separación que ya tenía el módulo: `pedidos_lineas` la escribe SOLO el sistema (se puede volver a conseguir de Switch); `pedidos_linea_bulto` la escribe una PERSONA, con quién y cuándo, y el sync **nunca** la toca; a `pedidos_bodega_estado` solo se le ensancha el CHECK a los tres valores y se le agregan las dos firmas y `envio_id`. RLS solo `service_role`.

## Guías › «Pedidos» para bodega (5-oct-2026)

> ⚠️ **Corregido el 9-oct-2026**: `PEDIDOS_BODEGA_2026_10` está en **`true`** (abajo dice «hoy `false`»). La pestaña la ven los cuatro roles del módulo y el módulo **abre en ella** (#675). `sync-pedidos` ya no corre a las 06:10 UTC: son cuatro pasadas de día (13:10 · 15:40 · 18:20 · 20:45 UTC, `vercel.json`). Los dos estados pasaron a cuatro. Lo vigente: «Despachos — estado al 9-oct-2026», al final.

- 🔴 **Guías › «Pedidos», PRIMERA pestaña de bodega y admin** (5-oct-2026, `PEDIDOS_BODEGA_2026_10`, hoy `false`): los pedidos **Activo** de Switch (= sin facturar; facturado pasa a Inactivo, medido) que trae `sync-pedidos` a las 06:10 UTC a `switch_pedidos`; fuera `TCKCTA`, `12188` y quien no tiene ficha. **Dos estados** (Pendiente · Preparado) en `pedidos_bodega_estado`, con quién y cuándo; **sin enlace a Etiquetas ni a Guías**. Migración `20261230120000` **SIN aplicar**. Candado `guias/pedidos-bodega`.

## Lo que decía CLAUDE.md hasta el 8-oct-2026 (movido aquí, verbatim)

> Movido desde `cxc/CLAUDE.md` el 8-oct-2026 para que el archivo vuelva a tener aire bajo el tope de `claude-md-bajo-el-tope.test.ts`. Ninguna regla cambió: es el texto tal cual estaba, con su fecha. En CLAUDE.md queda una línea que apunta aquí.
>
> ⚠️ **9-oct-2026**: de este bloque, la línea «Pedidos: TRES estados y el detalle con BULTOS» **ya no es la regla vigente** (se deja verbatim como historia). Lo vigente: «Despachos — estado al 9-oct-2026», al final.

### Guías › panel 11-sep, destinos 7/10-sep, la lista 19-sep, el papel 25-sep, etiquetas 18-sep, pedidos 6-oct, nueva guía 1-oct

**El panel y los defectos del 11-sep-2026.**

- 🔴 **`/guias/nueva` rebota al vendedor en el SERVIDOR**; los roles de escritura viven en **`roles-escritura.ts`**, con barrido que prohíbe escribirlos a mano. ⚠️ El vendedor sigue viendo Guías en solo lectura.
- ⚠️ **`GET /api/guias` deja las firmas afuera a propósito**: el papel se pide completo por `/api/guias/[id]`.
- ⚠️ El borde izquierdo esmeralda de la fila **no se tocó** — decisión pendiente de Daniel.

**La lista de destinos (7-sep-2026) y varios clientes (10-sep-2026).**

- 🔴 **La lista de destinos del campo dirección es DEL EQUIPO, no de un navegador**: `guias_destino_lista` (`20261014120000`, **aplicada**), en Guías › Configuración. ⚠️ **NO se fusiona con `guias_destino_cliente`**. Agregar: admin · secretaria · bodega; quitar: admin · secretaria. 🔴 **Soft delete firmado, NUNCA DELETE**; el repetido se rechaza por `claveDestino` (exacto, jamás por parecido). **Sin la DDL falla ABIERTA** a `DESTINOS_BASE` y el GET contesta 200 vacío.
- 🔴 **La semilla sale del uso REAL, nunca del `localStorage` de nadie**: **3+ usos**, grafía más usada, salvo la ya definida en `guias_destino_cliente`.
- 🔴 **Una guía lleva facturas de VARIOS CLIENTES, de a UN CLIENTE A LA VEZ** (un renglón por cliente-empresa); **reusa el MISMO `ClientePicker`** y **nada de lo que se guarda cambia** (`GUIAS_ATAJOS_NUEVOS`).

**La lista y «Definir» (19-sep-2026).**

- 🔴 Encabezados + columna de **FECHA** (anchuras en UNA constante, compartida) · pie **«47 guías de 236»** · **borde de color solo si dice algo** · el aviso es un **PUNTO en columna que existe siempre** (`avisos-de-la-fila.ts`) · **buscar abre la VENTANA, no el filtro** · **releer no borra la lista en Configuración**. 🔴 **Y los BULTOS del pie siguen a lo que se ve** (22-sep): decía «30 guías de 236 · 8.433 bultos» y las 30 suman **1.629** —5,2 veces menos— (`sumarBultos`, `pie-de-la-lista.ts`; `guias-pie-de-bultos`). **Jorman** entra a «Despachado por» y 🔴 el campo **no se preselecciona**.

🔴 **EL PAPEL DE LA GUÍA, HACIA ADELANTE (25-sep-2026, `GUIA_PAPEL_2026_09` en `lib/guias/papel-2026-09.ts`, hoy `true`)**: 🩸 con transportista externo las dos firmas salían cambiadas de caja, en **157 de las 222 guías externas vivas**. 🔴 **Nada se toca en la base.** ⚠️ `PrintDocument.tsx` todavía dice lo de antes: pendiente de Daniel. 🩸 Las ocho reglas del papel se podaron de aquí el 6-oct-2026 y viven VERBATIM en el postmortem › «…hasta el 6-oct-2026 — el papel de la guía». Candado `guias-papel-2026-09`.

**Etiquetas para los bultos (18-sep-2026).**

- 🔴 **Guías › «Etiquetas»** (admin · secretaria · bodega, `ETIQUETAS_ROLES` derivado de `GUIAS_WRITE_ROLES`; **NO** cuelga de `GUIAS_ATAJOS_NUEVOS`): se elige UNA factura de las 6 del grupo, se escriben los bultos y salen las hojas — carta en **cuartos, 4 por hoja**, jsPDF, con EMPRESA · fecha · Factura · Cliente · Destino · **«BULTO»** y debajo su número, y **sin** transportista, piezas, código de barras ni la dirección del directorio.
- 🔴 **LOS TAMAÑOS SE PIDEN EN MILÍMETROS DE ALTURA DE MAYÚSCULA, NO EN PUNTOS** (20-sep-2026, `PT_PARA_MAYUSCULA`): bulto **11** · destino **7,5** · cliente **5,5** · factura **4**. El «1» entero y el «de 4» a la MITAD, misma línea — **nunca «1/4»**. El destino se lleva el hueco hasta la raya (`hastaY`).
- 🔴 **El ESTADO SE DERIVA** de `guias_etiquetas.guia_item_id` (`20261207120000`, aplicada): sin renglón VIVO de guía VIVA vuelve sola a «Pendiente». 🔴 **El anti-duplicado (409) y el bloqueo de lo ya importado los decide el SERVIDOR**; soft delete FIRMADO con único **parcial** `WHERE NOT deleted`, así una factura borrada se puede volver a etiquetar. 🔴 **Falla ABIERTA sin la migración** y **la guía se sigue creando igual**: en `/guias/nueva` las etiquetadas solo LLENAN los renglones de siempre, juntas por cliente **y** empresa con los bultos sumados.
- 🔴 **EL DESTINO LARGO SALE ENTERO: DOS FILAS ANTES QUE ACHICAR (22-sep-2026).** Daniel: *«los destino largos que se hagan en dos filas o achicar la letra»*. **El orden es la regla**: primero se parte en filas al tamaño de siempre (7,5 mm), SOLO por espacio y nunca a mitad de palabra; si ni así entra, se baja la letra de a 0,1 mm hasta el piso **`MAY_DESTINO_MINIMO = 3,4 mm`**, y el achique arrastra el bloque entero. Módulo puro `guias/etiqueta-destino.ts`. Candado `guias-etiqueta-destino-entero` (36 casos; 14 mutaciones, 14 cazadas).
- 🔴 **Etiquetas POR ENVÍO** (1-oct-2026, `ETIQUETAS_POR_ENVIO`): postmortem › «Etiquetas por envío».
- 🔴 **Pedidos: TRES estados y el detalle con BULTOS** (6-oct-2026, `PEDIDOS_BULTOS_2026_10`, prendido 6-oct-2026): Pendiente → **Preparado** (bodega o la secretaria) → **Verificado** (la secretaria, nunca bodega) → Etiquetas, y **nadie hace los dos pasos del mismo pedido, ni admin**; queda firmado quién y cuándo. Quién ve qué va **por EMPRESA y por PERSONA**, y lo decide el SERVIDOR. Migraciones aplicadas. Postmortem › «Pedidos con bultos». Candado `guias/pedidos-bultos`.
- 🔴 **Nueva guía en UNA tabla, un renglón por envío, «Despachado por» al DESPACHAR** (1-oct-2026, `guias-2026-10.ts`): postmortem › «Nueva guía en una tabla».

## Despachos — estado al 9-oct-2026

> Reglas vigentes, comprobadas contra el código publicado (`origin/main` `e696f4f3`) y los PR #663 · #664 · #665 · #675 · #677 · #680 · #682 · #687 · #707 · #710, más los commits del 7-oct-2026. Sin narrar el proceso: la historia está en las secciones de arriba y en cada PR.

**El módulo**

- Se llama **Despachos** y vive en `/despachos` (7-oct-2026, `e573dc5b`). La `key` sigue siendo `guias` (`role_permissions`, overrides) y las rutas siguen en `/api/guias/**`. Los enlaces viejos `/guias…` redirigen (307) a `/despachos…` conservando la consulta (`middleware.ts`).
- Pestañas, en este orden: **Pedidos · Guías de despacho · Etiquetas · Configuración** (`src/app/despachos/page.tsx`). «Etiquetas» se llamó «Bultos» unas horas del 7-oct-2026 y volvió a «Etiquetas» con el flujo simplificado (Daniel: *«que diga etiqueta, no bultos»*, `d2677055`).
- **Abre en Pedidos** para todos los que ven esa pestaña (admin · secretaria · bodega · vendedor) (#675). `?vista=guias|etiquetas|config` y `?pendientes=1` siguen abriendo donde dicen.

**Despachos › Pedidos** (`src/lib/guias/pedidos-flujo-simple.ts`, `PedidosView.tsx`, `/api/guias/pedidos`)

- Los pedidos nacen en Switch (los «Activo», sin facturar); aquí no se crea ninguno. Fuera `TCKCTA`, `12188` y quien no tiene ficha.
- **Cuatro estados**: Pendiente → **En preparación** → Preparado → Recibido (#707, 9-oct-2026). Pestañas de la lista: «Pendientes» · «En preparación» · «Preparados» · «Recibidos». Un paso a la vez, hacia adelante o hacia atrás.
- **Quién marca cada paso** (lo decide el servidor, `puedeMoverFlujoSimple`; la pantalla lee las mismas listas):

  | Paso | Quién | Botón |
  |---|---|---|
  | Pendiente | Nadie: llega de Switch | — |
  | En preparación | Bodega (y admin): confirma que recibió la hoja del pedido | «Iniciar preparación», con confirmación |
  | Preparado | **Solo bodega** (y admin), **nunca la secretaria** (#664) | «Preparado», tras escribir los bultos; sin ventana de confirmación |
  | Recibido | **Secretaria** (y admin) (#664, #677) · 🔴 13-nov-2026: también solo, al generar la etiqueta de su factura | «Recibir», con confirmación |

- El vendedor solo mira.
- **Un solo número de bultos por pedido** (entero de 1 a 9999), escrito en la fila al marcar «Preparado». No hay bulto por artículo; el detalle del pedido es de solo lectura.
- **Unidades en la fila**, en todas las pestañas y también para quien solo mira: «84 unidades» en Pendientes y «5 bultos · 620 unidades» después (#665, #687). Sin dato se muestra «—», nunca un cero. El texto dice siempre «unidades».
- **Deshacer un paso en la fila**, con confirmación (#687, #707): «Volver a Pendiente» y «Volver a En preparación» son de bodega; «Volver a Preparado», de la secretaria; admin, todos. Volver a En preparación o a Pendiente borra los bultos anotados; volver a Pendiente deja la fila sin firmas. La firma anterior queda en `activity_logs` (`deshacer_paso`, con la fila de antes).
- **Firma de cada paso**: quién y cuándo (`en_preparacion_por/_en`, `preparado_por/_en`, `recibido_por/_en`); la lista muestra el último paso dado, «Recibido · Angela · 4:15 p. m.».
- **«En espera de muestra»** (#707, #710): no es un estado, es una marca que solo existe sobre «En preparación» (en el código y con un CHECK en la base). La pone y la quita bodega (o admin) con un solo botón —«En espera de muestra» / «Quitar espera»—, con confirmación y una nota opcional de hasta 200 caracteres. En la fila sale en ámbar **con firma**: «En espera de muestra · Julio · 2:15 p. m. · hace 2 días», y la nota debajo. Marcar «Preparado» la quita sola. Queda en `activity_logs` al ponerla y al quitarla.
- **Aviso de Preparado sin recibir**: a los 2 días (`PREPARADO_VIEJO_DIAS`) la fila dice «Preparado hace N días» en ámbar.
- **Las pestañas refrescan** (#707): tocar una vuelve a leer la lista de la base. Nunca llama a Switch.
- **«Actualizar»** (línea «Actualizado hace X min») dispara el mismo sync de pedidos por `sync-now`, con su freno de 10 min. Los pedidos nuevos llegan por el cron `sync-pedidos`, cuatro pasadas al día (8:10 a. m. · 10:40 a. m. · 1:20 p. m. · 3:45 p. m. de Panamá).
- **Pedidos termina en «Recibido»**: no crea envío de Etiquetas. 🔴 Desde el 13-nov-2026 la factura SÍ se detecta (por su N.° de pedido) y la etiqueta lo marca Recibido: ver abajo.
- **El rechazo nombra la sesión que llegó** (#677): ««Recibido» lo marca la secretaria. La sesión abierta es de jorman (bodega).» Una pestaña que queda con la sesión de otra persona vuelve a «/» (`lib/sesion-entre-pestanas.ts`).

**Quién ve qué**

- **Por empresa** (`EMPRESAS_POR_PERSONA` → `empresasQueVe`, lo aplica el servidor en GET, PATCH, detalle y papel): **Jorman ve solo Vistana**; **Julio y Rodrigo ven las 6** (#710, 9-oct-2026); admin, la secretaria y cualquiera que no esté en la lista, las 6.
- **Precios** (#663): bodega no recibe precio ni total —el servidor los manda en `null` (`veLaPlata`: solo admin y secretaria)—. La columna **«Total» no está en el detalle en pantalla para ningún rol**. El papel del pedido conserva Precio y Total y se imprime «Con precios» o «Sin precios». En el selector de facturas del cliente (Nueva guía y Etiquetas) el total de cada factura tampoco le viaja a bodega.

**Despachos › Guías de despacho**

- **Grupos de fecha**: Hoy · Ayer · Esta semana · Semana pasada · Historial, con una línea tenue y aire entre grupos (`GUIAS_GRUPOS_FECHA_2026_10`, prendido el 7-oct-2026, `af53e751`). Un grupo sin guías no se dibuja. Arriba sigue «Pendientes de despacho».
- **Distintivo «Pendiente»**: solo en la guía sin despachar, en la línea de abajo de la fila (destino · bultos · transportista), y se ve con y sin la barra del celular (`4a39e288`). Una guía despachada no lleva distintivo.
- **Entrar a Despachos no llama a Switch** (#680): ni `/despachos` ni `/despachos/nueva` disparan `POST /api/guias/facturas-hoy`. Esa lectura solo sale con «Actualizar», con el freno de 10 min por empresa.
- **Facturas del día, cada hora de 7 a. m. a 6 p. m. de Panamá** (#682): 13 entradas de `switch-sync tipo=facturas` en `vercel.json`, las 8 empresas — 6:50 · 7:30 · 8:30 · 9:15 · 10:00 · 11:45 · 12:30 · 1:40 · 2:00 · 3:20 · 4:40 · 5:30 · 6:00 (hora de Panamá).
- **No toda factura lleva etiqueta** (`b1b94c29`): no hay lista de «pendientes de etiqueta» ni aviso.

**Pendiente vivo**

- **Rediseño del detalle de la guía: aprobado y prendido el 9-oct-2026** (`GUIA_DETALLE_APPLE_2026_10 = true`, #726 y la corrección del N° del transportista por envío). Ver la sección de abajo.

**Interruptores del módulo, al 9-oct-2026**

| Interruptor | Archivo (`src/lib/guias/`) | Valor |
|---|---|---|
| `GUIAS_ATAJOS_NUEVOS` | `atajos-facturas.ts` | `true` |
| `GUIA_PAPEL_2026_09` | `papel-2026-09.ts` | `true` |
| `ETIQUETAS_POR_ENVIO` | `etiquetas-por-envio.ts` | `true` |
| `GUIA_NUEVA_2026_10` | `guias-2026-10.ts` | `true` |
| `ETIQUETAS_2026_10` | `guias-2026-10.ts` | `true` |
| `GUIA_APPLE_2026_10` | `guias-2026-10.ts` | `true` |
| `GUIA_DETALLE_APPLE_2026_10` | `guias-2026-10.ts` | `true` |
| `ETIQUETAS_TRASLADO_2026_10` | `guias-2026-10.ts` | `true` |
| `GUIA_AGREGAR_TRASLADO_2026_10` | `guias-2026-10.ts` | `true` |
| `GUIAS_LISTA_APPLE_2026_10` | `lista-apple-2026-10.ts` | `true` |
| `GUIAS_GRUPOS_FECHA_2026_10` | `grupos-fecha-2026-10.ts` | `true` |
| `PEDIDOS_BODEGA_2026_10` | `pedidos-bodega.ts` | `true` |
| `PEDIDOS_TABLA_2026_10` | `pedidos-bodega.ts` | `true` |
| `PEDIDOS_POR_EMPRESA_2026_10` | `pedidos-bodega.ts` | `true` |
| `PEDIDOS_BULTOS_2026_10` (`PEDIDOS_BULTOS_EN_CODIGO`) | `pedidos-bultos.ts` | `true` |
| `PEDIDOS_FLUJO_SIMPLE_2026_10` (`PEDIDOS_FLUJO_SIMPLE_EN_CODIGO`) | `pedidos-flujo-simple.ts` | `true` |

Los dos últimos admiten además una variable para prenderlos en local (`NEXT_PUBLIC_PEDIDOS_BULTOS`, `NEXT_PUBLIC_PEDIDOS_FLUJO_SIMPLE`); en producción manda la constante.

**Migraciones de Pedidos de estos días**: `20270103120000_pedidos_flujo_simple.sql` (7-oct-2026) y `20270109120000_pedidos_en_preparacion.sql` (9-oct-2026), las dos aditivas —ensanchan el CHECK y agregan columnas en NULL— y aplicadas según `275b0f56` y #707.

**Candados**: `pedidos-flujo-simple` · `pedidos-en-preparacion` · `pedidos-recibir-roles-reales` · `despachos-abre-en-pedidos` · `despachos-sin-switch-al-entrar` · `guias-grupos-fecha-2026-10` · `guias-pendiente-con-barra` · `cron-calendario`.


## Detalle de la guía, segunda pasada estilo Apple (9-oct-2026, prendido)

Interruptor `GUIA_DETALLE_APPLE_2026_10` (`src/lib/guias/guias-2026-10.ts`), **prendido el 9-oct-2026** con el «sí» de Daniel al mockup (`false` = la pantalla de antes). Lo que traía desde el 2-oct (marco compacto y una fila por envío) ya estaba en producción desde el 5-oct, porque se prendió junto con `GUIAS_LISTA_APPLE_2026_10`; el interruptor era un no-op y su candado miraba una combinación que ya no existe en producción. Ahora gobierna la segunda pasada.

- **Uso medido (1-sep a 9-oct-2026, solo lectura):** 40 guías creadas (Angela 24, Andrea 15) y 39 despachadas, 37 por Bodega, que entra desde el celular (24 de sus 26 visitas). Mediana de 46 minutos entre crear y despachar. 31 ediciones de envíos en 13 guías, todas de secretaría. 29 N° del transportista anotados, 12 de ellos después de despachar. Observaciones en 14 de 37 guías. Imprimir y Compartir no dejan registro: no se pudo medir y no se escondió ninguno.
- **Lo que cambia al prender:** «Despachada» junto al título; observaciones antes de los envíos; en la despachada se van «Ya despachada» y «Tipo de despacho», entra «Despachado por» y el N° del transportista se muestra en cada envío; en la pendiente se van la frase y el rótulo repetidos del N° del transportista, «Tipo de despacho» pasa a una línea, los cuatro datos van en una fila y «Despachar» es negro, no se apaga y dice todo lo que falta al tocarlo; en el celular los tres botones van en una fila.
- 🔴 **El N° del transportista es por envío, no por guía** (corrección de Daniel al aprobar, 9-oct-2026: *«El N.º del transportista es por envío, no por guía»*). La propuesta lo decía una sola vez cuando era el mismo en todos los envíos; eso se quitó. Cada envío muestra el suyo, siempre, aunque se repita. En la pendiente, la frase del número anotado al crear ya no dice «para toda la guía»: dice que lo lleva cada envío que no tenga el suyo.
- 🔴 **Cambio de decisión: «Despachar» queda siempre prendido** (Daniel, 9-oct-2026). La regla anterior, también suya, era «el botón se apaga y dice qué falta» (`Despachar` deshabilitado con «Falta: …» debajo). Al ver las dos pantallas eligió expresamente la otra: el botón va negro y siempre se puede tocar; al tocarlo con faltas dice TODO lo que falta en una línea y no envía nada, igual que «Guardar guía». Con el interruptor apagado vuelve la regla anterior. Lo que se guarda al despachar y lo que exige el servidor no cambió.
- **Lo que no cambia:** el PUT del despacho, las reglas del servidor, las cajas (mismos `id`), el papel.
- **Candados:** `guias-detalle-apple-apagado.test.tsx` (apagado = HTML de antes, byte por byte, en cinco estados; y la pantalla prendida, con cada envío mostrando su N° del transportista aunque sea el mismo) y `guias-detalle-apple.test.tsx` (PUT idéntico).



## 12-nov-2026 — Preparado sin bultos, Etiquetas por N.° de factura y el orden de las pestañas

Aprobado por Daniel, los tres en una solicitud de cambio:

- **Pedidos: «Preparado» es un toque.** Se fue la casilla «N.° de bultos» de la fila En preparación y el servidor ya no lo exige (`validarCantidadBultos` se retiró; `columnasDelPaso` no escribe `bultos` al preparar). «N bultos» dejó de mostrarse en Preparados y Recibidos: la fila dice solo las unidades. 🔴 **La columna `pedidos_bodega_estado.bultos` y lo ya anotado NO se tocan** (sin migración); ni la guía, ni la etiqueta, ni Telegram la leían. Volver un paso atrás sigue dejándola en NULL, como antes.
- **Etiquetas › Nuevo envío: «o N.° de factura».** Se escribe la factura (`2534` o `11-000002534`) y el sistema encuentra al cliente por CÓDIGO y la deja marcada. Busca en las 6 del grupo, solo `Factura`, último año (`GET /api/guias/facturas-cliente?factura=`); compara por los dígitos del final (`facturasPorNumero` en `etiquetas-por-envio.ts`, que usa `claveDeFactura`) y de cada empresa toma la más reciente. **En dos empresas, se elige** con un chip por empresa. Si la factura ya está etiquetada o ya salió en una guía, se dice. El buscador de la lista no cambió.
- **Pestañas:** Pedidos · Etiquetas · Guías de despacho · Configuración. Cada rol sigue viendo las suyas y el módulo sigue abriendo en Pedidos. Esto revierte lo de «Guías sigue primero» (`guias-etiqueta-rediseno`).
- **Candados:** `pedidos-flujo-simple` · `pedidos-en-preparacion` · `etiquetas-por-numero-factura` · `guias-etiqueta-rediseno`.


## 12-nov-2026 — Etiquetas: el N.° de pedido, opcional

Aprobado por Daniel con el mockup «HOY vs RECOMENDACIÓN» (`~/Desktop/etiqueta-pedido-mockup/`):

- **Dónde se escribe:** Etiquetas › Nuevo envío, debajo del destino: «N.° de pedido (opcional)». Es UNO por envío. No hay pantalla para editar una etiqueta ya impresa (lo impreso no se cambia: se anula el envío), así que tampoco se edita después.
- **Dónde se guarda:** `guias_etiquetas.pedido` (text, NULL = sin pedido, nunca cadena vacía; CHECK recortado y ≤ 30). La tabla es una fila por factura y no hay tabla de envío, así que el pedido se copia a cada fila del envío, igual que `destino`. Migración `20270112120000_guias_etiquetas_pedido.sql`, aditiva, **aplicada el 12-nov-2026** con `npm run migrar`.
- **El servidor** recorta y junta espacios (`normalizarPedido` en `etiquetas-por-envio.ts`); vacío = sin pedido y la fila viaja SIN la llave (igual que antes); más de 30 o algo que no sea texto = 400.
- 🔴 **Falla ABIERTA sin la columna:** la lista y la etiqueta suelta se vuelven a leer sin `pedido`; un envío sin pedido se guarda como siempre; uno con pedido contesta 503 y lo dice.
- **El papel** (`pdf-etiquetas.ts`): «Pedido 16-000002926» en una línea normal, gris (68) y del tamaño de la fecha del encabezado, sin rótulo, en el aire que ya había entre la factura y «Cliente». Si la nota obliga a apretar (carta), lo que no cabe arriba se le quita al aire de cliente → destino. Un traslado no lo imprime. 🔴 **Sin pedido el PDF es idéntico byte por byte** al del generador anterior (ocho casos, carta y 4×6, con huellas fijas).
- **Candados:** `guias-etiqueta-pedido` (papel) y el bloque 7 de `guias-etiquetas-por-envio-route` (la ruta).

## 12-nov-2026 — Etiquetas: el N.° de pedido se trae de Switch

Aprobado por Daniel. El campo pasó de «N.° de pedido (opcional)» a **«N.° de pedido»** y sigue sin frenar: se puede imprimir sin él.

- **De dónde sale:** el API de Switch no trae el pedido; la vista de la factura en el PANEL (`/reportes/facturamostrar/<switch_factura_id>`) sí: «Referencia Pedido: 16-000002889». El id es el `switch_factura_id` que la lista de facturas del envío ya trae.
- **Medido el 12-nov-2026 en las seis del grupo:** Fashion Wear (16-000002894, 16-000002841), Vistana (16-000002388) y Active Wear (16-000000241) contestan **HTML**; Fashion Shoes (16-000002205), Active Shoes (16-000000554) y Joystep (16-000000073) contestan **un PDF de DOMPDF** con el mismo texto. La factura sin pedido no trae la línea (Active Wear 11-000000355, Joystep 11-000000103) → vacío.
- **Cómo:** `GET /api/guias/etiquetas/pedido?empresa=&ids=` (los roles de Etiquetas) → `buscarPedidosDeFacturas` (`lib/guias/pedido-de-factura.ts`): UN login al panel por empresa y por búsqueda, las facturas una tras otra (máx. 10), y cierra la sesión. Si hay una corrida de Switch de esa empresa en curso (`switch_sync_log` running < 30 min) no entra. Tope **12 s**; **nunca falla hacia la pantalla**: lo que no se lea viaja `null`.
- **Medido:** de 3 a 12 s por búsqueda (el login del panel va de 2 a 12 s; cada factura, 0,5 a 3,5 s). Un login lento llega al tope y el campo queda para escribirlo.
- **La lectura** (`extraerReferenciaPedido`): regex estricta —solo espacios entre «Pedido:» y un `NN-NNNNNN…`— y pasa por `normalizarPedido`. El PDF se lee inflando sus streams y juntando las cadenas `Tj`/`TJ`.
- **En pantalla:** al marcar facturas, «Buscando pedido…» junto al rótulo y el campo se llena; varias facturas con pedidos distintos se juntan «16-000002889 / 16-000002898» si caben en 30; si no, el campo queda vacío y lo dice. Lo escrito a mano no se pisa; lo ya leído no se vuelve a pedir.
- ⚠️ **Saca a Daniel del panel de esa empresa** (`changesession=SI`); él lo acepta. No es un cron: no tiene horario. Va declarado en `cron-login-web-oficina.test.ts` (bloque C y `PUERTAS_LOGIN_WEB`).
- **Candado:** `guias-etiquetas-pedido-switch` (lector HTML/PDF, la unión, roles y el `null` cuando Switch falla).

## 12-nov-2026 (tarde) — El pedido se guarda con la factura

Daniel: «¿Por qué demoraría más? Que lo haga en la misma llamada que lo otro. Busca cómo ser más eficiente.»

- **Medido (por empresa, login · cada factura · lectura):** Vistana 7,9 s · 1,0–1,3 s; Fashion Wear 5,2 s · 0,3–1,7 s; Fashion Shoes 1,5 s · 0,9–3,4 s; Active Shoes 5,1 s · 2,7–3,9 s; Active Wear 4,0 s · 0,3–1,0 s; Joystep 1,4 s · 0,8–3,0 s. El login son 4 pasos (página de login, POST, panel, verificación); leer el texto cuesta ≤ 15 ms. **El tiempo es el panel, no el código**: no se puede hacer rápido en el momento, hay que hacerlo antes.
- **Ahora:** `switch_facturas.pedido_referencia` + `pedido_leido_en` (migración `20270113120000`, aplicada; el upsert del sync manda solo sus columnas y no las pisa). Las llena `llenarPedidosGuardados` al final de cada corrida de `switch-sync` con facturas: por empresa del grupo que trajo facturas, las no leídas de los últimos **7 días**, como mucho **20** y **45 s**, con **UN** login; sin pendientes **no abre sesión**; nunca entra a `errors` ni al heartbeat. Cero crons nuevos.
- **Solo se guarda una vista que ES factura** (CUFE, o Vendedor y Cliente: la factura vieja de Vistana 11-000003143 no trae CUFE). La página del login no se guarda y se reintenta.
- **En pantalla:** `facturas-cliente` trae `pedido` y `pedidoLeido` con cada factura → marcar la llena **al instante**. Lo no leído de 7 días se pide en segundo plano al cargar la lista (`/api/guias/etiquetas/pedido`, que ahora también guarda), y toda lectura del panel va en fila para que dos logins no se boten.
- **Carga inicial (30 días):** 162 facturas de las 6 → **162 leídas (100 %)**, **153 con pedido (94,4 %)**; las otras 9 no tienen pedido en Switch. Active Wear y Joystep no facturaron en esos 30 días.
- ⚠️ **Login del panel en el día:** `switch-sync` entra al panel cada hora si hay facturas nuevas sin leer (saca a Daniel de esa empresa; él lo aceptó). Está declarado en `cron-login-web-oficina.test.ts` (`AUTORIZADOS_EN_OFICINA`).
- **Candado:** `guias-pedido-guardado` (la lista trae el pedido, el paso acotado y sin lanzar, el respaldo, y el sync que no lo cuenta como error).

## 13-nov-2026 — Etiquetas › Nuevo envío: un solo buscador

Daniel: «… al entrar a nuevo envío ahí de una se debe ir actualizando».

- **Interruptor:** `ETIQUETAS_BUSCADOR_UNICO_2026_11` (`lib/guias/guias-2026-10.ts`), **prendido**. `false` = el panel de antes (cliente + «Buscar factura» aparte).
- **Un campo** acepta cliente, N.° de factura o N.° de pedido (`/api/guias/facturas-cliente?buscar=`, busca por `secuencial` y por `pedido_referencia`). Elegir una factura o un pedido pone cliente, empresa, la factura marcada y el pedido.
- 🔴 **Excepción a «entrar a Despachos NO llama a Switch»** (decisión de Daniel, 13-nov-2026): abrir Nuevo envío dispara `POST /api/guias/facturas-hoy` en segundo plano, sin bloquear la pantalla. El freno es el del servidor: **10 min por empresa** (`SYNC_NOW_COOLDOWN_MIN`). La lista de Despachos sigue sin llamar a Switch.
- 🔴 **La factura ya etiquetada o ya en una guía se VE atenuada y no se puede marcar** (`facturasAtenuadas`), con «Ya etiquetada el … · Ver». El pie cuenta por la empresa elegida.
- 🔴 **Guía «Pendiente Bodega» no bloquea** (Daniel, 13-nov-2026): la factura que está en una guía todavía pendiente SÍ se marca y se etiqueta, con la línea «En la guía GT-xxx · pendiente». En una guía despachada (o en cualquier otro estado) sigue atenuada y el servidor contesta 409. `leerYaSalio` (`ya-salio-server.ts`) devuelve dos índices (`indicesYaSalio`): `indice` (todas, el chip de Nueva guía no cambia) y `despachadas` (lo que bloquea). Si está en una pendiente y en una despachada, bloquea. La ya etiquetada sigue bloqueada igual.
- **Candados:** `etiquetas-buscador-unico` · `etiquetas-guia-pendiente`.


## Eliminar guía — también despachadas y también bodega (13-nov-2026)

Daniel, textual: *«que se pueda eliminar también las despachadas y que lo puedan hacer todos, porque en el usuario de julio no me salía eliminarla»*; y al eliminar, soltar las etiquetas atadas.

- **Antes**: «Eliminar guía» (el «···» de la fila en Despachos › Guías de despacho) solo para admin y secretaria; Julio es bodega y no lo veía. La ruta `DELETE /api/guias/[id]` marcaba solo `guia_transporte.deleted` y dejaba `guia_items` vivos y las etiquetas (`guias_etiquetas.guia_item_id`) apuntando a un renglón de una guía borrada: inutilizables.
- **Ahora**: elimina quien escribe guías, `GUIAS_WRITE_ROLES` (admin · secretaria · bodega), la MISMA lista en la pantalla (`DELETE_ROLES` de `GuiasList.tsx`) y en el servidor (`requireRole`). El vendedor sigue en solo lectura: ni ve la opción ni el servidor lo deja (403). **En cualquier estado**: es la excepción a «Completada = bloqueada».
- **Qué escribe, en este orden** (se corta en el primer error y la guía sigue a la vista; repetir es seguro): (1) `guias_etiquetas.guia_item_id = NULL` para los renglones de la guía → las etiquetas vuelven a «Pendiente»; (2) `guia_items.deleted = true` por `guia_id`; (3) `guia_transporte.deleted = true`. Nada se borra de verdad.
- **Rastro**: `activity_logs` `guia_delete` con `{ guiaId, numero, renglones, etiquetasSueltas }` y quién.
- ⚠️ El detalle `/despachos/<id>` no tiene «···»; eliminar sigue en la fila de la lista.
- Candados: `src/__tests__/api/guias-eliminar-route.test.ts` (roles, Completada, orden, falla sin dejar la guía borrada) y `guias-eliminar-en-la-fila.test.tsx` (bodega ve «Eliminar guía», vendedor no).
- Primera aplicada a mano: GT-306 (guía de prueba de Julio, 3 etiquetas 152·153·154 sueltas).

## 13-nov-2026 — Cada etiqueta lleva el pedido de SU factura, y no se escribe a mano

- 🩸 **Antes:** el envío tenía UN solo «N.° de pedido» editable, la unión de los pedidos con « / » si cabía en 30; si no, quedaba vacío con «no caben juntos, escríbelo a mano». Amani, 13-nov-2026: 3 facturas de 3 pedidos → las 3 etiquetas (152–154) salieron sin pedido, aunque `switch_facturas.pedido_referencia` los tenía. Se rellenaron a mano (aprobado).
- 🔴 **Ahora:** el pedido lo pone el SERVIDOR al guardar, factura por factura (`pedidosParaEtiquetar` en `pedido-de-factura.ts`, llamado desde `crearEnvio`): lo leído sale de `switch_facturas`; lo no leído (`pedido_leido_en` NULL) se lee del panel en ese momento; si Switch no contesta, se guarda igual sin pedido. Traslado o factura sin pedido = vacío.
- 🔴 **No hay campo editable** (Daniel: «¿por qué el número de pedido se puede editar? No tiene sentido»). La pantalla muestra en solo lectura «Pedido 16-…» junto a cada factura del resumen, y un `pedido` que llegue en el POST se ignora. `pedidoPropuesto` se retiró.
- **Candado:** `guias-etiquetas-por-envio-route` › 7 y 8.


## 13-nov-2026 — Vuelven los bultos a Pedidos, llegan puestos a la etiqueta y la etiqueta recibe el pedido

Daniel aprobó el mockup «HOY vs RECOMENDACIÓN» (`~/Desktop/pedido-bultos-etiqueta-mockup/`) y decidió: *1) sí, vuelven los bultos; 2) cambiarlos en la etiqueta NO corrige el pedido; 3) generar la etiqueta marca el pedido Recibido, porque si no queda pendiente para siempre.* Revierte lo de «Preparado sin bultos» del 12-nov-2026 (#754).

- **Medido antes (60 días, solo lectura):** 162 pedidos preparados (julio 104, jorman 51), 142 con bultos —todos de antes del 12-nov—; los 13 preparados desde #754, sin bultos. 122 de 162 casan con su factura por N.° de pedido exacto (113 de 126 en 30 días; los que no, en su mayoría aún sin facturar). El formato es el mismo en los dos lados: `switch_pedidos.secuencial` = `16-` + id en 9 dígitos (95 de 95) y `pedido_referencia` siempre `16-#########` (169 de 169). **Ningún pedido partido en dos facturas**; una factura de varios pedidos no se puede medir (Switch guarda UNA «Referencia Pedido») y solo casaría el que Switch anota. 🔑 **64 etiquetas** salieron de facturas cuyo pedido ya tenía bultos, y en **61 el número fue el mismo**: bodega contaba dos veces.
- **Pedidos:** «Preparado» abre una ventanita (`ConfirmModal`) con «Bultos», obligatorio, 1 a 9999; el botón «Marcar preparado» no se apaga y dice lo que falta. El servidor lo exige otra vez (`validarCantidadBultos`, `columnasDelPaso(…, bultos)`). La fila vuelve a decir «N bultos · unidades». Sin migración: la columna `pedidos_bodega_estado.bultos` nunca se fue.
- **Etiquetas › Nuevo envío:** `facturas-cliente` (lista y buscador único) trae `pedidoBultos` y `pedidoPreparadoPor` del pedido Preparado o Recibido de la MISMA empresa (`pedidoDeReferencia`: `^16-(\d+)$`, exacto; falla ABIERTA). Al marcar la factura la casilla viene con ese número, editable, y debajo «Preparado por Jorman · 3 bultos». Cambiarla no toca el pedido.
- 🔴 **La etiqueta recibe el pedido** (`lib/guias/pedido-recibido-por-etiqueta.ts`, en los dos caminos del POST de `/api/guias/etiquetas`, después de guardar): el pedido de cada factura que esté **Preparado** pasa a Recibido con `recibido_por` = quien generó la etiqueta (bodega incluida: es la única excepción a «Recibido lo marca la secretaria»), `UPDATE … WHERE estado = 'preparado'` para no pisar a otro, y `activity_logs` `recibido_por_etiqueta` con la fila de antes. Falla ABIERTA: si falla, la etiqueta queda y el pedido sigue Preparado. La pantalla dice «· pedido 16-… recibido».
- ⚠️ **Anular o borrar la etiqueta NO revierte el Recibido** (decisión de Daniel). Riesgo: una etiqueta hecha a la factura equivocada deja recibido el pedido de esa factura; se corrige con «Volver a Preparado» de la secretaria.
- **Candados:** `pedidos-flujo-simple` (bultos obligatorios, la ventanita, «N bultos», `pedidoDeReferencia`) · `pedidos-en-preparacion` · `etiquetas-por-numero-factura` · `pedido-recibido-por-etiqueta` (nuevo).
- **Etiquetas › Nuevo envío, el destino (Daniel, 14-nov-2026):** autollenado con «el de siempre» se ve como TEXTO con «Cambiar» (que abre el campo de antes); vacío, el campo sale directo. Medido: 135 envíos, 0 destinos cambiados. Elegir una factura o pedido llena igual (el de siempre de su cliente).
- **Etiquetas › Nuevo envío, las facturas (Daniel, 14-nov-2026):** lista plana con fecha al lado («Factura 3322 · 15 oct», el año solo si no es el actual), la más reciente arriba, sin días que abrir; las de más de 30 días (fecha de factura, Panamá) plegadas en «Ver más (N)». En la búsqueda por número igual, pero si todas son viejas se muestran. `ETIQUETAS_FACTURAS_LISTA_2026_11`, `separarRecientes`; candado `etiquetas-facturas-lista`.

## Facturados: el corte de días hábiles (26-nov-2026; 3 → 5 el mismo día)

**Problema.** «Facturados» (Despachos › Pedidos) listaba 30 días de facturas sin guía. Las que nunca tendrán guía —el cliente las retira (City Moda) o la guía escribió mal el número— se quedaban ahí para siempre. Daniel eligió «B»: la factura sale sola después de N días, y pidió estudiar N.

**Estudio** (`scripts/_estudio-facturados-corte.ts`, solo lee). Facturas tipo Factura de las 6 del grupo, 20-may → 18-nov-2026, sin D-108 ni TCKCTA: 793; 620 aparecen en una guía con el MISMO cruce de Facturados (`claveDeFactura` por empresa, `numerosDeFacturas` con rangos, primera guía con fecha ≥ la de la factura y ≤ 90 días). Días desde la factura hasta su primera guía:

| | prom | mediana | p80 | p90 | p95 | p99 |
|---|---|---|---|---|---|---|
| Calendario | 1,39 | 1 | 2 | 3 | 4 | 12 |
| Hábiles (L-V) | 1,13 | 1 | 1 | 2 | 3 | 8 |

Acumulado en hábiles: 0 → 48,2 % · 1 → 80,3 % · 2 → 92,1 % · 3 → 95,0 % · 4 → 97,3 % · 8-14 → 99,7 %. Por empresa (calendario, p95): Vistana 2 · Fashion Wear 4 · Fashion Shoes 6 (cola larga: p99 87) · Active Shoes 4 · Active Wear 3 · Joystep (3 facturas).

**Decisión.** N = **3 días hábiles** (lunes a viernes; el fin de semana no cuenta): cubre el 95 % de lo que sí sale en guía; en calendario haría falta 4 y castiga el fin de semana. Medido el 26-nov-2026: la lista pasa de **18 a 5** facturas.

**Ajuste del mismo día (Daniel): de 3 a 5 días hábiles.** De las 620, tardaron más de 3 días hábiles **31 (5 %)** y más de 5 **14 (2,3 %)**; promedio 1,1 hábiles (1,4 calendario), mínimo 0, p99 8 hábiles (12 calendario). El máximo (63 hábiles / 87 calendario: Fashion Shoes 2531 y 2532 del 31-ago en una guía del 26-nov) es casi seguro un número mal escrito o un pareo por los 4 dígitos; sin él el máximo es 12 hábiles / 18 calendario. Con 5 hábiles la lista del 26-nov-2026 queda en **6** facturas (eran 18 con los 30 días).

**Cómo.** `FACTURADOS_CORTE_DIAS_2026_11` (prendido) y `FACTURADOS_DIAS_HABILES = 5` en `lib/guias/facturados-sin-guia.ts`; `primerDiaDeFacturados(hoy)` es la ÚNICA ventana (la lee la ruta del servidor) y `ROTULO_VENTANA_FACTURADOS` el texto («últimos 5 días hábiles»). La cuenta del paso es la misma lista. No se escribe nada en la base; apagado = los 30 días de antes. Feriados: no se descuentan (cuentan como hábiles), a propósito. Candado: `facturados-sin-guia.test.ts` › «corte».


## Envío sin factura (26-nov-2026)

**Problema (medido 26-ago → 26-nov-2026).** 22 renglones sin factura: 20 con «0000» tecleado en «+ Agregar factura › Escribir a mano» (el camino de Angela y Andrea; el sistema lo tomaba como factura, obligaba empresa y en el papel salía en blanco) y 2 con «+ Agregar traslado» (por primera vez en la guía 328, uno mal usado: tenía la factura 3422). El chip «Traslado» de Etiquetas: 0 usos. Lo que iba se decía solo en Observaciones, texto libre (muebles Tommy/CK/Reebok, paraguas, tazas, ganchos, muestras CK, un sobre).

**Lo que Daniel definió y aprobó sobre el mockup HOY vs RECOMENDACIÓN (capturas reales, 26-nov-2026).**
- UN botón **«Envío sin factura»** junto a «+ Agregar factura»; reemplaza «+ Agregar traslado» (y el botón «Traslado» del cuadro de amarre de facturas).
- **«Qué lleva»**: texto abierto, obligatorio; debajo, 6 sugerencias fijas que se TOCAN, nunca se aplican solas (Traslado a American Classics · Mobiliario · Material POP · Muestras · Mercancía de Boston · Documentos). No se leen guías viejas.
- **Empresa obligatoria** (de quién es la mercancía, las 8, Boston incluida); «Ninguna (documentos o sobres)» guarda la empresa vacía.
- Cliente, bultos y destino como un renglón normal (destino «el de siempre»).
- Sin la línea de «si se va a facturar, primero factura» (Daniel la quitó).
- **«0000» deja de ser factura**: en un renglón NUEVO (sin `id`) el campo dice «"0000" no es una factura: usa "Envío sin factura"», no deja guardar y el POST de `/api/guias` contesta 400. Editar una guía vieja con «0000» sigue igual.
- En el papel (pantalla, PDF y Excel): `Sin factura · <qué lleva>` en FACTURA(S). El Telegram no cambia (no lee las facturas).

**Cómo.** Sin migración: el texto vive en `guia_items.facturas` (`lib/guias/envio-sin-factura.ts`: `facturasSinFactura`, `esSinFactura`, `queLlevaDe`; las comas de lo escrito pasan a « /» porque la coma separa facturas). `claveDeFactura` devuelve vacío para esos renglones, así «12 paraguas» no choca con la factura 12. Panel en `AgregarSinFactura.tsx`; la tarjeta lleva el chip «Sin factura». `false` = la pantalla de antes.

⚠️ **El chip «Traslado» de Etiquetas NO se quitó**: está tejido por todo `EtiquetasPorEnvio.tsx` (≈12 puntos de `ETIQUETAS_TRASLADO_2026_10`, la validación del POST y la barra fija); quitarlo no es un cambio chico. Queda pendiente si Daniel lo pide.

**Candados:** `guias-envio-sin-factura` (lib y componente) · `guias-agregar-traslado` (la pantalla de antes, con el interruptor apagado) · `revisar-nombres` («Qué lleva» anotado como rótulo aprobado).


## Pedidos al deslizar (27-nov-2026)

En el teléfono, deslizar un pedido a la derecha avanza un paso con «Deshacer» 5 s (Daniel lo aprobó), por la misma ruta y la misma regla de rol. «Preparado» abre los bultos. En Guías de despacho, mantener presionado muestra facturas, bultos y transportista. 📄 diseno-y-ux.md › «Gestos del iPhone».

## Vendedor como subtítulo y el número del ícono (27-nov-2026, `MANTENER_PRESIONADO_2026_11`)

- **Pedidos en el teléfono**: el vendedor va UNA vez, como subtítulo bajo la empresa («Edwin · 2», `porVendedor`, en el orden de la lista), y cada pedido dice «Antigüedad: N días» completo (`antiguedadCompleta`). El encabezado «Antig.» de las tablas angostas pasa a «Antigüedad». La computadora no cambia.
- **Número rojo en el ícono (solo bodega)**: `navigator.setAppBadge` con los Pendientes que ESA persona ve (`/api/guias/pedidos/globito`, `empresasQueVe`: Jorman solo Vistana = 4 el 27-nov). Se pone al abrir la app, al volver a primer plano, al marcar un pedido en la lista y con cada aviso push que llega (el service worker pregunta la misma ruta). Con 0 se borra; sin soporte, nada. Otro rol recibe `null` y no se toca.


## Quitar de Facturados (27-nov-2026, `FACTURADOS_QUITAR_2026_11`)

Daniel lo aprobó sin mockup: en Despachos › Pedidos › Facturados se puede QUITAR a mano una factura que ya se fue sin guía (la retiró el cliente, la guía la escribió mal), sin esperar el corte de 5 días hábiles.

- **Gesto**: en el teléfono, deslizar a la izquierda muestra «Quitar» en rojo y deslizar hasta el final la quita de una (el mismo `SwipeableRow` de `GESTOS_IPHONE_2026_11`, con `rightAction`). En la computadora, «···» → «Quitar» en la fila (`OverflowMenu`). **Sin motivo.**
- **Deshacer 5 s**: la fila sale al instante (UI optimista) y el servidor se entera recién al vencer el plazo (`useUndoAction`); si falla, vuelve con un aviso.
- **Quién**: admin y secretaria (`ROLES_QUITAR_FACTURADOS`). `POST`/`PATCH /api/guias/pedidos/facturados/quitadas` contestan 403 al resto; el GET de Facturados manda `puedeQuitar` y las quitadas solo a ellas.
- **Qué escribe**: una fila en `guias_facturas_quitadas` (`empresa_key`, `secuencial`, `fecha_factura`, `quitada_por`, `quitada_en`). **No toca `switch_facturas`.** Identidad = empresa + secuencial completo + día de la factura (el secuencial se repite entre eras); índice único parcial: una sola activa por factura. RLS sin políticas (solo service_role). Migración `20270131120000_guias_facturas_quitadas.sql`, **aplicada** el 27-nov-2026. En el respaldo (`personas`).
- **Devolver**: «Ver quitadas (N)» al final de la lista (factura, cliente, «Quitada por X · fecha hora») con «Devolver»: `deleted = true` + `devuelta_por/_en` (CHECK: devuelta = firmada). Nunca DELETE.
- Si una quitada entra después a una guía, simplemente deja de ser pendiente (el filtro de guía corre antes). Las quitadas solo se listan dentro de la ventana de Facturados.

**Candado:** `guias-facturados-quitar-route` (bodega y vendedor 403 sin escribir nada, soft delete firmado, la quitada no reaparece y la misma factura de otra empresa no se esconde).

## 30-nov-2026 — Bultos de la etiqueta y etiquetas pendientes que ya se fueron

### Los bultos llegan también por el respaldo y desde la etiqueta (`BULTOS_DE_LA_ETIQUETA_2026_11`)

- **Caso medido**: fashion_shoes 11-000002677 (pedido 16-000002251, Recibido, 109 bultos) llegaba a Etiquetas SIN bultos si se abría antes de que el sync leyera el pedido; y GT-332 (D-108 · Fashion Wear, factura 11-000003429, pedido 16-000002958 sin fila en `pedidos_bodega_estado`) no sugería nada aunque la etiqueta #291 viva decía 6 cajas.
- **Una función para los tres caminos**: `bultosDelPedido` (`lib/guias/bultos-del-pedido.ts`) la leen `facturas-cliente` (Etiquetas, «Facturas del cliente», la sugerencia de `AmarreDeFacturas`) y el respaldo `/api/guias/etiquetas/pedido`, que ahora devuelve `bultos` por factura. Orden: **primero el pedido** (Preparado/Recibido con bultos; el pedido partido en varias facturas deja el campo vacío, como antes) y **después la suma de `cajas` de las etiquetas VIVAS de esa misma factura** (misma empresa). Falla ABIERTA.
- **Lo escrito a mano no se pisa** (`llenarBultosVacios`, `lib/guias/bultos-del-respaldo.ts`). En pantalla, «Etiquetada · N bultos» cuando la cifra viene de la etiqueta.
- **Candado**: `src/__tests__/guias/etiquetas-bultos-del-respaldo.test.ts` (2677 → 109; GT-332 → 6; el pedido manda; lo escrito no se pisa; pedido partido vacío). Mutaciones: quitar los bultos de la ruta → rojo; interruptor en `false` → rojo.

### Nueva guía ya no ofrece etiquetas que se fueron (`ETIQUETAS_PENDIENTES_LIMPIAS_2026_11`)

- **Medido el 30-nov-2026**: 9 envíos ofrecidos, todos sin `guia_item_id`. #291 (FW 11-000003429) y #294 (AS 11-000000547) ya estaban en GT-332 (Pendiente Bodega); #178 (Sporting, FS 11-000002438) salió en GT-134 en junio; #94 (City Mall David, 15-oct) y #104 (Novedades La Reina, 28-oct) eran viejas.
- **Regla (SERVIDOR, `leerEtiquetasParaGuia` en `etiquetas-server.ts`)**: de las pendientes, fuera la que tiene su factura en un renglón de una guía viva (Pendiente o Completada), cruzando por empresa + `claveDeFactura` con el MISMO índice de «Facturados» (`indiceEnGuia`, `leerRenglonesVivos`), y fuera la de fecha anterior a `primerDiaDeFacturados` (5 días hábiles, UN lugar). Solo la pide Nueva guía (`GET /api/guias/etiquetas?paraGuia=1`); la pestaña Etiquetas y su buscador leen la lista completa. Si no se pueden leer las guías, falla ABIERTA (no se esconde nada).
- Cada opción dice la fecha de la factura («27 nov», `fechaDeFacturaCorta`). Nada se escribe ni se borra.
- ⚠️ **Observación**: #275 (Vistana 11-000003250) y #288 (Vistana 11-000003259) aparecen en GT-256 y GT-262 en renglones rotulados «Fashion Wear»: por la regla de empresa, se siguen ofreciendo. Decisión de Daniel si esos renglones se corrigen.
- **Candado**: `src/__tests__/guias/etiquetas-pendientes-limpias.test.ts` con los casos reales (Pendiente → no sale; Completada → no sale; +5 días hábiles → no sale en la lista y sí en la pestaña; la fecha se ve). Mutación: quitar la ventana → 2 rojas.

### «Quitar de pendientes» y «Agregar a GT-n» (30-nov-2026, «sí» de Daniel)

**Quitar de pendientes** (Nueva guía › «Etiquetados, sin marcar», cada envío lleva «Quitar»). No hizo falta una columna nueva: es la MISMA puerta que «Anular envío» (`DELETE /api/guias/etiquetas/[id]` → `borrarEtiqueta`): soft delete firmado (`deleted`, `borrado_por`, `borrado_en`), nunca un DELETE, bloqueado si el envío ya está en una guía, y solo admin · secretaria · bodega (`ETIQUETAS_ROLES`, en el servidor). El envío sale de la lista al instante y el servidor se entera a los 5 s (`useUndoAction`), así «Deshacer» no toca nada. Cuelga de `ETIQUETAS_PENDIENTES_LIMPIAS_2026_11`.

**Agregar a una guía abierta** (`AGREGAR_ETIQUETAS_A_GUIA_2026_11`, `lib/ui/agregar-a-guia-2026-11.ts`):
- En Despachos › Etiquetas, cada envío sin guía tiene casilla. Con envíos marcados, el botón depende de cuántas guías Pendiente Bodega vivas haya (`accionConMarcados`): con una, «Agregar a GT-332»; con varias, «Agregar a una guía», que abre la lista con número, fecha y cliente (o destino); con ninguna, «Crear guía».
- La ruta es `POST /api/guias/[id]/etiquetas` y la lógica vive en `lib/guias/agregar-a-guia-server.ts`. Está aparte porque `etiquetas-server.ts`, por candado, no escribe `guia_items` ni `guia_transporte`.
- Qué hace la ruta: solo deja entrar a `GUIAS_WRITE_ROLES` (vendedor 403). Una guía Completada da 400, igual que el PUT. Reescribe el estado leído con guarda; si otro lo cambió en el medio, da 409 y no escribe nada. Lo que ya salió en otra guía se salta. Suma un renglón por envío con `marcarEnvio` (bultos = cajas del envío, la misma regla de Nueva guía y del PUT), después de los que ya tenía, y ata con `importarEtiquetas`.
- «Editar guía» (`?editar=1`) también dibuja «Facturas etiquetadas pendientes». El guardado ata lo marcado después del PUT, con el mismo `importarEtiquetas` (en `useGuiaFormState`, `despuesDeCrear` ahora también corre al editar, y solo lo pasa `EdicionGuia`).
- Candado: `src/__tests__/guias/agregar-etiquetas-a-guia.test.ts` (ata y suma; Completada 400, comprobado con una mutación; vendedor 403; 409; «Quitar» por la puerta de «Anular envío»).
- Capturas en `~/Downloads`: «Despachos - antes - etiquetas», «Despachos - despues - agregar a GT-332» y «Despachos - despues - elegir guia».


## 30-nov-2026 — La guía en una sola hoja (`GUIA_UNA_HOJA_2026_11`)

🩸 **Lo que pasó.** Daniel imprimió GT-332 (30-nov-2026, 21 renglones, 391 bultos) y salió en DOS hojas: la tabla en la primera y la segunda casi en blanco, solo con «Despachado por» y «Recibido conforme — Transportista» y el pie legal. Además, los renglones agregados después (Fashion Shoes; Dollar Mall al final) quedaron mezclados con Paso Canoas y David.

**La causa.** Después de la tabla van observaciones (≈ 20 mm), aire (8 mm) y firmas (36 mm), y el pie legal está fijo abajo (`PIE_LEGAL_Y`). Con 21 renglones de ≈ 5,8 mm la tabla terminaba ≈ 2 mm más abajo de lo que dejaba sitio, y `cabenLasFirmas` abría una hoja solo para las firmas.

📏 **Medido el 30-nov-2026** (`guia_transporte` + `guia_items` vivos, últimos 90 días): 89 guías · mediana 2 renglones · p95 14,6 · p99 21 · máximo 22 (también el máximo histórico).

**Cómo quedó** (solo el PDF de `pdf-guia.ts`, que usan Imprimir y Compartir; la hoja en pantalla `PrintDocument` y lo guardado no cambian):
- **Orden del papel**: destino → cliente → empresa → factura (`ordenDelPapel`), estable, lo vacío al final, la factura por sus últimos dígitos («3431» junto a «11-000003429»). El # sigue el orden nuevo; la raya gris separa cada destino o cliente nuevo.
- **Una hoja**: lo que va bajo la tabla (observaciones + aire + firmas) se reserva como margen de abajo de la tabla en CADA hoja, y se ensaya la tabla en un papel aparte con `MEDIDAS_DE_TABLA`: primero menos aire en las celdas con la misma letra (7 pt; así cabe GT-332), después 6,5 y 6 pt, el mínimo legible. Observaciones se queda entre la tabla y las firmas (Daniel, 30-nov-2026).
- **Tope**: hasta 32 renglones (`TOPE_UNA_HOJA`, medido con nombres cortos y largos) sale una hoja. Pasado eso sigue en otra hoja con la letra mínima y las firmas caen donde termina la tabla, nunca solas.
- `false` = el papel de antes (orden por cliente de `renglonesDelPapel`, letra única y la hoja de más).

**Candados**: `src/__tests__/guias/guia-una-hoja.test.ts` (orden; 1, 21, 22 y 32 renglones = 1 hoja; 33 a 130 renglones, con observaciones largas o sin ellas, las firmas en la hoja donde termina la tabla). `guias-papel-2026-09.test.ts` corre con el interruptor en `false`, que prueba la vuelta atrás.

## Lo que decía CLAUDE.md hasta el 30-nov-2026

Se mudó de CLAUDE.md para que quepa bajo el tope; la regla sigue VIGENTE, sin cambios:

- 🔴 **Facturas amarradas, buscador que etiqueta y Muestras como Pedidos (25-nov-2026, `GUIA_AMARRE_FACTURAS_2026_11` · `ETIQUETAS_BUSCA_PARA_ETIQUETAR_2026_11` · `MUESTRAS_COMO_PEDIDOS_2026_11`)**: para COMPLETAR una guía cada factura es de Switch (misma empresa y cliente, últimos 4 dígitos) o «Traslado» —PUT y PATCH 400 con el renglón; guardar no frena; Boston/ACS o Switch sin leer fallan ABIERTO— y al completar sus etiquetas pendientes se atan solas (`amarre-facturas.ts`); el buscador de Etiquetas trae la factura de Switch con «Etiquetar»/«Ver envío»; Muestras va por empresa y pedido, todo marcado, un «Enviar N muestras» con una guía para varios pedidos, y la lista lleva SOLO lo por mandar; Angel (sigue bodega) manda como Rey las 5 sin Vistana (`MANDAN_MUESTRAS_ADEMAS`, el servidor lo decide por usuario) y el aviso «Muestras pedidas» llega a todos los que mandan esa empresa (Angel y Rey; Vistana solo Edwin). 🔴 Bodega (julio: todas; rodrigo y jorman: Vistana; `MIRAN_MUESTRAS_SIN_ENVIAR` · `MUESTRAS_PARA_BODEGA_2026_11`) ve UNA lista: Por mandar arriba (quién lo manda), En camino abajo (guía) con «No llegó» como único toque; el número de la pestaña cuenta solo lo por mandar, sin avisos push. 🔴 El vendedor (Edwin: Vistana; Angel y Rey: las otras 5; `MUESTRAS_DEL_VENDEDOR_2026_11`) ve UNA lista a todo el ancho, sin estado por renglón: «No llegó · reenviar» (rojo) arriba y después del pedido más viejo al más nuevo; todo marcado, desmarca por referencia o pedido, UN «Enviar N muestras» con guía obligatoria.
- 🔴 **Despachos › Pedidos (7 al 9-oct-2026)**: Pendiente → En preparación → Preparado → Recibido, un paso a la vez, con «Volver a …» en la fila; En preparación y Preparado los marca **bodega, nunca secretaria**; Recibido, la secretaria (lo decide el SERVIDOR), 🔴 **salvo que generar la etiqueta de su factura lo marca Recibido solo** (13-nov-2026: firma de quien etiquetó, `activity_logs`, anular la etiqueta no lo revierte); 🔴 **«Preparado» pide los bultos, obligatorio** (13-nov-2026, revierte el 12-nov) y Etiquetas los trae puestos y editables al elegir la factura, amarrada por N.° de pedido EXACTO (`pedido_referencia` 16-… = pedido de la misma empresa); cambiarlos en la etiqueta no corrige el pedido; «En espera de muestra» es una marca con firma sobre En preparación; Jorman ve solo Vistana, el resto las 6; **solo Daniel ve los montos (sin ITBMS), decidido en el servidor (`montoDelPedido`); bodega y los demás, sin precios**; el módulo abre en Pedidos. 🔴 **Guías de despacho** agrupa Hoy · Ayer · Esta semana · Semana pasada · Historial, con distintivo «Pendiente». Pestañas: Pedidos · Etiquetas · Guías de despacho · Configuración; Etiquetas crea también por N.° de factura (12-nov-2026). 📄 Postmortem › «Despachos — estado al 9-oct-2026» y «12-nov-2026».
- **Etiquetas › N.° de pedido (12-nov-2026)**: no frena; 🔴 **se GUARDA con la factura** (`switch_facturas.pedido_referencia` + `pedido_leido_en`, migración `20270113120000` aplicada): lo lee el sync de facturas (`switch-sync`, UN login por empresa, solo lo no leído de 7 días, tope 20 y 45 s, nunca falla el sync; Daniel autorizó ese login en el día) y viaja con `facturas-cliente`, así que al marcar se llena al instante; lo no leído se pide en segundo plano al cargar la lista (`/api/guias/etiquetas/pedido`, de respaldo) y queda editable; se copia a cada fila (`guias_etiquetas.pedido`) y sale chico y gris bajo la factura (candados `guias-etiqueta-pedido` · `guias-etiquetas-pedido-switch`). 📄 Postmortem › 12-nov-2026.
- 🔔 **Avisos push (25-nov-2026)**: al PEDIR muestras (no en «No llegó») sale UN aviso por pedido al vendedor de `vendedorDeMuestra` («Muestras pedidas» · «Bodega pidió N muestras · Pedido … · cliente», abre `/despachos?vista=muestras`; `MUESTRAS_AVISO_PUSH_2026_11`), nunca frena el pedido. «Activa los avisos» sale AL ENTRAR a la app para todos (`AVISOS_AL_ENTRAR_2026_11`, `components/AvisosAlEntrar.tsx`; «Ahora no» = hasta la próxima sesión; iPhone en Safari = cómo instalarla); aparatos por usuario en `push_suscripciones_usuario` y, si marca asistencia, también en `marcacion_push_suscripciones`. «Enviada» exige «Guía o comentario» (N.° de guía o texto, ≤ 120, uno por caja, `guia_envio`): bodega lee «Enviada · 123456 · 25-nov». Despachos abre en Muestras para edwin, rey y angel (`abreEnMuestras`; sin la sección, abre en Pedidos).


## 4-dic-2026 — Despachos rápido y duradero (`DESPACHOS_RAPIDO_2026_12`)

Daniel: «más óptimo, más perfecto, más duradero a largo plazo, sin fallas». Nada de lo que se ve cambió: `scripts/_verif-despachos-rapido.ts` llama a las 5 rutas con el interruptor apagado y prendido, seguidas, y las respuestas salen IGUALES byte a byte.

| Ruta (desde la Mac, contra la base, mediana de 5) | Antes | Después |
|---|---|---|
| `/api/guias/pedidos` | 2.599 ms | 337 ms |
| `/api/guias/pedidos/facturados` | 674 ms | 529 ms |
| `/api/guias/etiquetas?paraGuia=1` | 1.188 ms | 862 ms |
| `/api/guias/etiquetas` · `/api/guias` | sin cambio (son las listas históricas que la pantalla muestra) | |

- **Pedidos**: leía las 12.189 líneas de `pedidos_lineas` (13 páginas seguidas) y las 388 filas de `pedidos_bodega_estado` para 18 pedidos vivos. Ahora primero `switch_pedidos` y con sus ids, en paralelo: estado, líneas, bultos y muestras (`leerPaginadoEnTandas`, tandas de 200). `leerCuentaDeBultos` y `contarAbiertasPorPedido` ya no usan `.limit()`.
- **Facturados y Nueva guía**: las guías creadas en los últimos 45 días (`DIAS_GUIAS_RECIENTES`) + las editadas en esos días según `activity_logs` (`ACCIONES_QUE_EDITAN_GUIA`; `guia_transporte` no tiene `updated_at` ni `guia_items` fecha). Si la bitácora no se lee, toda la historia. ⚠️ Efecto colateral posible (0 casos hoy): una guía de hace más de 45 días con una factura de los mismos últimos 4 dígitos ya no esconde una factura nueva.
- **Al entrar**: `/api/guias` y `/api/guias/frecuencias` se piden al abrir «Guías de despacho»; `GuiasList` y `MuestrasView` se descargan con `dynamic`. `/api/guias/muestras` SÍ se sigue pidiendo al entrar: de él salen la pestaña «Muestras» (403 = no existe) y su número.
- **«Actualizar»**: `bajarEnTandas` baja las líneas de a 3 con la misma sesión; ante 401/403/429 reintenta esos de uno y sigue en serie. Y cada empresa que termina se pinta sola (`alTerminarCada` en `LineaDeFrescura`/`SyncNowButton`), con «Actualizando… faltan Fashion Shoes y Vistana» (era «(5/6)»).
- Medido en el «Actualizar» de las 3:42 a. m.: cada empresa tarda ~4,8 s base (login + lista + base) y ~1,3 s por pedido cuyas líneas se bajan (Vistana, 10 pedidos = 17,5 s en `switch_sync_log`); fuera del log, ~1–2 s antes (arranque de la función) y ~0,6–1 s después (cerrar la sesión de Switch).
- Facturados «sin bultos» (4 casos del 4-dic): la base y la ruta SÍ los traen (`bultos_pedido` 27 · 6 · 15 · 5, por `pedido_referencia` exacto); `bultos` es el de la ETIQUETA y esas 4 no tienen. La pantalla los toma con `bultosDe`. Candado con los 4 casos en `despachos-rapido.test.ts`.
- **Etiquetas › Nuevo envío sin bultos** (Daniel, 4-dic): medido con las 60 etiquetas del 27-nov al 3-dic. (a) 22 de 51 pedidos cerrados por factura (`recibido_por_factura`) estaban «En preparación» sin bultos: bodega nunca los anotó, no hay número que mostrar; ahora el campo lo dice («Bodega no anotó bultos en el pedido»). (b) Con bultos anotados, la factura marcada desde «o N.° de factura» (que no trae bultos) o desde el buscador antes de que llegara la lista quedaba con el campo vacío para siempre: la lista sí traía los bultos, pero solo el respaldo del panel llenaba el campo. Arreglo en UNA función pura (`bultosDeLaLista` + `llenarUnaVez` en `bultos-del-respaldo.ts`, la MISMA `bultosDelPedido` del servidor) y, mientras se lee el pedido en Switch, «Buscando bultos del pedido…». Caso real del candado: Fashion Shoes 11-000002703 → pedido 2271, 18 bultos.
- Índices: los que hacen falta ya existen (`pedidos_lineas_pkey`, `pedidos_bodega_estado_pkey`, `pedidos_muestras_por_mandar`, `idx_guia_transporte_created`, `activity_logs_created_at_idx`).
- Candado: `src/__tests__/lib/despachos-rapido.test.ts` (base simulada que anota cada consulta: ninguna tabla histórica sin filtro, ningún `.limit(n)`).

- **Los bultos de la etiqueta pasan al pedido (4-dic-2026, `BULTOS_AL_ETIQUETAR_2026_12`)**: al guardar Etiquetas › Nuevo envío, el pedido SIN bultos (22 de 51 cerrados por factura venían de «En preparación») se queda con el número de su factura; solo si el pedido está en UNA factura, solo admin y bodega, `.is("bultos", null)` para no pisar lo de bodega, rastro `cambiar_bultos` con `origen: "etiqueta"`. «Preparado» ya exigía los bultos (13-nov: ventana + 400 en el servidor). Candado `bultos-al-etiquetar`.

## Lo que decía CLAUDE.md hasta el 4-dic-2026

Se mudó para que CLAUDE.md siga bajo el tope; la regla no cambió.

- 🔴 **Pedidos en el celular (24-nov-2026)**: el resumen («16 pendientes · $146,509 · 8,594 uds.») va en UN renglón junto a «Todas las empresas» (rótulo intacto, cápsula más chica, letra 12 px, `whitespace-nowrap`); bajo 380 px se calla «N pendientes», que ya dice la pestaña.
