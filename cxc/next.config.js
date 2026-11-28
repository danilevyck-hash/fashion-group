const { withSentryConfig } = require("@sentry/nextjs");

// Serwist (PWA / service worker). El plugin compila `swSrc` aparte y emite el
// SW a `public/sw.js` (gitignored). Deshabilitado en dev para no cachear assets
// de desarrollo. register:false → el SW lo registra el componente SWUpdater
// vía @serwist/window (actualización silenciosa: skipWaiting+clientsClaim en
// sw.ts + reload con guard de formulario sucio en el cliente).
// reloadOnOnline:false → el reload lo orquesta SWUpdater, no el plugin. Se compone con Sentry abajo.
const withSerwist = require("@serwist/next").default({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV !== "production",
  register: false,
  reloadOnOnline: false,
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
    ],
  },
  compress: true,
  // 🔴 El chequeo de tipos NO corre en el build de Vercel (7-oct-2026): lo
  // corre «pruebas» en GitHub (`npm run typecheck`), que es chequeo
  // obligatorio de `main`. En la máquina de build (4 núcleos, 8 GB) ese paso
  // se colgaba sin salida hasta el límite de 45 min y retenía la cola de
  // vistas previas. Detalle: docs/seguridad/publicar-por-solicitud-de-cambio.md
  typescript: { ignoreBuildErrors: true },
  poweredByHeader: false,
  // Skew Protection (Vercel Pro). La ventana la fija el "Maximum Age" del
  // proyecto en el panel de Vercel: por defecto 1 día, y se puede subir hasta la
  // retención de deployments del plan. (El límite fijo de 12h dejó de existir en
  // nov-2025; no hay nada que configurar acá.) Next 14 no lo activa solo: hay
  // que pasarle el id del deployment para que estampe `?dpl=<id>` en cada
  // request de asset y de server action. Vercel enruta ese request al
  // deployment que sirvió el HTML → una pestaña vieja sigue encontrando sus
  // chunks aunque ya se haya promovido otro deploy. VERCEL_DEPLOYMENT_ID es
  // variable de sistema de Vercel (existe en build y en runtime); fuera de
  // Vercel queda undefined y Next se comporta como antes.
  deploymentId: process.env.VERCEL_DEPLOYMENT_ID,
  // Slugs de grupo viejos (6 grupos → 3). "ventas-clientes" y "operacion"
  // sobreviven con el mismo slug; "sistema" pasó a llamarse "administracion"
  // con los mismos módulos; "plata-entra", "plata-sale" y "productos" se
  // repartieron entre los grupos nuevos, así que van al home. Temporales
  // (307) para no quemar el redirect en el caché del navegador.
  // El conector de Claude (28-nov-2026): los dos documentos de descubrimiento
  // OAuth viven en /.well-known/… (RFC 8414 y RFC 9728) y se sirven desde rutas
  // normales de la API. Con el interruptor apagado, ambas dan 404.
  async rewrites() {
    return [
      { source: "/.well-known/oauth-authorization-server", destination: "/api/conector-claude/metadata/servidor" },
      { source: "/.well-known/oauth-authorization-server/:ruta*", destination: "/api/conector-claude/metadata/servidor" },
      { source: "/.well-known/oauth-protected-resource", destination: "/api/conector-claude/metadata/recurso" },
      { source: "/.well-known/oauth-protected-resource/:ruta*", destination: "/api/conector-claude/metadata/recurso" },
    ];
  },
  // La pantalla «Conectar Claude» no se deja meter en un marco (clickjacking:
  // que alguien esconda el botón «Permitir acceso» debajo de otra página).
  async headers() {
    return [
      {
        source: "/conector-claude/:ruta*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/g/sistema", destination: "/g/administracion", permanent: false },
      { source: "/g/plata-entra", destination: "/home", permanent: false },
      { source: "/g/plata-sale", destination: "/home", permanent: false },
      { source: "/g/productos", destination: "/home", permanent: false },
      // 🔴 CATÁLOGOS: `/catalogo` y `/catalogos` DEJAN DE DAR ERROR (17-sep-2026).
      //
      // Daniel, 6-sep-2026, textual: «entro a catalogo y sale /catalogos/marcas,
      // después entro a pedidos y sale /catalogo/reebok/pedidos y si pongo
      // /catalogo sale error» · «una sola ruta arriba: Inicio › Catálogos ›
      // Marcas › Reebok › Pedidos».
      //
      // 🩸 No era solo un enlace tecleado a mano: el breadcrumb del propio hub
      // (`AppHeader module="Catálogos"`) DERIVA el enlace del módulo del primer
      // tramo de la dirección, así que tocar «Catálogos» arriba de
      // /catalogos/marcas llevaba a `/catalogos` — un 404 en inglés, el de Next.
      // Lo mismo con el breadcrumb de la pantalla de pedidos, que sale de
      // `/catalogo`.
      //
      // ⚠️ El módulo vive en DOS árboles de rutas —`/catalogos/*` (el hub y
      // administrar) y `/catalogo/<marca>/*` (el catálogo con sesión)—, y los
      // dos SIGUEN VIVOS: ninguna dirección que hoy funciona deja de funcionar.
      // Estas dos fuentes son EXACTAS: `/catalogo` no matchea
      // `/catalogo/reebok`, ni `/catalogos` a `/catalogos/marcas`.
      //
      // Temporal (307) como todos los de este archivo.
      { source: "/catalogo", destination: "/catalogos/marcas", permanent: false },
      { source: "/catalogos", destination: "/catalogos/marcas", permanent: false },
      // 🔴 Y LO MISMO CON PLANTILLA SWITCH (18-sep-2026). `/productos` no existe
      // —el módulo vive en `/productos/cargar`— y era la otra dirección
      // intermedia que la auditoría del 6-sep contó cayendo en el 404. Fuente
      // EXACTA: `/productos` no matchea `/productos/cargar`, que sigue igual.
      // ⚠️ El breadcrumb ya no depende de esto: desde hoy saca la dirección del
      // módulo de `modules.ts` (`lib/navegacion/href-del-modulo.ts`). Esta línea
      // es para quien recorta la dirección a mano.
      { source: "/productos", destination: "/productos/cargar", permanent: false },
      // Referencia dejó de ser la 5ª pestaña de Ventas (12-ago-2026): vive en su
      // propio módulo, /referencia, con la MISMA vista. Un enlace guardado de
      // `/ventas?tab=referencia` habría caído en una pestaña que ya no existe
      // (Radix no dibuja nada si el value no tiene trigger) → se manda a la
      // pantalla viva. `has` matchea SOLO ese valor de `tab`: /ventas y sus
      // otras cuatro pestañas siguen intactas.
      // (Next arrastra la query al destino — se llega a `/referencia?tab=
      // referencia` — y no hay forma de soltarla desde acá; probado con
      // `destination: "/referencia?"` y con grupo nombrado. Es INERTE: esa
      // pantalla no lee `tab`.)
      {
        source: "/ventas",
        has: [{ type: "query", key: "tab", value: "referencia" }],
        destination: "/referencia",
        permanent: false,
      },
      // Comisiones dejó de ser la 5ª pestaña de Ventas (5-sep-2026). Daniel:
      // *«si quitala»* — la pantalla vive COMPLETA en `/comisiones`, con su
      // pestaña Configuración, que adentro de Ventas nunca se montó.
      //
      // 🔴 Y NO ES SOLO UN ENLACE VIEJO: `/ventas` es admin-only, así que para
      // la secretaria y para contabilidad `/comisiones` es la ÚNICA puerta.
      // Mandar el enlace guardado a la pantalla viva es lo que impide que
      // alguien crea que perdió el módulo.
      //
      // Mismo patrón que `?tab=referencia`: `has` matchea SOLO ese valor de
      // `tab`, así que /ventas y sus TRES pestañas siguen intactas. Next
      // arrastra la query al destino (se llega a `/comisiones?tab=comisiones`)
      // y es INERTE: esa pantalla no lee `tab`.
      //
      // ⚠️ `?tab=utilidad` NO se resuelve acá y no es un olvido: su destino es
      // la MISMA ruta con la MISMA clave `tab` (`/ventas?tab=clientes&modo=
      // utilidad`), así que el redirect volvería a matchear su propia salida y
      // el navegador giraría en redondo. Lo traduce `tabHeredado` en
      // `VentasShell`, donde no puede haber bucle.
      {
        source: "/ventas",
        has: [{ type: "query", key: "tab", value: "comisiones" }],
        destination: "/comisiones",
        permanent: false,
      },
      // `/ventas/reporte` era una página de 7 líneas que solo redirigía a /ventas
      // (retirada el 11-sep-2026). El marcador viejo sigue llegando, sin código.
      { source: "/ventas/reporte", destination: "/ventas", permanent: false },
      // 🔴 DATA HEALTH SE FUE DE LA PANTALLA (11-sep-2026). Daniel, textual:
      // «data health quiero que el sistema o tú mida todo pero no verlo… no lo
      // uso y no lo quiero usar». LA MEDICIÓN SE QUEDA ENTERA — el cron
      // `integrity-check` sigue a las 12:00 UTC, `data_integrity_checks` sigue
      // recibiendo filas y los críticos siguen avisando por 🔧 SISTEMA. Lo que
      // se retiró es la PANTALLA que nadie abría.
      //
      // Las dos direcciones viejas siguen llegando —la del módulo suelto de
      // antes del 13-ago y la de la pestaña— y ahora las dos van al Inicio.
      // Acá y no con un `page.tsx` que redirige, para que ni siquiera se
      // descargue la pantalla que ya no existe. Temporal (307) como todos los
      // de este archivo: no se quema en el caché del navegador.
      { source: "/admin/data-health", destination: "/home", permanent: false },
      { source: "/data-health", destination: "/home", permanent: false },
      // Cuentas por Cobrar dejó de vivir en /admin (5-sep-2026): la dirección
      // ahora dice lo que es, `/cxc`. El RÓTULO no cambió — sigue siendo
      // "Cuentas por Cobrar" en el home, el sidebar, la barra y la búsqueda.
      //
      // ⚠️ `source: "/admin"` matchea SOLO esa ruta exacta: /admin/usuarios
      // sigue donde estaba (Usuarios NO se movió). Y Next
      // arrastra la query al destino, así que los enlaces guardados con
      // `?search=`, `?tab=boston`, `?risk=` o `?empresa=` siguen llegando
      // enteros.
      //
      // Temporal (307) como TODOS los redirects de este archivo, y a propósito:
      // un 308 se queda pegado en el caché del navegador de cada persona y no
      // hay forma de sacarlo si un día hay que revertirlo.
      { source: "/admin", destination: "/cxc", permanent: false },
      // Saldos de Banco dejó de ser un módulo suelto (13-ago-2026): vive como 2ª
      // PESTAÑA de Gastos, con la MISMA pantalla. Daniel: *"y debeeria estar en
      // un solo modulo"*. La dirección vieja la tiene la tarjeta
      // "Disponibilidad" de Vista General (y cualquier marcador), así que tiene
      // que seguir llegando — acá, y no con un `page.tsx` que redirige, para que
      // ni siquiera se descargue la pantalla equivocada. Temporal (307) como los
      // demás: no se quema en el caché del navegador.
      { source: "/saldos-banco", destination: "/gastos-contabilidad?tab=saldos-banco", permanent: false },
      // El módulo se llama **Recordatorios** desde agosto, pero la dirección
      // siguió siendo `/cheques` hasta el 5-sep-2026. Ahora la pantalla vive en
      // `/recordatorios` y la vieja tiene que seguir llegando: está en
      // marcadores, en la búsqueda global y en el atajo G+Q.
      //
      // ⚠️ La `key` del módulo **sigue siendo `cheques`** (vive en
      // `role_permissions` y en `fg_users.modulos_override`): lo que cambió es
      // la URL, no el permiso. Renombrar la key dejaría sin módulo a todo el
      // mundo.
      //
      // Temporal (307) como los demás: un 308 se quema en el caché del
      // navegador y ya no se puede volver atrás sin que la gente limpie datos.
      // Las pestañas viejas (`?filter=vencen_hoy`, `?filter=pendiente`…) ya no
      // existen — la lista es UNA sola — y Next arrastra la query al destino:
      // es INERTE, esa pantalla no lee `filter`.
      { source: "/cheques", destination: "/recordatorios", permanent: false },
      // La página de cada colaborador de Asistencia nació el 10-sep-2026 en
      // `/asistencia/personas/[codigo]` y ese mismo día Daniel pidió el nombre:
      // *«no lo llames personas, sino colaboradores»*. Temporal (307) y con la
      // query intacta, como las demás. La pestaña vieja (`?tab=personas`) la
      // resuelve el módulo puro (`persona-en-el-centro.ts`, MUDANZA).
      { source: "/asistencia/personas/:codigo", destination: "/asistencia/colaboradores/:codigo", permanent: false },
      // 🩸 **Packing Lists se retiró el 10-sep-2026.** Daniel, textual: *«packing
      // list no se usa, eliminar»*. Medido ese día: `packing_lists` y `pl_items`
      // con 0 filas, y 0 desde el 14-may-2026; en toda su historia lo usó UNA
      // persona (daniel, 7 cargas y 3 borrados en abril). La ficha, la pantalla,
      // las tres rutas API y el cron `cleanup-packing-lists` se fueron; las
      // TABLAS no (patrón `mayor_lineas`).
      //
      // La dirección tiene que seguir llegando: estuvo en el menú de admin,
      // secretaria y bodega, así que puede estar en un marcador o en la pantalla
      // de inicio de un teléfono. Va a `/home` —no hay a dónde llevarla— y las
      // dos formas, la lista y el detalle de una lista (`/packing-lists/<id>`).
      // Temporal (307) como TODOS los de este archivo: un 308 se quema en el
      // caché del navegador.
      // 🔴 MARKETING: LAS DIRECCIONES DEL MÓDULO DEJAN DE CONTESTAR «Esa marca
      // no existe en Marketing.» (20-sep-2026).
      //
      // 🩸 `/marketing/reportes` TUVO pantalla propia (`src/app/marketing/
      // reportes/page.tsx`) hasta el 21-abr-2026, cuando el módulo se
      // reestructuró y Reportes pasó a ser una VISTA de la misma página
      // (`/marketing?vista=reportes`). La dirección vieja no se retiró: quedó
      // cayendo en el segmento `[marca]`, que no adivina y contesta «Esa marca
      // no existe en Marketing.» — un mensaje sobre marcas para alguien que
      // buscaba un reporte. Lo mismo las otras siete direcciones que ese mismo
      // commit borró (papelera, cobranzas, facturas, proyectos) y la gemela
      // `impulsadoras`, que es la otra tarjeta de Herramientas del menú.
      //
      // 🔑 Reportes e Impulsadoras EXISTEN: van a su vista, no al Inicio. Las
      // pantallas que se retiraron van a `/marketing`, y un proyecto va a su
      // ficha, que sigue abriéndose por `?proyecto=<id>` (el overlay que la
      // página raíz conserva justo para no dejar ese enlace muerto).
      //
      // ⚠️ FUENTES EXACTAS, sin comodines que se coman una marca:
      // `/marketing/calvin-klein`, `/marketing/mobiliario` y
      // `/marketing/galeria/<cliente>` siguen intactas. Ninguna marca se llama
      // reportes, impulsadoras, papelera, cobranzas, facturas ni proyectos
      // (MARCAS_BLOQUE = TH · CK · KL · RBK · J, más multifashion y sin-marca).
      // `/marketing/proyectos/nuevo` va ANTES que `:id` para no abrir el
      // overlay de un proyecto llamado "nuevo".
      //
      // Temporales (307) como TODOS los de este archivo.
      { source: "/marketing/reportes", destination: "/marketing?vista=reportes", permanent: false },
      { source: "/marketing/impulsadoras", destination: "/marketing?vista=impulsadoras", permanent: false },
      { source: "/marketing/papelera", destination: "/marketing", permanent: false },
      { source: "/marketing/cobranzas", destination: "/marketing", permanent: false },
      { source: "/marketing/cobranzas/:path*", destination: "/marketing", permanent: false },
      { source: "/marketing/facturas/:id", destination: "/marketing", permanent: false },
      { source: "/marketing/proyectos/nuevo", destination: "/marketing", permanent: false },
      { source: "/marketing/proyectos/:id", destination: "/marketing?proyecto=:id", permanent: false },
      { source: "/packing-lists", destination: "/home", permanent: false },
      { source: "/packing-lists/:path*", destination: "/home", permanent: false },
    ];
  },
  experimental: {
    // 🔴 Enciende `src/instrumentation.ts`, que es donde arranca Sentry del
    // lado del servidor y del edge. En Next.js 14 este permiso es OBLIGATORIO
    // y explícito: «you must explicitly opt in by defining
    // `experimental.instrumentationHook = true`» (documentación de Next 14).
    // De la 15 en adelante deja de hacer falta y hay que quitarlo.
    //
    // ⚠️ Va escrito aquí a propósito (14-sep-2026), aunque hoy la bandera ya
    // quedaba puesta: `withSentryConfig` la enciende solo cuando detecta
    // Next 14. Depender de ese efecto de costado significaba que el día que
    // Sentry se saque o cambie esa lógica, el servidor se queda sin arrancar
    // y sin que nada lo diga. Dicho aquí, el permiso es nuestro.
    instrumentationHook: true,
    // sharp es un binario nativo: externalizarlo evita que webpack lo empaquete
    // (requerido para que funcione en las funciones serverless de Vercel).
    // @sparticuz/chromium y puppeteer-core (27-nov-2026): el estado de cuenta de
    // los lunes imprime el papel de Switch a PDF. El binario de Chromium viaja
    // comprimido en `bin/` y no lo ve el rastreo de archivos: se incluye a mano.
    serverComponentsExternalPackages: ["sharp", "@sparticuz/chromium", "puppeteer-core"],
    outputFileTracingIncludes: {
      "/api/cron/estado-cuenta-semanal": ["./node_modules/@sparticuz/chromium/bin/**"],
    },
    // Router Cache (client-side) de rutas dinámicas: al volver a un server
    // component (Ventas, Comisiones, el lado server de Cheques/Reclamos) dentro
    // de 30s, Next reusa el payload RSC cacheado en el cliente en vez de re-pedir
    // al server → navegación instantánea. Es solo caché de navegación: un reload
    // duro o pasados los 30s trae fresco. Complementa SWR (que cachea el fetch
    // del lado cliente); juntos cubren ambas arquitecturas. (SWR Fase 0.)
    staleTimes: {
      dynamic: 30,
    },
  },
};

module.exports = withSentryConfig(withSerwist(nextConfig), {
  silent: true,
  org: "fashion-group",
  project: "fashion-group",
  widenClientFileUpload: true,
  // Saca del bundle del navegador el código de mensajes de depuración del SDK
  // (`__SENTRY_DEBUG__ = false`). Es exactamente lo que pedía `disableLogger`,
  // con el nombre que el SDK v10 espera: `disableLogger` está deprecado y avisa
  // en CADA build. NO se activa la poda del tracing: eso apagaría el
  // muestreo de trazas, que sí se usa.
  webpack: { treeshake: { removeDebugLogging: true } },
});
