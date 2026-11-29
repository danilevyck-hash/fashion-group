-- Conector de Claude, tanda 1 de gestiones (28-nov-2026).
--
-- Las gestiones van en dos pasos: «preparar» deja aquí un pase de UN solo uso
-- (10 minutos) y «confirmar» lo gasta. Va en la MISMA tabla de los permisos
-- (`conector_claude_tokens`), con un tipo nuevo: así «Desconectar Claude» y
-- revocar la familia lo apagan junto con todo lo demás.
--
-- Aditiva: no toca ni una fila. Solo:
--   · deja entrar el tipo 'confirmacion' en el CHECK,
--   · tres columnas nuevas, vacías para los tipos de siempre:
--       gestion            qué se va a hacer (ej. 'mover_pedido')
--       parametros         con qué datos, tal cual se prepararon
--       parametros_huella  HMAC de gestión + datos + cómo estaba el registro;
--                          si algo cambió entre preparar y confirmar, no se ejecuta.
--   · y obliga a que una confirmación traiga las tres.
--
-- RLS y permisos: los de la tabla (solo service_role), no cambian.

alter table public.conector_claude_tokens
  drop constraint if exists conector_claude_tokens_tipo_check;
alter table public.conector_claude_tokens
  add constraint conector_claude_tokens_tipo_check
  check (tipo in ('codigo', 'acceso', 'renovacion', 'confirmacion'));

alter table public.conector_claude_tokens
  add column if not exists gestion text,
  add column if not exists parametros jsonb,
  add column if not exists parametros_huella text;

alter table public.conector_claude_tokens
  drop constraint if exists conector_claude_tokens_confirmacion_completa;
alter table public.conector_claude_tokens
  add constraint conector_claude_tokens_confirmacion_completa
  check (tipo <> 'confirmacion' or (gestion is not null and parametros is not null and parametros_huella is not null));
