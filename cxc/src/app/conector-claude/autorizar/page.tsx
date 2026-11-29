import { cookies, headers } from "next/headers";
import { notFound } from "next/navigation";
import { conectorPrendido, puedeEscribir, RUTA_MCP } from "@/lib/conector-claude/config";
import { leerPedido, sello, usuarioDeLaCookie } from "@/lib/conector-claude/autorizacion";

export const dynamic = "force-dynamic";

interface Props { searchParams: Record<string, string | string[] | undefined> }

function plano(sp: Props["searchParams"]): Record<string, string> {
  const q: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) if (typeof v === "string") q[k] = v;
  return q;
}

function Marco({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <section className="w-full max-w-sm rounded-lg border border-gray-200 bg-white p-6">
        <h1 className="text-lg font-semibold text-gray-900">Conectar Claude</h1>
        {children}
      </section>
    </div>
  );
}

/** Pantalla de autorización del conector de Claude (OAuth 2.1). */
export default async function AutorizarConector({ searchParams }: Props) {
  if (!conectorPrendido()) notFound();
  const h = headers();
  // El mismo origen que ve la ruta del botón (`req.url` en Vercel = host + https).
  const origen = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const q = plano(searchParams);
  const lectura = await leerPedido(q, origen + RUTA_MCP);
  if (!lectura.ok) {
    return <Marco><p className="mt-3 text-sm text-gray-700">{lectura.motivo} Vuelve a conectar desde Claude.</p></Marco>;
  }

  const quien = await usuarioDeLaCookie(cookies().get("cxc_session")?.value);
  if (!quien) {
    const aqui = "/conector-claude/autorizar?" + new URLSearchParams(q).toString();
    return (
      <Marco>
        <p className="mt-3 text-sm text-gray-700">Se requiere iniciar sesión en fashiongr.com. Solo la cuenta autorizada puede conectar Claude.</p>
        <a href={"/?siguiente=" + encodeURIComponent(aqui)} className="mt-5 block w-full rounded-md bg-black py-2.5 text-center text-sm font-medium text-white active:scale-[0.97]">Iniciar sesión</a>
      </Marco>
    );
  }

  const p = lectura.pedido;
  const regreso = new URL(p.redirect_uri).host;
  const ocultos: Record<string, string> = {
    response_type: "code", code_challenge_method: "S256",
    client_id: p.client_id, redirect_uri: p.redirect_uri, code_challenge: p.code_challenge,
    state: p.state, resource: p.resource, scope: p.scope, sello: sello(quien.sessionToken, p),
  };
  return (
    <Marco>
      <p className="mt-3 text-sm text-gray-700">
        <strong>{lectura.clienteNombre || "Claude"}</strong> podrá <strong>leer</strong> la información de fashiongr.com con la cuenta de {quien.usuario.name}: ventas, cuentas por cobrar, despachos, planilla y demás módulos.
      </p>
      {puedeEscribir(p.scope) ? (
        <>
          <p className="mt-2 text-sm text-gray-700">
            También podrá <strong>hacer gestiones</strong>: crear y editar recordatorios, editar el contacto y las notas de un cliente, editar las observaciones de un reclamo y mover un pedido de estado o cambiar sus bultos.
          </p>
          <p className="mt-2 text-sm text-gray-700">Cada gestión se muestra antes en el chat y solo se hace con un «sí». No mueve plata ni borra nada.</p>
        </>
      ) : (
        <p className="mt-2 text-sm text-gray-700">No podrá guardar, cambiar ni borrar nada.</p>
      )}
      <p className="mt-2 text-sm text-gray-600">Regresa a: <strong>{regreso}</strong></p>
      <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">Aprobar solo si se acaba de tocar «Conectar» en Claude. Un enlace recibido de otra persona se cancela.</p>
      <form method="post" action="/api/conector-claude/autorizar" className="mt-5 grid grid-cols-2 gap-3">
        {Object.entries(ocultos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <button name="decision" value="cancelar" className="rounded-md border border-gray-300 py-2.5 text-sm font-medium text-gray-800 active:scale-[0.97]">Cancelar</button>
        <button name="decision" value="permitir" className="rounded-md bg-black py-2.5 text-sm font-medium text-white active:scale-[0.97]">Permitir acceso</button>
      </form>
    </Marco>
  );
}
