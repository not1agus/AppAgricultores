# Herramientas de la referencia del cuaderno

Estos scripts generan los tres ficheros de `docs/cue/` a partir del Excel oficial del FEGA
(`BdcSix-DS-DisenoCUE_descriptor.xlsx`, Anexo VI) y del JSON Schema
(`BdcSix-DS-DisenoCUE_3.11.4.schema.json`). Ninguno de los dos está en el repo: se descargan
del Redmine del entorno de integración.

| Fichero | Script |
|---|---|
| `estructura-cuaderno-3.11.4.json` | `xlsx-a-tsv.js` y `tsv-a-estructura.js` |
| `campos-cuaderno-3.11.4.md` | `estructura-a-md.js` (usa `comparar-esquema.js`) |
| `reglas-3.11.4.md` | `extraer-reglas.js` |

## Regenerar (PowerShell)

1. Descomprimir el Excel (un xlsx es un zip):

   ```powershell
   Copy-Item BdcSix-DS-DisenoCUE_descriptor.xlsx $env:TEMP\descriptor.zip
   Expand-Archive $env:TEMP\descriptor.zip $env:TEMP\descriptor -Force
   ```

2. La hoja `EstructuraCuadernoWS` es `xl/worksheets/sheet5.xml` en la versión 3.11.4. En otra
   versión, mirar en `xl/workbook.xml` qué `r:id` tiene y en `xl/_rels/workbook.xml.rels` a qué
   fichero apunta.

3. Generar:

   ```powershell
   node docs/cue/herramientas/xlsx-a-tsv.js $env:TEMP\descriptor xl/worksheets/sheet5.xml > $env:TEMP\ws.tsv
   node docs/cue/herramientas/tsv-a-estructura.js $env:TEMP\ws.tsv docs/cue/estructura-cuaderno-3.11.4.json
   node docs/cue/herramientas/estructura-a-md.js docs/cue/estructura-cuaderno-3.11.4.json <ruta del schema.json> docs/cue/campos-cuaderno-3.11.4.md
   node docs/cue/herramientas/extraer-reglas.js docs/cue/estructura-cuaderno-3.11.4.json docs/cue/reglas-3.11.4.md
   ```

4. Revisar a mano `reglas-3.11.4.md`: cada fila de "Reglas" tiene que ser una regla real.
   Las observaciones repetidas en los dos campos de una pareja salen solas en "Descartadas".
   Las reglas que el Excel escribe sin ninguna de las expresiones buscadas (por ejemplo
   "solo para OCB…") se añaden en la fase de su sección, a partir de la tabla de campos.

## Comprobar

```powershell
$env:CUE_XLSX_DIR = "$env:TEMP\descriptor"
node --test docs/cue/herramientas/regenerar.test.js
```

Sin `CUE_XLSX_DIR` se salta la comparación con el Excel y solo se comprueban los recuentos
(402 campos, 175 obligatorios, 19 secciones) y la lista de reglas.
