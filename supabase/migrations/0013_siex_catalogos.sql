-- Catálogos oficiales SIEX (FEGA, Anexo VII) que usa el bloque TratamFito del
-- servicio IUWS. Los datos se cargan en una migración aparte generada a partir
-- de los ficheros oficiales; aquí no se inventa ningún código.
-- Solo lectura para usuarios autenticados: no hay policies de escritura, así
-- que únicamente las migraciones (service role) pueden modificarla.

create table public.siex_catalogos (
  catalogo text not null check (catalogo in (
    'enfermedad',
    'plaga',
    'mala_hierba',
    'regulador',
    'justificacion',
    'tipo_producto',
    'unidad',
    'eficacia',
    'estado_fenologico'
  )),
  codigo integer not null check (codigo > 0),
  descripcion text not null,
  fuente text not null,
  version text not null,
  primary key (catalogo, codigo)
);

alter table public.siex_catalogos enable row level security;

create policy siex_catalogos_select_authenticated
  on public.siex_catalogos
  for select
  to authenticated
  using (true);
