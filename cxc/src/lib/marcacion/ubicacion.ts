// ─────────────────────────────────────────────────────────────────────────────
// LA UBICACIÓN DE LA MARCA — UNA SOLA PUERTA (29-nov-2026).
//
// 🩸 Daniel: «me pide permitir ubicación, pongo permitir y me sigue saliendo».
// La causa: la pantalla leía CUALQUIER fallo de `getCurrentPosition` como
// «permiso negado». Con el permiso ya dado, el iPhone adentro de un local
// tarda en dar el GPS exacto (`enableHighAccuracy`) y contesta TIEMPO AGOTADO
// (código 3) o SIN POSICIÓN (código 2); nosotros le poníamos encima el aviso
// «Falta el permiso de ubicación. Actívalo en Ajustes…», que no era verdad.
//
// 🔴 La regla:
//   · Solo el código 1 (PERMISSION_DENIED) dice «permiso». Es el estado REAL
//     que da el navegador; no se adivina con `navigator.permissions`, que
//     Safari no siempre trae.
//   · Tiempo agotado o sin posición → un segundo intento con la ubicación
//     normal (sin GPS fino) y, si tampoco, un aviso que NO habla de permisos.
//   · Dos pedidos a la vez comparten el MISMO (al abrir y al tocar el botón):
//     dos llamadas seguidas pueden ser dos preguntas de iOS.
// ─────────────────────────────────────────────────────────────────────────────

import { AVISO_UBICACION_NEGADA } from "./un-toque";

export const AVISO_UBICACION_SIN_SENAL =
  "No se pudo leer tu ubicación. Revisa que la ubicación del teléfono esté prendida y vuelve a tocar el botón.";

export const AVISO_SIN_GEOLOCALIZACION =
  "Este teléfono no puede dar la ubicación, y sin ella no se puede marcar.";

export type ResultadoUbicacion =
  | { ok: true; coords: GeolocationCoordinates }
  | { ok: false; permisoNegado: boolean; aviso: string };

/** El aviso que corresponde al código de error del navegador. */
export function avisoDelError(codigo: number | undefined, avisoNegado: string = AVISO_UBICACION_NEGADA): string {
  return codigo === 1 ? avisoNegado : AVISO_UBICACION_SIN_SENAL;
}

function intento(opciones: PositionOptions): Promise<ResultadoUbicacion> {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ ok: true, coords: pos.coords }),
      (e) => {
        const codigo = (e as { code?: number } | null)?.code;
        resolve({ ok: false, permisoNegado: codigo === 1, aviso: avisoDelError(codigo) });
      },
      opciones,
    );
  });
}

let enCurso: Promise<ResultadoUbicacion> | null = null;

/** Pide la ubicación. Un pedido vivo se comparte; nunca hay dos a la vez. */
export function pedirUbicacionDelTelefono(): Promise<ResultadoUbicacion> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve({ ok: false, permisoNegado: false, aviso: AVISO_SIN_GEOLOCALIZACION });
  }
  if (enCurso) return enCurso;
  enCurso = (async () => {
    const fino = await intento({ enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 });
    // Negado no se vuelve a preguntar: iOS no lo pregunta dos veces.
    if (fino.ok || fino.permisoNegado) return fino;
    return intento({ enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 });
  })().finally(() => {
    enCurso = null;
  });
  return enCurso;
}
