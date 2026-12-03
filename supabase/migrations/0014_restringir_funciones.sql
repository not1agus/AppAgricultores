-- Restringe quién puede ejecutar las funciones SECURITY DEFINER.
--
-- Postgres da EXECUTE a PUBLIC por defecto y Supabase además a anon y
-- authenticated, así que todas se podían llamar por /rest/v1/rpc/ sin sesión.
--
-- * create_finca_with_owner no comprueba quién la llama: solo la usa el
--   backend (service_role).
-- * handle_new_auth_user es la función de un trigger: nadie debe llamarla.
-- * Las funciones auxiliares de las políticas RLS las necesita el rol
--   authenticated para evaluar esas políticas, pero no anon.

revoke execute on function public.create_finca_with_owner(uuid, text) from public, anon, authenticated;
grant execute on function public.create_finca_with_owner(uuid, text) to service_role;

revoke execute on function public.handle_new_auth_user() from public, anon, authenticated;

revoke execute on function public.is_finca_member(uuid) from public, anon;
revoke execute on function public.is_finca_owner(uuid) from public, anon;
revoke execute on function public.parcela_finca_id(uuid) from public, anon;
revoke execute on function public.campana_finca_id(uuid) from public, anon;
grant execute on function public.is_finca_member(uuid) to authenticated, service_role;
grant execute on function public.is_finca_owner(uuid) to authenticated, service_role;
grant execute on function public.parcela_finca_id(uuid) to authenticated, service_role;
grant execute on function public.campana_finca_id(uuid) to authenticated, service_role;

-- Aviso del linter de Supabase: search_path fijo.
alter function public.set_updated_at() set search_path = public;
