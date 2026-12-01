# Catálogos SIEX en tratamientos — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** que cada tratamiento fitosanitario y cada parcela guarden los códigos oficiales (SIEX/REA) que exige el servicio IUWS de la Junta, elegidos de catálogos oficiales y validados en el backend.

**Architecture:**
- Supabase: una tabla `siex_catalogos` (solo lectura) y dos columnas nuevas en `parcelas`.
- Backend: un módulo `catalogos` que sirve y valida códigos. `actividades` valida los códigos nuevos dentro del jsonb `fitosanitario` y `cde` informa de qué falta para IUWS.
- App: carga los catálogos con caché offline y los muestra en un `CatalogPicker` dentro del formulario fitosanitario.

**Tech Stack:** Node/Express/TS + zod + jest, Supabase (Postgres, RLS), React Native (Expo SDK 54).

**Spec:** `docs/superpowers/specs/2026-11-30-catalogos-siex-design.md`

## Global Constraints
- Estructura del módulo backend: `catalogos.controller.ts`, `catalogos.service.ts`, `catalogos.routes.ts`, `catalogos.types.ts`. No se crean otros ficheros salvo tests.
- Solo se añaden campos: no se renombra ni se elimina ninguno de los que ya existen en `fitosanitario` ni en `parcelas`.
- Ningún código se inventa ni se rellena por defecto. Un código que no está en `siex_catalogos` se rechaza con un `BadRequestError` en español.
- Los códigos DGC y de cultivo del REA son texto: `^[0-9]{1,16}$`. No se convierten a number.
- Valores de `catalogo`: `enfermedad`, `plaga`, `mala_hierba`, `regulador`, `justificacion`, `tipo_producto`, `unidad`, `eficacia`, `estado_fenologico`.
- No se añaden librerías nuevas.
- Mensajes al usuario en español.

## Review Focus
1. **Catálogos sin cargar (tabla vacía).** Se puede guardar un tratamiento sin códigos y el picker muestra "Catálogos oficiales sin cargar". Lo cubren los tests de la Task 2 y la Task 6.
2. **Tratamiento antiguo con un código que ya no está en el catálogo.** Editar otro campo no debe fallar. Solo se validan los códigos nuevos respecto a lo guardado (Task 3, test `onlyNewCodigos`).
3. **DGC de 16 dígitos.** Se guarda y se lee sin perder precisión (Task 4, test de schema con `'9999999999999999'`).
4. **DGC pegado con espacios.** Se recorta. Si lleva letras, se rechaza con un mensaje en español (Task 4).
5. **Sin conexión y catálogo nunca descargado.** El formulario sigue funcionando y el picker avisa, sin romperse (Task 6).

---

### Task 1: Migraciones de base de datos

**Files:**
- Create: `supabase/migrations/0012_parcelas_rea.sql`
- Create: `supabase/migrations/0013_siex_catalogos.sql`

- [ ] **Step 1: `0012`.**
  - `alter table public.parcelas add column codigo_dgc text, add column codigo_cultivo_rea text;`
  - Añadir un CHECK por columna: `col is null or col ~ '^[0-9]{1,16}$'`.
- [ ] **Step 2: `0013`.**
  - Crear la tabla `public.siex_catalogos`:
    - `catalogo text not null` con CHECK sobre los 9 valores de las Global Constraints;
    - `codigo integer not null check (codigo > 0)`;
    - `descripcion text not null`;
    - `fuente text not null`;
    - `version text not null`;
    - `primary key (catalogo, codigo)`.
  - RLS: activar RLS y crear una policy `select` para `authenticated` con `using (true)`. No crear policies de escritura.
- [ ] **Step 3: Aplicar las dos migraciones al proyecto Supabase.**
  - Usar `apply_migration` del MCP de Supabase con los nombres `0012_parcelas_rea` y `0013_siex_catalogos`.
  - Verificar con `select column_name from information_schema.columns where table_name in ('parcelas','siex_catalogos')`.
- [ ] **Step 4: Commit** `feat(db): códigos REA en parcelas y tabla de catálogos SIEX`.

### Task 2: Módulo backend `catalogos`

**Files:**
- Create: `backend/src/modules/catalogos/catalogos.{types,service,controller,routes}.ts`
- Create: `backend/src/modules/catalogos/catalogos.service.test.ts`
- Modify: `backend/src/routes.ts`, para montar `apiRouter.use('/catalogos', catalogosRoutes)`.

**Interfaces:**
- Produces (types):
  - `SIEX_CATALOGOS` (tupla `as const` con los 9 valores);
  - `type SiexCatalogo`;
  - `interface CodigoRef { catalogo: SiexCatalogo; codigo: number }`;
  - `interface SiexCatalogoItem { codigo: number; descripcion: string }`;
  - `type SiexCatalogos = Record<SiexCatalogo, SiexCatalogoItem[]>`.
- Produces (service):
  - `findUnknownCodigos(refs: CodigoRef[], known: Set<string>): CodigoRef[]` es una función pura; las claves del set son `` `${catalogo}:${codigo}` ``.
  - `catalogosService.getSiex(): Promise<{ version: string | null; catalogos: SiexCatalogos }>`
  - `catalogosService.assertCodigos(refs: CodigoRef[]): Promise<void>` lanza `BadRequestError('Código oficial no válido: <catalogo> <codigo>.', 'SIEX_CODIGO_INVALIDO')`.
- Ruta: `GET /api/catalogos/siex` con `requireAuth`. Si la tabla está vacía, responde 200 con todos los catálogos vacíos y `version: null`.

- [ ] **Step 1: Tests de `findUnknownCodigos`.**
  - Con `known = new Set(['plaga:12'])`, `[{catalogo:'plaga',codigo:12}]` devuelve `[]`.
  - `[{catalogo:'plaga',codigo:13}]` devuelve ese mismo elemento.
  - `[]` devuelve `[]`.
  - Un set vacío con una ref devuelve esa ref.
- [ ] **Step 2: Ejecutar** `npx jest catalogos`. Debe fallar porque el módulo no existe.
- [ ] **Step 3: Implementar types, service, controller y routes** siguiendo el patrón de `cde`.
  - `getSiex` agrupa las filas por `catalogo` e inicializa los 9 a `[]`.
  - `assertCodigos` hace una sola consulta `in` por los catálogos implicados y llama a `findUnknownCodigos`.
  - Si `refs` está vacío, no consulta nada.
- [ ] **Step 4: `npx jest` y `npx tsc --noEmit` en verde.** Con el backend en marcha, `curl -H "Authorization: Bearer x" localhost:3000/api/catalogos/siex` debe dar 401 en español.
- [ ] **Step 5: Commit** `feat(catalogos): servir y validar códigos SIEX`.

### Task 3: Códigos SIEX en `fitosanitario` (backend)

**Files:**
- Modify: `backend/src/modules/actividades/actividades.types.ts` (`fitosanitarioSchema`)
- Modify: `backend/src/modules/actividades/actividades.service.ts` (`create`, `update`)
- Modify: `backend/src/modules/catalogos/catalogos.service.ts`, para añadir `siexCodigosOf` y `onlyNewCodigos`.
- Test: `backend/src/modules/actividades/actividades.types.test.ts` (nuevo) y `catalogos.service.test.ts`.

**Interfaces:**
- Consumes: `CodigoRef`, `catalogosService.assertCodigos` (Task 2).
- Produces:
  - Campos opcionales en `Fitosanitario`:
    - `siexProblematica?: { tipo: 'enfermedad'|'plaga'|'mala_hierba'|'regulador'; codigo: number }[] | null` (entre 1 y 20 elementos si viene);
    - `siexJustificacion?: number[] | null` (entre 1 y 10 elementos);
    - `siexTipoProducto?`, `siexUnidad?`, `siexEficacia?`, `siexEstadoFenologico?: number | null`.
  - Todos los números son `int().positive()`.
  - `siexCodigosOf(f: Fitosanitario | null): CodigoRef[]` traduce cada campo a su catálogo: el `tipo` de la problemática da el catálogo, y `siexJustificacion` va a `justificacion`.
  - `onlyNewCodigos(next: CodigoRef[], prev: CodigoRef[]): CodigoRef[]`

- [ ] **Step 1: Tests.**
  - El schema acepta un fitosanitario antiguo sin campos `siex*`.
  - Rechaza `siexUnidad: 0`, `siexUnidad: 1.5` y `siexProblematica: [{tipo:'virus',codigo:1}]`.
  - `siexCodigosOf` de `{siexProblematica:[{tipo:'plaga',codigo:12}], siexUnidad:4}` devuelve `[{catalogo:'plaga',codigo:12},{catalogo:'unidad',codigo:4}]`.
  - `onlyNewCodigos([a,b],[a])` devuelve `[b]`.
- [ ] **Step 2: Ejecutar y comprobar que falla.**
- [ ] **Step 3: Implementar.**
  - `create` llama a `assertCodigos(siexCodigosOf(input.fitosanitario ?? null))` antes del insert.
  - `update`, si `input.fitosanitario !== undefined`, llama a `assertCodigos(onlyNewCodigos(siexCodigosOf(input.fitosanitario), siexCodigosOf(row.fitosanitario)))`.
- [ ] **Step 4: `npx jest` y `npx tsc --noEmit` en verde.**
- [ ] **Step 5: Commit** `feat(actividades): códigos SIEX validados en tratamientos`.

### Task 4: Códigos REA en parcelas (backend)

**Files:**
- Modify: `backend/src/modules/parcelas/parcelas.types.ts`, `parcelas.service.ts`
- Test: `backend/src/modules/parcelas/parcelas.types.test.ts` (nuevo)

**Interfaces:**
- Produces:
  - `reaCodeSchema`: `z.string().trim().regex(/^[0-9]{1,16}$/, 'Solo números, hasta 16 cifras.')`.
  - `codigoDgc` y `codigoCultivoRea`, opcionales y nullable, en `createParcelaSchema` y `updateParcelaSchema`.
  - Campos `codigoDgc: string | null` y `codigoCultivoRea: string | null` en `Parcela`, y `codigo_dgc` / `codigo_cultivo_rea` en `ParcelaRow` y en `PARCELA_COLUMNS`.

- [ ] **Step 1: Tests.**
  - `updateParcelaSchema.parse({codigoDgc:' 9999999999999999 '})` devuelve `'9999999999999999'`.
  - Rechaza `'12A4'` con el mensaje `'Solo números, hasta 16 cifras.'`.
  - Rechaza 17 cifras.
  - Acepta `null`.
- [ ] **Step 2: Ejecutar y comprobar que falla.**
- [ ] **Step 3: Implementar** el mapeo en `toParcela`, en el insert de `create` y en el patch de `update`.
- [ ] **Step 4: `npx jest` y `npx tsc --noEmit` en verde.**
- [ ] **Step 5: Commit** `feat(parcelas): código DGC y de cultivo del REA`.

### Task 5: Avisos IUWS en la previsualización CDE (backend)

**Files:**
- Modify: `backend/src/modules/cde/cde.builder.ts`, `cde.types.ts`, `cde.service.ts`
- Test: `backend/src/modules/cde/cde.builder.test.ts`

**Interfaces:**
- Consumes: los campos de las Task 3 y 4.
- Produces:
  - `iuwsMissing(f: Fitosanitario, p: Parcela): string[]` devuelve los textos en este orden:
    - "Falta el código DGC de la parcela (REA)."
    - "Falta el código de cultivo de la parcela (REA)."
    - "Falta la problemática con código oficial."
    - "Falta la justificación con código oficial."
    - "Falta el tipo de producto con código oficial."
    - "Falta la unidad con código oficial."
    - "Falta la eficacia con código oficial."
  - `CdeBuildResult` y `CdePreview` ganan `iuwsProblems: CdeProblem[]`. Su `fixIn` es `'parcela'` si solo faltan los códigos REA y `'actividad'` en cualquier otro caso.
  - El CSV no cambia y `iuwsProblems` no bloquea `csv`.

- [ ] **Step 1: Tests.**
  - Un tratamiento completo para CSV pero sin códigos da `csv !== null` y un `iuwsProblems` de longitud 1 con los 7 mensajes.
  - Con todos los códigos y la parcela con DGC y cultivo, `iuwsProblems` es `[]`.
  - El estado fenológico ausente no genera aviso.
- [ ] **Step 2: Ejecutar y comprobar que falla.**
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: `npx jest` y `npx tsc --noEmit` en verde.**
- [ ] **Step 5: Commit** `feat(cde): avisar de códigos que faltan para enviar a la Junta`.

### Task 6: App — servicio de catálogos y `CatalogPicker`

**Files:**
- Create: `app/src/services/catalogos.service.ts`, `app/src/components/CatalogPicker.tsx`
- Modify: `app/src/services/actividades.service.ts` (interface `Fitosanitario`, con los mismos campos `siex*` de la Task 3)

**Interfaces:**
- Produces:
  - `catalogosService.getSiex(): Promise<CacheResult<{version: string|null; catalogos: SiexCatalogos}>>` usa `withOfflineCache` con la clave `'catalogos:siex'`.
  - Los tipos `SiexCatalogo`, `SiexCatalogoItem` y `SiexCatalogos` son espejo de la Task 2.
  - `CatalogPicker` recibe `{ label: string; items: SiexCatalogoItem[]; value: number[]; onChange(v: number[]): void; multiple?: boolean; loading?: boolean; optional?: boolean }`.
    - Muestra la selección como `Chip` con "código · descripción".
    - Al pulsar abre un `Modal` con `SearchField`, que filtra por descripción o código sin distinguir mayúsculas ni tildes.
    - Con `items` vacío y `!loading`, muestra "Catálogos oficiales sin cargar" sin dejar abrir la lista.
  - Selección simple: `value` tiene 0 o 1 elemento.

- [ ] **Step 1: Implementar el servicio y el componente.**
- [ ] **Step 2: `npx tsc --noEmit` en `app` en verde.**
- [ ] **Step 3: Commit** `feat(app): catálogos SIEX con caché y selector con buscador`.

### Task 7: App — formulario fitosanitario, parcelas y ventana CDE

**Files:**
- Modify: `app/src/components/FitosanitarioFields.tsx`
  - `FitosanitarioDraft`, `EMPTY_FITOSANITARIO_DRAFT`, `fitosanitarioToDraft`, `parseFitosanitarioDraft`;
  - una `FormSection` nueva: icono `"bank-outline"`, título "Códigos oficiales (Junta)" y hint "Necesarios para enviar el tratamiento al Cuaderno Digital por internet."
- Modify: `app/src/services/parcelas.service.ts`, `app/src/screens/CreateParcelaScreen.tsx`, `EditParcelaScreen.tsx`. Ahí van los campos "Código DGC (REA)" y "Código de cultivo (REA)", con `keyboardType="number-pad"` y la ayuda "Lo ves en SGA CEX o en REAFA, en los datos del recinto."
- Modify: `app/src/services/cdeExport.service.ts` (`iuwsProblems`), `app/src/components/CdeExportModal.tsx`. El bloque "Envío a la Junta" lista los avisos. Si `iuwsProblems` está vacío, dice "Listo para enviar cuando la app esté dada de alta en la Junta."

**Interfaces:**
- Consumes: `CatalogPicker`, `catalogosService` (Task 6) y `iuwsProblems` (Task 5).
- Draft: cada campo `siex*` se guarda como `number[]` y la problemática como `{tipo, codigo}[]`. `parseFitosanitarioDraft` convierte una lista vacía en `null`, así que nunca hay códigos por defecto.
- La problemática se elige con cuatro pickers múltiples: Enfermedades, Plagas, Malas hierbas, Reguladores y otros.

- [ ] **Step 1: Implementar.**
- [ ] **Step 2: `npx tsc --noEmit` en `app` en verde.**
- [ ] **Step 3: Verificar en el navegador a 375×812.**
  - Crear un tratamiento: la sección aparece y con la tabla vacía dice "Catálogos oficiales sin cargar".
  - Se puede guardar sin códigos.
  - En Editar parcela, un DGC con letras muestra el error y uno de 16 cifras se guarda.
  - La ventana CDE muestra el bloque "Envío a la Junta".
- [ ] **Step 4: Commit** `feat(app): códigos oficiales en tratamientos y parcelas`.

### Task 8 (bloqueada hasta tener los ficheros): cargar los catálogos oficiales
- [ ] Con los CSV que descargue el usuario del portal del FEGA, generar `supabase/migrations/0014_siex_catalogos_datos.sql`:
  - un `insert ... on conflict (catalogo, codigo) do update set descripcion = excluded.descripcion, version = excluded.version`;
  - `fuente` = nombre del fichero y `version` = fecha del fichero.
  - El script del conversor va al scratchpad, no al repo.
- [ ] Aplicar y verificar con un `count(*)` por `catalogo`, y comparar con el número de filas de cada CSV.
- [ ] Verificar en el navegador que los pickers muestran los valores y que el backend rechaza un código inexistente.
- [ ] Commit `feat(db): datos de catálogos SIEX (FEGA <fecha>)`.
