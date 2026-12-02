import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { verifySessionEdge } from "@/lib/session-cookie-edge";
import { destinoDePrestamos } from "@/lib/prestamos-una-puerta";
import {
  COOKIE_ULTIMO_TOQUE,
  INTERVALO_TOQUE_MS,
  debeTocarSesion,
  marcaDeToque,
} from "@/lib/session-touch";
import { sesionValidaConCache, type Veredicto } from "@/lib/session-valid-cache";

const COOKIE_NAME = "cxc_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

// Routes that don't require authentication
const PUBLIC_PATHS = [
  "/",              // login page
  "/api/auth",      // login endpoint
];

// Extensiones de assets ESTÁTICOS reales. Antes el middleware dejaba pasar sin
// auth cualquier pathname con un "." (`pathname.includes(".")`), lo que abría un
// bypass: una ruta API/página con un punto en un parámetro (ej.
// /api/catalogo/.../id.con.punto) se servía SIN validar sesión. Ahora solo se
// saltan la auth los paths que TERMINAN en una extensión de asset conocida.
const STATIC_ASSET_RE =
  /\.(?:png|jpe?g|gif|svg|webp|avif|ico|bmp|css|js|mjs|map|woff2?|ttf|otf|eot|json|webmanifest|xml|txt|pdf|mp4|webm|mp3|ogg)$/i;

// Paths that start with these prefixes are public
const PUBLIC_PREFIXES = [
  "/api/cron/",     // cron jobs use CRON_SECRET
  "/api/health-crons", // meta-watchdog externo; protegido por HEALTHCHECK_TOKEN propio (no cookie)
  "/api/diag/",     // diagnósticos internos; protegidos por CRON_SECRET propio (fail-closed, no cookie)
  // Marcaciones del reloj: las manda un agente desde la oficina, que no tiene
  // ni puede tener una cookie de sesión. Lleva su propia llave
  // (ASISTENCIA_INGEST_SECRET, fail-closed y comparada en tiempo constante) —
  // deliberadamente distinta de CRON_SECRET, porque vive en una PC de la
  // oficina y si se filtrara solo debe permitir escribir marcaciones.
  "/api/asistencia/ingest",
  // Los recordatorios de Marcación (16-nov-2026): los dispara la BASE cada 5
  // minutos (`pg_cron` + `pg_net`), sin cookie. Fail-closed con CRON_SECRET.
  "/api/recordatorios-marcacion",
  // El conector de Claude (28-nov-2026): Claude llega con su propio token
  // (Bearer, OAuth 2.1), nunca con la cookie. Cada ruta valida por su cuenta,
  // fail-closed, y con `CONECTOR_CLAUDE_2026_11` apagado todas dan 404. La
  // pantalla de autorizar revisa la sesión adentro (firma + user_sessions).
  "/api/conector-claude/",
  "/.well-known/oauth-authorization-server",
  "/.well-known/oauth-protected-resource",
  // 🔴 `/api/catalogo/reebok/products` y `/api/catalogo/reebok/inventory`
  // SALIERON de esta lista el 7-sep-2026: eran el catálogo INTERNO de Reebok
  // legible sin sesión, la única marca de las cuatro con esa puerta. Las dos
  // rutas piden sesión ahora, y lo público de verdad es
  // `/api/catalogo/reebok/public`, que sigue abajo.
  "/api/catalogo/reebok/public",    // public catalog endpoint (no auth)
  "/catalogo-publico/",             // public catalog page (no auth)
  "/marketing/galeria/",            // galería pública de fotos por cliente (token HMAC)
  "/api/marketing/facturas-pdf/",   // PDF combinado de facturas por cliente (token HMAC)
  "/api/marketing/entregas-pdf/",   // comprobante de entrega de mobiliario (token HMAC o sesión)
  "/api/marketing/comprobante-pago/", // comprobante de pago de impulsadora (token HMAC o sesión)
  // 🩸 Acá estaba "/reclamos/galeria/" — la galería PÚBLICA de fotos por
  // reclamo, abierta con un token HMAC SIN VENCIMIENTO. Se retiró el
  // 11-sep-2026 con el último link que la citaba (Daniel: *«sin links»*): las
  // fotos viajan adjuntas al correo y se miran en la página del reclamo, con
  // sesión. Nada la puede volver a abrir sin pasar por acá.
  // 2-dic-2026 (Daniel: «prefiero link de foto como Marketing»): vuelve un
  // enlace «Ver fotos (N)» en el Excel, por una ruta y una firma NUEVAS, así
  // que los enlaces viejos de la galería siguen muertos.
  "/reclamos/fotos/",               // fotos de UN reclamo para el proveedor (token HMAC)
  "/pedido-reebok/",                // public order view page (no auth)
  "/api/catalogo/reebok/pedido-publico", // public order API (no auth)
  "/pedido-joybees/",               // Joybees public order view page (no auth)
  "/api/catalogo/joybees/pedido-publico", // Joybees public order API (no auth)
  "/api/catalogo/joybees/public",       // Joybees public catalog (no auth)
  "/pedido-tommy/",                 // Tommy public order view page (no auth)
  "/api/catalogo/tommy/pedido-publico", // Tommy public order API (no auth)
  "/api/catalogo/tommy/public",         // Tommy public catalog (no auth)
  "/pedido-calvin/",                // Calvin public order view page (no auth)
  "/api/catalogo/calvin/pedido-publico", // Calvin public order API (no auth)
  "/api/catalogo/calvin/public",         // Calvin public catalog (no auth)
  "/_next/",
  "/icon-",
  "/manifest",
  "/logo",
  "/reebok/",
];

// Validate session token against Supabase (direct REST call for edge compatibility)
async function consultarSesion(sessionToken: string): Promise<Veredicto> {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) {
    // Fail CLOSED: sin config no podemos validar la sesión → tratar como inválida.
    Sentry.captureMessage("[auth] Supabase env ausente en middleware — sesión rechazada (fail-closed)", "error");
    return { valida: false, definitiva: true };
  }

  try {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/user_sessions?session_token=eq.${sessionToken}&revoked=eq.false&select=id`,
      {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
        },
      }
    );
    if (!res.ok) {
      // Fail OPEN ante un blip transitorio de Supabase (5xx/red/error de infra):
      // un fallo de la DB NO debe desloguear a un usuario con cookie HMAC válida.
      // La cookie ya fue firmada y verificada → auténtica; solo no pudimos chequear
      // la revocación. La tratamos como válida POR AHORA (el próximo request
      // reintenta). Exposición acotada: una sesión revocada manualmente podría
      // seguir viva durante el outage. Loggeado para observabilidad.
      Sentry.captureMessage(`[auth] Supabase respondió ${res.status} validando sesión — fail-open transitorio`, "warning");
      return { valida: true, definitiva: false };
    }
    const rows = await res.json();
    // Respuesta DEFINITIVA (2xx): 0 filas = token revocado o inexistente → sesión
    // realmente inválida → desloguear. >0 = activa. Esto NO es un blip.
    return { valida: Array.isArray(rows) && rows.length > 0, definitiva: true };
  } catch (err) {
    // Fail OPEN ante excepción de red (fetch falló): blip transitorio, no
    // desloguear por un error de conexión. Loggeado para observabilidad.
    Sentry.captureException(err);
    return { valida: true, definitiva: false };
  }
}

// Update last_seen (fire and forget).
//
// 🔴 NO se llama en cada petición: la decide `debeTocarSesion()`, que la deja
// pasar como mucho una vez cada 5 minutos por sesión (ver `lib/session-touch.ts`,
// que explica el porqué y el margen de los 14 días de `session-retention.ts`).
// Sigue sin `await` a propósito: esperar la respuesta le costaría ~200 ms a cada
// navegación de cada persona. Lo que se recortó es CUÁNTAS veces ocurre.
function touchSession(sessionToken: string) {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseKey) return;

  fetch(
    `${supabaseUrl}/rest/v1/user_sessions?session_token=eq.${sessionToken}`,
    {
      method: "PATCH",
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({ last_seen: new Date().toISOString() }),
    }
  ).catch(() => {});
}

function clearSessionAndRedirect(req: NextRequest, pathname: string): NextResponse {
  const res = pathname.startsWith("/api/")
    ? NextResponse.json({ error: "Sesión revocada" }, { status: 401 })
    : NextResponse.redirect(new URL("/?expired=1", req.url));
  res.cookies.delete(COOKIE_NAME);
  // La marca del último toque muere con la sesión: así el próximo login escribe
  // su `last_seen` en la primera petición, sin esperar los 5 minutos.
  res.cookies.delete(COOKIE_ULTIMO_TOQUE);
  return res;
}

export async function middleware(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;

  // 🔴 PRÉSTAMOS: UNA SOLA PUERTA (10-sep-2026). Con la Planilla Unida prendida
  // el módulo suelto ya no existe y su dirección lleva a la pestaña. Es un 307
  // TEMPORAL a propósito: el día que el interruptor se apague, los favoritos y
  // los enlaces viejos vuelven a servir solos, sin que nadie tenga que limpiar
  // un caché. ⚠️ `/api/prestamos/*` NO entra — son las rutas que la pestaña
  // usa para leer y escribir. La regla vive en `lib/prestamos-una-puerta.ts`.
  {
    const destino = destinoDePrestamos(pathname, req.nextUrl.search);
    if (destino) return NextResponse.redirect(new URL(destino, req.url), 307);
  }

  // Legacy URL redirects — preserve bookmarks from WhatsApp / email.
  // Ejecutar ANTES del auth check para que el redirect funcione sin sesión
  // (middleware igual redirigirá a login en el destino si hace falta).
  if (pathname === "/guias" && searchParams.get("id")) {
    const id = searchParams.get("id")!;
    return NextResponse.redirect(new URL(`/despachos/${id}/imprimir`, req.url));
  }
  // 🔴 «Despachos» (era «Guías de despacho», 7-oct-2026): el módulo se MOVIÓ
  // de /guias a /despachos — Pedidos · Bultos · Guías de despacho son sus
  // pestañas. Esto es solo para que un enlace guardado (favorito, WhatsApp,
  // correo) no se rompa; el resto del sistema ya navega a /despachos.
  if (pathname === "/guias" || pathname.startsWith("/guias/")) {
    return NextResponse.redirect(new URL(`/despachos${pathname.slice("/guias".length)}${req.nextUrl.search}`, req.url), 307);
  }
  if (pathname === "/caja") {
    const view = searchParams.get("view");
    const id = searchParams.get("id");
    if (view === "detail" && id) {
      return NextResponse.redirect(new URL(`/caja/${id}`, req.url));
    }
    if (view === "print" && id) {
      return NextResponse.redirect(new URL(`/caja/${id}/imprimir`, req.url));
    }
  }

  // Allow public paths
  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();
  if (pathname === "/api/mcp" || pathname === "/conector-claude/autorizar") return NextResponse.next();
  for (const prefix of PUBLIC_PREFIXES) {
    if (pathname.startsWith(prefix)) return NextResponse.next();
  }

  // Allow static asset files — SOLO por extensión real al final del path.
  // (No usar pathname.includes(".") — eso dejaba pasar rutas con punto en
  // parámetros sin autenticar.)
  if (STATIC_ASSET_RE.test(pathname)) return NextResponse.next();

  const session = req.cookies.get(COOKIE_NAME)?.value;

  if (!session) {
    // API routes: return 401
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }
    // Pages: redirect to login
    return NextResponse.redirect(new URL("/", req.url));
  }

  // Verify HMAC signature + parse. Rechaza cookies sin firmar o forjadas, y
  // exige sessionToken (verifySessionEdge ya lo garantiza, pero lo re-chequeamos).
  const parsed = await verifySessionEdge(session);
  if (!parsed || !parsed.sessionToken) {
    // Cookie inválida/forjada/sin token — limpiar y redirigir
    return clearSessionAndRedirect(req, pathname);
  }

  // Validate session token against DB (fail-closed). Un «sí» definitivo se
  // recuerda 60 s en esta instancia: ver `lib/session-valid-cache.ts`.
  const valid = await sesionValidaConCache(parsed.sessionToken, consultarSesion);
  if (!valid) {
    return clearSessionAndRedirect(req, pathname);
  }
  // Update last_seen (fire and forget — non-blocking), como mucho una vez cada
  // 5 minutos por sesión. La marca del último toque viaja con la petición, en su
  // propia cookie, porque el borde no tiene memoria entre peticiones.
  const ahora = Date.now();
  const toca = debeTocarSesion(req.cookies.get(COOKIE_ULTIMO_TOQUE)?.value, ahora);
  if (toca) touchSession(parsed.sessionToken);

  // Auto-refresh: re-set cookie with fresh 7-day maxAge on every request
  const res = NextResponse.next();
  res.cookies.set(COOKIE_NAME, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
  if (toca) {
    // La cookie muere sola a los 5 minutos: si el navegador la descarta antes de
    // tiempo, o no la guarda, se vuelve a escribir `last_seen` — nunca al revés.
    res.cookies.set(COOKIE_ULTIMO_TOQUE, marcaDeToque(ahora), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: Math.floor(INTERVALO_TOQUE_MS / 1000),
    });
  }
  return res;
}

export const config = {
  matcher: [
    // Match all paths except static files and _next internals
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
