-- Códigos del Registro de Explotaciones (REA) que exige el servicio IUWS de
-- la Junta para cada tratamiento (FEGA, Anexo VI v4.10, bloque DGCs):
--   * codigo_dgc          → CodigoDGC, number(16)
--   * codigo_cultivo_rea  → CodigoCultivo, number(16)
-- Se guardan como texto: 16 cifras superan el entero seguro de JavaScript.
-- Ambos son opcionales; el usuario los copia de SGA CEX / REAFA.

alter table public.parcelas
  add column codigo_dgc text,
  add column codigo_cultivo_rea text;

alter table public.parcelas
  add constraint parcelas_codigo_dgc_format
  check (codigo_dgc is null or codigo_dgc ~ '^[0-9]{1,16}$');

alter table public.parcelas
  add constraint parcelas_codigo_cultivo_rea_format
  check (codigo_cultivo_rea is null or codigo_cultivo_rea ~ '^[0-9]{1,16}$');
