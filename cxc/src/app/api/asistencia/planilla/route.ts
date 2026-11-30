// GET  /api/asistencia/planilla?quincena=2026-07-2&empresa=confecciones_boston
// POST /api/asistencia/planilla   { quincena, codigo, isr, prestamo, ... }
//
// El cuadro quincenal. Toda la regla vive en `lib/asistencia/planilla.ts`
// (puro) y los minutos salen del MISMO motor que el Reporte
// (`lib/asistencia/reporte.ts`), así que la pantalla de Asistencia y la de
// Planilla no pueden contradecirse en cuántos minutos llegó tarde alguien.
//
// ── SIN TOLERANCIA A LA DDL (3-sep-2026) ─────────────────────────────────────
//
// Historia: cada lectura de esta ruta AGUANTABA su migración pendiente
// (fichas, vacaciones, reparto, aprobaciones de extras, aprobador por empresa,
// amarre y aprobación de préstamos) devolviendo vacío con `faltaTabla`, y el
// cuadro salía «como ayer, hasta el centavo» con un aviso en ámbar. Tolerancia
// retirada: todas esas tablas y columnas existen en producción. Hoy si una
// lectura falla, la PLANILLA NO SALE (500 con el mensaje) — un cuadro armado
// con «nadie de vacaciones», «nadie aprobado» o «nadie atado» porque un
// permiso o un timeout devolvió el mismo código es plata mal pagada con la
// pantalla tranquila. Los `avisos.faltaMigracion*` que quedan en la respuesta
// son CONSTANTES `null`; se conservan porque `PlanillaTab` y `AprobacionesTab`
// los leen. Los dos que NO son de esta tanda —`faltaMigracionManual`
// (`planilla-server.ts`) y las correcciones— siguen como estaban.

import { NextRequest, NextResponse } from "next/server";
import { asistenciaRoles, aprobacionesRoles, soloAprueba } from "@/lib/asistencia/roles";
import { EMPRESA_BOSTON, ROL_BOSTON, esGerenteBoston, planillaSinDinero } from "@/lib/boston/rol";
import { lineasSinDinero } from "@/lib/boston/planilla-sin-dinero";
import { requireAsistencia, MODULOS_PLANILLA } from "@/lib/asistencia/guard";
import { rechazarFueraDeAlcance } from "@/lib/asistencia/alcance-boston-server";
import { alcanza } from "@/lib/asistencia/aprobador-empresa";
import { GRUPO, empresaCoincide, esGrupo } from "@/lib/asistencia/empresa-para-todo";
import { leerAlcanceAprobador } from "@/lib/asistencia/aprobador-empresa-server";
import { supabaseServer } from "@/lib/supabase-server";
import { leerFeriados } from "@/lib/asistencia/feriados-server";
import { leerTodoPaginado } from "@/lib/supabase-paginado";
import {
  armarReporte,
  SALIDA_DEFAULT,
  type Justificacion,
} from "@/lib/asistencia/reporte";
// 🔴 LOS HORARIOS POR LA FUENTE ÚNICA (18-sep-2026), con los días laborables y
// el horario de afuera. Falla ABIERTA: sin la migración, lunes a viernes y un
// horario, como siempre. Ver `horarios-server.ts` y `horario-configurable.ts`.
import { leerHorarios } from "@/lib/asistencia/horarios-server";
import { avisoMigracionHorario, diasLaborablesDeEmpresas, resolverDiasLaborables } from "@/lib/asistencia/horario-configurable";
import {
  aplicarCorrecciones,
  contarCorrecciones,
  type MarcacionConId,
} from "@/lib/asistencia/correcciones";
import { leerCorrecciones } from "@/lib/asistencia/correcciones-server";
import { conCodigoPorReloj } from "@/lib/asistencia/codigo-por-reloj";
import { leerMapaDeReloj } from "@/lib/asistencia/codigo-por-reloj-server";
// 🔴 LAS ENTRADAS AUTORIZADAS (24-sep-2026): la MISMA lectura que el Reporte.
import { indexarEntradasAutorizadas } from "@/lib/asistencia/entrada-autorizada";
import { leerEntradasAutorizadas } from "@/lib/asistencia/entrada-autorizada-server";
import {
  leerReglas,
  leerPersonas,
  vigenciasDeFilas,
  servicioProfesionalDeFila,
  pagaSegurosDeFila,
  baseSegurosDeFila,
  noMarcaRelojDeFila,
  cobraHorasExtraDeFila,
  leerTrabajaAfuera,
  leerReponeTardanza,
  leerJustificaciones,
  leerVacaciones,
  leerRepartos,
} from "@/lib/asistencia/config-server";
import {
  agruparPorCodigo,
  partesDe,
  textoRepartoRechazado,
  validarReparto,
  type RepartoRechazado,
} from "@/lib/asistencia/reparto";
import { etiquetaPersona } from "@/lib/asistencia/directorio";
import {
  codigosFueraDeRango,
  marcoDespuesDeLaBaja,
  ultimoDiaConMarcas,
} from "@/lib/asistencia/vigencia";
import { prorrateoPorVigencia } from "@/lib/asistencia/prorrateo-ingreso";
import {
  avisoPeriodoAbierto,
  textoCodigosSinFicha,
  motivosDeQuienNoMarco,
  type CodigoSinFicha,
} from "@/lib/asistencia/periodo";
import {
  textoVacacionesNoPagadas,
  type VacacionNoPagada,
} from "@/lib/asistencia/vacaciones";
import { hoyPanama } from "@/lib/fecha-panama";
import { EMPRESAS_ASISTENCIA, etiquetaEmpresa } from "@/lib/asistencia/config";
import {
  armarPlanilla,
  jornadaDiariaMin,
  JORNADA_DIARIA_DEFAULT_MIN,
  normalizarManuales,
  periodoDeQuincena,
  periodoDesdeRango,
  quincenaAnterior,
  quincenaDesdeClave,
  separarSinFicha,
  totalizar,
  type DineroLinea,
  type FichaPlanilla,
  type LineaPlanilla,
  type ManualesLinea,
  type Periodo,
} from "@/lib/asistencia/planilla";
// 🔴 EL CORTE (día 13/28) y el AJUSTE de la quincena anterior. Todo cuelga del
// interruptor: sin él, `hastaReloj` es `q.hasta` y no se computa ningún ajuste,
// o sea el módulo de siempre. Ver `planilla-unida.ts` y `corte-quincena.ts`.
import { PLANILLA_UNIDA } from "@/lib/asistencia/planilla-unida";
import { finDeLaMedicion } from "@/lib/asistencia/dia-31";
import {
  aplicarAjusteEnLinea,
  corteValido,
  diasSinMedir,
} from "@/lib/asistencia/corte-quincena";
import { leerCabeceras } from "@/lib/asistencia/planilla-guardada-server";
import { leerIgnorados } from "@/lib/asistencia/codigos-ignorados-server";
import { esCerrada } from "@/lib/asistencia/planilla-guardada";
import {
  avisoMigracionPlanilla,
  guardarManuales,
  leerManuales,
} from "@/lib/asistencia/planilla-server";
import {
  armarDiasAprobacion,
  estaAprobado,
  estaRechazado,
  extrasNoAprobadas,
  indexarAprobaciones,
  textoExtraNoAprobada,
} from "@/lib/asistencia/aprobaciones";
import { leerAprobaciones } from "@/lib/asistencia/aprobaciones-server";
import { APRUEBAN_SOLOS } from "@/lib/asistencia/aprueban-solos";
import {
  aplicarPrestamoEnLinea,
  avisosDeUltimaCuota,
  prestamosDeQuienNoCobra,
  prestamosSinAtar,
  sugerirPrestamos,
  textoAvisoPrestamo,
  textoPrestamoSinAtar,
  type FichaPrestamo,
  type PersonaEnCuadro,
} from "@/lib/asistencia/prestamos-planilla";
import { leerPrestamosDeQuincena } from "@/lib/asistencia/prestamos-planilla-server";
import { recortarAlNeto } from "@/lib/asistencia/neto-no-negativo";
import {
  aplicarDiaLibreEnLinea,
  avisoMigracionDiaLibre,
  diasLibresDelCuadro,
  textoDiasLibres,
} from "@/lib/asistencia/dia-libre-empresa";
import { asegurarDeudasDeDiasLibres, leerSaldosDiaLibre } from "@/lib/asistencia/dia-libre-empresa-server";
import {
  aplicarOtrosServiciosEnLinea,
  totalPorCodigo,
  type OtroServicio,
} from "@/lib/asistencia/otros-servicios";
import { leerOtrosServicios } from "@/lib/asistencia/otros-servicios-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const PANAMA = "-05:00";
/** Tope del rango libre. Un año cubre cualquier pregunta real del negocio. */
const DIAS_MAX = 366;

function instante(dia: string, fin: boolean): string {
  return new Date(
    Date.parse(`${dia}T${fin ? "23:59:59.999" : "00:00:00.000"}${PANAMA}`),
  ).toISOString();
}

/**
 * 🔴 EL AJUSTE DE LA QUINCENA ANTERIOR — lo que produjeron de verdad los días
 * que la quincena pasada pagó sin medir.
 *
 * Se llega acá SOLO con el interruptor y en una quincena con empresa elegida.
 * Mira si la quincena anterior de esa empresa se cerró con un CORTE; si sí, mide
 * los días que quedaron afuera [corte+1 .. fin] volviendo a llamar a ESTE mismo
 * cálculo para ese rango corto —cero aritmética nueva— y devuelve el DINERO de
 * esos días por persona, tal cual lo valuó el motor, para que
 * `aplicarAjusteEnLinea` lo reparta concepto por concepto (11-sep-2026:
 * la contadora no netea extras con tardanzas, «valen diferente»).
 *
 * 🔑 NO HAY RECURSIÓN: el rango corto no es una quincena (`esQuincena` false),
 * así que su propio bloque de ajuste no corre. Y el reparto solo lee
 * ausencia/tardanza/extra, que se valúan por minuto y NO dependen del
 * `factorBase` del rango corto (ver `calcularDinero`).
 */
async function medirAjusteAnterior(
  req: NextRequest,
  empresa: string,
  quincenaActual: import("@/lib/asistencia/planilla").Quincena,
): Promise<{ dias: { desde: string; hasta: string }; dinero: Map<string, DineroLinea> } | null> {
  const vacio = null;
  const prev = quincenaAnterior(quincenaActual);
  const { cabeceras } = await leerCabeceras(empresa);
  const cerrada = cabeceras.find(
    (c) => esCerrada(c.estado) && c.desde === prev.desde && c.hasta === prev.hasta && c.corte,
  );
  if (!cerrada || !cerrada.corte) return vacio;

  const restante = diasSinMedir(prev.desde, prev.hasta, cerrada.corte);
  if (!restante) return vacio;

  // El mismo camino que usa el cierre para calcular sin duplicar el motor.
  const url = new URL("/api/asistencia/planilla", req.nextUrl.origin);
  url.searchParams.set("empresa", empresa);
  url.searchParams.set("desde", restante.desde);
  url.searchParams.set("hasta", restante.hasta);
  const headers = new Headers();
  const cookie = req.headers.get("cookie");
  if (cookie) headers.set("cookie", cookie);
  const resp = await GET(new NextRequest(url, { headers }));
  if (resp.status !== 200) return vacio;
  const cuadro = (await resp.json()) as { lineas?: LineaPlanilla[] };

  const dinero = new Map<string, DineroLinea>();
  for (const l of cuadro.lineas ?? []) {
    if (l.dinero) dinero.set(l.codigo, l.dinero);
  }
  return { dias: restante, dinero };
}

export async function GET(req: NextRequest) {
  // 🔴 DOS PUERTAS, Y LA SEGUNDA ENTRA RECORTADA.
  //
  // A esta ruta entra Asistencia entera (la contadora arma la planilla acá) y
  // también quien SOLO aprueba horas extra — el usuario `bodega`, que es con el
  // que trabaja Julio Garay. La pestaña Aprobaciones necesita las HORAS de cada
  // persona, y las horas se calculan acá; pero el mismo cuadro trae el SUELDO
  // de las 38, y eso no le corresponde.
  //
  // 🔑 El recorte va en el SERVIDOR, no en la pantalla: esconder la columna
  // dejaría el sueldo viajando en el JSON, a un «ver código fuente» de
  // distancia. Ver `soloApruebaRoles()` en `lib/asistencia/roles.ts`.
  //
  // 🔴 TRES PUERTAS DESDE EL 27-ago-2026. La tercera es `gerente_boston`
  // (David): la pestaña Planilla de su módulo muestra la planilla de las 21
  // personas de Confecciones Boston, y sale de ACÁ y no de un cálculo nuevo.
  // Reimplementar la planilla habría estrenado una SEGUNDA aritmética de
  // sueldos al lado de la que la contadora ya cotejó al centavo contra su
  // Excel — y su modo de fallo es que dos pantallas paguen distinto.
  const auth = requireAsistencia(req, [...asistenciaRoles(), ...aprobacionesRoles(), ROL_BOSTON], MODULOS_PLANILLA);
  if (auth instanceof NextResponse) return auth;
  const recortado = soloAprueba(auth.role);
  // 🔴 David ve el cuadro ENTERO de Boston, pero por defecto SIN la plata. La
  // línea que lo decide es `VE_SUELDOS_DE_BOSTON` en `lib/boston/rol.ts`, y es
  // una sola: Daniel todavía no contestó si su hermano ve los sueldos.
  const sinPlata = planillaSinDinero(auth.role);

  const sp = req.nextUrl.searchParams;

  // ── QUÉ PERÍODO SE PIDIÓ ────────────────────────────────────────────────────
  //
  // Dos caminos, y el viejo NO se toca: `?quincena=2026-07-2` sigue funcionando
  // igual que siempre (lo usan los enlaces guardados y cualquier cosa que ya
  // apunte acá). El nuevo es `?desde=…&hasta=…`.
  //
  // 🔑 Y si el rango COINCIDE con una quincena, `periodoDesdeRango` devuelve el
  // período de esa quincena: misma clave de montos manuales y factor 1. Los dos
  // caminos dan el MISMO cuadro hasta el centavo, y hay un test que lo exige.
  const desdeRaw = (sp.get("desde") ?? "").trim();
  const hastaRaw = (sp.get("hasta") ?? "").trim();
  let periodo: Periodo | null = null;

  if (desdeRaw || hastaRaw) {
    periodo = periodoDesdeRango(desdeRaw, hastaRaw);
    if (!periodo) {
      return NextResponse.json(
        { error: "Fechas inválidas. Se esperan dos fechas como 2026-07-25, y la de inicio no puede ser posterior a la del final." },
        { status: 400 },
      );
    }
    // ⚠️ Tope de un año. No es capricho: cada consulta pagina TODAS las
    // marcaciones del rango, y un rango de diez años sería una forma de tumbar
    // la base desde la barra de direcciones.
    if (periodo.diasCalendario > DIAS_MAX) {
      return NextResponse.json(
        { error: `El rango es muy largo: ${periodo.diasCalendario} días. El máximo es ${DIAS_MAX}.` },
        { status: 400 },
      );
    }
  } else {
    const quincena = quincenaDesdeClave(sp.get("quincena") ?? "");
    if (!quincena) {
      return NextResponse.json(
        { error: "Quincena inválida. Se espera algo como 2026-07-2." },
        { status: 400 },
      );
    }
    periodo = periodoDeQuincena(quincena);
  }
  const q = periodo;

  // ── 🔴 EL CORTE — hasta qué día se lee el reloj ────────────────────────────
  //
  // Daniel: la quincena se cierra el 13 (o el 28) para tener los pagos listos.
  // El reloj se mide hasta ahí; los días que faltan se pagan como normales y su
  // verdad se corrige en la quincena siguiente.
  //
  // 🔴 EL PERÍODO NO SE TOCA: `q.desde`..`q.hasta` y `q.factorBase` siguen
  // siendo los de la quincena ENTERA, así que el SUELDO no se prorratea. Lo
  // único que se recorta es hasta dónde se MIRA el reloj (`hastaReloj`).
  //
  // ⚠️ Solo con el interruptor y solo en una quincena; un corte inválido se
  // ignora (se lee la quincena entera, como siempre).
  const corteRaw = (sp.get("corte") ?? "").trim();
  const corte =
    PLANILLA_UNIDA && q.esQuincena && corteRaw && corteValido(q.desde, q.hasta, corteRaw)
      ? corteRaw
      : null;

  // ── 🔴 EL DÍA 31 NO SE PAGA, PERO SÍ SE MIDE (15-sep-2026) ────────────────
  //
  // Daniel: *«el día 31 no se paga, pero si no viene o llega tarde se
  // descuenta»*. Desde hoy la segunda quincena de un mes de 31 días PAGA hasta
  // el 30 (`quincena()`), así que el reloj tiene que leerse UN DÍA MÁS que el
  // período: `finDeLaMedicion`. De ahí salen las ausencias, las tardanzas, la
  // salida temprana y las horas extra de ese 31.
  //
  // ⚠️ Solo en una QUINCENA. Un rango libre se lee exactamente como se pidió:
  // estirarle un día al «Otro rango» de alguien sería moverle el período sin
  // que lo pidiera.
  // 🔑 No cambia nada de lo de antes: en una quincena que ya terminaba el 31,
  // `finDeLaMedicion` devuelve ese mismo 31.
  const finMedicion = q.esQuincena ? finDeLaMedicion(q.hasta) : q.hasta;
  const hastaReloj = corte ?? finMedicion;

  const empresaRaw = (sp.get("empresa") ?? "").trim();
  // 🔴 A `gerente_boston` la empresa NO se la decide la URL: ES Boston. Mismo
  // criterio que Multifashion, que ES `american_classic` y no acepta `?empresa=`
  // en ninguna de sus 11 rutas — aceptarla por parámetro le abriría desde su
  // único módulo las planillas de Vistana y Fashion Wear. Y se fuerza acá, no
  // se valida: un `?empresa=vistana` de un marcador viejo tiene que devolver
  // Boston, no un 400 que deje la pantalla en blanco.
  // 🔴 Y DESDE EL 31-ago-2026, LO MISMO PARA CUALQUIER APROBADOR ACOTADO. Su
  // reparto vive en `asistencia_aprobador_empresa`; si el query pide una empresa
  // que no le corresponde, se IGNORA (queda `null` = todas LAS SUYAS), igual que
  // con David: se fuerza, no se valida. Un 400 dejaría la pantalla en blanco por
  // un marcador viejo.
  const alcance = await leerAlcanceAprobador(auth.role, auth.userName);
  const pedida =
    empresaRaw && (EMPRESAS_ASISTENCIA as readonly string[]).includes(empresaRaw)
      ? empresaRaw
      : null;
  const empresa = esGerenteBoston(auth.role)
    ? EMPRESA_BOSTON
    : pedida && alcanza(alcance, pedida)
      ? pedida
      : null;

  try {
    // 🔴 LA DEUDA DEL DÍA LIBRE NACE SOLA (30-sep-2026): los días libres de
    // Configuración › Feriados que YA PASARON, desde un mes antes de la
    // quincena (el corte deja los últimos días de la anterior para ésta).
    // Idempotente: lo ya cargado —a mano o en otra generación— no se repite.
    // VA ANTES de leer los saldos, para que esta misma planilla ya los cobre.
    // Sin la migración de feriados no hay días libres y no hace nada.
    await asegurarDeudasDeDiasLibres({
      desde: new Date(Date.parse(`${q.desde}T00:00:00Z`) - 31 * 86_400_000).toISOString().slice(0, 10),
      hasta: q.hasta,
      hoy: hoyPanama(),
      empresa,
    });

    // Paginado y verificado contra el COUNT: PostgREST corta en 1.000 filas EN
    // SILENCIO y una quincena de 37 personas con 4 marcas diarias pasa de ahí.
    // Una planilla con las marcaciones recortadas sin avisar se paga igual.
    const marcacionesCrudas = await leerTodoPaginado<MarcacionConId>(
      "asistencia_marcaciones (planilla)",
      (pedirCount, from, to) =>
        supabaseServer
          .from("asistencia_marcaciones")
          .select(
            // 🔑 El `id` ata cada corrección a SU marcación. El `dispositivo`
            // dice si la PRIMERA marca del día vino del teléfono (18-sep-2026):
            // con eso el motor elige el horario de afuera.
            "id, empleado_codigo, empleado_nombre, ocurrio_en, dispositivo",
            pedirCount ? { count: "exact" } : {},
          )
          .gte("ocurrio_en", instante(q.desde, false))
          .lte("ocurrio_en", instante(hastaReloj, true))
          .order("ocurrio_en", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to),
    );

    const [{ reglas }, personasDb, afuera, correcciones, manualesLeidos, aprRes, repRes, horariosLeidos, jRes, vRes, fRes, entradasRes, compensan, mapaReloj] = await Promise.all([
      leerReglas(),
      leerPersonas(),
      // 🔴 QUIÉN TRABAJA AFUERA (14-sep-2026). Lectura APARTE y tolerante: con
      // la migración sin aplicar viene vacía y la planilla es la de siempre.
      leerTrabajaAfuera(),
      // 🔴 ACÁ ES DONDE LA CORRECCIÓN LLEGA AL PAGO. Si no llegara, corregir una
      // hora no serviría para nada: la pantalla diría una cosa y la planilla
      // pagaría otra. Sin la tabla corrida devuelve CERO correcciones, o sea la
      // misma planilla de siempre, hasta el centavo.
      leerCorrecciones(q.desde, hastaReloj),
      // ⚠️ En un rango libre NO hay montos manuales: se guardan por quincena y
      // repartir un ISR por días sería inventar plata. Se avisa en la respuesta.
      q.claveManuales ? leerManuales(q.claveManuales) : Promise.resolve({ porCodigo: new Map(), faltaMigracion: false }),
      // 🔴 QUIÉN TIENE LAS HORAS EXTRA AUTORIZADAS. Contadora, textual: *«Sólo
      // se pagan las horas extras autorizadas y las reportadas por Julio
      // Garay»*. Si no se puede leer, la planilla no sale: «cero aprobadas»
      // ante un error soltaría el candado y pagaría todas.
      leerAprobaciones(q.desde, hastaReloj),
      // 🔴 QUIÉN REPARTE SU SUELDO ENTRE DOS EMPRESAS. Si no se puede leer, la
      // planilla no sale.
      leerRepartos(),
      // 🔴 Los horarios por la fuente ÚNICA (18-sep-2026): días laborables y
      // horario de afuera incluidos. Sin la migración, lo de siempre.
      leerHorarios(),
      // 🔑 Por la fuente ÚNICA, no con un `select` copiado. Ver la nota de
      // `leerJustificaciones`: leer distinto acá que en el reporte es la
      // diferencia entre «el día entero» y «un permiso de dos horas».
      leerJustificaciones(q.desde, hastaReloj),
      // 🔴 LAS VACACIONES, por la MISMA puerta que el reporte. El motor las
      // honra pase lo que pase: si no se pueden leer, la planilla no sale.
      leerVacaciones(q.desde, hastaReloj),
      // 🔴 Feriados y días libres por la MISMA lectura (30-sep-2026). Sin la
      // columna `tipo`, todo es feriado: lo de siempre.
      leerFeriados(q.desde, hastaReloj),
      // 🔴 Las entradas autorizadas (24-sep-2026), la MISMA lectura que el
      // Reporte. Sin la tabla, vacío: nadie tiene, la planilla de siempre.
      leerEntradasAutorizadas(q.desde, hastaReloj),
      // 🔴 Quién tiene «Compensación de tardanza» (9-oct-2026). Vacío = hoy.
      leerReponeTardanza(),
      // 🔴 El mapeo (reloj, número) → colaborador (11-nov-2026), la MISMA
      // lectura que el Reporte. Interruptor apagado = mapa vacío, sin consulta.
      leerMapaDeReloj(),
    ]);
    // 🔴 EL MISMO NÚMERO EN DOS RELOJES ES DOS PERSONAS: se resuelve ANTES de
    // las correcciones y de todo lo que agrupa por código. Con el mapa vacío
    // es la misma lista que leyó la base.
    const marcaciones = conCodigoPorReloj(marcacionesCrudas, mapaReloj);

    const horarios = horariosLeidos.horarios;

    // ── QUIÉN ENTRA A ESTA QUINCENA ──────────────────────────────────────────
    //
    // 🩸 EL FILTRO DE LAS BAJAS VA ACÁ, EN LA CAPA QUE ARMA LA LISTA, Y NO EN EL
    // MOTOR. `planilla.ts` convierte minutos en dólares; quién es parte de la
    // planilla es una pregunta de calendario que el motor no necesita para
    // multiplicar nada. Además así queda UN solo punto donde se decide, en vez
    // de una regla de fechas metida entre los recargos.
    //
    // 🔑 Y ES LO QUE HACE QUE UNA QUINCENA VIEJA NO CAMBIE NUNCA: la baja se
    // compara contra las fechas DE ESA QUINCENA, no contra hoy. Dar de baja a
    // alguien esta tarde no puede mover un centavo de la planilla de julio.
    const vigencias = vigenciasDeFilas(personasDb.filas);
    const fuera = codigosFueraDeRango(vigencias, q.desde, q.hasta);

    // ── 🔴 LOS CÓDIGOS IGNORADOS TAMPOCO ENTRAN A LA PLANILLA ──────────────
    //
    // Daniel pidió esconderlos «de la lista y de la planilla»: un código que él
    // marcó como basura —o su propia ficha, la 52, que no va en planilla— no
    // puede seguir apareciendo en el cuadro que se paga.
    //
    // 🔑 Se suman a `fuera`, que es el filtro que YA saca a quien no entra a
    // esta quincena. Una segunda lista paralela sería un segundo lugar donde
    // acordarse de filtrar.
    //
    // ⚠️ Ni la ficha ni las marcaciones se tocan: si se vuelve a mostrar, la
    // persona reaparece con todo su histórico.
    const { codigos: ignorados } = await leerIgnorados();
    for (const c of ignorados) fuera.add(c);

    // ── 🔴 EL REPARTO DEL SUELDO ENTRE DOS EMPRESAS ──────────────────────────
    //
    // Se valida ACÁ, una sola vez, para poder DECIR en pantalla el motivo del
    // rechazo: la regla de Daniel es que lo que un guard descarta se dice, con
    // el nombre y en ámbar. `partesDe` devuelve la lista vacía ante cualquier
    // duda, y una lista vacía es exactamente la planilla de ayer.
    const repartoPorCodigo = agruparPorCodigo(repRes.filas);
    const repartosRechazados: RepartoRechazado[] = [];

    const fichas = new Map<string, FichaPlanilla>();
    for (const f of personasDb.filas) {
      const codigo = String(f.empleado_codigo);
      if (fuera.has(codigo)) continue;
      const salario = f.salario_mensual === null ? null : Number(f.salario_mensual);
      const filasReparto = repartoPorCodigo.get(codigo);
      if (filasReparto && filasReparto.length > 0) {
        const r = validarReparto(salario, filasReparto);
        if (!r.ok) {
          repartosRechazados.push({
            codigo,
            etiqueta: etiquetaPersona(codigo, f.nombre),
            motivo: r.error,
          });
        }
      }
      fichas.set(codigo, {
        codigo,
        nombre: f.nombre ?? null,
        salarioMensual: salario,
        jornadaSemanal: f.jornada_semanal ?? null,
        empresa: f.empresa ?? null,
        // 🔴 Sin esto la bandera no llegaría al motor y a un servicio profesional
        // con salario cargado se le calcularía la quincena entera.
        servicioProfesional: servicioProfesionalDeFila(f),
        // 🔴 Lo mismo un escalón más abajo: sin esto el interruptor de los
        // seguros no llegaría al motor y la planilla se los seguiría cobrando a
        // todo el mundo, que es justo lo que este campo existe para cambiar.
        pagaSeguros: pagaSegurosDeFila(f),
        // 🔴 Y un escalón más: sin esto la base propia no llegaría al motor y a
        // RODRIGO se le seguiría reteniendo el 9,75 % sobre su bruto ($39,38)
        // en vez del que sale de sus $175 de base ($17,06). Ver `seguros-base.ts`.
        baseSeguros: baseSegurosDeFila(f),
        noMarcaReloj: noMarcaRelojDeFila(f),
        // 🔴 Sin esto la casilla «cobra horas extra» no llegaría al motor y a
        // quien la tiene apagada se le seguirían pagando (10-sep-2026).
        cobraHorasExtra: cobraHorasExtraDeFila(f),
        // 🔴 Trabaja afuera (14-sep-2026): sin esto, a quien no marcó ni un día
        // se le seguiría pidiendo «no marcó ni un día» en vez de pagarle.
        trabajaAfuera: afuera.has(codigo),
        // 🔴 Sin esto el reparto no llegaría al motor y JULIO seguiría cobrando
        // sus $1.000 en una sola planilla, con el 11 % de seguros encima de sus
        // horas extra. Ver `reparto.ts`.
        reparto: partesDe(salario, filasReparto),
      });
    }
    const nombres = new Map<string, string>();
    for (const [cod, f] of fichas) if (f.nombre) nombres.set(cod, f.nombre);

    // 🔴 QUÉ DÍAS TRABAJA CADA QUIEN (18-sep-2026): la columna de la persona,
    // si no la EMPRESA de su ficha (Multifashion, lunes a sábado). Con la
    // migración sin correr el mapa viene vacío y el motor mide lunes a viernes
    // para todos, como siempre. Se resuelve sobre TODAS las fichas, no solo
    // las vigentes: el motor decide solo, y el filtro de bajas va aparte.
    const empresaDe = new Map<string, string | null>(
      personasDb.filas.map((f) => [String(f.empleado_codigo), f.empresa ?? null]),
    );
    const diasLaborables = resolverDiasLaborables({
      horarios, empresaDe, faltaMigracion: horariosLeidos.faltaMigracion,
    });
    // 🔴 Los días que cuenta «faltan N días hábiles» (18-sep-2026): los de la
    // empresa que se mira, o la unión de las cuatro cuando el cuadro las trae
    // juntas (un sábado que a Multifashion no se le contó todavía ES un día
    // que falta). Sin la migración, lunes a viernes: como siempre.
    const diasDelAviso = horariosLeidos.faltaMigracion
      ? undefined
      : diasLaborablesDeEmpresas(empresa ? [empresa] : EMPRESAS_ASISTENCIA);

    // 🩸 `incluirNoHabiles` es lo que hace visible el domingo trabajado. Sin
    // esto, las horas del domingo 26-jul (5 personas, medido) no existirían
    // para el cálculo y nadie las echaría de menos.
    // 🔴 LAS HORAS CORREGIDAS ENTRAN AL CÁLCULO ACÁ, y `asistencia_marcaciones`
    // no se toca: `aplicarCorrecciones` devuelve una COPIA.
    const efectivas = aplicarCorrecciones(marcaciones, correcciones.correcciones);

    // 🔴 EL DÍA QUE NO PASÓ NO PUEDE SER UNA AUSENCIA, Y ESTA LÍNEA ES TODO EL
    // ARREGLO. La planilla NO pasaba `diaEnCurso` —el Reporte sí— así que hoy y
    // todos los días que faltan de la quincena salían como falta de las 33
    // personas. Medido el 14-ago-2026 sobre la quincena del 1 al 15: de los
    // $1.127,78 que se descontaban por ausencia, **$866,99 eran del 14**.
    //
    // 🔑 EL DÍA ES EL DE PANAMÁ (UTC−5 fijo). En UTC pelado, entre las 7 p.m. y
    // la medianoche el día salta al siguiente y "hoy" pasaría a ser mañana:
    // agrupar por UTC ya dio números falsos dos veces en este módulo.
    // ⚠️ Se pasa SIEMPRE, sin mirar si cae dentro del período: una quincena
    // vieja no tiene ningún día que lo alcance y su cálculo no se mueve un
    // centavo. Eso es lo que hace que reimprimir julio siga dando lo de julio.
    const hoy = hoyPanama();

    const personas = armarReporte({
      marcaciones: efectivas.marcaciones,
      horarios,
      justificaciones: jRes.filas,
      vacaciones: vRes.filas,
      feriados: fRes.feriados,
      diasLibres: fRes.diasLibres,
      desde: q.desde,
      // 🔴 EL RELOJ SE MIDE HASTA EL CORTE, no hasta el fin de la quincena. Sin
      // corte, `hastaReloj` ES `q.hasta` y esto no cambia nada.
      hasta: hastaReloj,
      reglas,
      nombres,
      incluirNoHabiles: true,
      diaEnCurso: hoy,
      // Solo para mostrar: las horas corregidas ya están adentro de arriba.
      correccionesPorDia: efectivas.porDia,
      // 🔴 A quien trabaja afuera, el día hábil sin marca deja de ser ausencia
      // (14-sep-2026). Vacío = la planilla de siempre. Ver `trabaja-afuera.ts`.
      trabajaAfuera: afuera,
      // 🔴 EL DÍA ANTERIOR AL INGRESO NO ES UNA AUSENCIA (15-sep-2026). ENRIQUE
      // SÁNCHEZ (56) entró el 7 de septiembre y esta quincena le cobraba cuatro
      // ausencias del 1 al 4 —−$100,16— encima de prorratearle el sueldo por
      // los 7 días que sí trabajó. El MISMO mapa que ya se lee arriba para
      // `codigosFueraDeRango`; sin fechas cargadas no cambia un centavo.
      vigencias,
      // 🔴 Las entradas autorizadas (24-sep-2026): ACÁ ES DONDE LLEGAN AL PAGO,
      // con la MISMA lectura que el Reporte. Sin la tabla, vacío: la planilla
      // de siempre, hasta el centavo. ⚠️ Solo el cuadro que se GENERA: una
      // quincena ya cerrada es su resultado congelado y no se recalcula.
      entradasAutorizadas: indexarEntradasAutorizadas(entradasRes.entradas),
      // 🔴 Compensación de tardanza (9-oct-2026): el tiempo después de la
      // salida borra tardanza del mismo día. Vacío = la planilla de siempre.
      reponeTardanza: compensan,
      // 🔴 Los días laborables de cada quien (18-sep-2026). Vacío = lunes a
      // viernes para todos, la planilla de siempre.
      // ⚠️ Va ÚLTIMO a propósito: el candado `horario-configurable` lo exige.
      diasLaborables,
    });

    // Cuánto dura el día de cada quien. Es lo que vale una ausencia.
    // 🔑 Con horario confirmado manda el SUYO —el mismo con el que se le mide la
    // tardanza y la hora extra—; sin horario son 8 horas, que es lo que usa la
    // contable en su Excel (ver `JORNADA_DIARIA_DEFAULT_MIN`). Antes se derivaba
    // del horario POR DEFECTO y daba 8,5 h para casi todo el mundo.
    const horarioDe = new Map(horarios.map((h) => [h.empleado_codigo, h]));
    const jornadaDeCodigo = (codigo: string) => jornadaDiariaMin(horarioDe.get(codigo));

    // 🩸 La baja tiene que sacar a la persona de las DOS listas. Si solo se
    // sacara la ficha, quien marcó después de irse volvería a entrar como "sin
    // ficha en Configuración" —con nombre en blanco y sin un dólar— que es peor
    // que dejarla: parece una persona nueva sin configurar.
    const personasVigentes = personas.filter((p) => !fuera.has(p.codigo));

    // Marcó DESPUÉS del día en que se fue. No se esconde: o volvió —y hay que
    // reactivarla o la planilla le paga cero— o alguien más está usando su
    // huella. Se cuenta con el ÚLTIMO DÍA CON MARCAS, no con estar afuera de la
    // quincena: así también se ve el caso de quien se fue el 20 y marcó el 25
    // de su MISMA quincena, que sí entra al cuadro. El detalle con nombres vive
    // en Configuración, que es donde se arregla.
    const marcoDespuesDeIrse = personas.filter((p) =>
      marcoDespuesDeLaBaja(vigencias.get(p.codigo), ultimoDiaConMarcas(p.dias)),
    ).length;

    // ── QUIÉN NECESITA QUE LO DECIDA UNA PERSONA ─────────────────────────────
    //
    // 🔴 (a) QUIEN ENTRÓ O SALIÓ A MITAD DEL PERÍODO COBRA LOS DÍAS TRABAJADOS
    // (10-sep-2026, Daniel: *«c, se paga días trabajados»*): sueldo quincenal ÷
    // días hábiles de la quincena × días hábiles desde que entró (o hasta que
    // salió). Hasta ese día salía en «Pago por definir» sin número. Ver
    // `prorrateo-ingreso.ts`; el motivo sigue escrito al lado del pago.
    const decidirAMano = new Map<string, string>();
    const prorrateo = new Map<string, { factor: number; texto: string }>();
    for (const [codigo, v] of vigencias) {
      if (fuera.has(codigo)) continue;
      // 🔴 Con SUS días laborables (18-sep-2026): a quien trabaja el sábado se
      // le paga el sábado que trabajó.
      const p = prorrateoPorVigencia(v, q.desde, q.hasta, diasLaborables.get(codigo));
      if (p) prorrateo.set(codigo, { factor: p.factor, texto: p.texto });
    }

    // 🔴 (b) QUIEN TIENE UNA JUSTIFICACIÓN VIVA Y NO MARCÓ NI UN DÍA. RODRIGO
    // MIRANDA (trabajo fuera de la oficina) y ELOYN MENDOZA (vacaciones) salían
    // en ámbar diciendo «falta configurarles algo… se arreglan en Configuración»
    // y en Configuración no hay NADA que arreglarles: sus justificaciones ya
    // están cargadas y son correctas.
    // ⚠️ `armarPlanilla` solo mira este mapa cuando la persona no tiene UNA sola
    // marca en el período: quien se tomó dos días y trabajó trece cobra normal.
    // 🔴 POR LA FUENTE ÚNICA, no con un mapa armado acá. Ver
    // `motivosDeQuienNoMarco`: este mapa se escribía a mano en esta ruta Y en
    // el script de auditoría, y el día que las vacaciones se mudaron de tabla
    // la ruta aprendió a leerlas y la copia no — con ELOYN MENDOZA saliendo
    // como «no marcó ni un día» en el instrumento con el que se audita el pago.
    const justificados = motivosDeQuienNoMarco({
      justificaciones: jRes.filas,
      vacaciones: vRes.filas,
    });

    // ── 🔴 LA APROBACIÓN DE LAS HORAS EXTRA ──────────────────────────────────
    //
    // El candado está SIEMPRE puesto: sin nadie aprobado, nadie cobra extras
    // (la regla de la contadora, y se dice en ámbar). Historia: hasta el
    // 3-sep-2026 `exigir` valía `!aprRes.faltaTabla` — sin la tabla se pagaba
    // todo como antes. Tolerancia retirada: la tabla existe desde
    // 20260829120000, y si no se puede leer la planilla no sale.
    const aprobaciones = indexarAprobaciones(aprRes.filas);
    const exigirAprobacionExtra = true;
    // 🔑 `codigo|fecha` de cada DÍA autorizado. La aprobación es por día desde
    // el 27-ago-2026: el corte de la quincena lo mueve la contadora, así que
    // una llave por período volvía a preguntar todo con cada corrimiento.
    const diasExtraAprobados = new Set<string>();
    for (const [clave, a] of aprobaciones) if (estaAprobado(a)) diasExtraAprobados.add(clave);
    // 🔴 Y los días que alguien decidió que NO se pagan (10-sep-2026): no se
    // pagan y no cuentan como pendientes — ni aviso ámbar ni freno del cierre.
    const diasExtraNo = new Set<string>();
    for (const [clave, a] of aprobaciones) if (estaRechazado(a)) diasExtraNo.add(clave);

    const todasLasLineas = armarPlanilla({
      personas: personasVigentes,
      fichas,
      manuales: manualesLeidos.porCodigo,
      jornadaDiariaMin: jornadaDeCodigo,
      reglas,
      empresa,
      exigirAprobacionExtra,
      diasExtraAprobados,
      diasExtraNo,
      // 🔴 Lo que prorratea el sueldo. 1 cuando el período es una quincena.
      factorBase: q.factorBase,
      decidirAMano,
      prorrateo,
      justificados,
    });

    // 🔴 EL CÓDIGO SIN FICHA SALE DEL CUADRO DE CADA EMPRESA Y SE MUESTRA UNA
    // SOLA VEZ. Entra a las tres empresas a propósito —no se le puede adivinar
    // la suya— y por eso aparecía tres veces, como si fueran tres personas.
    // La intención de que NO DESAPAREZCA se conserva: viaja aparte, arriba.
    // 🔴 EL RECORTE POR EMPRESA. `empresa` filtra UNA; esto acota al CONJUNTO de
    // las suyas, que es lo que hace falta cuando alguien tiene dos (Julio:
    // fashion_wear + vistana). Va acá, ANTES de los totales y de armar el cuadro
    // de aprobación, para que no exista un camino que muestre una empresa ajena.
    //
    // ⚠️ Con `empresas === null` —admin, o la tabla sin correr— no filtra nada y
    // la respuesta es EXACTAMENTE la de siempre.
    const enAlcance =
      alcance.empresas === null
        ? todasLasLineas
        : todasLasLineas.filter((l) => l.empresa == null || alcanza(alcance, l.empresa));
    // «Fashion Group» (29-nov-2026): `empresa` queda null (= todas) y aquí se
    // acota a las del grupo. Solo lectura: nada de esto cierra una planilla.
    const conAlcance =
      !empresa && esGrupo(empresaRaw)
        ? enAlcance.filter((l) => l.empresa == null || empresaCoincide(l.empresa, GRUPO))
        : enAlcance;
    const { lineas, sinFicha } = separarSinFicha(conAlcance);
    const marcasPorCodigo = new Map<string, number>();
    for (const m of marcaciones) {
      const c = String(m.empleado_codigo ?? m.empleado_nombre ?? "").trim();
      if (c) marcasPorCodigo.set(c, (marcasPorCodigo.get(c) ?? 0) + 1);
    }
    const codigosSinFicha: CodigoSinFicha[] = sinFicha.map((l) => ({
      codigo: l.codigo,
      marcaciones: marcasPorCodigo.get(l.codigo) ?? 0,
    }));

    // ── 🔴 NADA SE DESCARTA EN SILENCIO ──────────────────────────────────────
    //
    // Regla firme de Daniel: si la planilla deja de pagar días por una vacación
    // marcada «ya se le pagó», TIENE QUE DECIRLO en pantalla — con el nombre,
    // el rango y el monto. Rechazar sí, esconder no.
    //
    // 🔑 Se arma sobre las líneas que SÍ produjeron dinero, que son las únicas
    // donde la planilla de verdad descontó algo. A quien el sistema no le
    // calculó pago (una vacación que cubre el período entero, sin una sola
    // marca) no se le "dejó de pagar" nada: sale en «Pago por definir» con su
    // motivo escrito, que es otra cosa y ya se dice ahí.
    const rangosMarcadosDe = new Map<string, Array<{ desde: string; hasta: string }>>();
    for (const v of vRes.filas) {
      if (v.ya_pagadas !== true) continue;
      const cod = String(v.empleado_codigo);
      const lista = rangosMarcadosDe.get(cod);
      if (lista) lista.push({ desde: v.desde, hasta: v.hasta });
      else rangosMarcadosDe.set(cod, [{ desde: v.desde, hasta: v.hasta }]);
    }
    const vacacionesNoPagadas: VacacionNoPagada[] = lineas
      .filter((l) => (l.dinero?.vacacionesYaPagadas ?? 0) > 0)
      .map((l) => ({
        codigo: l.codigo,
        etiqueta: l.etiqueta,
        rangos: rangosMarcadosDe.get(l.codigo) ?? [],
        dias: l.horas.vacacionesYaPagadasDias,
        monto: l.dinero!.vacacionesYaPagadas,
      }));

    // ── 🔴 LO QUE NO SE PAGÓ POR FALTA DE APROBACIÓN ─────────────────────────
    //
    // Misma forma que `vacacionesNoPagadas`, y por la misma regla de Daniel:
    // *«lo que un guard rechaza se DICE en pantalla»*. Con nombre y cantidad —
    // un «hay horas sin aprobar» sin decir de quién obliga a abrir otra
    // pantalla para saber qué pasó, y eso es lo que hace que un aviso no se lea.
    const extraSinAprobar = extrasNoAprobadas(lineas);

    // ── LA LISTA DE LA PESTAÑA «APROBACIONES» ────────────────────────────────
    //
    // 🔑 SALE DE ACÁ Y NO DE UNA SEGUNDA RUTA. Los minutos ya están calculados
    // en este mismo request —mismas marcaciones, mismas correcciones, mismo
    // `clasificarDia`—, así que la pantalla que aprueba y la que paga no pueden
    // decir números distintos. Rearmarlos aparte es el bug que ya pasó con el
    // mapa de «por qué no marcó».
    //
    // ⚠️ Solo para quien puede aprobar, y solo si se pide: es trabajo de más
    // para los otros usos de esta ruta.
    // Quien solo aprueba no tiene otro motivo para estar acá: se le arma
    // siempre, pida lo que pida, para que nunca reciba un cuadro vacío.
    const pidenAprobaciones = recortado || sp.get("aprobaciones") === "1";
    const puedeAprobar = aprobacionesRoles().includes(auth.role) || auth.role === "admin";
    const filasAprobacion =
      pidenAprobaciones && puedeAprobar
        ? armarDiasAprobacion({
            lineas,
            // Quien cobra sus extras sin aprobación no tiene nada que decidir aquí.
            personas: personasVigentes.filter((p) => !APRUEBAN_SOLOS.has(p.codigo)),
            reglas,
            aprobaciones,
          })
        : null;

    // 🔴 LA RESPUESTA ACOTADA. Ni `lineas`, ni `totales`, ni un solo campo de
    // dinero: solo las horas de cada persona y si están aprobadas. Se devuelve
    // ANTES de armar la de siempre, así que no hay forma de que un campo nuevo
    // se cuele acá por olvido — lo que no se nombra, no viaja.
    if (recortado) {
      return NextResponse.json({
        periodo: q,
        // 🔴 Y TAMPOCO EL MONTO DE LAS EXTRAS. Parece inofensivo —son sus horas,
        // no su sueldo— pero es una división: 5,5 h a 1,25 por $43,45 dice que
        // la rata es $6,32, y de la rata sale el mensual. `null` es un valor que
        // la fila ya admite («no se le pudo calcular pago»), así que la pantalla
        // no necesita saber nada de esto: muestra las horas y aprueba.
        aprobaciones: filasAprobacion,
        puedeAprobar,
        // Constantes desde el 3-sep-2026 (tolerancia a la DDL retirada); se
        // conservan porque `AprobacionesTab` los lee.
        avisos: {
          faltaMigracionAprobaciones: null,
          faltaMigracionAprobador: null,
        },
      });
    }

    // 🔴 LA PLANILLA DE BOSTON SIN UN SOLO NÚMERO DE PLATA.
    //
    // Se devuelve ANTES de armar la de siempre —igual que el recorte de
    // `bodega` de arriba— así que un campo de dinero que alguien agregue
    // mañana a `LineaPlanilla` NO se cuela acá por olvido: `lineaSinDinero`
    // ENUMERA lo que viaja. Y no hay `totales`: sumar 21 sueldos y publicar el
    // total es el sueldo promedio a una división de distancia.
    //
    // ⚠️ Las HORAS, las tardanzas, las ausencias y los avisos viajan enteros —
    // es la operación de Boston, que es justo lo que Daniel quiere que vea.
    //
    // 🔑 Y VA ANTES DEL BLOQUE DEL PRÉSTAMO DE ABAJO, por el MISMO motivo que
    // ese bloque va después del `return` de `bodega`: lo que a David le
    // descuentan —o no— a cada persona es plata, y lo que no se ejecuta acá
    // abajo no puede colarse en esta respuesta ni consultarse por las dudas.
    if (sinPlata) {
      return NextResponse.json({
        quincena: q.quincena ?? q,
        periodo: q,
        empresa,
        empresaEtiqueta: empresa ? etiquetaEmpresa(empresa) : null,
        lineas: lineasSinDinero(lineas as unknown as Record<string, unknown>[]),
        sinSueldos: true,
        reglas,
        aprobaciones: null,
        puedeAprobar: false,
        avisos: {
          // Constante desde el 3-sep-2026 (tolerancia a la DDL retirada).
          faltaMigracionConfiguracion: null,
          periodoAbierto: avisoPeriodoAbierto(q.desde, finMedicion, hoy, q.esQuincena, diasDelAviso),
          sinFicha: codigosSinFicha,
          avisoSinFicha: textoCodigosSinFicha(codigosSinFicha),
        },
      });
    }

    // ── 🔴 EL PRÉSTAMO, TRAÍDO DEL MÓDULO ────────────────────────────────────
    //
    // 🔑 VA DESPUÉS DEL `return` DE ARRIBA, a propósito: quien solo aprueba
    // horas extra (el usuario `bodega`, con el que trabaja Julio) no tiene por
    // qué recibir —ni que se le consulte— cuánto le están descontando a nadie.
    // Lo que no se ejecuta acá abajo, no puede colarse en aquella respuesta.
    //
    // ⚠️ Y solo en una QUINCENA. Los montos manuales se guardan por quincena
    // (`claveManuales`); en un rango libre no hay casilla que llenar y repartir
    // una cuota por días sería inventar plata. Es la MISMA condición con la que
    // ya se leen los montos manuales, unas líneas más arriba.
    const claveQ = q.claveManuales;
    // 🔴 Las fichas de préstamo con su amarre. Si no se pueden leer, la
    // planilla no sale: «nadie atado» ante un error es exactamente cómo se
    // perdieron los $700 de LUIS ADRIAN ARROYO (#651).
    // 🩸 Hasta el 11-sep-2026 acá también se leía `asistencia_prestamo_aprobado`
    // (qué descuentos estaban aprobados). Daniel: *«quita lo de aprobación a
    // préstamos, no es necesario»* — la cuota entra sola, más abajo.
    const presRes = claveQ
      ? await leerPrestamosDeQuincena(q.desde, q.hasta)
      : { fichas: [] as FichaPrestamo[] };

    // 🔑 La casilla de HOY sale de las MISMAS líneas del cuadro, no de una
    // segunda lectura de `asistencia_planilla_manual`: lo que la pantalla dice
    // que hay en la casilla y lo que la planilla suma no pueden separarse.
    const enCuadro: PersonaEnCuadro[] = lineas.map((l) => ({
      codigo: l.codigo,
      etiqueta: l.etiqueta,
      empresa: l.empresa,
      empresaEtiqueta: l.empresaEtiqueta,
      // `null` (vacía) y 0 (no descontar) se miran en `aplicarPrestamoEnLinea`;
      // acá solo viaja el monto escrito, como testigo.
      enCasilla: l.manuales.prestamo ?? 0,
      // 🔴 La casilla de la TERCERA cuenta. Sale de las MISMAS líneas del
      // cuadro, igual que la del préstamo: lo que la pantalla dice que hay y lo
      // que la planilla suma no pueden separarse.
      enCasillaTerceros: l.manuales.terceros ?? 0,
      // 🔴 La casilla del DAÑO (14-sep-2026): misma fuente, las líneas del cuadro.
      enCasillaDano: l.manuales.mercancia ?? 0,
    }));
    const prestamos = sugerirPrestamos({
      fichas: presRes.fichas,
      personas: enCuadro,
    });

    // ── 🔴 LA CUOTA ENTRA SOLA A LA LÍNEA (11-sep-2026) ──────────────────────
    //
    // Daniel: *«quita lo de aprobación a préstamos, no es necesario»*. La
    // propuesta del módulo —préstamo, terceros y, desde el 14-sep-2026, el daño
    // de mercancía, cada una capeada a su saldo— va DERECHO a
    // `dinero.prestamo` / `dinero.terceros` / `dinero.mercancia`, al total de
    // deducciones y al neto, salvo que la casilla ya tenga un monto escrito a
    // mano (ése manda). `manuales` NO se toca: es la foto de la tabla y la
    // pantalla la manda de vuelta entera al guardar cualquier otra casilla.
    // Sin nada que meter, la línea vuelve tal cual (misma referencia).
    const sugerenciaDe = new Map(prestamos.map((s) => [s.codigo, s]));
    const lineasConPrestamo = lineas.map((l) => aplicarPrestamoEnLinea(l, sugerenciaDe.get(l.codigo)));

    // ── 🔴 «OTROS SERVICIOS» ENTRA SOLO DESDE LA FICHA (15-sep-2026) ─────────
    //
    // Daniel: *«debería de haber un campo en la ficha que diga "otros
    // servicios"»* · *«que sea como está, el total, ya el detalle debería estar
    // en el perfil»*. La casilla del cuadro NO cambia de forma: sigue siendo UNA
    // con el total. Lo que cambia es que el número entra solo, y se puede seguir
    // escribiendo a mano encima (ése manda) — el mismo trato que la cuota.
    //
    // ⚠️ Solo en una QUINCENA: los renglones se guardan con la clave de la
    // quincena, igual que los montos a mano. En un rango libre no hay nada que
    // sumar, y repartir un pago extra por días sería inventar plata.
    //
    // 🔑 UNA sola lectura para todo el cuadro, y falla ABIERTA: sin la
    // migración corrida vuelve vacío y la casilla se escribe a mano como hoy.
    const otrosRes = claveQ
      ? await leerOtrosServicios({ quincena: claveQ })
      : { renglones: [] as OtroServicio[], faltaTabla: false };
    const otrosPorCodigo = totalPorCodigo(otrosRes.renglones);
    const lineasConOtros = lineasConPrestamo.map((l) =>
      aplicarOtrosServiciosEnLinea(l, otrosPorCodigo.get(l.codigo) ?? 0));

    // 🔴 Lo que se DICE, solo cuando algo no es lo de siempre: la última cuota
    // (cuota mayor que el saldo: se descuenta el saldo) y quien debe pero NO
    // está en el cuadro (salió, o no cobra aquí: no se le descuenta). Y los
    // préstamos con saldo que no son de nadie. Todo con nombre y monto: la
    // misma regla de Daniel que ya cumplen las horas extra y las vacaciones ya
    // pagadas — rechazar sí, esconder no.
    const nombreDePersona = new Map(personasDb.filas.map((f) => [String(f.empleado_codigo), f.nombre ?? null]));
    const prestamoAvisos = [
      ...avisosDeUltimaCuota(prestamos),
      ...prestamosDeQuienNoCobra({ fichas: presRes.fichas, fuera, nombreDe: (c) => nombreDePersona.get(c) }),
    ];
    const prestamoSinAtar = prestamosSinAtar(presRes.fichas);

    // ── 🔴 EL AJUSTE DE LA QUINCENA ANTERIOR, ADENTRO DE CADA LÍNEA ──────────
    //
    // Solo con el interruptor, en una quincena y con empresa elegida (cada
    // empresa cierra la suya, así que el ajuste es por empresa). Se calcula UNA
    // vez y ENTRA EN LAS COLUMNAS de siempre —extra en extra, tardanza en
    // tardanza— por `aplicarAjusteEnLinea` (11-sep-2026, la contadora: «valen
    // diferente»). Después de esto `dinero.netoPagar` ES el neto que se paga y
    // `totalizar` lo suma solo. `undefined` sin todo esto → el módulo de siempre.
    let lineasFinal = lineasConOtros;
    let totalAjuste = 0;
    let diasAjuste: { desde: string; hasta: string } | null = null;
    const ajustePersonas: { codigo: string; etiqueta: string; monto: number }[] = [];
    if (PLANILLA_UNIDA && q.esQuincena && q.quincena && empresa) {
      const medido = await medirAjusteAnterior(req, empresa, q.quincena);
      if (medido && medido.dinero.size) {
        diasAjuste = medido.dias;
        // 🔴 Y los seguros se recalculan sobre el bruto CON el ajuste (11-sep-2026,
        // Daniel: «los seguros, va»): van los porcentajes vigentes de las reglas.
        lineasFinal = lineasConOtros.map((l) => aplicarAjusteEnLinea(
          l, medido.dinero.get(l.codigo), medido.dias,
          { seguroSocialPct: reglas.seguroSocialPct, seguroEducativoPct: reglas.seguroEducativoPct },
        ));
        for (const l of lineasFinal) {
          const a = l.ajusteAnterior;
          if (a) { ajustePersonas.push({ codigo: l.codigo, etiqueta: l.etiqueta, monto: a }); totalAjuste += a; }
        }
        totalAjuste = Math.round(totalAjuste * 100) / 100;
      }
    }

    // ── 🔴 EL DÍA LIBRE DE LA EMPRESA SE COBRA CON LAS HORAS EXTRA ──────────
    //
    // Daniel (17-sep-2026): *«se le paga ese día pero deben las horas laborales
    // (8 horas para todos)»* · *«queda debiendo para la próxima quincena hasta
    // cancelar la deuda de horas»*. Las cinco columnas del extra bajan hasta
    // cubrir lo que se debe, el bruto baja con ellas y los seguros se
    // recalculan sobre el bruto nuevo — el MISMO trato que el ajuste de la
    // quincena anterior. Regla en `dia-libre-empresa.ts`.
    //
    // 🔴 EL TOPE ES EL EXTRA, NUNCA EL NETO: es lo que hace que la deuda no
    // pueda salir del sueldo. Sin horas extra no se cobra ni un centavo, y la
    // deuda arrastra.
    //
    // 🔑 VA DESPUÉS DEL AJUSTE, a propósito: las horas extra de los días que la
    // quincena anterior pagó sin medir también pagan la deuda — son horas extra
    // suyas igual.
    //
    // ⚠️ Falla ABIERTA: sin la migración `20261203120000` no hay deudas, no se
    // cobra nada y el cuadro es EXACTAMENTE el de ayer. Se dice en el aviso.
    //
    // 🩸 SOLO EN LA QUINCENA (30-sep-2026). Corría también en el rango corto que
    // `medirAjusteAnterior` pide para los días del corte (11–15 sep): ahí ya se
    // comía la deuda, al cuadro llegaban las sobras (Alejandra: $1.65 de $25.81)
    // y acá se volvía a cobrar la deuda entera — el día libre se cobraba DOS
    // veces. La contable: «no está sumando las horas extras».
    const diaLibreLeido = await leerSaldosDiaLibre();
    if (q.esQuincena) {
      lineasFinal = lineasFinal.map((l) => aplicarDiaLibreEnLinea(
        l, diaLibreLeido.saldos.get(l.codigo),
        { seguroSocialPct: reglas.seguroSocialPct, seguroEducativoPct: reglas.seguroEducativoPct },
      ));
    }
    const diasLibres = diasLibresDelCuadro(lineasFinal);

    // ── 🔴 EL NETO NUNCA QUEDA EN NEGATIVO (14-sep-2026) ─────────────────────
    //
    // Daniel: *«Que nunca pase del neto: descuenta lo que alcance y el resto
    // queda debiendo»*. Va AL FINAL, después de la cuota y del ajuste: el neto
    // que se mira es el que se paga. Solo achica lo AUTOMÁTICO (lo escrito a
    // mano manda), en el orden daño → terceros → préstamo, y deja anotado en
    // `prestamoAutomatico.recortado` cuánto quedó afuera para que la celda,
    // «Antes de cerrar» y el cierre lo digan. Sin nada que recortar, la línea
    // vuelve con la MISMA referencia. Regla en `neto-no-negativo.ts`.
    lineasFinal = lineasFinal.map((l) => recortarAlNeto(l));

    return NextResponse.json({
      // `quincena` se mantiene con el mismo nombre y forma para no romper a
      // nadie que ya lo lea; `periodo` es lo que la pantalla usa ahora.
      quincena: q.quincena ?? q,
      periodo: q,
      empresa,
      empresaEtiqueta: empresa ? etiquetaEmpresa(empresa) : null,
      lineas: lineasFinal,
      totales: totalizar(lineasFinal),
      // 🔴 El corte con el que se midió (para que la pantalla lo muestre y el
      // cierre lo guarde) y el ajuste de la quincena anterior, con nombre y
      // monto — la misma regla de Daniel: lo que mueve plata se dice.
      // ⚠️ `total` ya está ADENTRO de `totales.netoPagar` (11-sep-2026): es un
      // testigo, no algo que haya que volver a restar.
      corte,
      ajusteQuincenaAnterior: { total: totalAjuste, personas: ajustePersonas, dias: diasAjuste },
      // 🔴 El DETALLE de «Otros servicios», renglón por renglón. Viaja como
      // DATOS: de acá salen la hoja del Excel y la nota del comprobante, sin
      // que ninguno de los dos vuelva a leer la base ni recalcule el total.
      otrosServicios: otrosRes.renglones,
      reglas,
      // La lista de la pestaña Aprobaciones. `null` para quien no puede aprobar
      // o cuando no se pidió: no se manda una lista de nombres y horas a quien
      // no va a hacer nada con ella.
      aprobaciones: filasAprobacion,
      puedeAprobar,
      // 🔴 LO QUE EL MÓDULO DE PRÉSTAMOS PROPUSO ESTA QUINCENA, persona por
      // persona, con su cuota y su saldo. Ya está ADENTRO de cada línea
      // (`prestamoAutomatico`); acá viaja como testigo. Vacío en un rango libre.
      prestamos,
      // Los avisos que la pantalla tiene que poder pintar ANTES de que alguien
      // le descuente plata a nadie.
      avisos: {
        // ── CONSTANTES desde el 3-sep-2026 (tolerancia a la DDL retirada) ───
        // Historia: cada uno avisaba en ámbar qué migración faltaba mientras el
        // cuadro salía «como ayer». Hoy, si esa lectura falla, este JSON no se
        // arma. Se conservan en `null` porque `PlanillaTab` los lee.
        faltaMigracionConfiguracion: null,
        faltaMigracionBajas: null,
        faltaMigracionServicioProfesional: null,
        faltaMigracionBaseSeguros: null,
        // ⚠️ Este NO es de esta tanda: `planilla-server.ts` sigue tolerando su
        // migración (20260806220000). Se queda como estaba.
        faltaMigracionManual: manualesLeidos.faltaMigracion ? avisoMigracionPlanilla() : null,
        // Cuántas personas se quedaron afuera de ESTA quincena por su fecha de
        // salida (o porque todavía no habían entrado). Sirve para que un cuadro
        // con menos gente que el mes pasado tenga una explicación a la vista.
        fueraPorBaja: fuera.size,
        marcoDespuesDeIrse,
        // Sin horario fijado se asume la salida por defecto, y con eso las
        // horas extra Y el valor de la ausencia pueden estar mal.
        sinHorario: lineas.filter((l) => !horarioDe.has(l.codigo)).length,
        salidaAsumida: SALIDA_DEFAULT,
        // Cuántas horas vale un día ausente sin horario confirmado. Va en la
        // respuesta para que la pantalla NO lo escriba a mano y no pueda
        // quedar diciendo 8,5 el día que el default cambie.
        horasAusenciaDefault: JORNADA_DIARIA_DEFAULT_MIN / 60,
        // Sábados trabajados por quien NO trabaja los sábados: el cuadro no
        // tiene columna y acá no se inventa un recargo. Se avisa para que lo
        // resuelva una persona. 🔴 Para quien SÍ los trabaja (Multifashion,
        // 18-sep-2026) el sábado es un día normal, `sabadoMin` queda en 0 y
        // este aviso ya no sale.
        conSabado: lineas.filter((l) => l.horas.sabadoMin > 0).length,
        // 🔴 Los días laborables y el horario de afuera todavía no tienen
        // columna: todo se mide como siempre. Se dice en «Antes de cerrar».
        faltaMigracionHorario: horariosLeidos.faltaMigracion ? avisoMigracionHorario() : null,
        // 🔴 EL PERÍODO TODAVÍA NO TERMINÓ. Va arriba del cuadro: los días que
        // no pasaron dejaron de descontarse, y un número que baja sin
        // explicación se lee como un número que no cuadra.
        periodoAbierto: avisoPeriodoAbierto(q.desde, finMedicion, hoy, q.esQuincena, diasDelAviso),
        // 🔴 Los códigos que marcaron y no tienen ficha, UNA sola vez y fuera
        // del cuadro de cada empresa.
        sinFicha: codigosSinFicha,
        avisoSinFicha: textoCodigosSinFicha(codigosSinFicha),
        // 🔴 Lo que la planilla DEJÓ DE PAGAR por vacaciones marcadas. Va con
        // nombre, rango y monto: nada se descarta en silencio.
        vacacionesNoPagadas,
        avisoVacacionesNoPagadas: textoVacacionesNoPagadas(vacacionesNoPagadas),
        // 🔴 Las horas extra que este cuadro NO pagó porque nadie las aprobó.
        // Con nombre y cantidad: rechazar sí, esconder no.
        extraSinAprobar,
        avisoExtraSinAprobar: textoExtraNoAprobada(extraSinAprobar),
        // 🔴 Lo que el préstamo tiene que DECIR esta quincena: la última cuota
        // (se descuenta el saldo, no la cuota) y quien debe pero no cobra aquí
        // (no se le descuenta). Solo cuando pasa; si no, `null`.
        prestamoAvisos,
        avisoPrestamo: textoAvisoPrestamo(prestamoAvisos),
        // 🔴 Y los préstamos CON SALDO que no están atados a nadie de la
        // planilla. Es plata que no se le está descontando a ninguna persona:
        // callarla es exactamente cómo se perdieron los $700 de LUIS ADRIAN
        // ARROYO durante 22 días (#651).
        prestamoSinAtar,
        avisoPrestamoSinAtar: textoPrestamoSinAtar(prestamoSinAtar),
        // 🔴 LO QUE LAS HORAS EXTRA LE PAGARON A UN DÍA LIBRE DE LA EMPRESA, y
        // lo que queda debiendo. Con nombre y monto: la columna del extra en
        // cero sin explicación se lee como un error del cuadro.
        diasLibres,
        avisoDiasLibres: textoDiasLibres(diasLibres),
        faltaMigracionDiaLibre: diaLibreLeido.faltaTabla ? avisoMigracionDiaLibre() : null,
        // Constantes desde el 3-sep-2026 — ver arriba.
        faltaMigracionAmarrePrestamos: null,
        // ⚠️ Retirado el 11-sep-2026 con la aprobación quincenal; se conserva en
        // `null` porque la respuesta guardada por SWR y un candado lo nombran.
        faltaMigracionPrestamoAprobado: null,
        faltaMigracionAprobaciones: null,
        faltaMigracionAprobador: null,
        faltaMigracionVacaciones: null,
        faltaMigracionReparto: null,
        // 🔴 Los repartos que el guard NO aplicó, con nombre y motivo. Rechazar
        // sí, esconder no: si esto se callara, la persona cobraría en una sola
        // planilla y nadie sabría que el reparto está mal cargado.
        repartosRechazados,
        avisoRepartoRechazado: textoRepartoRechazado(repartosRechazados),
        // 🔴 Lo que hay que saber ANTES de pagar por un rango libre.
        rangoLibre: !q.esQuincena,
        factorBase: q.factorBase,
        diasCalendario: q.diasCalendario,
        // 🔴 Cuántas horas de esta planilla se tocaron a mano. No hay forma de
        // mirar este cuadro sin que el número esté a la vista: se corrige EN EL
        // REPORTE, así que quien paga podría no haber sido quien corrigió.
        correcciones: contarCorrecciones(efectivas.porDia),
      },
      marcaciones: marcaciones.length,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[asistencia/planilla]", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/** Guardar los montos que se escriben a mano de UNA persona. */
export async function POST(req: NextRequest) {
  const auth = requireAsistencia(req, asistenciaRoles());
  if (auth instanceof NextResponse) return auth;

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const q = quincenaDesdeClave(String(body?.quincena ?? ""));
    if (!q) {
      return NextResponse.json({ error: "Quincena inválida." }, { status: 400 });
    }
    const codigo = String(body?.codigo ?? "").trim();
    if (!codigo) {
      return NextResponse.json({ error: "Falta el colaborador." }, { status: 400 });
    }
    // 🔴 EL ALCANCE DE DAVID (23-sep-2026): los montos a mano solo de su gente.
    const fuera = await rechazarFueraDeAlcance(auth.role, [codigo]);
    if (fuera) return fuera;

    // 🔑 La normalización la hace el módulo puro, no esta ruta: negativos a 0,
    // texto a número, basura a 0. Es la MISMA función que usa el cálculo, así
    // que lo que se guarda y lo que se suma no pueden separarse.
    const m: ManualesLinea = normalizarManuales(body as Partial<ManualesLinea>);
    const guardado = await guardarManuales(q.clave, codigo, m);

    return NextResponse.json(
      guardado
        ? { ok: true, manuales: m }
        : { ok: false, manuales: m, aviso: avisoMigracionPlanilla() },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[asistencia/planilla POST]", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
