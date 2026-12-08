-- Explotaciones: la cabecera de cada cuaderno que se envía a la Junta (IUWS).
-- Una explotación agrupa fincas. Integración (pruebas del FEGA) y producción no
-- comparten DGC ni códigos, así que cada explotación dice de qué entorno es.
-- Las fincas existentes quedan sin explotación hasta que el dueño la cree.

create table public.explotaciones (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete restrict,
  nombre text not null check (length(nombre) between 1 and 200),
  entorno text not null default 'produccion' check (entorno in ('integracion', 'produccion')),
  ca_explotacion text not null check (ca_explotacion ~ '^[0-9]{2}$'),
  id_titular text not null check (id_titular ~ '^([A-HJP-SUV][0-9]{7}[0-9A-J]|[0-9]{8}[A-HJ-NP-TV-Z]|[XYZ][0-9]{7}[A-Z])$'),
  codigo_rea text not null check (codigo_rea ~ '^ES[0-9]{12}$'),
  codigo_siex text null check (codigo_siex is null or length(codigo_siex) = 14),
  -- CIF de la entidad que gestiona el cuaderno (modo CUE comercial). Lo pone el servidor.
  unidad_gestora text null,
  -- IdCuaderno que devuelve la Junta tras el primer envío aceptado.
  id_cuaderno bigint null,
  autorizacion_estado text not null default 'pendiente'
    check (autorizacion_estado in ('pendiente', 'autorizada', 'denegada')),
  rea_sincronizado_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (codigo_rea, entorno)
);
create index explotaciones_owner_id_idx on public.explotaciones (owner_id);

create trigger explotaciones_set_updated_at
before update on public.explotaciones
for each row execute function public.set_updated_at();

create table public.explotacion_members (
  explotacion_id uuid not null references public.explotaciones(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  -- Trabajadores con permiso para enviar, editar o borrar lo ya enviado a la Junta.
  puede_enviar_cue boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (explotacion_id, user_id)
);
create index explotacion_members_user_id_idx on public.explotacion_members (user_id);

alter table public.fincas
  add column explotacion_id uuid null references public.explotaciones(id) on delete set null;
create index fincas_explotacion_id_idx on public.fincas (explotacion_id);

create or replace function public.is_explotacion_member(p_explotacion_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists(
    select 1 from public.explotaciones e
    where e.id = p_explotacion_id and e.owner_id = auth.uid()
  ) or exists(
    select 1 from public.explotacion_members m
    where m.explotacion_id = p_explotacion_id and m.user_id = auth.uid()
  );
$$;

revoke execute on function public.is_explotacion_member(uuid) from public, anon;
grant execute on function public.is_explotacion_member(uuid) to authenticated, service_role;

alter table public.explotaciones enable row level security;
alter table public.explotacion_members enable row level security;

-- Leen el dueño y los miembros; escribe solo el dueño. El backend usa service_role
-- y comprueba lo mismo en explotaciones.service.ts.
create policy explotaciones_select_member
on public.explotaciones for select
using (public.is_explotacion_member(id));

create policy explotaciones_insert_owner
on public.explotaciones for insert
with check (owner_id = auth.uid());

create policy explotaciones_update_owner
on public.explotaciones for update
using (owner_id = auth.uid())
with check (owner_id = auth.uid());

create policy explotaciones_delete_owner
on public.explotaciones for delete
using (owner_id = auth.uid());

create policy explotacion_members_select_member
on public.explotacion_members for select
using (public.is_explotacion_member(explotacion_id));

create policy explotacion_members_write_owner
on public.explotacion_members for all
using (exists (select 1 from public.explotaciones e where e.id = explotacion_id and e.owner_id = auth.uid()))
with check (exists (select 1 from public.explotaciones e where e.id = explotacion_id and e.owner_id = auth.uid()));
