-- Partes del cuaderno y envíos a la Junta (IUWS).
--   * cue_partes: cada actividad se parte en una anotación por cultivo:variedad
--     (el cuaderno exige DGC del mismo producto y variedad). Cada parte tiene su
--     IdAjena (1..9999999999), único y estable entre ediciones. Una parte que
--     desaparece al editar queda con borrar = true para mandar "Borrar" a la Junta.
--   * cue_envios / cue_envio_partes: cada petición a `crear` y qué partes llevaba.
-- Solo las escribe el backend (service_role); los miembros de la finca leen.

create sequence public.cue_id_ajena_seq as bigint minvalue 1 maxvalue 9999999999 no cycle;

create table public.cue_partes (
  id uuid primary key default gen_random_uuid(),
  actividad_id uuid not null references public.actividades(id) on delete cascade,
  seccion text not null,
  clave_cultivo text not null default '',
  id_ajena bigint not null unique default nextval('public.cue_id_ajena_seq'),
  estado text not null default 'incompleta'
    check (estado in ('no_aplica', 'incompleta', 'lista', 'enviada', 'aceptada', 'rechazada', 'borrada')),
  -- Hash del JSON de la parte en el último envío: si cambia, hay que reenviar.
  ultimo_hash text null,
  borrar boolean not null default false,
  motivo_rechazo text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (actividad_id, seccion, clave_cultivo)
);
create index cue_partes_actividad_id_idx on public.cue_partes (actividad_id);

create trigger cue_partes_set_updated_at
before update on public.cue_partes
for each row execute function public.set_updated_at();

create table public.cue_envios (
  id uuid primary key default gen_random_uuid(),
  explotacion_id uuid not null references public.explotaciones(id) on delete cascade,
  id_peticion text null,
  enviado_at timestamptz not null default now(),
  enviado_por uuid null references public.users(id) on delete set null,
  codigo_resultado text null check (codigo_resultado is null or codigo_resultado in ('OK', 'PARCIAL', 'FALLO')),
  respuesta jsonb null
);
create index cue_envios_explotacion_id_idx on public.cue_envios (explotacion_id);

create table public.cue_envio_partes (
  envio_id uuid not null references public.cue_envios(id) on delete cascade,
  parte_id uuid not null references public.cue_partes(id) on delete cascade,
  primary key (envio_id, parte_id)
);

alter table public.cue_partes enable row level security;
alter table public.cue_envios enable row level security;
alter table public.cue_envio_partes enable row level security;

create policy cue_partes_select_member
on public.cue_partes for select
using (public.is_finca_member(public.actividad_finca_id(actividad_id)));

create policy cue_envios_select_member
on public.cue_envios for select
using (public.is_explotacion_member(explotacion_id));

create policy cue_envio_partes_select_member
on public.cue_envio_partes for select
using (exists (select 1 from public.cue_envios e where e.id = envio_id and public.is_explotacion_member(e.explotacion_id)));
