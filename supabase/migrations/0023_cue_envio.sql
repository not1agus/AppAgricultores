-- Envío a la Junta (IUWS) desde la app.
--   * Al borrar una actividad, sus partes que ya se mandaron a la Junta se quedan como
--     "tumba" (actividad_id nulo, borrar = true, estado 'lista') hasta que el siguiente
--     envío las borre allí. Las que nunca se mandaron se borran con la actividad.
--   * ultimo_enviado: el JSON exacto del elemento en el último envío (texto, para no
--     perder cifras de los códigos DGC); un Borrar reenvía ese mismo elemento.
--   * cue_envios.comprobado_at: última consulta a comprobarEstado (como mucho una por
--     minuto y envío; nada de consultas en bucle).

alter table public.cue_partes
  add column if not exists explotacion_id uuid null references public.explotaciones(id) on delete cascade,
  add column if not exists ultimo_enviado text null;

update public.cue_partes p
set explotacion_id = a.explotacion_id
from public.actividades a
where a.id = p.actividad_id and p.explotacion_id is null;

create index if not exists cue_partes_explotacion_id_idx on public.cue_partes (explotacion_id);

alter table public.cue_partes alter column actividad_id drop not null;
alter table public.cue_partes drop constraint if exists cue_partes_actividad_id_fkey;
alter table public.cue_partes
  add constraint cue_partes_actividad_id_fkey
  foreign key (actividad_id) references public.actividades(id) on delete set null;

alter table public.cue_envios add column if not exists comprobado_at timestamptz null;
-- Posición de cada parte en el JSON enviado (para emparejar la respuesta si no trae IdAjena).
alter table public.cue_envio_partes add column if not exists orden integer null;

create or replace function public.cue_partes_al_borrar_actividad()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.cue_partes
  where actividad_id = old.id and (ultimo_enviado is null or estado = 'borrada');

  update public.cue_partes
  set borrar = true,
      estado = 'lista',
      explotacion_id = coalesce(explotacion_id, old.explotacion_id)
  where actividad_id = old.id;

  return old;
end;
$$;

drop trigger if exists actividades_cue_partes_al_borrar on public.actividades;
create trigger actividades_cue_partes_al_borrar
before delete on public.actividades
for each row execute function public.cue_partes_al_borrar_actividad();

-- Las tumbas ya no tienen actividad: las ven los miembros de su explotación.
drop policy if exists cue_partes_select_member on public.cue_partes;
create policy cue_partes_select_member
on public.cue_partes for select
using (
  (actividad_id is not null and public.is_finca_member(public.actividad_finca_id(actividad_id)))
  or (actividad_id is null and explotacion_id is not null and public.is_explotacion_member(explotacion_id))
);
