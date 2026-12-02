import { notFound } from "next/navigation";
import { verifyReclamoFotosToken } from "@/lib/marketing/gallery-token";
import { getFotosReclamo } from "@/lib/reclamos/fotos-publicas-leer";
import GaleriaView from "@/app/marketing/galeria/[cliente]/GaleriaView";

// Pública (exenta de auth en middleware vía /reclamos/fotos/). El acceso lo da
// el token HMAC del reclamo en ?t=; sin firma válida → 404. Solo las fotos de
// ESE reclamo, firmadas en cada carga. Espejo de marketing/galeria/[cliente].
export const dynamic = "force-dynamic";

export default async function FotosReclamoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const { id } = await params;
  const { t } = await searchParams;
  const reclamoId = decodeURIComponent(id);
  if (!verifyReclamoFotosToken(reclamoId, t)) notFound();

  const data = await getFotosReclamo(reclamoId);
  if (!data) notFound();
  return <GaleriaView nombre={data.nombre} fotos={data.fotos} vacio="Este reclamo no tiene fotos." />;
}
