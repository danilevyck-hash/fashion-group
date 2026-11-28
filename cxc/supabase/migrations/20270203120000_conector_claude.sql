-- Conector de Claude (fase 1, solo lectura) — 28-nov-2026.
--
-- Dos tablas nuevas, aditivas. No toca ninguna tabla existente.
--
--   conector_claude_clientes  las «apps» que se registran solas (claude.ai,
--                             Claude Code). Solo guardan nombre y a qué
--                             direcciones de regreso se puede volver.
--   conector_claude_tokens    los permisos que Daniel autorizó: el código de un
--                             solo uso, el pase de 1 hora y el de renovación.
--                             🔴 Se guarda SOLO la huella (HMAC-SHA256) del
--                             token, nunca el token: con la base en la mano no
--                             se puede entrar.
--
-- Revocar todo (si hiciera falta):
--   update conector_claude_tokens set revocado_en = now() where revocado_en is null;

create table if not exists public.conector_claude_clientes (
  id            text primary key,              -- el client_id que se le entrega a Claude
  nombre        text not null default '',
  redirect_uris text[] not null,
  ip            text,                          -- desde dónde se registró (tope por IP)
  creado_en     timestamptz not null default now()
);

create table if not exists public.conector_claude_tokens (
  id             uuid primary key default gen_random_uuid(),
  tipo           text not null check (tipo in ('codigo', 'acceso', 'renovacion')),
  huella         text not null unique,          -- HMAC-SHA256 del token
  familia        uuid not null,                 -- una autorización = una familia; se revoca entera
  cliente_id     text not null references public.conector_claude_clientes(id) on delete cascade,
  user_id        uuid not null references public.fg_users(id) on delete cascade,
  alcance        text not null default 'leer',
  recurso        text not null,                 -- la dirección del conector para la que vale
  code_challenge text,                          -- solo el código (PKCE S256)
  redirect_uri   text,                          -- solo el código
  expira_en      timestamptz not null,
  usado_en       timestamptz,                   -- código y renovación: un solo uso
  revocado_en    timestamptz,
  creado_en      timestamptz not null default now()
);

create index if not exists conector_claude_tokens_familia_idx on public.conector_claude_tokens (familia);
create index if not exists conector_claude_clientes_creado_idx on public.conector_claude_clientes (creado_en desc);

alter table public.conector_claude_clientes enable row level security;
alter table public.conector_claude_tokens   enable row level security;

create policy conector_claude_clientes_service on public.conector_claude_clientes
  for all to service_role using (true) with check (true);
create policy conector_claude_tokens_service on public.conector_claude_tokens
  for all to service_role using (true) with check (true);

revoke all on public.conector_claude_clientes from anon, authenticated;
revoke all on public.conector_claude_tokens   from anon, authenticated;
