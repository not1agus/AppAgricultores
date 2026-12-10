-- Registro de cambios de cada anotación (lo exige un cuaderno profesional: quién cambió
-- qué y cuándo). Lo rellenan triggers en actividades y actividad_dgcs; solo lectura.
--
-- Quién: el backend escribe con service_role (auth.uid() es null), así que guarda el
-- usuario en actividades.updated_by en cada edición y el trigger lo lee de ahí.
-- Para no depender de columnas que solo existen en una de las dos tablas, el trigger
-- trabaja con to_jsonb(fila).

alter table public.actividades
  add column if not exists updated_by uuid null references public.users(id) on delete set null;

create table public.actividades_historial (
  id bigint generated always as identity primary key,
  actividad_id uuid not null references public.actividades(id) on delete cascade,
  usuario_id uuid null references public.users(id) on delete set null,
  cambiado_at timestamptz not null default now(),
  tabla text not null check (tabla in ('actividades', 'actividad_dgcs')),
  operacion text not null check (operacion in ('INSERT', 'UPDATE', 'DELETE')),
  antes jsonb null,
  despues jsonb null
);
create index actividades_historial_actividad_idx on public.actividades_historial (actividad_id, cambiado_at desc);

create or replace function public.registrar_historial_actividad()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nuevo jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  v_viejo jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  v_fila jsonb := coalesce(v_nuevo, v_viejo);
  v_actividad uuid;
  v_usuario uuid;
  -- Columnas internas: un cambio solo en ellas no es un cambio del usuario.
  v_internas text[] := array['updated_at', 'updated_by', 'explotacion_id'];
begin
  v_actividad := (v_fila ->> case when tg_table_name = 'actividades' then 'id' else 'actividad_id' end)::uuid;

  -- Borrar la actividad borra su historial (on delete cascade): no se registra, y
  -- los borrados en cascada de actividad_dgcs ya no tienen actividad a la que colgarse.
  if tg_table_name = 'actividades' and tg_op = 'DELETE' then
    return old;
  end if;
  if not exists (select 1 from public.actividades where id = v_actividad) then
    return coalesce(new, old);
  end if;
  if tg_op = 'UPDATE' and (v_nuevo - v_internas) = (v_viejo - v_internas) then
    return new;
  end if;

  v_usuario := coalesce(
    auth.uid(),
    case when tg_table_name = 'actividades' then (v_fila ->> 'updated_by')::uuid end,
    (select coalesce(a.updated_by, a.created_by) from public.actividades a where a.id = v_actividad)
  );

  insert into public.actividades_historial (actividad_id, usuario_id, tabla, operacion, antes, despues)
  values (v_actividad, v_usuario, tg_table_name, tg_op, v_viejo, v_nuevo);
  return coalesce(new, old);
end;
$$;

revoke execute on function public.registrar_historial_actividad() from public, anon, authenticated;

create trigger actividades_historial
after insert or update or delete on public.actividades
for each row execute function public.registrar_historial_actividad();

create trigger actividad_dgcs_historial
after insert or update or delete on public.actividad_dgcs
for each row execute function public.registrar_historial_actividad();

alter table public.actividades_historial enable row level security;

create policy actividades_historial_select_member
on public.actividades_historial for select
using (public.is_finca_member(public.actividad_finca_id(actividad_id)));
