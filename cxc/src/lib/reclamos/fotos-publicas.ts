// ─────────────────────────────────────────────────────────────────────────────
// RECLAMOS — «VER FOTOS (N)» EN EL EXCEL (2-dic-2026, Daniel: «prefiero link
// de foto como Marketing… no es que entran al sistema, es como catálogo
// público»). Reemplaza el «sin links» del 11-sep-2026 SOLO para las fotos.
//
// Mismo mecanismo que la galería de Marketing: token HMAC atado al ID del
// reclamo (`gallery-token.ts`), página pública de solo lectura, y el bucket
// `reclamo-fotos` sigue PRIVADO: cada visita firma de nuevo con 1 h.
// La página muestra el N.º de reclamo, la empresa y las fotos. Nada de montos.
// ─────────────────────────────────────────────────────────────────────────────

import { signReclamoFotosToken } from "@/lib/marketing/gallery-token";

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://www.fashiongr.com";

export function urlFotosReclamo(reclamoId: string): string {
  return `${BASE}/reclamos/fotos/${encodeURIComponent(reclamoId)}?t=${signReclamoFotosToken(reclamoId)}`;
}
