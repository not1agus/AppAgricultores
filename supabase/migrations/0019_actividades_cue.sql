-- Actividades sobre varias DGC y datos de su sección del cuaderno.
--   * actividad_dgcs: las DGC de cada actividad, con la superficie y los datos propios
--     de esa DGC en la sección (EstadoFenologico, ProductoCosechado, Cubiertas…).
--   * actividades.datos_cue: los datos de la sección (validados con su zod en el backend).
--   * actividades.explotacion_id: la de la finca de su parcela, por trigger.
--   * Tipos nuevos para las secciones que no tenían tipo propio.
-- actividades.parcela_id se mantiene: sitúa la actividad en una finca (permisos).

alter type public.actividad_type add value if not exists 'cubierta';
alter type public.actividad_type add value if not exists 'pastoreo';
alter type public.actividad_type add value if not exists 'analitica';
alter type public.actividad_type add value if not exists 'plan_abonado';
alter type public.actividad_type add value if not exists 'energia';
alter type public.actividad_type add value if not exists 'actividad_agraria';
alter type public.actividad_type add value if not exists 'postcosecha';
alter type public.actividad_type add value if not exists 'tratamiento_edificacion';
alter type public.actividad_type add value if not exists 'semilla_tratada';
alter type public.actividad_type add value if not exists 'venta';

alter table public.actividades
  add column if not exists datos_cue jsonb null,
  add column if not exists explotacion_id uuid null references public.explotaciones(id) on delete set null;
create index if not exists actividades_explotacion_id_idx on public.actividades (explotacion_id);

create or replace function public.actividad_set_explotacion()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  select f.explotacion_id into new.explotacion_id
  from public.parcelas p
  join public.fincas f on f.id = p.finca_id
  where p.id = new.parcela_id;
  return new;
end;
$$;

create trigger actividades_set_explotacion
before insert or update of parcela_id on public.actividades
for each row execute function public.actividad_set_explotacion();

-- Al enlazar una finca con una explotación, sus actividades la heredan.
create or replace function public.finca_propagar_explotacion()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.explotacion_id is distinct from old.explotacion_id then
    update public.actividades a
    set explotacion_id = new.explotacion_id
    from public.parcelas p
    where p.id = a.parcela_id and p.finca_id = new.id;
  end if;
  return new;
end;
$$;

create trigger fincas_propagar_explotacion
after update of explotacion_id on public.fincas
for each row execute function public.finca_propagar_explotacion();

create table public.actividad_dgcs (
  actividad_id uuid not null references public.actividades(id) on delete cascade,
  dgc_id uuid not null references public.dgcs(id) on delete restrict,
  superficie_ha numeric(8, 2) null check (superficie_ha is null or superficie_ha > 0),
  datos jsonb not null default '{}'::jsonb,
  primary key (actividad_id, dgc_id)
);
create index actividad_dgcs_dgc_id_idx on public.actividad_dgcs (dgc_id);

create or replace function public.actividad_finca_id(p_actividad_id uuid)
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select p.finca_id from public.actividades a join public.parcelas p on p.id = a.parcela_id where a.id = p_actividad_id;
$$;
revoke execute on function public.actividad_finca_id(uuid) from public, anon;
grant execute on function public.actividad_finca_id(uuid) to authenticated, service_role;

alter table public.actividad_dgcs enable row level security;

create policy actividad_dgcs_select_member
on public.actividad_dgcs for select
using (public.is_finca_member(public.actividad_finca_id(actividad_id)));

create policy actividad_dgcs_write_member
on public.actividad_dgcs for all
using (public.is_finca_member(public.actividad_finca_id(actividad_id)))
with check (public.is_finca_member(public.actividad_finca_id(actividad_id)));

-- Actividades existentes: su explotación y la primera DGC de su parcela.
update public.actividades a
set explotacion_id = f.explotacion_id
from public.parcelas p
join public.fincas f on f.id = p.finca_id
where p.id = a.parcela_id;

insert into public.actividad_dgcs (actividad_id, dgc_id)
select a.id, d.id
from public.actividades a
join lateral (
  select id from public.dgcs where parcela_id = a.parcela_id order by orden limit 1
) d on true
where a.type <> 'otro'
on conflict do nothing;
