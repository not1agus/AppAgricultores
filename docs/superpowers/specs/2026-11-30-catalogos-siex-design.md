# Catálogos SIEX en los tratamientos fitosanitarios

Fecha: 2026-11-30 · Estado: aprobado por el usuario

## Por qué
La única vía para volcar tratamientos al Cuaderno Digital de la Junta de Andalucía es el servicio web IUWS (FEGA, Anexo VI v4.10). Ese servicio pide **códigos numéricos de los catálogos SIEX** y el **código DGC del REA** de cada parcela, no texto libre ni la referencia SIGPAC. Hoy la app guarda la plaga, la justificación y la eficacia como texto, y la unidad solo como kg/L.

El envío automático necesita trámites que aún no están hechos: certificado cualificado, alta como CUE comercial y backend con dominio público. Mientras tanto, la app debe ir guardando ya esos códigos, para que el día del alta solo falte conectar el envío.

## Objetivos
- Guardar en cada tratamiento los códigos SIEX que pide `TratamFito`:
  - problemática (enfermedad, plaga, mala hierba o regulador),
  - justificación,
  - tipo de producto,
  - unidad,
  - eficacia,
  - estado fenológico (opcional).
- Guardar en cada parcela su código DGC y su código de cultivo del REA.
- Elegir los códigos de una lista con buscador, también sin conexión.
- En la ventana del CDE, avisar de qué tratamientos aún no se podrían enviar por IUWS y por qué.

## Fuera de alcance
- El cliente IUWS: autenticación, `crear`, `comprobarEstado` y `exportarREA`.
- La fertilización y el resto de actividades.
- Traer el DGC automáticamente del REA (necesita el alta).
- Cambios en el CSV/PDF actual del cuaderno.

## Anti-objetivos (sería un fallo aunque funcione)
- Inventar códigos o rellenarlos por defecto. El usuario siempre elige el código, y un código que no esté en el catálogo se rechaza.
- Romper los registros antiguos: todos los campos nuevos son opcionales al guardar.
- Sustituir el texto libre. El cuaderno en papel/PDF sigue usándolo.

## Restricciones
- CLAUDE.md:
  - módulos backend con controller/service/routes/types,
  - añadir campos en vez de modificar,
  - validar todo en backend,
  - no dar por buenos datos sin validar,
  - no añadir librerías sin justificar.
- Los catálogos de problemática, justificación, tipo de producto, unidades, eficacia y estado fenológico solo se descargan del portal del FEGA (https://www3.sede.fega.gob.es/bdcsixpor/catalogos), que tiene captcha. **Los descarga el usuario.** Hasta que lleguen, la tabla está vacía y la app lo indica.
- Los códigos DGC son `number(16)`, más que el entero seguro de JS. Se guardan como texto de 1 a 16 dígitos.

## Enfoques considerados
1. **Tabla en Supabase con los catálogos (elegido).** Se rellena con una migración generada a partir de los ficheros oficiales y se sirve con un módulo `catalogos` del backend. Encaja con la estructura obligatoria, se actualiza con otra migración y el backend puede validar los códigos contra ella.
2. JSON estático dentro del backend. Es más simple, pero crea ficheros de datos fuera de la estructura de módulos y obliga a desplegar para actualizar.
3. Consultar al FEGA en vivo. Es imposible por el captcha, y además CLAUDE.md dice "nunca depender solo del servicio externo".

## Diseño

### Base de datos
- `0012_parcelas_rea.sql`: en `parcelas`, añadir `codigo_dgc text` y `codigo_cultivo_rea text`. Ambos son nulos o `^[0-9]{1,16}$` (CHECK).
- `0013_siex_catalogos.sql`: tabla `siex_catalogos`:
  - columnas `catalogo text`, `codigo int`, `descripcion text`, `fuente text`, `version text`;
  - PK `(catalogo, codigo)`;
  - RLS: lectura para usuarios autenticados y ninguna escritura desde el cliente.
  - Valores de `catalogo`: `enfermedad`, `plaga`, `mala_hierba`, `regulador`, `justificacion`, `tipo_producto`, `unidad`, `eficacia`, `estado_fenologico`.
- Los datos se cargan en una migración aparte (`0014_siex_catalogos_datos.sql`), generada a partir de los CSV del FEGA cuando el usuario los aporte. No se escribe ningún código a mano.

### Backend
- **Módulo nuevo `catalogos`.**
  - `GET /api/catalogos/siex` devuelve `{ catalogo: [{codigo, descripcion}] }` agrupado, con la versión.
  - El servicio expone `assertCodigos(pares)`, que lanza un `ValidationError` en español si algún código no existe.
- **`fitosanitarioSchema`.** Añade campos opcionales en el jsonb `fitosanitario`, sin migración:
  - `siexProblematica: {tipo, codigo}[]`
  - `siexJustificacion: number[]`
  - `siexTipoProducto`
  - `siexUnidad`
  - `siexEficacia`
  - `siexEstadoFenologico`
  
  Todos son enteros positivos. Al crear o editar una actividad, el servicio valida los códigos contra el catálogo.
- **`parcelas`.** Admite `codigoDgc` y `codigoCultivoRea` (opcionales, 1–16 dígitos).
- **`cde`.** `CdePreview` gana `iuwsProblems: CdeProblem[]`: por tratamiento, qué código falta para IUWS. No bloquea el CSV.

### App
- `services/catalogos.service.ts` carga el catálogo con `withOfflineCache`.
- `components/CatalogPicker.tsx` muestra la lista con buscador y permite selección simple o múltiple. Si el catálogo está vacío, enseña el mensaje "Catálogos oficiales sin cargar".
- `FitosanitarioFields` tiene una sección nueva, "Códigos oficiales (Junta)", con los pickers. El texto libre actual se mantiene.
- En Crear/Editar parcela aparecen los campos "Código DGC (REA)" y "Código de cultivo (REA)", con una ayuda que dice dónde verlos (SGA CEX / REAFA).
- La ventana del CDE tiene un bloque "Envío a la Junta" con los avisos de `iuwsProblems`.

## Qué queda a criterio del implementador
- El aspecto exacto del picker, siguiendo DESIGN.md y los componentes existentes (Chip, SearchField, FormSection).
- Los textos de ayuda.
- Cómo leer el formato concreto de los CSV del FEGA, que se verá cuando lleguen.
