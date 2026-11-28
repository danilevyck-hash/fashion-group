import { AsyncLocalStorage } from "node:async_hooks";

// ═══════════════════════════════════════════════════════════════════════════
//   🔴 MIENTRAS CORRE UNA HERRAMIENTA DEL CONECTOR, NADA SALE NI SE ESCRIBE.
//
//   Las herramientas reusan las rutas de las pantallas tal cual. Para que eso
//   no pueda nunca llamar a Switch (sacaría a Daniel del panel), mandar un
//   Telegram o escribir en la base, toda llamada de red hecha DENTRO de una
//   herramienta pasa por este filtro:
//     · solo se deja salir a la base (Supabase), y
//     · a la base solo GET/HEAD, o POST a /rest/v1/rpc/ (las lecturas por RPC).
//   Lo demás falla en el acto. Fuera de una herramienta, fetch no cambia.
//
//   ⚠️ Una RPC que escribe no la frena esto: las herramientas solo usan rutas
//   GET revisadas una por una (ver `herramientas.ts`).
// ═══════════════════════════════════════════════════════════════════════════

const contexto = new AsyncLocalStorage<{ base: string }>();

export class SalidaBloqueada extends Error {
  constructor() { super("salida bloqueada por el conector de solo lectura"); }
}

export function permitido(base: string, url: string, metodo: string): boolean {
  let u: URL; let b: URL;
  try { u = new URL(url); b = new URL(base); } catch { return false; }
  if (u.origin !== b.origin) return false;
  const m = metodo.toUpperCase();
  if (m === "GET" || m === "HEAD") return true;
  return m === "POST" && u.pathname.startsWith("/rest/v1/rpc/");
}

let filtrado: typeof fetch | null = null;

function instalar(): void {
  // Si alguien reemplazó fetch después (o nunca se instaló), se vuelve a envolver.
  if (filtrado && globalThis.fetch === filtrado) return;
  const original = globalThis.fetch;
  const nuevo = ((input: RequestInfo | URL, init?: RequestInit) => {
    const ctx = contexto.getStore();
    if (ctx) {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const metodo = init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET");
      if (!permitido(ctx.base, url, metodo)) return Promise.reject(new SalidaBloqueada());
    }
    return original(input, init);
  }) as typeof fetch;
  // Next.js marca su fetch; se conserva la marca para que no lo vuelva a envolver.
  Object.assign(nuevo, original);
  filtrado = nuevo;
  globalThis.fetch = nuevo;
}

/** Corre `fn` con la red cerrada salvo lecturas a la base. */
export function enSoloLectura<T>(fn: () => Promise<T>): Promise<T> {
  const base = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return Promise.reject(new Error("sin base configurada"));
  instalar();
  return contexto.run({ base }, fn);
}
