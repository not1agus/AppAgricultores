-- Catálogos completos del cuaderno (CUE 3.11.4), versionados.
-- Amplía siex_catalogos (0013), que solo admitía los nueve de TratamFito:
--   * cualquier catálogo de CATALOGOS_CUE (backend/src/modules/catalogos/catalogos.types.ts);
--   * código 0 permitido (p. ej. "Sin laboreo", "No realiza buenas prácticas");
--   * vigente: false cuando el FEGA lo da de baja o deja de venir. Nunca se borra,
--     porque puede estar usado en anotaciones antiguas;
--   * extra: columnas propias del catálogo (número de registro, abreviatura…).
-- Los datos se cargan con backend/src/modules/catalogos/catalogos.carga.ts desde los
-- Excel de SgaCex. Solo lectura para usuarios autenticados.

alter table public.siex_catalogos drop constraint if exists siex_catalogos_catalogo_check;
alter table public.siex_catalogos drop constraint if exists siex_catalogos_codigo_check;

alter table public.siex_catalogos
  add constraint siex_catalogos_catalogo_check check (catalogo ~ '^[a-z0-9_]+$'),
  add constraint siex_catalogos_codigo_check check (codigo >= 0),
  add column if not exists vigente boolean not null default true,
  add column if not exists extra jsonb not null default '{}'::jsonb;

create index if not exists siex_catalogos_vigentes_idx
  on public.siex_catalogos (catalogo, codigo)
  where vigente;

create table if not exists public.siex_catalogos_versiones (
  catalogo text not null check (catalogo ~ '^[a-z0-9_]+$'),
  version text not null,
  cargado_at timestamptz not null default now(),
  primary key (catalogo, version)
);

alter table public.siex_catalogos_versiones enable row level security;

create policy siex_catalogos_versiones_select_authenticated
  on public.siex_catalogos_versiones
  for select
  to authenticated
  using (true);
