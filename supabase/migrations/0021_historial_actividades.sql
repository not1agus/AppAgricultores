-- Registro de cambios de cada anotación (lo exige un cuaderno profesional: quién cambió
-- qué y cuándo). Lo rellenan triggers en actividades y actividad_dgcs; solo lectura.
-- El backend escribe con service_role, donde auth.uid() es null: entonces se guarda
-- el usuario que el backend pone en la sesión (app.usuario_id) o, si no, el creador.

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
  v_actividad uuid;
  v_usuario uuid;
begin
  v_actividad := case when tg_table_name = 'actividades' then coalesce(new.id, old.id)
                      else coalesce(new.actividad_id, old.actividad_id) end;
  v_usuario := coalesce(
    auth.uid(),
    nullif(current_setting('app.usuario_id', true), '')::uuid,
    (select created_by from public.actividades where id = v_actividad)
  );
  -- Al borrar la actividad se borra su historial (on delete cascade): no se registra.
  if tg_table_name = 'actividades' and tg_op = 'DELETE' then
    return old;
  end if;
  if tg_op = 'UPDATE' and to_jsonb(new) = to_jsonb(old) then
    return new;
  end if;
  insert into public.actividades_historial (actividad_id, usuario_id, tabla, operacion, antes, despues)
  values (
    v_actividad,
    v_usuario,
    tg_table_name,
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
exception when foreign_key_violation then
  -- Borrado en cascada de la actividad: ya no hay a quién colgarlo.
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
