// ─────────────────────────────────────────────────────────────────────────────
// POST /api/reportar-problema — «Reportar un problema» (3-dic-2026).
//
// Cuerpo multipart: texto · ruta · pantalla · foto (JPEG, opcional).
//   🔴 Quién reporta sale de la SESIÓN, nunca del cuerpo.
//   🔴 Primero se GUARDA, después Telegram: si Telegram falla, el reporte queda
//      guardado igual y la respuesta lo dice (`telegram: false`).
//   Tope: 5 reportes por persona cada 10 minutos (429). Captura ≤ 2 MB (413).
// Apagado (`REPORTAR_PROBLEMA_2026_12`) contesta 404.
// ─────────────────────────────────────────────────────────────────────────────

import { NextResponse, type NextRequest } from "next/server";
import sharp from "sharp";
import { verifySession } from "@/lib/session-cookie";
import { supabaseServer } from "@/lib/supabase-server";
import { enviarNegocioPrivado, enviarNegocioPrivadoConFoto } from "@/lib/alertas/canal";
import { REPORTAR_PROBLEMA_2026_12 } from "@/lib/ui/reportar-problema-2026-12";
import {
  AVISO_TOPE,
  BUCKET_REPORTES,
  LADO_MAYOR_CAPTURA,
  MAX_FOTO_BYTES,
  TOPE_REPORTES,
  VENTANA_TOPE_MIN,
  armarMensaje,
  moduloDeRuta,
  rutaSegura,
  validarTexto,
} from "@/lib/reportar-problema/reportar-problema";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const ERROR_GUARDAR = "No se pudo enviar el reporte. Intenta de nuevo en unos segundos.";

export async function POST(req: NextRequest) {
  if (!REPORTAR_PROBLEMA_2026_12) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  const sesion = verifySession(req.cookies.get("cxc_session")?.value);
  if (!sesion) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const usuario = sesion.userName || sesion.userId || "sin nombre";

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: ERROR_GUARDAR }, { status: 400 });
  }

  const v = validarTexto(form.get("texto"));
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });

  const foto = form.get("foto");
  if (foto instanceof Blob && foto.size > MAX_FOTO_BYTES) {
    return NextResponse.json({ error: "La captura pesa demasiado. Envía el reporte sin foto." }, { status: 413 });
  }

  // Tope por persona.
  const desde = new Date(Date.now() - VENTANA_TOPE_MIN * 60_000).toISOString();
  const { count, error: errCuenta } = await supabaseServer
    .from("reportes_problema")
    .select("id", { count: "exact", head: true })
    .eq("usuario", usuario)
    .gte("creado_en", desde);
  if (errCuenta) {
    console.error("[reportar-problema] contar", errCuenta.message);
    return NextResponse.json({ error: ERROR_GUARDAR }, { status: 500 });
  }
  if ((count ?? 0) >= TOPE_REPORTES) return NextResponse.json({ error: AVISO_TOPE }, { status: 429 });

  // La captura: lo que llega del navegador no se cree; se rehace en JPEG.
  // Si no se puede leer, el reporte sale sin foto.
  let jpeg: Buffer | null = null;
  if (foto instanceof Blob && foto.size > 0) {
    try {
      jpeg = await sharp(Buffer.from(await foto.arrayBuffer()))
        .resize({ width: LADO_MAYOR_CAPTURA, height: LADO_MAYOR_CAPTURA, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 75, mozjpeg: true })
        .toBuffer();
    } catch {
      jpeg = null;
    }
  }

  const ruta = rutaSegura(form.get("ruta"));
  const modulo = moduloDeRuta(ruta);
  const ahora = new Date();

  let fotoPath: string | null = null;
  if (jpeg) {
    const path = `${ahora.toISOString().slice(0, 10)}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabaseServer.storage.from(BUCKET_REPORTES).upload(path, jpeg, { contentType: "image/jpeg" });
    if (error) console.error("[reportar-problema] subir foto", error.message);
    else fotoPath = path;
  }

  const { data: fila, error: errGuardar } = await supabaseServer
    .from("reportes_problema")
    .insert({
      usuario_id: sesion.userId ?? null,
      usuario,
      rol: sesion.role,
      modulo,
      ruta,
      texto: v.texto,
      user_agent: (req.headers.get("user-agent") ?? "").slice(0, 400) || null,
      pantalla: String(form.get("pantalla") ?? "").slice(0, 40) || null,
      foto_path: fotoPath,
    })
    .select("id")
    .single();
  if (errGuardar || !fila) {
    console.error("[reportar-problema] guardar", errGuardar?.message);
    return NextResponse.json({ error: ERROR_GUARDAR }, { status: 500 });
  }

  const mensaje = armarMensaje({ usuario, modulo, ruta, texto: v.texto, fecha: ahora });
  const telegram = jpeg ? await enviarNegocioPrivadoConFoto(jpeg, mensaje) : await enviarNegocioPrivado(mensaje);
  if (telegram) {
    await supabaseServer.from("reportes_problema").update({ telegram_enviado: true }).eq("id", fila.id);
  }

  return NextResponse.json({ ok: true, id: fila.id, telegram, conFoto: !!fotoPath });
}
