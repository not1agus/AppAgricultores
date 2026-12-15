-- Borrar la cuenta de un usuario (lo exigen Google Play y el RGPD).
--
-- Lo que es suyo se borra: sus fincas (con parcelas, DGC, campañas, actividades,
-- tickets y miembros) y sus explotaciones. Lo que apuntó en fincas de otros se
-- queda, porque forma parte del cuaderno de su dueño, y pasa a no tener autor
-- ("usuario eliminado").
--
-- Lo ya enviado a la Junta NO se borra de la Junta: el cuaderno oficial es del
-- titular y Campolivo no es quien lo guarda.

-- 1. Autor opcional: al borrarse el usuario, sus anotaciones en fincas ajenas se quedan sin autor.
alter table public.actividades alter column created_by drop not null;
alter table public.actividades drop constraint actividades_created_by_fkey;
alter table public.actividades
  add constraint actividades_created_by_fkey foreign key (created_by) references public.users(id) on delete set null;

alter table public.transacciones alter column created_by drop not null;
alter table public.transacciones drop constraint transacciones_created_by_fkey;
alter table public.transacciones
  add constraint transacciones_created_by_fkey foreign key (created_by) references public.users(id) on delete set null;

alter table public.tickets alter column created_by drop not null;
alter table public.tickets drop constraint tickets_created_by_fkey;
alter table public.tickets
  add constraint tickets_created_by_fkey foreign key (created_by) references public.users(id) on delete set null;

-- 2. Borra los datos propios del usuario y devuelve las fotos que hay que quitar del Storage.
--    No borra el usuario: eso lo hace el backend después, con la API de Auth.
--    Se puede repetir sin problema si algo falla a medias.
create or replace function public.borrar_datos_cuenta(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_fincas uuid[];
  v_actividades uuid[];
  v_fotos_actividades jsonb;
  v_fotos_tickets jsonb;
begin
  if p_user is null then
    raise exception 'Falta el usuario';
  end if;

  select coalesce(array_agg(id), '{}') into v_fincas from public.fincas where owner_id = p_user;

  select coalesce(array_agg(a.id), '{}') into v_actividades
  from public.actividades a join public.parcelas p on p.id = a.parcela_id
  where p.finca_id = any(v_fincas);

  select coalesce(jsonb_agg(f), '[]'::jsonb) into v_fotos_actividades
  from public.actividades a, jsonb_array_elements_text(a.photos) f
  where a.id = any(v_actividades);

  select coalesce(jsonb_agg(t.image_url), '[]'::jsonb) into v_fotos_tickets
  from public.tickets t where t.finca_id = any(v_fincas);

  -- Lo enviado a la Junta se queda allí: se suelta de la actividad para que el
  -- disparador de borrado no lo marque para borrarlo de la Junta.
  update public.cue_partes set actividad_id = null where actividad_id = any(v_actividades);

  -- Antes que las fincas: las DGC no se pueden borrar mientras una actividad las use.
  delete from public.actividades where id = any(v_actividades);
  delete from public.fincas where id = any(v_fincas);
  delete from public.explotaciones where owner_id = p_user;

  return jsonb_build_object('actividades', v_fotos_actividades, 'tickets', v_fotos_tickets);
end;
$$;

revoke all on function public.borrar_datos_cuenta(uuid) from public, anon, authenticated;
grant execute on function public.borrar_datos_cuenta(uuid) to service_role;
