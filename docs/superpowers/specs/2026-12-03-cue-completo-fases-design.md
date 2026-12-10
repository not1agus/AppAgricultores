# Cuaderno Único (CUE) completo — fases

Fecha: 2026-12-03. Estado: propuesta para revisar con el dueño del producto. Revisada contra los archivos oficiales por un revisor independiente; sus hallazgos ya están incorporados.

## 1. Objetivo

CampoLivo tiene que registrar y enviar a la Junta de Andalucía **todo** el Cuaderno Único de Explotación, no solo una parte: todas las secciones y todos los campos que define el FEGA, con sus reglas. Es una app de pago para profesionales: cada dato que pidamos tiene que servir para el envío oficial, y cada envío tiene que salir bien a la primera o explicar al agricultor qué corregir.

## 2. Fuentes (la única base)

Todo sale de los archivos del Anexo VI (Interfaz Único Común v4.10) que entregó el FEGA, guardados por el dueño en `Descargas\campolivo_iuws`:

| Archivo | Para qué |
|---|---|
| `BdcSix-DS-DisenoCUE_descriptor.xlsx`, hoja `EstructuraCuadernoWS` (v3.11.4) | Todos los campos que se envían: obligatoriedad, tipo, formato, catálogo y reglas en "Observaciones". **Es la referencia principal.** |
| La misma, hoja `Patrones texto` | Expresiones oficiales para NIF/CIF, CIF, referencia catastral, email y los caracteres prohibidos en datos personales (`= \| * ¿ ? # @ % $`). |
| `BdcSix-DS-DisenoCUE_3.11.4.schema.json` | Esquema JSON oficial: validación mínima antes de enviar. |
| `SIEX_descriptor_registro_y_cuaderno.xlsx`, hoja `EstructuraRegistro` | Estructura del REA que devuelve `exportarREA`. |
| `ejemplo_importar_crear_llamada.json` | Ejemplo del método `crear`. **No pasa el esquema oficial** (45 fallos, ver 2.2): sirve como orientación, no como referencia. |
| `ejemplo_exportarREA_respuesta.json`, `ejemplo_comprobarEstado_respuesta.txt`, `ejemplo_exportarCUE_respuesta.txt` | Respuestas de ejemplo. Los nombres de campo del ejemplo REA no coinciden con la hoja `EstructuraRegistro` (ver 2.2). |

En el repo quedan dos derivados generados de la hoja `EstructuraCuadernoWS` (no se editan a mano; se regeneran si el FEGA publica otra versión):
- `docs/cue/campos-cuaderno-3.11.4.md`: los 402 campos legibles (6 de cabecera y 396 en 19 secciones).
- `docs/cue/estructura-cuaderno-3.11.4.json`: lo mismo en JSON, para la prueba de cobertura (sección 7).

Algunos datos citados aquí **no salen de estos archivos**, sino del documento Anexo VI v4.10 completo, revisado el 2026-11-30:
- el límite de 2 MB por envío;
- la autenticación con certificado y JWT;
- el modo "productor particular" con callback;
- el estado PARCIAL de `comprobarEstado`.

Se confirmarán en el entorno de integración.

### 2.1. Diferencias entre el Excel y el esquema

- **54 elementos solo en el Excel.** Por ejemplo, toda `ActividadAgraria`, los datos del comprador en `ComercializacionVD`, `Cosecha.GestionInsumos` y `Fertilizacion.DeclaraBuenasPracticas`.
- **2 solo en el esquema:**
  - `UsoSemillaTratada.ProductosFito.Dosis`;
  - `TratamFito.ProductosFito.MateriaActiva`, que en el esquema va plano. En el Excel va dentro de `MateriaActivaFormulado` (0..n), y el ejemplo oficial también lo anida.
- **8 con distinta obligatoriedad:**
  - en `SiembraPlantacion`, `Cantidad` y los 6 de `Maquinaria`;
  - `UsoSemillaTratada.Eficacia`.
- **Tipos distintos:**
  - `Maquinaria.Duracion` es entero en el esquema y decimal (8,2) en el Excel;
  - el esquema exige que `CodigoSIEX` tenga exactamente 14 caracteres;
  - `FechaAdquisicion` y `CambioCultivoDGC.FechaFin` no tienen tipo en el esquema.
- **El esquema no prohíbe campos extra** (no usa `additionalProperties`). Consecuencia: no detecta nombres mal escritos. Nuestra validación tiene que comprobar los nombres contra el Excel.

Regla de trabajo:
- **el Excel manda**;
- el esquema es validación mínima;
- si discrepan en obligatoriedad, se pide el dato (lo más estricto);
- si discrepan en tipo, se aplica el más restrictivo (por ejemplo, `Duracion` entera) hasta confirmarlo;
- cada discrepancia se confirma en el entorno de integración antes de cerrar su fase (sección 9).

### 2.2. Lo que dicen los ejemplos y no cuadra

- **`ejemplo_importar_crear_llamada.json` no valida contra el esquema.** Por ejemplo:
  - `ProductosFito` va como objeto y no como lista;
  - `SemillaSiembra` en vez de `SemillasSiembra`;
  - `Cubiertas` está al nivel de la cosecha y no dentro de `DGCs`;
  - hay booleanos con valor 3;
  - `Justificaciones` va vacío en un tratamiento;
  - falta `FechaFin`.
- **El ejemplo de `exportarREA`:**
  - usa otros nombres que `EstructuraRegistro` (`CA_Explotacion`, `Codigo_Rea`, `Superficie_DGC`);
  - no trae `identificadorCultivo`, edificaciones ni sistema de cultivo;
  - en `EstructuraRegistro`, la maquinaria solo trae el número ROMA.
- **Los códigos de DGC pueden ser negativos** (`-19125`, `-19267` en los ejemplos). Los number(16) superan el entero seguro de JavaScript: se guardan como texto y se serializan sin pérdida.
- **`comprobarEstado` no indica a qué actividad pertenece cada error.**
  - `detalleImportacion` trae `codigo` (5, 12…) y una descripción en texto libre, sin `IdAjena`.
  - Lo que identifica cada actividad es el CUADERNO devuelto, con `esValida` e `IdCuaderno`, y el `codigoResultado`.
  - No hay catálogo de códigos de error ni ejemplo de respuesta de `crear`.
  - Hacen falta respuestas reales del entorno de integración para cerrar este diseño (sección 9).

## 3. Qué hay hoy en la app

- **Fincas:** solo nombre. Sin código REA, sin NIF del titular, sin comunidad.
- **Parcelas:** referencia SIGPAC (un recinto), superficie, geometría, y `codigo_dgc` y `codigo_cultivo_rea` opcionales escritos a mano. La restricción actual de `codigo_dgc` (solo dígitos) rechaza los códigos negativos.
- **Actividades:**
  - siempre de **una sola parcela**;
  - tipos `tratamiento_fitosanitario`, `riego`, `poda`, `cosecha`, `abonado`, `siembra`, `laboreo` y `otro`;
  - campos comunes: fecha, descripción, coste y fotos;
  - **solo el tratamiento fitosanitario tiene campos propios**, unos 30.
- **Catálogos SIEX:** la tabla existe, **pero está vacía**.
- **Tickets de almazara (OCR):** kg de aceituna, rendimiento, kg de aceite, fecha, almazara e importe. Hoy no se relacionan con el cuaderno.
- **Exportación del cuaderno:** fichero para revisar. Sin envío al IUWS.

De las 19 secciones del CUE, hoy solo `TratamFito` está parcialmente cubierta.

## 4. Mapa: tipos de actividad de la app → secciones del CUE

| Sección CUE | Campos (obligatorios) | En la app hoy | Qué será en la app |
|---|---|---|---|
| Cabecera del cuaderno | 6 (4) | No | Datos de la explotación |
| DatosExplotacion › MedidaPreventivaCultural | 1 (1) | No | Medidas de gestión integrada de plagas (GIP) |
| DatosExplotacion › AltaDGC | 20 (13) | No | Alta de recintos que no están en el REA |
| DatosExplotacion › CambioCultivoDGC | 9 (5) | No | Cambio de cultivo o variedad de un recinto |
| TratamFito | 47 (13) | Parcial | Tratamiento fitosanitario completo |
| Fertilizacion | 58 (22) | Tipo `abonado` sin campos | Abonado completo |
| PlanAbonado | 14 (8) | No | Plan de abonado |
| Analitica | 21 (5) | No | Análisis de suelo, hoja, agua… |
| Cosecha | 26 (18) | Tipo `cosecha` sin campos | Recolección (cosecha o siega) |
| ComercializacionVD | 23 (6) | No (los tickets tienen datos útiles) | Venta: entregas a almazara y venta directa |
| Riego | 15 (8) | Tipo `riego` sin campos | Riego |
| LaboresCulturales | 18 (11) | Tipos `poda` y `laboreo` sin campos | Poda, laboreo, desbroce… |
| DatosCubierta | 11 (4) | No | Cubierta vegetal |
| Pastoreo | 14 (9) | No | Pastoreo |
| SiembraPlantacion | 28 (13) | Tipo `siembra` sin campos | Plantación o siembra |
| UsoSemillaTratada | 18 (8) | No | Semilla tratada |
| EnergiaUtilizada | 10 (1) | No | Energía consumida |
| ActividadAgraria | 12 (6) | No | Otras actividades agrarias sobre la DGC |
| TratamientosPostCosecha | 25 (11) | No | Tratamientos al producto ya cosechado |
| TratamientosEdifInstalaciones | 26 (9) | No | Tratamientos en naves y almacenes |
| **Total** | **402 (175)** con cabecera | | |

El tipo `otro` se mantiene para notas internas y se marca "no va al cuaderno oficial".

## 5. Decisiones de diseño que afectan a todo

1. **Explotación como entidad propia.**
   - Una explotación REA (titular, `CodigoRea`, `CAExplotacion`, `UnidadGestora`, `CodigoSIEX` e `IdCuaderno` cuando la Junta lo asigne) agrupa los envíos.
   - Cada finca de la app pertenece a una explotación, y una explotación puede tener varias fincas.
   - Un usuario (o una cooperativa) puede gestionar varias explotaciones.
2. **Parcela, recinto y DGC.**
   - La parcela de la app sigue siendo un recinto SIGPAC.
   - Dentro tiene **una o varias DGC**: el REA permite varias por recinto (campo `Orden`). Cada una lleva su `CodigoDGC`, `CodigoCultivo`, cultivo, variedad, sistema de explotación y de cultivo.
   - Las actividades se registran sobre DGC.
   - Si un recinto tiene una sola DGC, la pantalla no lo nota.
3. **La explotación y sus DGC vienen de la Junta.**
   - `exportarREA` trae las DGC con su referencia SIGPAC y sus cultivos, y las parcelas se enlazan comparando la referencia SIGPAC más el orden.
   - Como el ejemplo y la hoja `EstructuraRegistro` no coinciden (2.2), el lector del REA se cierra con una respuesta real del entorno de integración.
   - Lo que el REA no traiga (edificaciones, maquinaria más allá del ROMA) se da de alta en la app.
   - Un recinto que no está en el REA se da de alta con `AltaDGC` y `CodigoDGCAjena`.
4. **Una actividad de la app puede ser varias del CUE.**
   - El CUE exige que todas las DGC de una actividad sean del mismo producto y variedad.
   - El agricultor registra **una** actividad sobre varias parcelas, y el generador la parte en una actividad CUE por cada producto y variedad.
   - Cada parte lleva su propio `IdAjena…` numérico de hasta 10 cifras.
   - Ese número no cambia nunca: así un reenvío actualiza en vez de duplicar.
   - En `ActividadAgraria`, el `IdAjena` va en cada `DetalleActividad`.
5. **Catálogos oficiales completos.**
   - Todos los campos con catálogo se eligen de una lista, nunca se escribe el código.
   - Los catálogos guardan versión y fuente, y funcionan sin conexión.
   - El número exacto de catálogos y su fuente se cierran en la fase 0: el Excel cita del orden de 45, algunos sin nombre (pregunta 3).
6. **Validar antes de enviar, con mensajes en español:**
   - el esquema JSON;
   - los nombres y tipos del Excel;
   - las reglas condicionales de las observaciones, unas 67 en un primer recuento, como "Dosis o Cantidad, nunca ambas", "al menos una problemática" u "obligatorio si el producto es arroz (80)";
   - las reglas entre secciones de `ActividadAgraria` (detalle siguiente);
   - los patrones oficiales.

   Cada regla es una función con su test.
7. **Se puede guardar incompleto; solo se envía completo.** La eficacia o la cantidad final se saben días después. La actividad queda "pendiente de completar" con lo que falta. El plazo de volcado es mensual (RD 1311/2012, art. 16.5).
8. **Estados de envío por actividad:** borrador → incompleta → lista → enviada → aceptada / rechazada (con el motivo de la Junta y qué hacer). Editar una aceptada la devuelve a "lista para reenviar". Los estados intermedios (por ejemplo PARCIAL) se ajustan a lo que devuelva de verdad `comprobarEstado` (2.2).
9. **Campos de otros cultivos.** Los de arroz (`FechaSeca`, `FechaInundacion`), remolacha (`UnidadesRemolacha`) y huerta/vivero (`HuertaVivero`) se soportan en datos y validación. La pantalla solo los muestra si el cultivo de la DGC lo requiere.
10. **Registro de cambios.** Quién cambió qué y cuándo. El cuaderno es un registro legal.
11. **Permisos.**
    - Un trabajador registra actividades.
    - Enviar a la Junta, y editar o borrar lo ya enviado, lo hace el dueño de la explotación, o un trabajador al que el dueño le dé ese permiso.

**Reglas de `ActividadAgraria`** (observación de `IdDetalleActividadAgraria`): el detalle exige otra actividad que coincida en fechas.

| Detalles | Actividad que exige |
|---|---|
| 3, 29 y 30 | Pastoreo con las mismas fechas |
| 1, 7 y 28 | Siembra o plantación con las mismas fechas |
| 2, 4, 5, 6, 8, 9, 24 y 31 | Cosecha, recolección o siega con las mismas fechas |
| 19 y 20 | Cubierta cuya fecha de establecimiento coincida con la de inicio |

## 6. Bloques comunes

| Bloque | Secciones que lo usan |
|---|---|
| Selector de DGC | Ver tabla siguiente |
| Maquinaria (TipoMaquinariaUNE, potencia y unidad, energía, repeticiones, duración, horas) | SiembraPlantacion, Cosecha, LaboresCulturales, ActividadAgraria; equipos aplicadores de TratamFito y Fertilizacion |
| Productos fitosanitarios (tipo, nº registro, materia activa si es autorización excepcional, dosis o cantidad, unidad) | TratamFito, PostCosecha, EdifInstalaciones, UsoSemillaTratada |
| Problemática fitosanitaria (al menos una) | TratamFito, PostCosecha, EdifInstalaciones |
| Justificaciones | TratamFito, PostCosecha, EdifInstalaciones |
| Aplicador y equipo (ROPO; ROMA, REGANIP o identificador, solo uno; aplicación manual; equipo propio) | TratamFito, PostCosecha, EdifInstalaciones |
| Asesor | TratamFito, PostCosecha, EdifInstalaciones |
| Eficacia | TratamFito, PostCosecha, EdifInstalaciones, UsoSemillaTratada |
| Origen del agua y buenas prácticas de riego | Riego, Fertilizacion (fertirrigación) |
| Persona o empresa (NIF/NIE/CIF con el patrón oficial, nombre, dirección, provincia y municipio INE, CP, país) | Comprador, laboratorio, suministrador |

El selector de DGC cubre la DGC o la DGC ajena (nunca las dos), `CodigoCultivo`, la superficie, las cubiertas y la regla "mismo producto y variedad". Según la sección:

| Situación | Secciones |
|---|---|
| Obligatorio (1..n) | La mayoría |
| Exactamente una DGC con cultivo y variedad (ocurrencia 1) | ActividadAgraria |
| Opcional (0..n) | ComercializacionVD, Analitica |
| No tienen DGC | TratamientosPostCosecha (van por producto vegetal y kg), TratamientosEdifInstalaciones (van por edificación) |

## 7. Cómo garantizamos que está TODO

- **Prueba de cobertura.**
  - Un test recorre `docs/cue/estructura-cuaderno-3.11.4.json` y comprueba, para cada uno de los 402 campos, que tiene correspondencia en la app (campo del modelo y su traducción al JSON de envío) o que está marcado "no aplica" con el motivo escrito.
  - Una sección no se cierra con un solo campo sin cubrir.
  - Si el FEGA publica otra versión, se regenera el JSON y la prueba dice qué falta.
- **Prueba de envío.**
  - Por cada sección, ejemplos completos escritos por nosotros que pasan el esquema, los nombres del Excel y las reglas.
  - El ejemplo oficial se usa como orientación de estructura, no como referencia exacta, porque no valida (2.2).
- **Prueba de reglas:** cada regla condicional, con el caso que se cumple y el que no.
- **Prueba real:** cada fase termina con envíos al entorno de integración del FEGA aceptados por `comprobarEstado`.

## 8. Fases

Orden: primero lo obligatorio por ley desde el 1/1/2027 (tratamientos fitosanitarios), luego lo que más hace un olivarero y al final lo menos frecuente. **Todas las fases forman parte del producto.**

### Fase 0 — Cimientos

**Conexión con la Junta**
- **Explotación** (decisión 1):
  - cabecera completa: `CAExplotacion`, `IdTitular` con el patrón oficial, `CodigoRea`, `UnidadGestora` y `CodigoSIEX` (opcional; si va, 14 caracteres);
  - `IdCuaderno`, que se guarda cuando la Junta lo devuelve.
- **Lector del REA** (decisión 3), cerrado con una respuesta real del entorno de integración.
- **Autenticación con la Junta y cliente IUWS:** `crear`, `comprobarEstado` y `exportarCUE`.
- **Cola de envío:**
  - estados por actividad (decisión 8);
  - reintentos sin duplicar;
  - avisos al agricultor;
  - recordatorio del plazo mensual.

**Base de la app**
- Parcela → DGC (decisión 2) y actividades sobre varias DGC, con migración de las actuales.
- Códigos DGC como texto (admiten negativos y 16 cifras).
- `IdAjena` numérico estable por cada actividad CUE generada (decisión 4).
- Catálogos oficiales cargados y versionados, con selector con búsqueda y sin conexión.
- Motor de validación (decisión 6) y bloques comunes (sección 6).
- Prueba de cobertura (sección 7) y registro de cambios.

**Hecho cuando:** una explotación de prueba se enlaza con su REA del entorno de integración, se envía un cuaderno mínimo y se interpreta la respuesta real de `comprobarEstado`.

### Fase 1 — Tratamientos fitosanitarios (obligatorio desde el 1/1/2027)

- **`TratamFito` completo, los 47 campos:**
  - fechas de inicio y fin, hora, fecha seca (arroz);
  - actividad sobre la cubierta;
  - DGC con `CodigoCultivo`, superficie, estado fenológico, huerta/vivero y cubiertas;
  - problemática y justificaciones;
  - **otras actuaciones fitosanitarias** (trampas, suelta de fauna útil, mallas…, con unidad y nº MDF cuando toque);
  - productos: dosis o cantidad; `MateriaActivaFormulado` para autorizaciones excepcionales;
  - **varios aplicadores** con su equipo;
  - asesor, eficacia y observaciones (150 caracteres).
- **`MedidaPreventivaCultural`** (GIP).
- **Tratamientos ya guardados:** lo que hoy es texto libre (plaga, justificación, eficacia) pasa a código de catálogo con ayuda al usuario, sin perder lo escrito.
- **Hecho cuando:**
  - cobertura al 100 % de las dos secciones;
  - reglas con test;
  - un tratamiento real aceptado en integración.

### Fase 2 — Cosecha y venta

- **`Cosecha`:**
  - cosecha o siega, fechas, cantidad y unidad;
  - DGC con producto cosechado y cubiertas;
  - finalidad, gestión de insumos y destino del resto vegetal;
  - semillas, plantas, sin cosechar y depositado en suelo;
  - maquinaria.
- **`ComercializacionVD`:**
  - tipo de venta, producto, cantidad y unidad;
  - factura o albarán, lote y registro digital;
  - **comprador completo**;
  - DGC (opcional).
- Los **tickets de almazara** proponen la venta ya rellena (almazara como comprador, nº de ticket como albarán, kg de aceituna) y la cosecha de la parcela. El agricultor confirma.
- **Hecho cuando:** cobertura al 100 % y aceptadas en integración.

### Fase 3 — Abonado y análisis

- **`Fertilizacion`, los 58 campos:**
  - buenas prácticas;
  - material fertilizante: tipo, detalle, suministrador con NIF, REGA o NIMA, estiércoles, nutrientes, metales, densidad;
  - aplicación: producto, lodos, tipo, método, dosis, albarán, REGFER, NIF del aplicador;
  - equipo aplicador (ROMA o REGFER);
  - buenas prácticas de riego;
  - fertirrigación;
  - DGC.
- **`PlanAbonado`** y **`Analitica`** completos.
- **Hecho cuando:** cobertura al 100 % y aceptadas en integración.

### Fase 4 — Riego, labores, cubierta y pastoreo

- **`Riego`.**
- **`LaboresCulturales`**, que sustituye a los tipos `poda` y `laboreo`.
- **`DatosCubierta`**, muy relevante en olivar.
- **`Pastoreo`:** animales propios o de terceros, no los dos "no".
- **Hecho cuando:** cobertura al 100 % y aceptadas en integración.

### Fase 5 — Resto de actividades y cambios en recintos

- **`SiembraPlantacion`:** marco y densidad obligatorios si es plantación.
- **`UsoSemillaTratada`**, enlazada a su siembra.
- **`EnergiaUtilizada`.**
- **`ActividadAgraria`**, con sus reglas entre secciones (sección 5).
- **`TratamientosPostCosecha`.**
- **`TratamientosEdifInstalaciones`**, con edificaciones dadas de alta en la app.
- **`AltaDGC` y `CambioCultivoDGC`.**
- **Hecho cuando:** la prueba de cobertura marca **los 402 campos** cubiertos o justificados, y hay un envío aceptado de cada sección en integración.

### Fase 6 — Producción

- Pasar del entorno de integración al de producción:
  - certificado y CUE comercial;
  - autorizaciones de los titulares;
  - backend en `api.campolivo.es`.
- Primeros agricultores reales, con seguimiento de cada rechazo.

La fase 6 solo necesita la 0 y la 1. Las 2 a 5 pueden ir antes o después.

## 9. Bloqueos externos y preguntas para el FEGA o la Junta

Para enviar de verdad:
- certificado digital cualificado de la empresa;
- alta del CUE comercial y envío del certificado público a la Junta;
- acceso al entorno de integración y al Redmine;
- backend publicado con HTTPS;
- autorización de cada titular a la empresa;
- explotaciones inscritas en REAFA.

Preguntas, por importancia:
1. **Respuestas reales del entorno de integración** de `crear`, `comprobarEstado` y `exportarREA`, o su swagger. Hace falta saber:
   - qué identificador devuelve `crear`;
   - cómo se relaciona cada error con su actividad;
   - si existe PARCIAL;
   - qué códigos de error hay;
   - el formato real del REA.
2. **Excel o esquema cuando discrepan** (54 + 2 elementos, 8 obligatoriedades, tipos). ¿Hay un esquema más nuevo que el 3.11.4? ¿`MateriaActiva` va plano o anidado en `TratamFito`?
3. **Catálogos:** ¿de dónde se descargan de forma automática? ¿El IUWS tiene método de catálogos o solo está el portal con captcha? ¿Con qué frecuencia cambian? Falta el catálogo de:
   - `LaboresCulturales.TipoLabor`;
   - `Riego.SistemaRiego`;
   - `Fertilizacion.AplicacionMaterialFertilizante.Unidad`;
   - `UnidadesMedida` de la maquinaria.
4. **Modo CUE comercial** (la empresa envía por el titular) **o productor particular.** Propuesta: CUE comercial.
5. **Qué secciones, además de la fitosanitaria, son obligatorias en Andalucía y desde cuándo.**
6. **El valor de `CAExplotacion` para Andalucía** y la lista de organismos pagadores.
7. **Qué ocurre al reenviar con el mismo `IdAjena`** una actividad aceptada.

## 10. Qué NO cambia

- La app sigue sirviendo para la gestión interna (costes, rentabilidad, tickets, alertas).
- Los datos que pide la app y no pide el CUE (plazo de seguridad, volumen de caldo, nombre comercial, coste) son internos y nunca se envían.
