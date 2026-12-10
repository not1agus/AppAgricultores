-- Recursos de la explotación que el cuaderno pide fuera de las actividades:
--   * explotacion_medidas_preventivas: medidas preventivas/culturales de gestión
--     integrada de plagas de cada campaña (DatosExplotacion.MedidaPreventivaCultural).
--   * explotacion_edificaciones y explotacion_maquinaria: para no reescribir en cada
--     anotación las edificaciones tratadas y la maquinaria habitual (fases siguientes).

create table public.explotacion_medidas_preventivas (
  explotacion_id uuid not null references public.explotaciones(id) on delete cascade,
  anio int not null check (anio between 2000 and 2100),
  id_medida int not null check (id_medida between 0 and 99),
  created_at timestamptz not null default now(),
  primary key (explotacion_id, anio, id_medida)
);

create table public.explotacion_edificaciones (
  id uuid primary key default gen_random_uuid(),
  explotacion_id uuid not null references public.explotaciones(id) on delete cascade,
  nombre text not null check (length(nombre) between 1 and 150),
  datos jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index explotacion_edificaciones_explotacion_idx on public.explotacion_edificaciones (explotacion_id);

create table public.explotacion_maquinaria (
  id uuid primary key default gen_random_uuid(),
  explotacion_id uuid not null references public.explotaciones(id) on delete cascade,
  nombre text not null check (length(nombre) between 1 and 150),
  datos jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index explotacion_maquinaria_explotacion_idx on public.explotacion_maquinaria (explotacion_id);

alter table public.explotacion_medidas_preventivas enable row level security;
alter table public.explotacion_edificaciones enable row level security;
alter table public.explotacion_maquinaria enable row level security;

create policy explotacion_medidas_select_member on public.explotacion_medidas_preventivas
for select using (public.is_explotacion_member(explotacion_id));
create policy explotacion_edificaciones_select_member on public.explotacion_edificaciones
for select using (public.is_explotacion_member(explotacion_id));
create policy explotacion_maquinaria_select_member on public.explotacion_maquinaria
for select using (public.is_explotacion_member(explotacion_id));
-- Escribe solo el backend (comprueba que es el dueño).
