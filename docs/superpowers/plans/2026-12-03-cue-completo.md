# CUE completo — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que CampoLivo registre, valide y envíe al IUWS de la Junta los 402 campos del Cuaderno Único (19 secciones más la cabecera), con estado de envío por actividad.

**Architecture:**
- **Módulos nuevos:**
  - `explotaciones`: cabecera y REA.
  - `cue`: modelo por sección, generador del JSON, validación con esquema más reglas, cliente IUWS y cola de envío.
- **Base de datos:**
  - explotación → fincas → parcelas (recinto) → DGC;
  - actividades sobre varias DGC;
  - los datos de cada sección en un JSON validado con zod.
- **App:** bloques de formulario comunes, reutilizados en un formulario por sección.

**Tech Stack:** Node + Express + TypeScript + zod (backend), Jest, Supabase/Postgres, React Native (Expo). Dependencia nueva justificada: `ajv` (validador JSON Schema draft-07 para el esquema oficial).

**Spec:** `docs/superpowers/specs/2026-12-03-cue-completo-fases-design.md`. Referencias generadas:
- `docs/cue/campos-cuaderno-3.11.4.md` (legible);
- `docs/cue/estructura-cuaderno-3.11.4.json` (máquina).

**Fuentes oficiales** (fuera del repo, en `Descargas\campolivo_iuws` del dueño):
- `BdcSix-DS-DisenoCUE_3.11.4.schema.json`;
- `BdcSix-DS-DisenoCUE_descriptor.xlsx`;
- `SIEX_descriptor_registro_y_cuaderno.xlsx`;
- los ejemplos.

**Cuándo se ejecuta:** las tareas sin 🔒 de las fases 0 y 1 se empiezan el 08/12/2026, sin esperar al FEGA. Las marcadas 🔒 necesitan respuestas reales del entorno de integración (ticket #1387 del Redmine).

## Global Constraints

- **Obligatoriedad (confirmada por el FEGA el 09/12/2026 en el ticket #1387: prevalece el descriptor publicado):**
  - es obligatorio lo que marca el **JSON Schema oficial** y también lo que marca el **descriptor Excel**;
  - lo que el Excel marca obligatorio pero no está en el esquema (`Cosecha.GestionInsumos`, `DatosCubierta.ActividadCubierta`, `EnergiaUtilizada.DGCs`, `Fertilizacion.DeclaraBuenasPracticas`, `UsoSemillaTratada.DGCs`) **se envía siempre**: si falta, el aviso es `obligatorio` y bloquea el envío (sustituye a la regla del 07/12, que lo dejaba en `recomendado`), aunque los ejemplos de la wiki no lo lleven;
  - si discrepan en tipo, se aplica el más restrictivo (`Maquinaria.Duracion` entero);
  - `CodigoSIEX`, si va, tiene exactamente 14 caracteres.
- Nombres de campo del JSON enviado: los del Excel o los del esquema (el esquema no detecta erratas). `ActividadAgraria` se admite y es opcional (0..n), según el FEGA; queda al final de la fase 5.
- Los 15 ejemplos de la wiki (`docs/iuws/ejemplos/wiki/`, fuera del repo) pasan el esquema: son la referencia de los tests. El esquema oficial repite `$id` internos y hay que quitarlos antes de compilarlo con ajv.
- **Entornos:** integración y producción comparten catálogos, pero no DGC ni códigos de explotación. Cada explotación guarda su `entorno` (`integracion` | `produccion`) y nunca se mezclan.
- Fechas en el JSON: `dd/mm/aaaa`. Horas: `HH:MM:SS`. Decimales: con punto.
- Códigos DGC (`CodigoDGC`, `CodigoDGCAjena`, `CodigoCultivo`, number(16), pueden ser negativos):
  - se guardan como texto en toda la app;
  - se escriben como número en el JSON sin pasar por `Number()`.
- `IdAjena…`: entero de 1 a 10 cifras, único y estable por cada parte enviada. Se asigna solo en el servidor.
- Validaciones de texto:
  - NIF/CIF: patrón oficial de la hoja `Patrones texto`, `[A-HJP-SUV][0-9]{7}[0-9A-J]|[0-9]{8}[A-Z^IÑOU]`, más NIE `[XYZ][0-9]{7}[A-Z]`;
  - los campos de datos personales rechazan `= | * ¿ ? # @ % $`;
  - longitudes máximas del Excel, por ejemplo `Observaciones` 150 en `TratamFito`.
- Todo mensaje al usuario, en español y diciendo qué falta y dónde.
- Estructura del CLAUDE.md:
  - cada módulo tiene `controller`, `service`, `routes` y `types`, más archivos de apoyo con el prefijo del módulo;
  - la app separa `screens` (solo UI), `services`, `store` y `components`.
- Permisos:
  - registran actividades el dueño y el trabajador de la finca;
  - envían, editan o borran lo ya enviado el dueño de la explotación o un trabajador con el permiso `puede_enviar_cue`.
- Secretos (certificado, contraseña, URLs del IUWS): solo en variables de entorno o en el gestor de secretos del hosting. Nunca en el repo, que es público.
- Mensajes de commit neutros (repo público).

## Review Focus

1. Una actividad sobre parcelas de variedades distintas se parte en varias actividades CUE. Al editarla:
   - las partes que siguen conservan su `IdAjena`;
   - una parte que desaparece se envía con `Borrar: true`;
   - una parte nueva recibe un `IdAjena` nuevo.

   Test en la tarea 0.10.
2. Un `CodigoDGC` de 16 cifras o negativo sale idéntico en el JSON (`-19125`, `9007199254740993`). Test en las tareas 0.6 y 0.11.
3. Una actividad creada sin conexión y sincronizada dos veces no crea dos partes ni dos `IdAjena`. Test en la tarea 0.10.
4. Un código que desaparece del catálogo en una versión nueva deja la actividad "incompleta" con el campo señalado, sin romper el envío del resto. Test en la tarea 0.4.
5. Borrar una actividad nunca enviada no manda nada a la Junta. Borrar una aceptada manda `Borrar: true` y la deja marcada como borrada, no desaparecida, hasta la confirmación. Test en la tarea 0.12.

---

## Estructura de archivos

**Backend `backend/src/modules/explotaciones/`**
- `explotaciones.types.ts`: zod de la cabecera, tipos.
- `explotaciones.service.ts`: CRUD y permisos.
- `explotaciones.controller.ts`, `explotaciones.routes.ts`.
- `explotaciones.rea.ts`: lector de la respuesta de `exportarREA` → DGC, cultivos, titular.

**Backend `backend/src/modules/cue/`**
- `cue.types.ts`:
  - `CueSeccion`, `SECCION_POR_TIPO`, `EstadoCue` y `Aviso`;
  - los tipos del JSON de envío, `CuadernoCue`.
- `cue.bloques.types.ts`: zod de los bloques comunes (DGC, maquinaria, productos, problemática, aplicador, asesor, origen del agua, persona).
- `cue.secciones/<seccion>.types.ts`: zod de los datos de cada sección (19 archivos, uno por sección).
- `cue.secciones/<seccion>.builder.ts`: datos de la app → JSON de esa sección.
- `cue.builder.ts`: une la cabecera y las secciones en `CuadernoCue`, y parte las actividades por cultivo y variedad.
- `cue.rules.ts`: reglas condicionales (`REGLAS`).
- `cue.validator.ts`: esquema oficial (ajv) más nombres y tipos del Excel más `REGLAS`, devolviendo `Aviso[]`.
- `cue.mapa.ts`: `MAPA_CUE` (ruta oficial → origen en la app, o "no aplica" con motivo).
- `cue.iuws.ts`: cliente del IUWS (autenticación, `crear`, `comprobarEstado`, `exportarREA`, `exportarCUE`).
- `cue.estado.ts`: cálculo del estado de cada actividad.
- `cue.service.ts`, `cue.controller.ts`, `cue.routes.ts`: estado, envío, consulta.
- `cue.cola.ts`: proceso que consulta `comprobarEstado` y aplica resultados.
- `schema/BdcSix-DS-DisenoCUE_3.11.4.schema.json`: copia del esquema oficial.
- Tests junto a cada archivo, más `cue.coverage.test.ts`.

**Herramientas**
- `docs/cue/herramientas/`: los scripts que generan `campos-cuaderno-3.11.4.md`, `estructura-cuaderno-3.11.4.json` y `reglas-3.11.4.md` a partir del Excel descomprimido, con un `LEEME.md`.

**Migraciones `supabase/migrations/`**

| Migración | Qué hace |
|---|---|
| `0016_catalogos_cue.sql` | Catálogos completos y versionados |
| `0017_explotaciones.sql` | Explotaciones, permisos y enlace con fincas |
| `0018_dgcs.sql` | DGC por parcela; migra `codigo_dgc` y `codigo_cultivo_rea` |
| `0019_actividades_cue.sql` | Actividades sobre varias DGC, datos de sección, tipos nuevos |
| `0020_cue_envios.sql` | Partes, `IdAjena`, envíos y estados |
| `0021_historial_actividades.sql` | Registro de cambios |
| `0022_explotacion_recursos.sql` | Edificaciones, maquinaria y medidas preventivas de la explotación |

**App `app/src/`**
- `services/explotaciones.service.ts` y `services/cue.service.ts`.
- `components/cue/`, con los bloques comunes:
  - `DgcSelector`, `MaquinariaFields`, `ProductosFitoFields`, `ProblematicaFields`, `JustificacionesField`;
  - `AplicadorFields`, `AsesorFields`, `EficaciaField`, `OrigenAguaFields`, `PersonaFields`;
  - `EstadoCuePill`, `AvisosCue`.
- `components/cue/secciones/<Seccion>Fields.tsx`: un formulario por sección.
- `screens/ExplotacionScreen.tsx`, `screens/EnvioCueScreen.tsx`.
- Se modifican `CreateActividadScreen`, `EditActividadScreen`, `ActividadDetailScreen`, `ParcelaDetailScreen`, `EditFincaScreen` y `CatalogPicker`.

---

## Fase 0 — Cimientos

### Task 0.1: Herramientas de referencia y lista de reglas

**Files:**
- Create: `docs/cue/herramientas/xlsx-a-tsv.js`, `tsv-a-estructura.js`, `estructura-a-md.js`, `extraer-reglas.js`, `LEEME.md`
- Create: `docs/cue/reglas-3.11.4.md`
- Test: `docs/cue/herramientas/regenerar.test.js`, ejecutado con `node --test`

**Interfaces:**
- Produces:
  - `docs/cue/reglas-3.11.4.md`: tabla con una fila por regla: `id` (`R-<SECCION>-<nn>`), ruta, texto literal de la observación y tipo (`exclusion` | `al_menos_uno` | `condicional` | `entre_secciones` | `formato`).
  - Las tareas siguientes implementan exactamente esas filas.

- [ ] **Step 1:** Copiar los scripts que generaron los derivados (descomprimir el xlsx y convertir la hoja en árbol respetando las llaves `{ }`, también cuando el hijo va en la misma columna, caso `MateriaActivaFormulado`). Documentar en `LEEME.md` cómo regenerar: `Expand-Archive` del xlsx y luego los tres scripts.
- [ ] **Step 2: Test que falla.** `regenerar.test.js`: regenerar desde el xlsx da exactamente `estructura-cuaderno-3.11.4.json` (comparación profunda) y estos recuentos:
  - 402 campos;
  - 175 obligatorios;
  - 19 secciones;
  - `TratamFito.ProductosFito.MateriaActivaFormulado.MateriaActiva` existe.

  Run: `node --test docs/cue/herramientas/regenerar.test.js` → FAIL (faltan los scripts del paso 3).
- [ ] **Step 3:** `extraer-reglas.js` toma todas las observaciones del árbol que contengan `nunca`, `al menos`, `obligatorio si`, `obligatorio en caso`, `obligatorio para`, `obligatorio cuando`, `no se puede`, `no puede`, `deben` o `junto con`. Escribe `reglas-3.11.4.md`. Se revisa a mano que cada fila sea una regla real; las que no lo sean, a una sección "descartadas" con el motivo.
- [ ] **Step 4:** Run: `node --test docs/cue/herramientas/regenerar.test.js` → PASS.
- [ ] **Step 5: Commit** `docs(cue): herramientas de referencia y lista de reglas`.

### Task 0.2: Validador oficial (esquema más nombres y tipos)

**Files:**
- Create: `backend/src/modules/cue/schema/BdcSix-DS-DisenoCUE_3.11.4.schema.json` (copia literal del oficial)
- Create: `backend/src/modules/cue/cue.types.ts`, `cue.validator.ts`
- Test: `backend/src/modules/cue/cue.validator.test.ts`
- Modify: `backend/package.json` (`ajv@^8`)

**Interfaces:**
- Produces:
  - `type Aviso = { ruta: string; mensaje: string; regla?: string }`.
  - `validarEsquema(cuaderno: unknown): Aviso[]` (ajv draft-07, `allErrors`).
  - `validarNombresYTipos(cuaderno: unknown): Aviso[]`:
    - recorre el JSON contra `estructura-cuaderno-3.11.4.json`;
    - avisa de campos desconocidos, tipos y longitudes;
    - avisa de los obligatorios (`*`) ausentes y de los grupos `1`/`1..n` vacíos.
  - `validarCuaderno(cuaderno: CuadernoCue): Aviso[]`: une las anteriores y `REGLAS` (tarea 0.3).
  - `type CuadernoCue = { CUADERNO: CuadernoItem[] }`, con `CuadernoItem` tipado para la cabecera; las secciones, como `Record<string, unknown[]>` hasta su fase.

- [ ] **Step 1: Tests que fallan:**
  - `validarNombresYTipos` con `{ CUADERNO: [{ CAExplotacion: '01', IdTitular: '12345678Z', CodigoRea: 'ES014560039617', UnidadGestora: 'B99999999', ActividadesExplotacion: { TratamFito: [{ IdAjenaTratamFito: 1, FechaInicio: '28/04/2025', FechaFin: '28/04/2025', DGCs: [{ CodigoDGC: 464351 }], ProblematicaFito: {}, Justificaciones: [], IdentificadorAplicador: [], Eficacia: 2, Observacion: 'x' }] } }] }` incluye:
    - un aviso de ruta `CUADERNO[0].ActividadesExplotacion.TratamFito[0].Observacion` con mensaje que contiene `no existe`;
    - un aviso `Justificaciones` con mensaje que contiene `al menos una`.
  - Con `SemillaSiembra` (errata del ejemplo oficial) en una Cosecha da aviso `no existe`.
  - Con `CodigoSIEX: 'ABC'` da aviso de longitud 14.
  - `validarEsquema` sobre un cuaderno mínimo válido devuelve `[]`.
- [ ] **Step 2:** `cd backend && npx jest src/modules/cue/cue.validator.test.ts` → FAIL.
- [ ] **Step 3:** Implementar. Los mensajes van en español y nombran el campo como lo verá el usuario. Para eso existe `ETIQUETAS: Record<string, string>` en `cue.types.ts`, que empieza con los campos de cabecera y crece en cada fase.
- [ ] **Step 4:** el mismo comando → PASS.
- [ ] **Step 5: Commit** `feat(cue): validador del cuaderno con el esquema oficial`.

### Task 0.3: Motor de reglas

**Files:**
- Create: `backend/src/modules/cue/cue.rules.ts`
- Test: `backend/src/modules/cue/cue.rules.test.ts`

**Interfaces:**
- Consumes: `Aviso` (0.2) y `docs/cue/reglas-3.11.4.md` (0.1).
- Produces:
  - `type Regla = { id: string; seccion: CueSeccion | 'cabecera'; descripcion: string; comprobar(item: Record<string, unknown>, ctx: ContextoRegla): Aviso[] }`;
  - `ContextoRegla = { cultivoDe(codigoDgc: string): number | null; actividades: CuadernoItem['ActividadesExplotacion'] }`;
  - `REGLAS: Regla[]`;
  - ayudantes `exclusion(rutaA, rutaB)`, `alMenosUno(rutas[])` y `obligatorioSi(ruta, condicion)`.

- [ ] **Step 1: Test de cobertura de reglas que falla.** Cada `id` de `reglas-3.11.4.md` (sin las descartadas) tiene una entrada en `REGLAS`, y viceversa.
- [ ] **Step 2:** Implementar los ayudantes con sus tests:
  - `exclusion('Dosis','Cantidad')` con las dos → 1 aviso; con una → 0;
  - `alMenosUno` vacío → 1 aviso;
  - `obligatorioSi('FechaSeca', cultivo===80)`: sin `FechaSeca` y con arroz → 1 aviso; con olivar → 0.
- [ ] **Step 3:** Dar de alta en `REGLAS` las reglas de **cabecera y bloques comunes** (DGC o DGC ajena nunca ambos, `CodigoCultivo` junto con `CodigoDGC`, mismo producto y variedad en `DGCs`, ROMA/REGANIP/identificador solo uno). Las de cada sección se añaden en su fase: el test del paso 1 lleva una lista `PENDIENTES_POR_FASE` que se vacía fase a fase.
- [ ] **Step 4:** `npx jest src/modules/cue/cue.rules.test.ts` → PASS.
- [ ] **Step 5: Commit** `feat(cue): motor de reglas condicionales`.

### Task 0.4: Catálogos oficiales completos

**Files:**
- Create: `supabase/migrations/0016_catalogos_cue.sql`
- Modify: `backend/src/modules/catalogos/catalogos.types.ts`, `catalogos.service.ts`, `catalogos.controller.ts`, `catalogos.routes.ts`
- Create: `backend/src/modules/catalogos/catalogos.carga.ts`, el script de carga desde los ficheros del FEGA
- Modify: `app/src/components/CatalogPicker.tsx`, `app/src/services/catalogos.service.ts`
- Test: `catalogos.types.test.ts`, `catalogos.carga.test.ts`

**Interfaces:**
- Produces:
  - Tabla `siex_catalogos (catalogo text, codigo integer, descripcion text, fuente text, version text, vigente boolean, PRIMARY KEY (catalogo, codigo))` y tabla `siex_catalogos_versiones (catalogo, version, cargado_at)`.
  - `CATALOGOS_CUE`: lista cerrada con un nombre interno por catálogo citado en el Excel. Sale de la columna "Observaciones" y "Control de formato" y se cierra con la pregunta 3 del spec. Incluye provincias `LV-20`, municipios `CAT-10`, sistema de cultivo `LV-170` y nutrientes `CAT-870/880/890`.
  - `GET /api/catalogos?nombres=a,b`, con versión.
  - `CatalogPicker` (app) con prop `catalogo: CatalogoCue`, búsqueda y caché persistente por versión. Reemplaza la caducidad de 24 h.
- **Fuente de datos (08/12/2026):** el Excel que exporta SgaCex → "Consulta Catálogos Auxiliares" (enlace "Excel"). Exporta el catálogo completo, no solo la página. Formato: una hoja; cabecera `Código`, `Descripción`, columnas propias del catálogo (p. ej. `Problemática fitosanitaria`) y `Fecha de baja` (`dd/mm/aaaa hh:mm:ss` o vacía); códigos como número. `vigente = Fecha de baja vacía`. Las columnas propias se guardan en `extra jsonb`. Los mismos catálogos valen para integración y producción.
- Lector del xlsx sin dependencias nuevas: es un zip con `sharedStrings.xml` y `sheet1.xml`; se usa `zlib` de Node y `fast-xml-parser` (ya está).

- [ ] **Step 1: Tests que fallan:**
  - `cargarCatalogo('plagas', filas, 'v2')` marca `vigente=false` los códigos que ya no vienen y no los borra;
  - `codigosInvalidos([{catalogo:'plagas',codigo:999}])` devuelve `['plagas:999']` si no es vigente (Review Focus 4);
  - `CATALOGOS_CUE` contiene un catálogo por cada campo del árbol cuyo formato u observación diga "catálogo". Test contra `estructura-cuaderno-3.11.4.json`, con lista de excepciones justificadas.
- [ ] **Step 2:** `npx jest src/modules/catalogos` → FAIL.
- [ ] **Step 3:** Migración, carga y endpoint. App: `CatalogPicker` genérico y caché por versión.
- [ ] **Step 4:** PASS. App: `npx tsc --noEmit` sin errores.
- [ ] **Step 5: Commit** `feat(catalogos): catálogos oficiales completos y versionados`.

### Task 0.5: Explotaciones (cabecera del cuaderno)

**Files:**
- Create: `supabase/migrations/0017_explotaciones.sql`
- Create: `backend/src/modules/explotaciones/explotaciones.types.ts`, `.service.ts`, `.controller.ts`, `.routes.ts`
- Modify: `backend/src/routes.ts`
- Create: `app/src/services/explotaciones.service.ts`, `app/src/screens/ExplotacionScreen.tsx`
- Modify: `app/src/screens/EditFincaScreen.tsx` (elegir la explotación)
- Test: `explotaciones.types.test.ts`

**Interfaces:**
- Produces:
  - Tabla `explotaciones (id uuid, owner_id, nombre, entorno text check in ('integracion','produccion') default 'produccion', ca_explotacion text(2), id_titular text, codigo_rea text, unidad_gestora text, codigo_siex text null, id_cuaderno bigint null, autorizacion_estado text check in ('pendiente','autorizada','denegada'), rea_sincronizado_at timestamptz)`, con `unique(codigo_rea, entorno)`.
  - En los tests y fixtures del repo (público) solo códigos REA y NIF inventados, nunca los reales del dueño.
  - `fincas.explotacion_id uuid null` (FK).
  - `explotacion_members (explotacion_id, user_id, puede_enviar_cue boolean)`.
  - RLS: dueño y miembros leen; solo el dueño escribe.
  - `createExplotacionSchema`, con los formatos:
    - `CodigoRea` `^ES\d{12}$`;
    - `IdTitular` según los patrones oficiales;
    - `CAExplotacion` de la lista de organismos pagadores (pregunta 6);
    - `CodigoSIEX` de 14 caracteres si va.
  - `UnidadGestora`: no la escribe el usuario. Sale de `env.CUE_UNIDAD_GESTORA_CIF` (modo CUE comercial, pregunta 4).
  - Rutas `GET/POST/PATCH /api/explotaciones`, `POST /api/explotaciones/:id/fincas`.

- [ ] **Step 1: Tests que fallan:**
  - `ES01456003961` (11 cifras) → error `CodigoRea`;
  - `IdTitular` `12345678Ñ` → error;
  - `CodigoSIEX` de 13 → error;
  - uno válido completo → OK.
- [ ] **Step 2:** `npx jest src/modules/explotaciones` → FAIL.
- [ ] **Step 3:** Migración, módulo y pantalla. Las fincas existentes quedan sin explotación hasta que el dueño la cree. Mientras, sus actividades salen en estado "incompleta" con el aviso "Falta la explotación de la finca".
- [ ] **Step 4:** PASS; `npx tsc --noEmit` en backend y app.
- [ ] **Step 5: Commit** `feat(explotaciones): datos de la explotación para el cuaderno`.

### Task 0.6: DGC por parcela

**Files:**
- Create: `supabase/migrations/0018_dgcs.sql`
- Modify: `backend/src/modules/parcelas/parcelas.types.ts`, `parcelas.service.ts`
- Modify: `app/src/screens/ParcelaDetailScreen.tsx`, `EditParcelaScreen.tsx`
- Test: `parcelas.types.test.ts`

**Interfaces:**
- Produces:
  - Tabla `dgcs`:
    - `id uuid`, `parcela_id`, `orden int`;
    - `codigo_dgc text null`, `codigo_dgc_ajena text null`, `codigo_cultivo text null`;
    - `cultivo int`, `variedad int`, `sistema_explotacion char(1)`, `sist_cultivo int`;
    - `superficie_ha numeric(8,2)`, `fecha_inicio date`, `fecha_fin date null`;
    - `origen text check in ('rea','alta')`.

    Check: `codigo_dgc` o `codigo_dgc_ajena`, nunca los dos. Formato `^-?\d{1,16}$`.
  - Se migran `parcelas.codigo_dgc` y `codigo_cultivo_rea` a una DGC por parcela. Las columnas antiguas se mantienen hasta la fase 6 (no romper estructuras).
  - `type Dgc` (backend y app) con los códigos como `string`.

- [ ] **Step 1: Tests que fallan:**
  - `-19125` y `9007199254740993` pasan el zod de DGC y vuelven como el mismo string (Review Focus 2);
  - `12a` falla;
  - con `codigoDgc` y `codigoDgcAjena` a la vez → error "nunca ambos".
- [ ] **Step 2:** `npx jest src/modules/parcelas` → FAIL.
- [ ] **Step 3:** Migración, tipos y servicio. La pantalla de parcela muestra su lista de DGC (cultivo y variedad con nombre de catálogo).
- [ ] **Step 4:** PASS; `tsc` en backend y app.
- [ ] **Step 5: Commit** `feat(parcelas): DGC por parcela`.

### Task 0.7 🔒: Cliente IUWS

**Files:**
- Create: `backend/src/modules/cue/cue.iuws.ts`
- Modify: `backend/src/config/env.ts`, `backend/.env.example`
- Create: `backend/src/modules/cue/__fixtures__/` (respuestas reales del entorno de integración, anonimizadas)
- Test: `backend/src/modules/cue/cue.iuws.test.ts`

**Interfaces:**
- Produces:
  - `crearClienteIuws(config: IuwsConfig, fetchImpl = fetch)`, que devuelve:
    - `autenticar(): Promise<string>` (JWT);
    - `crear(c: CuadernoCue): Promise<{ idPeticion: string }>`;
    - `comprobarEstado(id: string): Promise<RespuestaEstado>`;
    - `exportarRea(nif: string, cif: string): Promise<unknown>`;
    - `exportarCue(...)`.
  - `RespuestaEstado = { codigoResultado: 'OK' | 'PARCIAL' | 'FALLO'; detalle: { codigo: number; descripcion: string }[]; cuadernos: unknown[] }`, ajustado a la respuesta real.
  - Variables de entorno:
    - `IUWS_BASE_URL`, `IUWS_APP_NAME`;
    - `IUWS_CERT_PFX_BASE64`, `IUWS_CERT_PASSWORD`;
    - `CUE_UNIDAD_GESTORA_CIF`.

    Todas opcionales: sin ellas, el envío responde 503 "Envío a la Junta no configurado".
- Antes de empezar: guardar en `__fixtures__` una respuesta real de cada método. Lo que no cuadre con el spec (2.2) se apunta como `Ruling:` en el ledger.

- [ ] **Step 1: Tests que fallan** (con `fetchImpl` simulado que devuelve los fixtures):
  - `crear` manda `POST /IUWS/api/crear/` con cabecera `Authorization: Bearer <jwt>` y cuerpo `{CUADERNO:[…]}`, y devuelve el `idPeticion` del fixture;
  - `comprobarEstado` traduce el fixture de FALLO a `codigoResultado: 'FALLO'` con los 7 detalles del ejemplo oficial;
  - un 401 vuelve a autenticar una vez y reintenta;
  - sin configuración → error 503 con el mensaje anterior.
- [ ] **Step 2:** `npx jest src/modules/cue/cue.iuws.test.ts` → FAIL.
- [ ] **Step 3:** Implementar: certificado cliente (mTLS) con `https.Agent` a partir del PFX en **todas** las llamadas, no solo en `comunicacion` (wiki "Autorización para invocar los métodos"), y las cabeceras `certificate-sscc`, `data-signed` e `IUWS-Consumer: SGA/IUWS` según el Anexo VI. Probado el 07-08/12/2026: el JWT llega en `resultado.detalleImportacion[0].descripcion` como `"Bearer …"`, se manda tal cual, dura un día; HTTP 200 también con `FALLO`.
- Antes de la URL de callback de productor: el registro de peticiones no debe escribir la query (`?token=`).
- [ ] **Step 4:** PASS. Prueba manual contra integración: `autenticar()` devuelve un JWT.
- [ ] **Step 5: Commit** `feat(cue): cliente del servicio IUWS`.

### Task 0.8 🔒: Importar el REA

**Files:**
- Create: `backend/src/modules/explotaciones/explotaciones.rea.ts`
- Modify: `explotaciones.service.ts`, `.controller.ts`, `.routes.ts`
- Modify: `app/src/screens/ExplotacionScreen.tsx` (botón "Traer mis recintos de la Junta")
- Test: `explotaciones.rea.test.ts`

**Interfaces:**
- Consumes: `exportarRea` (0.7) y la tabla `dgcs` (0.6).
- Produces:
  - `leerRea(respuesta: unknown): ReaExplotacion[]`, con `ReaExplotacion = { codigoRea, caExplotacion, titular: {...}, dgcs: ReaDgc[] }` y `ReaDgc = { provincia, municipio, agregado, zona, poligono, parcela, recinto, orden, codigoDgc: string, cultivos: { codigoCultivo: string; cultivo: number; variedad: number; sistemaExplotacion: string; sistCultivo: number | null; fechaInicio: string }[] }`.
  - `enlazarDgcs(parcelas, reaDgcs): { enlazadas: [...]; sinParcela: ReaDgc[]; parcelasSinDgc: Parcela[] }`, por referencia SIGPAC más orden.
  - `POST /api/explotaciones/:id/sincronizar-rea`.

- [ ] **Step 1: Tests que fallan** (fixture real y el ejemplo oficial):
  - `leerRea` acepta los dos formatos de nombres (`Codigo_Rea` y `codigoREA`) y da el mismo resultado;
  - `codigoDgc: -19125` queda como `'-19125'`;
  - dos DGC con el mismo recinto y distinto orden se enlazan a la misma parcela como dos DGC;
  - un recinto del REA sin parcela en la app sale en `sinParcela`;
  - una DGC dada de baja en el REA (`fechaBaja`) se marca con `fecha_fin` y no se borra.
- [ ] **Step 2:** `npx jest src/modules/explotaciones` → FAIL.
- [ ] **Step 3:** Implementar. La pantalla muestra el resumen (enlazadas, sin parcela, parcelas sin DGC) y deja crear parcelas desde los recintos sin parcela.
- [ ] **Step 4:** PASS. Manual con una explotación de integración.
- [ ] **Step 5: Commit** `feat(explotaciones): importar recintos del REA`.

**Hecho el 09/12/2026 (0.7 en parte y 0.8), con estas decisiones:**
- `exportarREA` funciona desde el 09/12 (respuesta del FEGA al #1387). Del cliente (0.7) solo están `autenticar` y `exportarRea`; `crear`, `comprobarEstado` y `exportarCue` esperan a la tarea 0.12, cuando haya respuestas reales que guardar como fixtures.
- Variables: `IUWS_APP_CUE` (no `IUWS_APP_NAME`), `IUWS_NIF` (NIF de la entidad, el del certificado), `IUWS_ENTORNO` y el certificado en `IUWS_CERT_PFX_BASE64` o `IUWS_CERT_PFX_PATH`. Se usa `node-forge` 1.4.4 para leer el PKCS#12 y firmar `data-signed`: Node no lee PKCS#12 por sí mismo.
- `exportarREA/{NIF}` si el titular es la propia entidad; si no, `exportarREA/{titular}_{entidad}`.
- La respuesta real usa nombres distintos a los del ejemplo del Anexo VI (`codigoREA`, `coauExplotacion`, `datosGeneralesDGC.superficieDGC`, `cultivos[].identificadorCultivo`…); `leerRea` acepta los dos. No trae `fechaBaja` ni orden: el orden es la posición dentro del recinto.
- `superficieDGC` se toma en hectáreas (el Anexo VI habla de "4 decimales para la superficie de las DGCs" y el cuaderno usa hectáreas). Los valores de la explotación de prueba (100, 200…) no se pueden contrastar: confirmar en el primer envío.
- Una DGC que ya no viene en el REA no se borra ni se cierra: se avisa en el resumen, porque puede estar en anotaciones.
- Una llamada a la Junta por explotación y minuto como mucho (la lectura se reutiliza).
- **Solo para explotaciones de pruebas.** Antes de abrirlo en producción hay que decidir cómo se comprueba que quien lo pide es el titular (por ejemplo, con `comunicacionProductor`).
- Los recintos sin parcela se pueden crear en una finca de la explotación, con el dibujo (WKT) y la superficie de la Junta.
- Pendiente: la prueba manual con la base de datos, que necesita las migraciones 0016–0022 aplicadas.

**Primer envío real (09/12/2026, peticiones 224271 y 224277):**
- `crear` y `comprobarEstado` funcionan; la Junta acepta el formato, la DGC con su cultivo, la superficie en hectáreas, el producto por número de registro, la unidad, el estado fenológico, la justificación y la eficacia.
- La problemática (plagas, enfermedades, malas hierbas y reguladores) se valida contra el **Código SIEX de los catálogos del portal SIEX del FEGA** (`descarga-csv/PLAGAS/csv`…), no contra la lista conjunta de SgaCex. El cargador acepta esos CSV y sustituyen a los de SgaCex.
- El `NumROPO` se comprueba contra un servicio del MAPA; en integración falla por un problema de su entorno. En producción hará falta un ROPO real.

### Task 0.9: Actividades sobre varias DGC

**Files:**
- Create: `supabase/migrations/0019_actividades_cue.sql`
- Modify: `backend/src/modules/actividades/actividades.types.ts`, `actividades.service.ts`
- Create: `app/src/components/cue/DgcSelector.tsx`
- Modify: `app/src/screens/CreateActividadScreen.tsx`, `EditActividadScreen.tsx`, `ActividadDetailScreen.tsx`
- Test: `actividades.types.test.ts`

**Interfaces:**
- Produces:
  - Tabla `actividad_dgcs (actividad_id, dgc_id, superficie_ha numeric(8,2) null, datos jsonb not null default '{}')`. `datos` guarda lo propio de la DGC en esa sección: `EstadoFenologico`, `ProductoCosechado`, `HuertaVivero`, `Cubiertas`…
  - `actividades.datos_cue jsonb null`: los datos de la sección, validados con el zod de la sección.
  - `actividades.explotacion_id` derivada de la finca, por trigger.
  - Tipos nuevos en el enum: `cubierta`, `pastoreo`, `analitica`, `plan_abonado`, `energia`, `actividad_agraria`, `postcosecha`, `tratamiento_edificacion`, `semilla_tratada`, `venta`. Se mantienen los actuales.
  - Migración: cada actividad existente pasa a una fila en `actividad_dgcs` con la DGC de su parcela. `parcela_id` se mantiene.
  - API: `dgcs: { dgcId: string; superficieHa?: number; datos?: object }[]` (1..n según sección) en lugar de `parcelaId`. `parcelaId` sigue aceptándose y se traduce.
  - `SECCION_POR_TIPO` en `cue.types.ts`:

    | Tipo de la app | Sección CUE |
    |---|---|
    | `tratamiento_fitosanitario` | `TratamFito` |
    | `riego` | `Riego` |
    | `poda` y `laboreo` | `LaboresCulturales` |
    | `cosecha` | `Cosecha` |
    | `abonado` | `Fertilizacion` |
    | `siembra` | `SiembraPlantacion` |
    | `otro` | `null` (no va al cuaderno) |
    | tipos nuevos | su sección |

- [ ] **Step 1: Tests que fallan:**
  - crear con `dgcs: []` en `riego` → error "al menos una parcela";
  - en `actividad_agraria` con 2 DGC → error "exactamente una";
  - `tratamiento_edificacion` con DGC → error "no lleva parcelas";
  - `parcelaId` antiguo → se convierte en `dgcs` de una sola.
- [ ] **Step 2:** `npx jest src/modules/actividades` → FAIL.
- [ ] **Step 3:** Migración, servicio y `DgcSelector`:
  - varias parcelas y sus DGC;
  - superficie por DGC, por defecto la de la DGC;
  - agrupa visualmente por cultivo y variedad, avisando "se enviará como N actividades".
- [ ] **Step 4:** PASS; `tsc` en backend y app.
- [ ] **Step 5: Commit** `feat(actividades): actividades sobre varias parcelas`.

### Task 0.10: Partes por cultivo y `IdAjena`

**Files:**
- Create: `supabase/migrations/0020_cue_envios.sql`
- Create: `backend/src/modules/cue/cue.builder.ts`
- Test: `backend/src/modules/cue/cue.builder.test.ts`

**Interfaces:**
- Produces:
  - Tabla `cue_partes`:
    - `id`, `actividad_id`, `seccion text`;
    - `clave_cultivo text` (`<cultivo>:<variedad>`, o `''` si la sección no tiene DGC);
    - `id_ajena bigint unique` (secuencia de 1 a 9999999999), `estado text`;
    - `ultimo_hash text`, `borrar boolean default false`;
    - `unique (actividad_id, clave_cultivo)`.
  - Tablas `cue_envios (id, explotacion_id, id_peticion, enviado_at, codigo_resultado, respuesta jsonb)` y `cue_envio_partes (envio_id, parte_id)`.
  - `partirPorCultivo(actividad: ActividadCue): ParteCue[]`.
  - `asignarPartes(actividadId, partes): Promise<ParteGuardada[]>`:
    - reutiliza las existentes por `clave_cultivo`;
    - crea las nuevas;
    - marca `borrar=true` las que desaparecen.
  - `construirCuaderno(explotacion: ExplotacionCue, partes: ParteConDatos[]): CuadernoCue`:
    - pone la cabecera;
    - llama al builder de cada sección (registro `BUILDERS: Partial<Record<CueSeccion, BuilderSeccion>>`);
    - escribe los códigos DGC como literales numéricos sin `Number()` (serializador propio).

- [ ] **Step 1: Tests que fallan:**
  - Una actividad sobre 3 DGC (2 de picual y 1 de hojiblanca) → 2 partes.
  - Editar quitando la hojiblanca:
    - la parte picual conserva su `id_ajena`;
    - la hojiblanca queda `borrar=true`.
  - Volver a añadirla reutiliza su `id_ajena` y `borrar=false` (Review Focus 1).
  - Llamar dos veces a `asignarPartes` con lo mismo no crea filas nuevas (Review Focus 3).
  - `construirCuaderno` con `CodigoDGC` `'9007199254740993'` produce el texto JSON `"CodigoDGC":9007199254740993` (Review Focus 2).
- [ ] **Step 2:** `npx jest src/modules/cue/cue.builder.test.ts` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat(cue): partes por cultivo e identificadores estables`.

### Task 0.11: Estado de cada actividad

**Files:**
- Create: `backend/src/modules/cue/cue.estado.ts`, `cue.service.ts`, `cue.controller.ts`, `cue.routes.ts`
- Modify: `backend/src/routes.ts`
- Create: `app/src/services/cue.service.ts`, `app/src/components/cue/EstadoCuePill.tsx`, `AvisosCue.tsx`
- Modify: `ActividadDetailScreen.tsx`, `ActividadesListScreen.tsx`
- Test: `cue.estado.test.ts`

**Interfaces:**
- Produces:
  - `type EstadoCue = 'no_aplica' | 'incompleta' | 'lista' | 'enviada' | 'aceptada' | 'rechazada' | 'borrada'`.
  - `calcularEstado(parte, avisos: Aviso[]): EstadoCue`:
    - con avisos → `incompleta`;
    - sin avisos y `ultimo_hash` distinto del actual → `lista`;
    - si no, conserva el estado.
  - `GET /api/cue/actividades/:id`: estado por parte y avisos.
  - `GET /api/cue/explotaciones/:id/resumen`: cuántas hay en cada estado y si hay que enviar antes de fin de mes.

- [ ] **Step 1: Tests que fallan:**
  - Una aceptada que se edita pasa a `lista`.
  - Una con el catálogo de su plaga caducado (`vigente=false`) pasa a `incompleta`, con un aviso que nombra el campo (Review Focus 4).
  - `otro` → `no_aplica`.
  - El JSON de prueba de la tarea 0.2 da avisos con el texto en español.
- [ ] **Step 2:** `npx jest src/modules/cue/cue.estado.test.ts` → FAIL.
- [ ] **Step 3:** Implementar. App: la etiqueta de estado y la lista de lo que falta, cada aviso con "Ir al campo".
- [ ] **Step 4:** PASS; `tsc`.
- [ ] **Step 5: Commit** `feat(cue): estado de envío por actividad`.

### Task 0.12 🔒: Envío y cola de respuestas

> **Decidir antes de empezar (revisión de la rama, 08/12/2026):**
> - **Idempotencia al crear:** una actividad creada sin conexión y reenviada por la cola crea dos filas (y dos IdAjena). Hace falta un id generado en el móvil o una clave de idempotencia, y que crear actividad + DGC sea atómico (RPC o transacción).
> - **Partes al día:** hoy `cue_partes` solo se crea y actualiza al consultar el estado de una actividad. El envío tiene que recalcular las partes de toda la explotación antes de mandar (y el resumen, contar con ellas).
> - **Borrado:** `cue_partes` se borra en cascada con la actividad, y cambiar el tipo a "otro" no marca sus partes para borrar. Elegir: borrado lógico de actividades o partes "tumba" que sobrevivan hasta que la Junta confirme el `Borrar`.
> **Decidido el 10/12/2026:**
> - **Envío manual** (lo eligió el dueño): botón "Enviar a la Junta" en la explotación que manda todo lo pendiente. Sin envíos automáticos al guardar.
> - **Borrar lo ya enviado lo borra en la Junta** (lo eligió el dueño): la actividad desaparece de la app; sus partes ya enviadas quedan como "tumba" (`actividad_id` nulo, `borrar=true`, con su `explotacion_id`) hasta que la Junta confirma el `Borrar`. Las nunca enviadas se borran con la actividad. Cambiar el tipo a uno sin sección hace lo mismo con sus partes.
> - **Idempotencia:** la app genera el `id` (UUID) de cada actividad nueva; crear con un `id` que ya existe en la misma finca devuelve la existente sin duplicar.
> - **Partes al día:** "Enviar" recalcula antes las partes de todas las actividades de la explotación.
> - **Respuestas sin bucle** (regla del entorno del FEGA): no hay proceso cada minuto. `comprobarEstado` se llama solo cuando alguien abre la pantalla de envíos o pulsa "Comprobar", como mucho una vez por envío y minuto (`cue_envios.comprobado_at`).
> - **Recordatorio del día 20:** aviso dentro de la pantalla de envíos (sin notificaciones push por ahora).
> - **Orden de despliegue:** migraciones 0016-0022 (probadas antes en una rama de Supabase, en especial el trigger de 0021) → carga de catálogos (`catalogos.carga.ts`) → backend.

**Files:**
- Create: `backend/src/modules/cue/cue.cola.ts`
- Modify: `cue.service.ts`, `cue.controller.ts`, `cue.routes.ts`
- Create: `app/src/screens/EnvioCueScreen.tsx`
- Modify: `app/src/navigation/*`
- Test: `cue.cola.test.ts`, `cue.service.test.ts`

**Interfaces:**
- Consumes: `crearClienteIuws` (0.7), `construirCuaderno` (0.10), `validarCuaderno` (0.2) y `calcularEstado` (0.11).
- Produces:
  - `POST /api/cue/explotaciones/:id/enviar`. Lo usan el dueño o quien tenga `puede_enviar_cue`.
    - Envía las partes en estado `lista` y las `borrar=true`.
    - Parte en lotes cuyo JSON no supere 2 MB.
  - `procesarRespuestas()`:
    - cada minuto, para los envíos sin resultado, llama a `comprobarEstado`;
    - asigna el resultado a cada parte con la regla que cierre el fixture real (2.2: `esValida` e `IdCuaderno` del CUADERNO devuelto, o texto de `detalleImportacion`);
    - guarda `IdCuaderno` en la explotación.
  - Aviso al usuario por cada rechazo, con el texto literal de la Junta y el campo si se puede deducir.
  - Recordatorio el día 20 de cada mes si hay partes `lista` o `incompleta` del mes anterior.

- [ ] **Step 1: Tests que fallan:**
  - un trabajador sin permiso → 403;
  - borrar una actividad nunca enviada no genera parte ni envío;
  - borrar una aceptada manda la parte con `Borrar: true` y la deja `borrada` al confirmarse (Review Focus 5);
  - 3 000 partes se dividen en lotes de JSON de menos de 2 MB;
  - con el fixture FALLO, las partes afectadas quedan `rechazada` con su `descripcion`;
  - con el fixture OK, quedan `aceptada` y se guarda `IdCuaderno`.
- [ ] **Step 2:** `npx jest src/modules/cue` → FAIL en los nuevos.
- [ ] **Step 3:** Implementar. Pantalla de envío: resumen por estado, botón "Enviar a la Junta" y lista de rechazos con su motivo.
- [ ] **Step 4:** PASS. Manual en integración: enviar un cuaderno mínimo y ver la respuesta interpretada.
- [ ] **Step 5: Commit** `feat(cue): envío a la Junta y seguimiento de respuestas`.

### Task 0.13: Registro de cambios

**Files:**
- Create: `supabase/migrations/0021_historial_actividades.sql`
- Modify: `ActividadDetailScreen.tsx` (sección "Historial")

**Interfaces:**
- Produces: tabla `actividades_historial (id, actividad_id, usuario_id, cambiado_at, antes jsonb, despues jsonb)`, rellenada por trigger en `actividades` y `actividad_dgcs`. Solo lectura para los miembros.

- [ ] **Step 1:** Test SQL, ejecutado con `execute_sql` en una rama de Supabase: actualizar una actividad crea 1 fila con `antes` y `despues`.
- [ ] **Step 2:** Comprobar que falla antes de la migración.
- [ ] **Step 3:** Migración y pantalla.
- [ ] **Step 4:** El test pasa.
- [ ] **Step 5: Commit** `feat(actividades): historial de cambios`.

### Task 0.14: Bloques comunes y prueba de cobertura

**Files:**
- Create: `backend/src/modules/cue/cue.bloques.types.ts`, `cue.mapa.ts`, `cue.coverage.test.ts`
- Create: los componentes de `app/src/components/cue/` de la estructura (excepto `DgcSelector`, hecho en la 0.9)
- Test: `cue.bloques.types.test.ts`

**Interfaces:**
- Produces:
  - zod de los bloques:
    - `maquinariaSchema` (TipoMaquinariaUNE, Potencia, UnidadesMedida, TipoEnergia, NumRepeticiones entero, Duracion entera, HorasUtilizacion);
    - `productoFitoSchema` (Dosis xor Cantidad; MateriaActivaFormulado obligatorio si TipoProducto=4);
    - `problematicaSchema` (al menos una);
    - `justificacionesSchema`;
    - `aplicadorSchema` (ROPO; ROMA xor REGANIP xor IdEquipoAplicador; AplicacionManual obligatorio);
    - `asesorSchema`, `eficaciaSchema`, `origenAguaSchema`;
    - `personaSchema` (NIF con patrón oficial, caracteres prohibidos, provincia `LV-20` y municipio `CAT-10` INE, CP de 5 cifras, país).
  - Cada bloque de la app recibe `value` y `onChange` con el tipo de su zod.
  - `MAPA_CUE: Record<string, { origen: string } | { noAplica: string }>`.
  - `cue.coverage.test.ts`: para cada hoja de `estructura-cuaderno-3.11.4.json`, `MAPA_CUE[ruta]` existe, salvo las secciones de `SECCIONES_PENDIENTES`. Esa lista empieza con las 19 y se vacía fase a fase. Al final de la fase 5 tiene que estar vacía.

- [ ] **Step 1: Tests que fallan:**
  - un producto con `Dosis` y `Cantidad` a la vez → error;
  - `TipoProducto: 4` sin materia activa → error;
  - un aplicador con ROMA y REGANIP a la vez → error;
  - una persona con NIF `X1234567L` → OK, y con nombre `Pepe#1` → error;
  - la prueba de cobertura con la cabecera mapeada y las 19 secciones en `SECCIONES_PENDIENTES` → PASS, y falla si se quita una entrada de cabecera.
- [ ] **Step 2:** `npx jest src/modules/cue` → FAIL.
- [ ] **Step 3:** Implementar los bloques (backend y app).
- [ ] **Step 4:** PASS; `tsc` en la app.
- [ ] **Step 5: Commit** `feat(cue): bloques comunes y prueba de cobertura`.

### Task 0.15 🔒: Cierre de la fase 0

- [ ] Explotación de prueba enlazada con su REA de integración.
- [ ] Envío de un cuaderno mínimo y respuesta interpretada.
- [ ] Rellenar en el ledger las respuestas a las preguntas 1, 2, 6 y 7 del spec, y ajustar las tareas afectadas con `Ruling:`.
- [ ] `npm test` del backend en verde y `tsc` de backend y app.

---

## Plantilla de sección (fases 1 a 5)

Cada sección se hace con esta misma tarea. Lo único que cambia es el bloque "Específico" de cada una.

**Files:**
- Create: `backend/src/modules/cue/cue.secciones/<seccion>.types.ts`, `<seccion>.builder.ts`
- Create: `<seccion>.test.ts`
- Create: `app/src/components/cue/secciones/<Seccion>Fields.tsx`
- Modify:
  - `cue.rules.ts` (las reglas de la sección);
  - `cue.mapa.ts` (sus rutas);
  - `cue.coverage.test.ts` (quitar la sección de `SECCIONES_PENDIENTES`);
  - `cue.types.ts` (`ETIQUETAS` de sus campos);
  - `cue.builder.ts` (registrar el builder);
  - `CreateActividadScreen`, `EditActividadScreen` y `ActividadDetailScreen` (mostrar los campos del tipo).

**Interfaces:**
- Produces:
  - `<seccion>DatosSchema` (zod de `actividades.datos_cue` para ese tipo) con **todos** los campos de la sección en `docs/cue/campos-cuaderno-3.11.4.md`:
    - nombres internos en camelCase español;
    - mismas longitudes, tipos y obligatoriedad (los obligatorios, `.optional()` en el guardado y exigidos en la validación de envío);
  - `construir<Seccion>(parte: ParteConDatos): Record<string, unknown>`.

**Steps:**
- [ ] **Step 1: Tests que fallan:**
  - un ejemplo completo escrito para la sección, con todos los campos y grupos rellenos, construye un JSON que `validarCuaderno` deja sin avisos;
  - cada regla de la sección en `reglas-3.11.4.md`, con su caso bueno y su caso malo;
  - la prueba de cobertura sin la sección en `SECCIONES_PENDIENTES`.
- [ ] **Step 2:** `npx jest src/modules/cue` → FAIL.
- [ ] **Step 3:** Tipos, builder, reglas, mapa y etiquetas.
- [ ] **Step 4:** Formulario de la app con los bloques comunes. Los campos condicionados al cultivo (arroz 80, remolacha 82, huerta y vivero) solo se ven si la DGC elegida lo requiere.
- [ ] **Step 5:** `npx jest` PASS y `tsc` de backend y app.
- [ ] **Step 6 🔒:** Envío en integración de una actividad real de la sección → `aceptada`.
- [ ] **Step 7: Commit** `feat(cue): sección <Seccion>`.

---

## Fase 1 — Tratamientos fitosanitarios

### Task 1.1: TratamFito (plantilla de sección)

Específico:
- **Los 47 campos.** Incluye, además de lo ya conocido:
  - `HoraTratamiento`, `FechaSeca` (arroz) y `Actividad` (sobre la cubierta, 0 o 1);
  - `OtrasActuacionesFito`: TipoMedida, Cantidad y Unidad solo para OCB, banker, mallas, biológicos y trampas; NumRegistroMDF solo para OCB, banker y trampas cromotrópicas; BuenasPracticas;
  - aplicadores 1..n con equipo completo;
  - `AsesorValidacion` completo.
- **`MateriaActiva`:** anidada en `MateriaActivaFormulado`, como en el Excel y el ejemplo, salvo que la pregunta 2 diga lo contrario.
- **"Al menos una otra actuación o un producto":** regla de la sección.
- **`IdentificadorAplicador`:** el aplicador habitual se puede guardar en la explotación para no reescribirlo.

### Task 1.2: Pasar los tratamientos existentes al formato nuevo

**Files:**
- Create: `backend/src/modules/cue/cue.migracion-fito.ts`
- Test: `cue.migracion-fito.test.ts`
- Modify: `EditActividadScreen` (aviso "Revisa este tratamiento")

**Interfaces:**
- Produces: `migrarFitosanitario(antiguo: Fitosanitario): { datos: TratamFitoDatos; pendientes: string[] }`. Copia los campos que tienen equivalente (`siexProblematica`, `siexJustificacion`, ROPO, ROMA, asesor…). Lo que era texto libre sin código (plaga, justificación, eficacia) queda en `pendientes`, con el texto original visible para que el usuario elija el código. Sugerencia por coincidencia de nombre con el catálogo.

- [ ] **Step 1: Test que falla.** Un tratamiento antiguo con `plagaObjetivo: 'Mosca del olivo'` y sin `siexProblematica` da `pendientes` con la problemática y la sugerencia del código del catálogo de plagas cuyo nombre contenga "mosca del olivo". `operadorRopo` pasa a `IdentificadorAplicador[0].AplicadorEmpresa.NumROPO`.
- [ ] **Step 2:** `npx jest src/modules/cue/cue.migracion-fito.test.ts` → FAIL.
- [ ] **Step 3:** Implementar. Se ejecuta al abrir o editar. No se borra el JSON antiguo, `fitosanitario`.
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat(cue): pasar tratamientos existentes al formato del cuaderno`.

### Task 1.3: MedidaPreventivaCultural

**Files:**
- Create: `supabase/migrations/0022_explotacion_recursos.sql` (tablas `explotacion_medidas_preventivas (explotacion_id, campana_id, id_medida)`, `explotacion_edificaciones` y `explotacion_maquinaria`, estas dos para fases posteriores)
- Modify: `explotaciones.*`, `cue.builder.ts` (`DatosExplotacion.MedidaPreventivaCultural`), `cue.mapa.ts`, `ExplotacionScreen`
- Test: `explotaciones.types.test.ts`, `cue.builder.test.ts`

- [ ] **Step 1: Tests que fallan.** Dos medidas en la campaña salen en `DatosExplotacion.MedidaPreventivaCultural` con `IdMedidaPreventCultural`, y un código fuera del catálogo da error.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementar. En la explotación: "Medidas de gestión integrada de plagas de esta campaña", con selector de catálogo.
- [ ] **Step 4:** PASS. Cobertura: `DatosExplotacion.MedidaPreventivaCultural` fuera de pendientes.
- [ ] **Step 5 🔒:** Aceptada en integración.
- [ ] **Step 6: Commit** `feat(cue): medidas preventivas de la explotación`.

---

## Fase 2 — Cosecha y venta

### Task 2.1: Cosecha (plantilla de sección)

Específico:
- `CosechaSiega` (1 cosecha, 0 siega).
- `DGCs[].ProductoCosechado` y `Cubiertas` van en `actividad_dgcs.datos`.
- `FinalidadCosecha`, `DestinoRestoVeg`, `GestionInsumos`, `SemillasSiembra`, `Plantas`, `SinCosechado`, `DepositadoSuelo`.
- Maquinaria.

### Task 2.2: ComercializacionVD (plantilla de sección)

Específico:
- Tipo `venta`.
- `DGCs` 0..n (opcional).
- Comprador con `PersonaFields`.
- `TipoVenta` (1 venta de cosecha comercializada, 0 venta directa).

### Task 2.3: Tickets de almazara → venta y cosecha

**Files:**
- Modify: `backend/src/modules/tickets/tickets.service.ts`, `tickets.controller.ts`, `tickets.routes.ts`
- Modify: `app/src/screens/TicketDetailScreen.tsx`
- Test: `tickets.types.test.ts`

**Interfaces:**
- Produces: `POST /api/tickets/:id/proponer-cuaderno`. Devuelve dos borradores, sin guardar:
  - una actividad `venta`: comprador = almazara (NIF si el OCR o el usuario lo tienen), `NumFactura` = nº de ticket, `Cantidad` = kg de aceituna, `Unidad` = código de kg del catálogo, fechas = fecha del ticket;
  - una `cosecha` sobre la parcela del ticket si se conoce.

  El usuario los revisa y guarda.

- [ ] **Step 1: Test que falla.** Un ticket con `corrected.kgAceituna=2491`, `numeroTicket='9276'` y `fecha='2026-03-11'` propone una venta con `Cantidad 2491`, `NumFactura '9276'` y `FechaInicio`/`FechaFin` `'11/03/2026'` en el JSON construido.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementar. Botón "Pasar al cuaderno" en el detalle del ticket confirmado.
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat(tickets): proponer venta y cosecha desde el ticket`.

---

## Fase 3 — Abonado y análisis

### Task 3.1: Fertilizacion (plantilla de sección)

Específico:
- Los 58 campos.
- `MaterialFertilizante` y `AplicacionMaterialFertilizante` obligatorios salvo la buena práctica de abonado en verde.
- Suministrador: `NifEmpresa`, `REGA` y `NIMA` son excluyentes.
- `EquipoAplicador`: ROMA xor REGFER.
- `Fertirrigacion` obligatoria si es regadío o si lo indica la buena práctica. Cantidad o Dosis de riego.

### Task 3.2: PlanAbonado (plantilla de sección)

Específico:
- Tipo `plan_abonado`, uno por campaña y DGC.
- `Herramienta`.
- Asesor REGFER.

### Task 3.3: Analitica (plantilla de sección)

Específico:
- `DGCs` 0..n.
- Laboratorio con NIF (9).
- `ParametrosSuelo` solo si el material es suelo.

---

## Fase 4 — Riego, labores, cubierta y pastoreo

### Task 4.1: Riego (plantilla de sección)

Específico:
- Sistema de riego (catálogo de la pregunta 3).
- Origen del agua.
- Contador.
- Buenas prácticas.

### Task 4.2: LaboresCulturales (plantilla de sección)

Específico:
- Los tipos `poda` y `laboreo` de la app fijan un `TipoLabor` por defecto (catálogo de la pregunta 3); el usuario puede cambiarlo.
- `DepositadoSueloPoda` y `DepositadoSueloDesb`.
- Cubiertas por DGC.

### Task 4.3: DatosCubierta (plantilla de sección)

Específico:
- Tipo `cubierta`.
- `ActividadCubierta` 1..n, con fecha cada una.
- Anchuras.

### Task 4.4: Pastoreo (plantilla de sección)

Específico:
- Regla "no pueden ser los dos No" entre `AnimalesTerceros` y `AnimalesPropios`.
- Animales con REGA, número y especie.

---

## Fase 5 — Resto de actividades y cambios en recintos

### Task 5.1: SiembraPlantacion (plantilla de sección)

Específico:
- `MarcoPlantacion` y `DensidadPlantacion` obligatorios si es plantación (0).
- `FechaInundacion` (arroz 80) y `UnidadesRemolacha` (82) condicionados al cultivo.
- Maquinaria con los 6 campos obligatorios (lo más estricto, 2.1).
- `Cantidad` obligatoria (esquema).

### Task 5.2: UsoSemillaTratada (plantilla de sección)

Específico:
- Enlace opcional a su siembra (`IdAjenaSiembraPlant` = `id_ajena` de la parte de siembra).
- `ProductosFito` obligatorio si el tratamiento es 2 o 3.
- `NumeroLote` obligatorio si el tratamiento es a. o b.
- `Eficacia` obligatoria (esquema).

### Task 5.3: EnergiaUtilizada (plantilla de sección)

### Task 5.4: ActividadAgraria (plantilla de sección)

Específico:
- Una sola DGC con cultivo y variedad.
- `IdAjena` en cada `DetalleActividad`: una parte por detalle en `cue_partes`, con `clave_cultivo` = id del detalle.
- **Reglas entre secciones** (spec, sección 5): cada detalle exige otra actividad de la misma explotación que coincida en fechas.

  | Detalles | Actividad que exige |
  |---|---|
  | 3, 29 y 30 | Pastoreo |
  | 1, 7 y 28 | Siembra o plantación |
  | 2, 4, 5, 6, 8, 9, 24 y 31 | Cosecha |
  | 19 y 20 | Cubierta, con la fecha de establecimiento igual al inicio |

  El aviso dice cuál falta y deja crearla con las fechas ya puestas.

### Task 5.5: TratamientosPostCosecha (plantilla de sección)

Específico:
- Sin DGC.
- `ProductoVegetal` y `Cantidad` en kg.
- Bloques fitosanitarios comunes.

### Task 5.6: TratamientosEdifInstalaciones (plantilla de sección)

Específico:
- Sin DGC.
- `Edificaciones` 1..n desde `explotacion_edificaciones` (tarea 1.3), con volumen o superficie y unidad.
- Pantalla de la explotación para dar de alta naves y almacenes.

### Task 5.7: AltaDGC y CambioCultivoDGC

**Files:**
- Modify: `cue.builder.ts` (`DatosExplotacion.AltaDGC` y `CambioCultivoDGC`), `cue.mapa.ts`, `cue.rules.ts`, `parcelas.service.ts`
- Modify: `ParcelaDetailScreen` ("Esta parcela no está en el REA: darla de alta", "Cambiar cultivo")
- Test: `cue.builder.test.ts`

**Interfaces:**
- Produces:
  - Las DGC con `origen='alta'` y sin enviar salen en `AltaDGC`, con `CodigoDGCAjena` (secuencia propia), referencia SIGPAC completa, cultivo, variedad, sistema y fechas.
  - Un cambio de cultivo o variedad en una DGC del REA crea una fila en `dgcs` y sale en `CambioCultivoDGC`.

- [ ] **Step 1: Tests que fallan:**
  - una parcela sin DGC del REA da de alta una DGC ajena que sale en `AltaDGC` con los 13 obligatorios;
  - las actividades sobre ella usan `CodigoDGCAjena`;
  - un cambio de variedad sale en `CambioCultivoDGC` con `CodigoDGC` y `CodigoCultivo`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** PASS. Cobertura: `SECCIONES_PENDIENTES` vacía, **los 402 campos cubiertos o justificados**.
- [ ] **Step 5 🔒:** Aceptadas en integración.
- [ ] **Step 6: Commit** `feat(cue): alta de recintos y cambios de cultivo`.

---

## Fase 6 — Producción

### Task 6.1: Paso a producción

- [ ] Certificado de la empresa y alta del CUE comercial hechos. Variables `IUWS_*` de producción en el gestor de secretos del hosting.
- [ ] `IUWS_BASE_URL` de producción. Prueba con una explotación propia autorizada.
- [ ] Pantalla de ayuda: cómo autoriza el titular a la empresa en la Junta.
- [ ] Seguimiento de los primeros envíos reales: cada rechazo se revisa y, si es un fallo nuestro, se corrige con su test.
- [ ] Quitar las columnas antiguas (`parcelas.codigo_dgc` y `codigo_cultivo_rea`, `actividades.fitosanitario`) en una migración posterior, cuando ya no se usen.
