"use client";

import { useReleerAlVolver } from "@/lib/hooks/useReleerAlVolver";
import { Suspense, useState, useEffect, useCallback, useMemo } from "react";
import AppHeader from "@/components/AppHeader";
import { BarraDeControles, EnLaBarra, ProveedorBarraCelular, useBarraCelular } from "@/components/celular/BarraDeControles";
import { USUARIOS_EMPRESA_POR_NOMBRE_2026_11, USUARIOS_NUEVO_EN_EL_TITULO_2026_11 } from "@/lib/ui/revision-110-marketing";
import { mapEmpresaName } from "@/lib/empresa-mapping";
import { opcionesDeEmpresa } from "@/lib/usuarios/opciones-empresa";
import { USUARIOS_SIN_PESTANAS_DOBLES_2026_11 as SIN_DOBLES } from "@/lib/ui/celular-optimizar-2026-11";
import { SECCION_EN_EL_TITULO_2026_11 } from "@/lib/navegacion/barra-controles-celular";
import { useAuth } from "@/lib/hooks/useAuth";
import { Toast, SkeletonTable, EmptyState, ConfirmModal, Avatar, Chip } from "@/components/ui";
import { CajaAviso, CLASE_AVISO_EN_PILA, EnLaPilaDeAvisos } from "@/components/CajaAviso";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users as UsersIcon, Megaphone, Activity } from "lucide-react";
import { useUrlState } from "@/lib/hooks/useUrlState";
import VendedorSwitchSection from "./VendedorSwitchSection";
import NovedadesTab from "./NovedadesTab";
import VisitasTab from "./VisitasTab";
import PausarSwitch from "./PausarSwitch";
import IconButton from "@/components/IconButton";
import { getDefaultModulesForRole, grupoDeModulo } from "@/lib/modules";
import { modulosOfrecibles, moduloOfrecible } from "@/lib/modulos-ofrecibles";
import { useFormModalDismiss } from "@/lib/hooks/useModalDismiss";
import { USUARIO_GUARDAR_ARRIBA_2026_11 } from "@/lib/ui/iphone-2026-11";
import { Ayuda } from "@/components/shared/Ayuda";
import { etiquetaDeRol, DESCRIPCION_DEL_ROL } from "@/lib/roles-etiquetas";
import { USUARIOS_APPLE_2026_10 } from "@/lib/usuarios-apple-2026-10";
import { SYSTEM_ROLE_KEYS, SYSTEM_ROLES } from "@/lib/modules";

import { capitalizarNombre } from "@/lib/nombre-en-pantalla";
import MarcaAsistencia, { MARCA_APAGADA, cuerpoDeColaborador, faltaEnMarca, type EstadoMarca } from "./MarcaAsistencia";
import CampoFecha from "@/components/ui/CampoFecha";
import { hoyPanama } from "@/lib/fecha-panama";
import { MOTIVOS_SALIDA, OPCION_MOTIVO } from "@/lib/asistencia/vigencia";
import { MODULO_MARCACION, ROLES_MODULO_MARCACION } from "@/lib/marcacion/rol";

// Cargar Playfair Display sin contaminar otros módulos —
// el <link> queda inerte si ya está en cache desde otra página.
const PLAYFAIR_HREF = "https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&display=swap";

// (Los módulos que se pueden ofrecer dependen del ROL del usuario que se está
// editando: se calculan abajo con `modulosOfrecibles`, no son una lista fija.)

function relativeTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (isNaN(t)) return "—";
  const diff = Math.max(0, Date.now() - t);
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `hace ${hr} h`;
  const d = Math.floor(hr / 24);
  if (d < 7) return `hace ${d} d`;
  return new Date(iso).toLocaleDateString("es-PA", { day: "2-digit", month: "short" });
}

// Las dos pestañas. `?tab=` en la URL para que un marcador, un refresh y el
// back/forward caigan donde estaba el usuario.
// «Novedades» (9-sep-2026) es la lista de avisos de «qué cambió» y quién ya
// los leyó. Va acá y no en un módulo nuevo: ésta ya es la pantalla admin-only
// donde se mira quién es quién.
//
// 🔴 «Data Health» ERA la 2ª pestaña y se retiró el 11-sep-2026. Daniel,
// textual: «data health quiero que el sistema o tú mida todo pero no verlo…
// no lo uso y no lo quiero usar». Lo que se fue es la PANTALLA: el cron
// `integrity-check` sigue corriendo a las 12:00 UTC, `data_integrity_checks`
// sigue llenándose y los críticos siguen avisando por 🔧 SISTEMA. Un
// `?tab=data-health` guardado cae en Usuarios (no en blanco), y
// `/admin/data-health` redirige al Inicio en next.config.js.
// «Quién usa qué» (25-sep-2026) es la tercera, también SOLO de admin: quién
// abrió cada módulo en los últimos 30 días. Daniel, textual: «quién entra a
// cada módulo lo debes saber tú». Va acá por lo mismo que Novedades — ésta ya
// es la pantalla admin-only de quién es quién.
const TABS = ["usuarios", "novedades", "visitas"] as const;

// Misma clase que las pestañas de Ventas y Multifashion. No se inventa un
// patrón nuevo: subrayado teal, sin píldora, 44px de alto al tacto.
const TAB_TRIGGER_CLASS =
  "min-h-[44px] gap-1.5 rounded-none border-b-2 border-transparent bg-transparent px-2.5 py-2 text-gray-500 sm:px-4 data-[state=active]:border-gray-900 data-[state=active]:bg-transparent data-[state=active]:text-gray-950 data-[state=active]:shadow-none";

// `useUrlState` usa `useSearchParams` → necesita su propio límite de Suspense.
// Mismo envoltorio que /admin (CXC) y /asistencia.
export default function UsuariosPage() {
  return (
    <Suspense>
      <UsuariosPageInner />
    </Suspense>
  );
}

function UsuariosPageInner() {
  // 🔴 EL GUARD NO SE TOCA, Y ESO ES LO QUE HACE QUE NADIE GANE ACCESO.
  // `moduleKey: "admin"` no es una key de módulo del catálogo: `hasModuleAccess`
  // solo lo satisface con `role === "admin"` (el fallback a `fg_modules` nunca
  // puede contener "admin" — `/api/admin/users` valida los overrides contra
  // ALL_MODULE_KEYS). Cambiarlo a "usuarios" abriría la pantalla a quien tenga
  // esa key asignada a mano: MEDIDO el 13-ago-2026 en producción, `Angela`
  // (secretaria) la tiene en `modulos_override` — o sea que ese cambio le
  // regalaría la pantalla entera de un saque. Se queda como estaba.
  const { authChecked, role } = useAuth({ moduleKey: "admin", allowedRoles: ["admin"] });
  const [tabRaw, setTab] = useUrlState("tab", "usuarios");
  // Celular: el título es el selector de sección («Usuarios ▾»).
  const barra = useBarraCelular(SECCION_EN_EL_TITULO_2026_11);
  // «Novedades» es SOLO de admin. El guard de arriba ya cierra la pantalla
  // entera, pero la pestaña se condiciona igual: así el permiso se lee en el
  // componente y un test lo puede exigir, en vez de depender de que nadie
  // afloje el `moduleKey`.
  const esAdmin = role === "admin";
  // Un `?tab=` desconocido —o uno que este rol no puede ver— cae en la pestaña
  // por defecto, NUNCA en blanco: Radix no dibuja nada si el `value` no tiene
  // trigger (misma convención que /ventas, /admin y el Depurador).
  const SOLO_ADMIN: readonly string[] = ["novedades", "visitas"];
  const tab = TABS.some((t) => t === tabRaw) && (!SOLO_ADMIN.includes(tabRaw) || esAdmin)
    ? tabRaw
    : "usuarios";
  const [toast, setToast] = useState<string | null>(null);

  // Sessions
  interface Session { id: string; user_name: string; user_role: string; ip_address: string | null; last_seen: string; created_at: string; revoked: boolean; }
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [revokingSession, setRevokingSession] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<{ id: string; userName: string } | null>(null);

  // Usuarios del sistema (fg_users)
  interface FgUser { id: string; name: string; role: string; active: boolean; associated_company: string | null; modulos_override: string[] | null; empleado_codigo?: string | null; }
  // 🔴 «Colaborador» (9-oct-2026): la ficha de Asistencia por la que este
  // usuario marca. Sirve para cualquier rol (un bodega que también marca).
  const [colaboradores, setColaboradores] = useState<{ codigo: string; nombre: string | null }[]>([]);
  // 🔴 UNA SOLA PUERTA (9-oct-2026, Daniel: «debe de ser en Usuarios»): el
  // interruptor «Marca asistencia» lleva el colaborador —uno que ya tiene
  // ficha, o los datos de una ficha nueva—. Ver `MarcaAsistencia.tsx`.
  const [uMarca, setUMarca] = useState<EstadoMarca>(MARCA_APAGADA);
  // Al «Desactivar» a quien tiene ficha activa se ofrece darla de baja ahí mismo.
  const [baja, setBaja] = useState({ dar: true, fecha: "", motivo: "" });
  const [fgUsers, setFgUsers] = useState<FgUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [showUserModal, setShowUserModal] = useState(false);
  const [editUserId, setEditUserId] = useState<string | null>(null);
  const [uName, setUName] = useState("");
  const [uPassword, setUPassword] = useState("");
  const [uRole, setURole] = useState("vendedor");
  const [uCompany, setUCompany] = useState("");
  // Override de módulos per-usuario: customPerms off = hereda del rol (null).
  const [customPerms, setCustomPerms] = useState(false);
  const [uModules, setUModules] = useState<string[]>([]);
  const [savingUser, setSavingUser] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<{ id: string; name: string; active: boolean } | null>(null);
  // «Desconectar Claude» (28-nov-2026): revoca los permisos del conector de Claude de un admin.
  const [desconectarTarget, setDesconectarTarget] = useState<{ id: string; name: string } | null>(null);
  const currentUserId = typeof window !== "undefined" ? sessionStorage.getItem("fg_user_id") : null;

  // Sesiones: colapsadas por defecto + filtro por día
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [sessionRange, setSessionRange] = useState<"today" | "7d" | "30d" | "all">("7d");

  // Modal: toggle ver/ocultar contraseña
  const [showModalPw, setShowModalPw] = useState(false);
  useEffect(() => {
    if (!showUserModal) return;
    setShowModalPw(false);
  }, [showUserModal]);

  // Clic fuera y Escape cierran el modal de usuario, salvo que ya se hayan
  // escrito datos sin guardar (nombre, contraseña, permisos): ahí solo se sale
  // con Cancelar o Guardar, para no perder el alta a medio llenar.
  const cerrarUserModal = useCallback(() => setShowUserModal(false), []);
  const userModal = useFormModalDismiss(showUserModal, cerrarUserModal, !savingUser);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };
  // 🔴 El error del formulario de usuario NO se va solo (Daniel, 9-oct-2026): a
  // los 3 s no se alcanzaba a leer el del código de colaborador repetido. Se
  // queda hasta que se cierra con la ✕, se corrige un campo o se sale del modal.
  const [errorForm, setErrorForm] = useState<string | null>(null);
  useEffect(() => { setErrorForm(null); }, [uName, uPassword, uRole, uCompany, customPerms, uModules, uMarca, showUserModal]);

  // `fondo` = al volver a la ventana: sin «Cargando…» ni aviso si falla.
  const loadSessions = useCallback(async (fondo = false) => {
    if (!fondo) setLoadingSessions(true);
    try {
      const res = await fetch("/api/admin/sessions", { cache: "no-store" });
      if (res.ok) setSessions(await res.json());
    } catch { if (!fondo) showToast("Error al cargar sesiones"); }
    if (!fondo) setLoadingSessions(false);
  }, []);

  const loadFgUsers = useCallback(async (fondo = false) => {
    if (!fondo) setLoadingUsers(true);
    try {
      const res = await fetch("/api/admin/users");
      if (res.status === 401) { sessionStorage.clear(); window.location.href = "/"; return; }
      if (res.ok) setFgUsers(await res.json());
      const rc = await fetch("/api/admin/users/colaboradores");
      if (rc.ok) setColaboradores(await rc.json());
    } catch { if (!fondo) showToast("Error al cargar usuarios"); }
    if (!fondo) setLoadingUsers(false);
  }, []);

  useEffect(() => { if (authChecked) { loadFgUsers(); loadSessions(); } }, [authChecked, loadFgUsers, loadSessions]);
  // 🔴 Al volver a la ventana relee usuarios y sesiones; con el formulario abierto, no.
  useReleerAlVolver(() => { void loadFgUsers(true); void loadSessions(true); }, authChecked && !showUserModal);

  // Última actividad por usuario (max last_seen entre todas sus sesiones).
  const lastSeenByUser = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of sessions) {
      const prev = map[s.user_name];
      if (!prev || new Date(s.last_seen).getTime() > new Date(prev).getTime()) {
        map[s.user_name] = s.last_seen;
      }
    }
    return map;
  }, [sessions]);

  if (!authChecked) return null;

  function openNewUser() {
    setEditUserId(null); setUName(""); setUPassword(""); setURole("vendedor"); setUCompany("");
    setCustomPerms(false); setUModules([]); setUMarca(MARCA_APAGADA);
    setShowUserModal(true);
  }
  function openEditUser(u: FgUser) {
    setEditUserId(u.id); setUName(u.name); setUPassword(""); setURole(u.role); setUCompany(u.associated_company || "");
    setUMarca({ ...MARCA_APAGADA, prendido: !!u.empleado_codigo, colaborador: u.empleado_codigo || "" });
    const hasOverride = Array.isArray(u.modulos_override) && u.modulos_override.length > 0;
    setCustomPerms(hasOverride);
    setUModules(hasOverride ? [...u.modulos_override!] : []);
    setShowUserModal(true);
  }
  function toggleOverrideModule(key: string) {
    setUModules(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  }
  async function saveUser() {
    setErrorForm(null);
    if (!uName.trim()) { setErrorForm("Nombre requerido"); return; }
    if (!editUserId && !uPassword.trim()) { setErrorForm("Contraseña requerida para nuevo usuario"); return; }
    if (customPerms && uModules.length === 0) {
      setErrorForm("Selecciona al menos un módulo o desactiva los permisos personalizados.");
      return;
    }
    // «Marca asistencia»: con ficha nueva, lo que falta se dice junto al guardar.
    const faltan = faltaEnMarca(uMarca);
    if (faltan.length > 0) { setErrorForm(`Falta ${faltan.join(", ")}.`); return; }
    // Marcar necesita el permiso de Marcación además del vínculo: si su rol no
    // lo trae, se suma a sus módulos; apagado, se quita.
    const base = customPerms ? uModules.filter((k) => moduloOfrecible(uRole, k)) : null;
    const porRol = (ROLES_MODULO_MARCACION as readonly string[]).includes(uRole);
    const modulos = uMarca.prendido && !porRol
      ? Array.from(new Set([...(base ?? getDefaultModulesForRole(uRole)), MODULO_MARCACION]))
      : base && !uMarca.prendido ? base.filter((k) => k !== MODULO_MARCACION) : base;
    const fichaNueva = uMarca.prendido && !uMarca.colaborador;
    setSavingUser(true);
    try {
      const body: Record<string, unknown> = {
        id: editUserId,
        name: uName.trim(),
        role: uRole,
        associated_company: uCompany || null,
        // Se manda solo lo que ese ROL puede abrir: si alguien cambia el rol
        // con casillas ya marcadas, las que el nuevo rol no alcanza se caen
        // acá en vez de guardarse para rebotar después (el servidor también
        // las rechaza).
        modulos_override: modulos,
        // Apagado = sin vincular. Prendido: su ficha, o los datos de una nueva.
        ...(fichaNueva
          ? { colaborador: cuerpoDeColaborador(uMarca) }
          : { empleado_codigo: uMarca.prendido ? uMarca.colaborador : null }),
      };
      if (uPassword.trim()) body.password = uPassword.trim();
      const method = editUserId ? "PUT" : "POST";
      const res = await fetch("/api/admin/users", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (res.ok) { showToast(editUserId ? "Usuario actualizado" : "Usuario creado"); setShowUserModal(false); loadFgUsers(); }
      else { const err = await res.json(); setErrorForm(err.error || "Error"); }
    } catch { setErrorForm("Sin conexión. Verifica tu internet e intenta de nuevo."); }
    setSavingUser(false);
  }
  // ¿Este usuario tiene una ficha ACTIVA? (la lista de colaboradores trae solo activas)
  const fichaActivaDe = (id: string | undefined) => {
    const codigo = fgUsers.find((u) => u.id === id)?.empleado_codigo;
    return codigo ? colaboradores.find((c) => c.codigo === codigo) ?? null : null;
  };
  function pedirDesactivar(u: { id: string; name: string; active: boolean }) {
    setBaja({ dar: true, fecha: hoyPanama(), motivo: "" });
    setDeactivateTarget({ id: u.id, name: u.name, active: u.active });
  }
  async function toggleUserActive(id: string, active: boolean, conBaja?: { fechaSalida: string; motivoSalida: string }) {
    try {
      const res = await fetch("/api/admin/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, active, ...(conBaja ? { baja: conBaja } : {}) }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok) showToast(active ? "Usuario activado" : d.fichaDeBaja ? `Usuario desactivado y colaborador dado de baja${d.aviso ? ` · ${d.aviso}` : ""}` : "Usuario desactivado");
      else showToast(d.error || "Error al actualizar");
    } catch { showToast("Sin conexión. Verifica tu internet e intenta de nuevo."); }
    loadFgUsers();
  }
  async function desconectarClaude(userId: string) {
    try {
      const res = await fetch("/api/admin/users/conector-claude", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setErrorForm(data.error || "No se pudo desconectar Claude."); return; }
      showToast(data.revocados ? "Claude desconectado" : "Claude no tenía permisos activos");
    } catch { setErrorForm("No se pudo desconectar Claude. Revisa la conexión."); }
  }

  async function revokeSession(sessionId: string) {
    setRevokingSession(sessionId);
    try {
      const res = await fetch("/api/admin/sessions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId }) });
      if (res.ok) { showToast("Sesión revocada"); loadSessions(); }
      else showToast("Error al revocar");
    } catch { showToast("Sin conexión. Verifica tu internet e intenta de nuevo."); }
    setRevokingSession(null);
  }
  async function revokeAllSessions(userName: string) {
    setRevokingSession(userName);
    try {
      const res = await fetch("/api/admin/sessions", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userName }) });
      if (res.ok) { showToast(`Todas las sesiones de ${userName} revocadas`); loadSessions(); }
      else showToast("Error al revocar");
    } catch { showToast("Sin conexión. Verifica tu internet e intenta de nuevo."); }
    setRevokingSession(null);
  }

  // UN solo botón de alta: en su fila (hoy) o en la de las pestañas
  // (`USUARIOS_APPLE_2026_10`, computadora).
  const botonNuevoUsuario = (
    <button onClick={openNewUser} className="text-sm bg-black text-white px-4 min-h-[44px] rounded-md hover:bg-gray-800 transition flex items-center gap-1.5 active:scale-[0.97]">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
      Nuevo usuario
    </button>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Playfair Display para el título de página (carga lazy, no afecta otros módulos) */}
      <link rel="stylesheet" href={PLAYFAIR_HREF} />

      {/* 🩸 Decía `module="Sistema"` (17-sep-2026): un grupo que dejó de existir
          con el rediseño del home, y el clic caía en `/admin`, que `next.config`
          redirige a **Cuentas por Cobrar**. O sea, el único módulo de
          Administración te sacaba del módulo al tocar su propio nombre.
          Ahora el breadcrumb es `Inicio › Administración › Usuarios`, y el
          grupo sale de `grupoDeModulo("usuarios")` — nunca escrito a mano. */}
      <AppHeader module="Usuarios" grupo={grupoDeModulo("usuarios")} tituloEnLaPantalla={barra && esAdmin} />
      {barra && esAdmin && (
        <ProveedorBarraCelular activo activa={tab}>
          <BarraDeControles
            titulo="Usuarios"
            pestanas={[
              { value: "usuarios", label: "Usuarios" },
              { value: "novedades", label: "Novedades" },
              { value: "visitas", label: "Actividad" },
            ]}
            activa={tab}
            onPestana={setTab}
          />
          {/* n.º 100: «＋ Nuevo usuario» sube a la línea del título; la lista sube. */}
          {USUARIOS_NUEVO_EN_EL_TITULO_2026_11 && (
            <EnLaBarra
              pestana="usuarios"
              iconos={
                <button
                  type="button"
                  onClick={openNewUser}
                  data-nuevo-usuario-titulo
                  className="shrink-0 whitespace-nowrap text-sm bg-black text-white px-3 min-h-[44px] rounded-md active:scale-[0.97]"
                >
                  ＋ Nuevo usuario
                </button>
              }
            />
          )}
        </ProveedorBarraCelular>
      )}

      <div className={`max-w-5xl mx-auto px-6 ${barra && esAdmin ? "pb-8 pt-2" : "py-8"}`}>
        {/* Sin título grande: la barra sticky (celular), el breadcrumb
            (escritorio) y ahora también la pestaña dicen "Usuarios" — un h1
            visible encima de una pestaña con la misma palabra es el nombre 3×,
            la poda que este repo ya hizo en el resto de las pantallas. Queda
            `sr-only` para no dejar el documento sin encabezado, y es el ÚNICO
            h1 de la página. */}
        <h1 className="sr-only">Usuarios</h1>

        <Tabs value={tab} onValueChange={setTab} className={USUARIOS_APPLE_2026_10 ? "relative" : undefined}>
          {/* 🩸 14-nov-2026 (`USUARIOS_SIN_PESTANAS_DOBLES_2026_11`): con la barra
              del celular las pestañas debían esconderse —el título «Usuarios ▾»
              ya cambia de sección—, pero `hidden` iba ANTES de `flex` y la
              mezcla de clases se quedaba con `flex`: salían dos veces. */}
          <TabsList className={`${barra && esAdmin && !SIN_DOBLES ? "hidden " : ""}-mx-6 mb-6 flex h-auto w-auto justify-start gap-0 overflow-x-auto rounded-none border-b border-gray-200 bg-transparent px-6 p-0 md:mx-0 md:px-0${barra && esAdmin && SIN_DOBLES ? " !hidden" : ""}`}>
            <TabsTrigger value="usuarios" className={TAB_TRIGGER_CLASS}>
              <UsersIcon className="hidden h-3.5 w-3.5 sm:block" /> Usuarios
            </TabsTrigger>
            {/* La lista de avisos de «qué cambió» — también SOLO de admin. */}
            {esAdmin && (
              <TabsTrigger value="novedades" className={TAB_TRIGGER_CLASS}>
                <Megaphone className="hidden h-3.5 w-3.5 sm:block" /> Novedades
              </TabsTrigger>
            )}
            {/* Quién abre cada módulo — también SOLO de admin. */}
            {esAdmin && (
              <TabsTrigger value="visitas" className={TAB_TRIGGER_CLASS}>
                <Activity className="hidden h-3.5 w-3.5 sm:block" /> Actividad
              </TabsTrigger>
            )}
          </TabsList>
          {/* 🔴 Estilo Apple: en la computadora «＋ Nuevo usuario» va en la fila
              de las pestañas, no en una fila sola. */}
          {USUARIOS_APPLE_2026_10 && tab === "usuarios" && (
            <div className="absolute right-0 top-0 hidden sm:block">{botonNuevoUsuario}</div>
          )}

          <TabsContent value="usuarios" className="mt-0">
        {/* La fila del botón quedó con un solo hijo visible → `justify-end`:
            con `between` el botón se iría al borde izquierdo. */}
        <div className={USUARIOS_NUEVO_EN_EL_TITULO_2026_11 && barra && esAdmin ? "hidden" : USUARIOS_APPLE_2026_10 ? "mb-4 flex justify-end sm:hidden" : "mb-8 flex items-end justify-end gap-4 flex-wrap"}>
          {botonNuevoUsuario}
        </div>

        {/* «Pausar Switch» (26-nov-2026): solo admin. */}
        {esAdmin && <PausarSwitch />}

        {/* ══ Usuarios del sistema ══ */}
        <section className="mb-10">
          {loadingUsers ? (
            <SkeletonTable rows={3} cols={4} />
          ) : fgUsers.length === 0 ? (
            <EmptyState title="No hay usuarios" />
          ) : (
            USUARIOS_APPLE_2026_10 ? (
              <ListaPorRol
                usuarios={fgUsers}
                ultimaSesion={(n) => lastSeenByUser[n]}
                onEditar={openEditUser}
                onDesactivar={pedirDesactivar}
              />
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {fgUsers.map(u => {
                const lastSeen = lastSeenByUser[u.name];
                const hasOverride = Array.isArray(u.modulos_override) && u.modulos_override.length > 0;
                return (
                  <article
                    key={u.id}
                    className="group relative bg-white border border-gray-200 rounded-lg p-4 transition-shadow hover:shadow-sm hover:border-gray-300"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar name={u.name} role={u.role} size="lg" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-gray-900 leading-tight truncate">{u.name}</div>
                        <div className="text-xs text-gray-500 mt-0.5">{etiquetaDeRol(u.role)}</div>
                        {u.associated_company && (
                          <div className="text-xs text-gray-400 mt-1 truncate" title={u.associated_company}>
                            {USUARIOS_EMPRESA_POR_NOMBRE_2026_11 ? mapEmpresaName(u.associated_company) : u.associated_company}
                          </div>
                        )}
                        {hasOverride && (
                          <div className="text-xs text-gray-500 mt-1">Permisos personalizados</div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs text-gray-600">
                          <span className={`w-1.5 h-1.5 rounded-full ${u.active ? "bg-emerald-500" : "bg-gray-300"}`} />
                          {u.active ? "Activo" : "Inactivo"}
                        </div>
                        <div className="text-xs text-gray-400 mt-0.5" title={lastSeen ? new Date(lastSeen).toLocaleString("es-PA") : undefined}>
                          {lastSeen ? `Última sesión ${relativeTime(lastSeen)}` : "Sin sesiones"}
                        </div>
                      </div>
                      {/* Editar y Desactivar: 44x44 con 8px de separación. Antes
                          eran 26x26 pegados a 4px y uno es DESTRUCTIVO — el peor
                          combo del sistema en iPhone (auditoría 390x844). */}
                      <div className="flex items-center gap-2 sm:opacity-60 sm:group-hover:opacity-100 transition-opacity shrink-0">
                        <button
                          onClick={() => openEditUser(u)}
                          title="Editar"
                          aria-label={`Editar ${u.name}`}
                          className="text-gray-400 hover:text-gray-700 h-11 w-11 inline-flex items-center justify-center rounded transition-colors"
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>
                        </button>
                        <button
                          onClick={() => pedirDesactivar(u)}
                          title={u.active ? "Desactivar" : "Reactivar"}
                          aria-label={`${u.active ? "Desactivar" : "Reactivar"} ${u.name}`}
                          className="text-gray-400 hover:text-red-600 h-11 w-11 inline-flex items-center justify-center rounded transition-colors"
                        >
                          {u.active ? (
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="4.93" y1="4.93" x2="19.07" y2="19.07" /></svg>
                          ) : (
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                          )}
                        </button>
                      </div>
                    </div>

                  </article>
                );
              })}
            </div>
            )
          )}
        </section>

        {/* User modal */}
        {showUserModal && (
          <div
            {...userModal.backdrop}
            className="fixed inset-0 bg-gray-900/40 backdrop-blur-[2px] flex items-center justify-center z-50 px-4"
          >
            <div
              ref={userModal.panelRef}
              className="bg-white rounded-xl shadow-xl border border-gray-200 max-w-md w-full max-h-[90vh] overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="usuario-modal-title"
            >
              {/* La ✕ es OBLIGATORIA: en iPhone no hay tecla Escape y el
                  backdrop era la única salida del modal. 44x44. */}
              <div className={USUARIO_GUARDAR_ARRIBA_2026_11
                ? "px-6 pt-6 pb-2 flex items-start justify-between gap-3 max-md:sticky max-md:top-0 max-md:z-10 max-md:bg-white max-md:pt-4 max-md:pb-3"
                : "px-6 pt-6 pb-2 flex items-start justify-between gap-3"}>
                <h2
                  id="usuario-modal-title"
                  className="text-gray-900 leading-tight"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif", fontWeight: 700, fontSize: "20px" }}
                >
                  {editUserId ? "Editar usuario" : "Nuevo usuario"}
                </h2>
                {/* ios2-02: en el celular «Guardar» va aquí, junto a la ✕, para que el teclado nunca lo tape. */}
                {USUARIO_GUARDAR_ARRIBA_2026_11 && (
                  <button
                    type="button"
                    onClick={saveUser}
                    disabled={savingUser}
                    className="md:hidden ml-auto -mt-1 inline-flex min-h-[44px] items-center justify-center px-5 bg-black text-white text-sm font-medium rounded-md active:scale-[0.97] transition disabled:opacity-50"
                  >
                    {savingUser ? "Guardando..." : "Guardar"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={cerrarUserModal}
                  disabled={savingUser}
                  aria-label="Cerrar"
                  title="Cerrar"
                  className="-mr-3 -mt-2 h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition-colors"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                </button>
              </div>

              <div className="px-6 py-5 space-y-4">
                <div>
                  <label className="text-xs font-medium text-gray-700 uppercase tracking-[0.08em] block mb-1.5">Nombre</label>
                  <input
                    value={uName}
                    onChange={e => setUName(e.target.value)}
                    placeholder="Nombre del usuario"
                    autoFocus
                    /* text-base en móvil: con letra < 16px Safari hace zoom al
                       enfocar y el modal se sale de pantalla. Desde sm vuelve
                       al text-sm de siempre (desktop igual que antes). */
                    className="w-full bg-white border border-gray-200 rounded-md px-3 py-3 text-base sm:text-sm placeholder:text-gray-400 focus:outline-none focus:border-gray-900 transition"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-700 uppercase tracking-[0.08em] block mb-1.5">
                    {editUserId ? "Nueva contraseña" : "Contraseña"}
                  </label>
                  <div className="relative">
                    <input
                      type={showModalPw ? "text" : "password"}
                      value={uPassword}
                      onChange={e => setUPassword(e.target.value)}
                      placeholder={editUserId ? "Dejar vacío para no cambiar" : "La que quieras"}
                      /* text-base en móvil (anti-zoom de Safari) y pr-12 para
                         dejarle 44px al botón del ojo, que antes cabía en 40. */
                      className="w-full bg-white border border-gray-200 rounded-md px-3 py-3 pr-12 text-base sm:text-sm tabular-nums placeholder:text-gray-400 placeholder:font-sans focus:outline-none focus:border-gray-900 transition"
                    />
                    {/* iPhone: el ojo medía 28×28 (p-1.5 + ícono de 16) y es de
                        SOLO ícono → IconButton, que garantiza 44×44 y exige
                        aria-label. Va pegado al borde derecho (right-0) porque
                        ahora ocupa los 44px que le reserva el pr-12 del input.
                        El title dinámico se conserva: es el copy de siempre. */}
                    <IconButton
                      label={showModalPw ? "Ocultar contraseña" : "Ver contraseña"}
                      title={showModalPw ? "Ocultar" : "Ver"}
                      onClick={() => setShowModalPw(s => !s)}
                      className="absolute right-0 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                    >
                      {showModalPw ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                      )}
                    </IconButton>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-gray-700 uppercase tracking-[0.08em] block mb-1.5">Rol</label>
                  {/* <select> NATIVO: con letra < 16px Safari también hace zoom
                      al desplegarlo. text-base en móvil, text-sm desde sm. */}
                  <select
                    value={uRole}
                    onChange={e => {
                      setURole(e.target.value);
                      // Quien solo marca, marca: el interruptor viene prendido.
                      if (e.target.value === "marcacion") setUMarca(m => ({ ...m, prendido: true }));
                    }}
                    className="w-full bg-white border border-gray-200 rounded-md px-3 py-3 text-base sm:text-sm focus:outline-none focus:border-gray-900 transition"
                  >
                    {/* 🔴 Las opciones salen de SYSTEM_ROLES: si falta un rol, el
                        <select> nativo muestra la primera opción y editar a un
                        gerente lo enseñaba como «Administrador». */}
                    {SYSTEM_ROLES.map(r => (
                      <option key={r.key} value={r.key}>{DESCRIPCION_DEL_ROL[r.key] ?? r.label}</option>
                    ))}
                  </select>
                  {editUserId === currentUserId && uRole !== "admin" && (
                    /* 🔴 EXCEPCIÓN a <Aviso> (Daniel, 2-oct-2026: «lo empeoraste»). Es
                       la nota de UN campo, pegada a su desplegable: el aviso en
                       línea (ícono, text-sm, dos renglones) pesaba más que el
                       campo. Se queda la línea chica de siempre. */
                    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 mt-2">
                      Cambiar tu propio rol te quitará acceso de administrador.
                    </p>
                  )}
                </div>

                {/* 🔴 «Marca asistencia» (9-oct-2026): una sola puerta. Prendido,
                    se selecciona su colaborador o se llenan los datos de uno nuevo. */}
                <MarcaAsistencia
                  valor={uMarca}
                  onCambio={setUMarca}
                  nombreDelUsuario={uName.trim()}
                  fichasLibres={colaboradores.filter(c => c.codigo === uMarca.colaborador || !fgUsers.some(u => u.id !== editUserId && u.empleado_codigo === c.codigo))}
                />

                <div>
                  {/* El ⓘ va FUERA de la <label>: un <button> adentro haría que
                      tocarlo también active el campo. */}
                  <div className="flex items-center gap-1 mb-1.5">
                    <label htmlFor="usuario-empresa" className="text-xs font-medium text-gray-700 uppercase tracking-[0.08em]">
                      Empresa <span className="font-normal text-gray-400 normal-case">(opcional)</span>
                    </label>
                    <Ayuda titulo="Información" className="-my-2 shrink-0">
                      <p>Solo cambia algo para los vendedores: los deja ver en Cuentas por cobrar únicamente los clientes de esa empresa. En blanco, ven las de todas.</p>
                    </Ayuda>
                  </div>
                  {USUARIOS_EMPRESA_POR_NOMBRE_2026_11 ? (
                    // n.º 102: se selecciona por el NOMBRE; se guarda la misma clave de siempre.
                    <select
                      id="usuario-empresa"
                      value={uCompany}
                      onChange={e => setUCompany(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-md px-3 py-3 text-base sm:text-sm focus:outline-none focus:border-gray-900 transition"
                    >
                      {opcionesDeEmpresa(uCompany).map(([valor, rotulo]) => (
                        <option key={valor} value={valor}>{rotulo}</option>
                      ))}
                    </select>
                  ) : (
                  <input
                    id="usuario-empresa"
                    value={uCompany}
                    onChange={e => setUCompany(e.target.value)}
                    placeholder="Clave de la empresa"
                    /* text-base en móvil — anti-zoom de Safari, igual que los
                       demás campos del modal. */
                    className="w-full bg-white border border-gray-200 rounded-md px-3 py-3 text-base sm:text-sm placeholder:text-gray-400 focus:outline-none focus:border-gray-900 transition"
                  />
                  )}
                </div>

                {/* Override de módulos per-usuario */}
                <div className="pt-1">
                  {/* El cuadradito nativo mide 16×16 y no se puede agrandar sin
                      que se vea mal. El área táctil de 44 la pone la <label>
                      que lo envuelve: toda la fila (incluido el texto) activa
                      el checkbox porque el input está adentro. */}
                  {/* El ⓘ queda FUERA de la <label> (un <button> adentro se
                      comería el clic y marcaría la casilla). La <label> sigue
                      envolviendo al input, que es lo que da los 44 px. */}
                  <div className="flex items-center gap-1">
                    <label className="flex flex-1 min-h-[44px] items-center justify-between gap-3 cursor-pointer">
                      <span className="text-xs font-medium text-gray-700 uppercase tracking-[0.08em]">Permisos personalizados</span>
                      <input
                        type="checkbox"
                        checked={customPerms}
                        onChange={e => {
                          const on = e.target.checked;
                          setCustomPerms(on);
                          // Al activar, precargar los módulos que el usuario YA tiene por su rol.
                          // El override REEMPLAZA al rol (no suma), así que sin precargar se
                          // perderían los demás módulos al guardar.
                          if (on && uModules.length === 0) setUModules(getDefaultModulesForRole(uRole));
                        }}
                        className="accent-gray-900 w-4 h-4"
                      />
                    </label>
                    <Ayuda titulo="Permisos personalizados" className="-my-2 shrink-0">
                      <p>Apagados, el usuario ve los módulos que le da su rol.</p>
                      <p className="mt-1.5">Encendidos, ve <span className="font-medium text-gray-900">solo</span> los que marques aquí: la lista reemplaza a la del rol, no se suma.</p>
                    </Ayuda>
                  </div>
                  {customPerms && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-3">
                      {modulosOfrecibles(uRole).map(mod => {
                        const checked = uModules.includes(mod.key);
                        return (
                          /* Misma receta: la fila-<label> da los 44px de alto
                             (px-3 py-2 daba 36) y el cuadradito nativo se
                             queda en 16 — es la casilla, no el target. */
                          <label
                            key={mod.key}
                            className={`flex min-h-[44px] items-center gap-2.5 px-3 py-2 rounded-md border transition cursor-pointer ${checked ? "bg-gray-50 border-gray-900" : "border-gray-200 hover:bg-gray-50"}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleOverrideModule(mod.key)}
                              className="accent-gray-900 w-4 h-4"
                            />
                            <span className="text-sm text-gray-800">{mod.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Mapeo vendedor Switch — solo en edición (necesita user id). */}
                {editUserId && <VendedorSwitchSection userId={editUserId} showToast={showToast} />}

                {/* Conector de Claude: solo existe para administradores. */}
                {editUserId && uRole === "admin" && (
                  <div data-testid="conector-claude" className="border-t border-gray-100 pt-4">
                    <span className="text-xs font-medium text-gray-700 uppercase tracking-[0.08em] block mb-1.5">Conector de Claude</span>
                    <button
                      type="button"
                      onClick={() => { setShowUserModal(false); setDesconectarTarget({ id: editUserId, name: uName }); }}
                      className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-gray-200 px-4 text-sm text-red-700 hover:bg-gray-100 active:scale-[0.97] transition"
                    >
                      Desconectar Claude
                    </button>
                  </div>
                )}
              </div>

              {/* iPhone: Cancelar medía 91×37 y Guardar 94×37 — los dos por
                  debajo de los 44 de alto. min-h + inline-flex centrado; el
                  padding horizontal y el copy no cambian. */}
              <div className={`px-6 py-4 border-t border-gray-100 justify-end gap-2 ${USUARIO_GUARDAR_ARRIBA_2026_11 ? "hidden md:flex" : "flex"}`}>
                <button
                  onClick={() => setShowUserModal(false)}
                  className="inline-flex min-h-[44px] items-center justify-center px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-md transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={saveUser}
                  disabled={savingUser}
                  className="inline-flex min-h-[44px] items-center justify-center px-5 py-2 bg-black text-white text-sm font-medium rounded-md hover:bg-gray-800 transition disabled:opacity-50"
                >
                  {savingUser ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Sesiones Activas — colapsable */}
        <section className="mb-10">
          {(() => {
            const active = sessions.filter(s => !s.revoked);
            const now = Date.now();
            const filtered = active.filter(s => {
              if (sessionRange === "all") return true;
              const t = new Date(s.last_seen).getTime();
              if (isNaN(t)) return false;
              const diffDays = (now - t) / 86_400_000;
              if (sessionRange === "today") return diffDays < 1;
              if (sessionRange === "7d") return diffDays < 7;
              if (sessionRange === "30d") return diffDays < 30;
              return true;
            });

            const countByUser: Record<string, number> = {};
            for (const s of active) countByUser[s.user_name] = (countByUser[s.user_name] || 0) + 1;

            return (
              <>
                <button
                  onClick={() => setSessionsOpen(o => !o)}
                  className="w-full flex min-h-[44px] items-center justify-between gap-3 py-2 text-left"
                  aria-expanded={sessionsOpen}
                >
                  <div className="flex items-center gap-3">
                    <h2 className="text-xs font-medium uppercase tracking-[0.12em] text-gray-500">Sesiones activas</h2>
                    <span className="text-xs text-gray-400">{active.length} {active.length === 1 ? "sesión" : "sesiones"}</span>
                  </div>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`text-gray-400 transition-transform ${sessionsOpen ? "rotate-180" : ""}`}>
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {sessionsOpen && (
                  <div className="mt-3 space-y-3">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex flex-wrap gap-1.5">
                        <Chip variant="neutral" active={sessionRange === "today"} onClick={() => setSessionRange("today")}>Hoy</Chip>
                        <Chip variant="neutral" active={sessionRange === "7d"} onClick={() => setSessionRange("7d")}>7 días</Chip>
                        <Chip variant="neutral" active={sessionRange === "30d"} onClick={() => setSessionRange("30d")}>30 días</Chip>
                        <Chip variant="neutral" active={sessionRange === "all"} onClick={() => setSessionRange("all")}>Todas</Chip>
                      </div>
                      <button onClick={() => loadSessions()} className="text-xs text-gray-400 hover:text-gray-700 transition">Actualizar</button>
                    </div>

                    {loadingSessions ? (
                      <SkeletonTable rows={3} cols={5} />
                    ) : filtered.length === 0 ? (
                      <p className="text-sm text-gray-500 py-4 text-center">No hay sesiones en este rango.</p>
                    ) : (
                      <div className="border border-gray-200 bg-white rounded-lg divide-y divide-gray-100">
                        {filtered.map(s => {
                          const userTotal = countByUser[s.user_name] || 0;
                          const showRevokeAll = userTotal >= 2;
                          return (
                            // 🔴 #31 (16-nov-2026): en el celular los botones bajan a una
                            // segunda línea; el nombre nunca se corta.
                            <div key={s.id} data-sesion={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                              <Avatar name={s.user_name} role={s.user_role} size="sm" />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-medium text-gray-900 break-words">{s.user_name}</span>
                                  <span className="text-xs text-gray-400">{etiquetaDeRol(s.user_role)}</span>
                                </div>
                                <div className="text-xs text-gray-500 mt-0.5 flex items-center gap-2 flex-wrap">
                                  <span title={new Date(s.last_seen).toLocaleString("es-PA")}>{relativeTime(s.last_seen)}</span>
                                  {s.ip_address && (
                                    <>
                                      <span className="text-gray-300">·</span>
                                      <span className="tabular-nums text-xs">{s.ip_address}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                              <div data-sesion-acciones className="flex w-full items-center justify-end gap-2 sm:w-auto sm:shrink-0">
                                {showRevokeAll && (
                                  <button
                                    onClick={() => revokeAllSessions(s.user_name)}
                                    disabled={revokingSession === s.user_name}
                                    title={`Cerrar todas las sesiones de ${s.user_name}`}
                                    className="text-xs text-gray-500 hover:text-red-600 px-2 py-1 transition disabled:opacity-50"
                                  >
                                    Cerrar todas ({userTotal})
                                  </button>
                                )}
                                <button
                                  onClick={() => setRevokeTarget({ id: s.id, userName: s.user_name })}
                                  disabled={revokingSession === s.id}
                                  className="text-xs text-red-600 hover:underline disabled:opacity-50 px-2 py-1"
                                >
                                  {revokingSession === s.id ? "Cerrando…" : "Cerrar sesión"}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </>
            );
          })()}
        </section>
          </TabsContent>

          {esAdmin && (
            <TabsContent value="novedades" className="mt-0">
              <NovedadesTab />
            </TabsContent>
          )}

          {esAdmin && (
            <TabsContent value="visitas" className="mt-0">
              <VisitasTab />
            </TabsContent>
          )}
        </Tabs>
      </div>

      <ConfirmModal
        open={!!deactivateTarget}
        onClose={() => setDeactivateTarget(null)}
        onConfirm={() => {
          if (!deactivateTarget) return;
          const conBaja = deactivateTarget.active && baja.dar && !!fichaActivaDe(deactivateTarget.id);
          // El motivo es obligatorio en una baja: se dice y la ventana sigue abierta.
          if (conBaja && (!baja.fecha || !baja.motivo)) { showToast("Selecciona la fecha y el motivo de salida."); return; }
          toggleUserActive(deactivateTarget.id, !deactivateTarget.active, conBaja ? { fechaSalida: baja.fecha, motivoSalida: baja.motivo } : undefined);
          setDeactivateTarget(null);
        }}
        title={deactivateTarget?.active ? "Desactivar usuario" : "Reactivar usuario"}
        message={deactivateTarget?.active
          ? (deactivateTarget?.id === currentUserId
            ? `¿Desactivar a ${deactivateTarget?.name}? No podrá iniciar sesión. ¡Cuidado! Perderás acceso de administrador.`
            : `¿Desactivar a ${deactivateTarget?.name}? No podrá iniciar sesión.`)
          : (deactivateTarget?.id === currentUserId
            ? `¿Reactivar a ${deactivateTarget?.name}? Podrá iniciar sesión de nuevo. ¡Cuidado! Perderás acceso de administrador.`
            : `¿Reactivar a ${deactivateTarget?.name}? Podrá iniciar sesión de nuevo.`)}
        confirmLabel={deactivateTarget?.active ? "Desactivar" : "Reactivar"}
        destructive={deactivateTarget?.active || false}
      >
        {/* 🔴 LA BAJA DESDE USUARIOS (9-oct-2026): si tiene ficha activa, se da
            de baja aquí mismo, marcado por omisión. Nada se elimina. */}
        {deactivateTarget?.active && fichaActivaDe(deactivateTarget.id) && (
          <div data-testid="desactivar-con-baja" className="-mt-2 space-y-3 text-left">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5">
              <input type="checkbox" className="h-4 w-4 accent-gray-900" checked={baja.dar}
                onChange={e => setBaja(b => ({ ...b, dar: e.target.checked }))} />
              <span className="text-sm text-gray-900">Baja del colaborador {fichaActivaDe(deactivateTarget.id)?.nombre ?? ""}</span>
            </label>
            {baja.dar && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <span className="text-xs font-medium text-gray-700 uppercase tracking-[0.08em] block mb-1.5">Fecha de salida</span>
                  <CampoFecha className="min-h-[44px] w-full rounded-md border border-gray-200 px-3 text-base sm:text-sm"
                    value={baja.fecha} onChange={e => setBaja(b => ({ ...b, fecha: e.target.value }))} />
                </div>
                <div>
                  <label htmlFor="baja-motivo" className="text-xs font-medium text-gray-700 uppercase tracking-[0.08em] block mb-1.5">Motivo de salida</label>
                  <select id="baja-motivo" value={baja.motivo} onChange={e => setBaja(b => ({ ...b, motivo: e.target.value }))}
                    className="min-h-[44px] w-full rounded-md border border-gray-200 bg-white px-3 text-base sm:text-sm">
                    <option value="">Seleccionar motivo</option>
                    {MOTIVOS_SALIDA.map(m => <option key={m} value={m}>{OPCION_MOTIVO[m]}</option>)}
                  </select>
                </div>
              </div>
            )}
          </div>
        )}
      </ConfirmModal>

      <ConfirmModal
        open={!!desconectarTarget}
        onClose={() => setDesconectarTarget(null)}
        onConfirm={() => { if (desconectarTarget) { desconectarClaude(desconectarTarget.id); setDesconectarTarget(null); } }}
        title="Desconectar Claude"
        message={`Se revocan todos los permisos del conector de Claude de ${desconectarTarget?.name ?? ""}. Para volver a usarlo habrá que conectarlo de nuevo desde Claude.`}
        confirmLabel="Desconectar"
        destructive
      />

      <ConfirmModal
        open={!!revokeTarget}
        onClose={() => setRevokeTarget(null)}
        onConfirm={() => { if (revokeTarget) { revokeSession(revokeTarget.id); setRevokeTarget(null); } }}
        title={`Cerrar la sesión de ${revokeTarget?.userName ?? ""}`}
        message="El usuario tendrá que iniciar sesión de nuevo. Si esta es tu sesión actual, te cerrará la sesión."
        confirmLabel="Cerrar sesión"
        destructive
      />

      <Toast message={toast} />
      {errorForm && (
        <EnLaPilaDeAvisos>
          <CajaAviso message={errorForm} type="error" onDismiss={() => setErrorForm(null)} className={CLASE_AVISO_EN_PILA} />
        </EnLaPilaDeAvisos>
      )}
    </div>
  );
}


// ─── Estilo Apple (`USUARIOS_APPLE_2026_10`) ─────────────────────────────────

interface UsuarioDeLista { id: string; name: string; role: string; active: boolean; associated_company: string | null; modulos_override: string[] | null; }

/** Agrupados por rol, en el orden de `SYSTEM_ROLES`; dentro, por nombre. */
function ListaPorRol({
  usuarios,
  ultimaSesion,
  onEditar,
  onDesactivar,
}: {
  usuarios: UsuarioDeLista[];
  ultimaSesion: (name: string) => string | undefined;
  onEditar: (u: UsuarioDeLista) => void;
  onDesactivar: (u: UsuarioDeLista) => void;
}) {
  const orden = (r: string) => {
    const i = SYSTEM_ROLE_KEYS.indexOf(r);
    return i === -1 ? SYSTEM_ROLE_KEYS.length : i;
  };
  const roles = [...new Set(usuarios.map((u) => u.role))].sort((a, b) => orden(a) - orden(b));
  return (
    <div className="space-y-5">
      {roles.map((rol) => {
        const delRol = usuarios
          .filter((u) => u.role === rol)
          .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }));
        return (
          <section key={rol} data-usuarios-rol={rol}>
            <h2 className="mb-1.5 px-1 text-xs font-medium uppercase tracking-wide text-gray-400">
              {etiquetaDeRol(rol)} <span className="tabular-nums">· {delRol.length}</span>
            </h2>
            <div className="divide-y divide-gray-100 overflow-hidden rounded-lg border border-gray-200 bg-white">
              {delRol.map((u) => {
                const visto = ultimaSesion(u.name);
                const personalizado = Array.isArray(u.modulos_override) && u.modulos_override.length > 0;
                const detalle = [
                  !u.active ? "Inactivo" : null,
                  u.associated_company && USUARIOS_EMPRESA_POR_NOMBRE_2026_11 ? mapEmpresaName(u.associated_company) : u.associated_company,
                  personalizado ? "Permisos personalizados" : null,
                  visto ? `Última sesión ${relativeTime(visto)}` : "Sin sesiones",
                ].filter(Boolean).join(" · ");
                return (
                  <div key={u.id} data-usuario-fila={u.id} className={`flex items-center gap-3 pr-1 ${u.active ? "" : "opacity-60"}`}>
                    <button
                      type="button"
                      onClick={() => onEditar(u)}
                      aria-label={`Editar ${u.name}`}
                      className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 px-4 py-2.5 text-left transition hover:bg-gray-50"
                    >
                      <Avatar name={u.name} role={u.role} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-gray-900">{capitalizarNombre(u.name)}</span>
                        <span className="block text-xs text-gray-500">{detalle}</span>
                      </span>
                      <span aria-hidden="true" className="shrink-0 text-sm text-gray-300">›</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDesactivar(u)}
                      title={u.active ? "Desactivar" : "Reactivar"}
                      aria-label={`${u.active ? "Desactivar" : "Reactivar"} ${u.name}`}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded text-gray-400 transition-colors hover:text-red-600"
                    >
                      {u.active ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="4.93" y1="4.93" x2="19.07" y2="19.07" /></svg>
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
