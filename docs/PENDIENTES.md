# Pendientes (apuntado el 2026-11-30)

## Fusionar el trabajo
- [ ] PR #2 `claude/heic-tickets` → `claude/awesome-ellis-77db1a` (fotos de iPhone en JPEG, aviso en tickets HEIC antiguos). Se fusiona sin conflictos.
- [ ] Después, PR #1 `claude/awesome-ellis-77db1a` → `main`.
- [ ] Fotos HEIC antiguas en las pantallas de actividades: siguen sin verse en web/Android (el PR #2 solo arregla los tickets).

## Envío real al Cuaderno Digital (bloqueado por trámites)
No hay importación de ficheros en SGA CEX. La única vía es el servicio IUWS de la Junta (FEGA, Anexo VI v4.10). Antes de programar nada hace falta:
- [ ] Certificado digital cualificado de la empresa.
- [ ] Alta del CUE comercial en https://ws108.juntadeandalucia.es/SgaPec/CueCom y envío del certificado público a consultareafa.capadr@juntadeandalucia.es.
- [ ] Backend publicado en un dominio propio (y URL de callback si se usa el modo "productor particular").
- [ ] Acceso al entorno de integración para probar.
- [x] En la app: plagas, unidades, eficacia y estado fenológico con códigos de los catálogos SIEX, y parcelas enlazadas con su código DGC del REA (hecho el 2026-11-30).
- [ ] Descargar del portal del FEGA (https://www3.sede.fega.gob.es/bdcsixpor/catalogos, tiene captcha) los catálogos: Enfermedades, Plagas, Malas hierbas, Reguladores del crecimiento y otros, Justificación de la actuación, Tipos de producto, Unidades de medida, Eficacia del tratamiento y Estado fenológico. Con ellos se genera la migración 0014 (Task 8 de docs/superpowers/plans/2026-11-30-catalogos-siex.md).
- [ ] Al publicar: aplicar migraciones, luego backend, luego app (el esquema del tratamiento es estricto).

## Pruebas con datos reales
- [ ] Revisión con IA desde la ventana del CDE con un tratamiento fitosanitario real.
- [ ] Ver en pantalla lo que nunca se ha visto con datos:
  - bloque de detalle fitosanitario
  - aviso de plazo de seguridad activo
  - etiqueta de diferencia de coste
  - tarjetas de alerta de AEMET
  - estados sin conexión
- [ ] Probar en un móvil real (solo se ha visto la versión web).

## Tareas del usuario
- [ ] Regenerar la clave de Gemini (salió en el chat).
- [ ] Borrar datos de prueba:
  - finca vacía "prueba mapa"
  - gasto de 1.000.000 € en "Cosecha 2027/28" (balance −999.346 €)
