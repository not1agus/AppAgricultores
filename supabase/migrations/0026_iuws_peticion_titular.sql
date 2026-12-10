-- La Junta cifra los datos del permiso del productor (en integración, `cifCeti`): el NIF
-- no se puede leer. La petición guarda el titular de la explotación desde la que se pulsó
-- "Conectar con la Junta", y el permiso se asocia a ese titular al volver. La Junta
-- comprueba en cada llamada que el permiso corresponde a ese NIF.
alter table public.iuws_peticiones
  add column if not exists nif_titular text null;
