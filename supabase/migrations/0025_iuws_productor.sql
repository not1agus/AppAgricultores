-- Conexión del productor particular con la Junta (IUWS, comunicacionProductor).
--   * iuws_peticiones: cada "Conectar con la Junta" crea una petición numérica de un solo
--     uso; la Junta la devuelve en la URL de vuelta junto con el permiso (JWT).
--   * iuws_conexiones: el permiso de cada usuario, CIFRADO (AES-256-GCM, la clave va en
--     una variable de entorno del backend). Dura un día.
-- Solo las usa el backend (service_role): sin políticas para los usuarios.

create table public.iuws_peticiones (
  peticion text primary key check (peticion ~ '^[0-9]{12}$'),
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  usada_at timestamptz null
);
create index iuws_peticiones_user_id_idx on public.iuws_peticiones (user_id);

create table public.iuws_conexiones (
  user_id uuid primary key references public.users(id) on delete cascade,
  nif text not null,
  token_cifrado text not null,
  caduca_at timestamptz not null,
  updated_at timestamptz not null default now()
);
create index iuws_conexiones_nif_idx on public.iuws_conexiones (nif);

alter table public.iuws_peticiones enable row level security;
alter table public.iuws_conexiones enable row level security;
revoke all on table public.iuws_peticiones from anon, authenticated;
revoke all on table public.iuws_conexiones from anon, authenticated;

-- Con qué permiso se hizo cada envío (para preguntar después por su resultado).
alter table public.cue_envios
  add column if not exists via text not null default 'entidad' check (via in ('entidad', 'productor'));
