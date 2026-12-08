-- DGC (Declaraciones Gráficas de Cultivo del REA) de cada parcela. Una parcela
-- (recinto) puede tener varias DGC: cada una con su cultivo, variedad y superficie.
-- Las actividades del cuaderno se anotan sobre DGC (migración 0019).
--   * codigo_dgc / codigo_dgc_ajena / codigo_cultivo: number(16) del IUWS, pueden ser
--     negativos. Se guardan como texto (16 cifras superan el entero seguro de JS).
--   * Una DGC lleva codigo_dgc (la del REA) o codigo_dgc_ajena (una nueva aún sin
--     código oficial), nunca las dos.
-- Las columnas antiguas parcelas.codigo_dgc y codigo_cultivo_rea se mantienen
-- (no se rompe nada) y se copian aquí como primera DGC de su parcela.

create table public.dgcs (
  id uuid primary key default gen_random_uuid(),
  parcela_id uuid not null references public.parcelas(id) on delete cascade,
  orden int not null default 1,
  codigo_dgc text null check (codigo_dgc is null or codigo_dgc ~ '^-?[0-9]{1,16}$'),
  codigo_dgc_ajena text null check (codigo_dgc_ajena is null or codigo_dgc_ajena ~ '^-?[0-9]{1,16}$'),
  codigo_cultivo text null check (codigo_cultivo is null or codigo_cultivo ~ '^-?[0-9]{1,16}$'),
  cultivo int null check (cultivo is null or cultivo >= 0),
  variedad int null check (variedad is null or variedad >= 0),
  sistema_explotacion char(1) null check (sistema_explotacion is null or sistema_explotacion in ('S', 'R')),
  sist_cultivo int null check (sist_cultivo is null or sist_cultivo >= 0),
  superficie_ha numeric(8, 2) null check (superficie_ha is null or superficie_ha > 0),
  fecha_inicio date null,
  fecha_fin date null,
  -- rea: traída de exportarREA; alta: DGC nueva (AltaDGC); manual: copiada a mano.
  origen text not null default 'manual' check (origen in ('rea', 'alta', 'manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dgcs_un_solo_codigo check (num_nonnulls(codigo_dgc, codigo_dgc_ajena) = 1)
);
create index dgcs_parcela_id_idx on public.dgcs (parcela_id);

create trigger dgcs_set_updated_at
before update on public.dgcs
for each row execute function public.set_updated_at();

alter table public.dgcs enable row level security;

create policy dgcs_select_member
on public.dgcs for select
using (public.is_finca_member(public.parcela_finca_id(parcela_id)));

create policy dgcs_write_owner
on public.dgcs for all
using (public.is_finca_owner(public.parcela_finca_id(parcela_id)))
with check (public.is_finca_owner(public.parcela_finca_id(parcela_id)));

-- Una DGC por cada parcela que ya tenía su código copiado a mano.
insert into public.dgcs (parcela_id, orden, codigo_dgc, codigo_cultivo, superficie_ha, origen)
select p.id, 1, p.codigo_dgc, p.codigo_cultivo_rea,
       case when p.area_ha > 0 and p.area_ha < 1000000 then round(p.area_ha::numeric, 2) end,
       'manual'
from public.parcelas p
where p.codigo_dgc is not null;
