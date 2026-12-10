-- La función del disparador de 0023 solo la usa el propio disparador: nadie la llama por la API.
revoke execute on function public.cue_partes_al_borrar_actividad() from public, anon, authenticated;
