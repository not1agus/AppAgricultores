# Fase 2 del cuaderno de la Junta: cosecha y venta — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Las actividades `cosecha` y `venta` se envían a la Junta con todos los campos de las secciones `Cosecha` y `ComercializacionVD`, y un ticket de almazara confirmado propone las dos anotaciones ya rellenas.

**Architecture:** Mismo camino que `TratamFito` (fase 1): esquema de `datos_cue` y de los datos por DGC en `cue.secciones/<seccion>.types.ts`, traducción a nombres oficiales en `<seccion>.builder.ts`, registro en `DATOS_POR_SECCION`, `BUILDERS` y `DATOS_DGC`, entradas en `MAPA_CUE` y la sección fuera de `SECCIONES_PENDIENTES`. La app añade un formulario por sección. Los tickets usan funciones puras que arman las dos actividades y un endpoint que las crea y las enlaza al ticket.

**Tech Stack:** Backend Node + TypeScript + zod + jest; app Expo/React Native; Supabase (migración SQL).

**Spec:** `docs/superpowers/specs/2026-12-03-cue-completo-fases-design.md`, sección 8, «Fase 2 — Cosecha y venta».

## Global Constraints

- Todos los campos de cada sección: la prueba de cobertura (`cue.coverage.test.ts`) no puede dejar ninguno de `Cosecha` ni de `ComercializacionVD` sin origen o sin motivo de «no aplica».
- Al guardar todo es opcional; lo obligatorio se exige al validar el envío (`validarCuaderno` + reglas), igual que en `TratamFito`.
- Nombres internos en camelCase en `datos_cue`; los oficiales solo en el builder.
- Repo público: en tests y fixtures, nada de NIF, nombres ni códigos REA reales.
- Textos de la app en español y sin jerga.
- Ninguna llamada al IUWS sin OK del usuario; una sola prueba de envío al final.
- No aplicar la migración sin OK del usuario.

## Decisiones tomadas en este plan (rulings)

- **Una venta y una cosecha por ticket.** Cada ticket es una entrega de un día: la venta lleva su número como `NumFactura`, y la cosecha, la misma fecha y los mismos kg. Así es exacto y no hay que recalcular sumas al editar. Si sale mal: muchas anotaciones; se puede agrupar más adelante.
- **Valores por defecto para olivar:** `ProductoVegetal`/`ProductoCosechado` = 1 (Aceitunas), `Unidad` = 5 (kg), `CosechaSiega` = 1 (cosecha), `TipoVenta` = 1 (cosecha comercializada). Los booleanos obligatorios de `Cosecha` (`GestionInsumos`, `SemillasSiembra`, `Plantas`, `SinCosechado`, `DepositadoSuelo`) se envían `false` si el usuario no los marca.
- **Comprador:** la almazara del ticket va en `RazonSocial`. NIF, dirección y demás, opcionales y a mano.
- **Provincia:** lista INE de 52 provincias incluida en la app (es fija y pública). **Municipio y país:** código a mano (3 cifras / hasta 4 caracteres), con validación de formato, porque esos catálogos no están cargados. Si sale mal: el usuario teclea un código; se sustituye por selector cuando se carguen.
- **Parcela del ticket:** se buscan las DGC de la finca cuyo recinto coincide con el polígono, la parcela y el recinto que lleva el ticket (sin ceros a la izquierda). Si no hay coincidencia, el usuario las elige.

## Review Focus

1. Ticket sin kg de aceituna o sin fecha: no se proponen anotaciones a medias; se pide el dato.
2. Ticket ya pasado al cuaderno: volver a pulsar no duplica la venta ni la cosecha.
3. Ticket con recinto que no está en la finca, o con «polígono 7» frente a «007»: no se inventan DGC.
4. Venta sin DGC (opcional en la Junta): se envía sin bloque `DGCs` y no da error.
5. Borrar una de las actividades creadas desde el ticket: el ticket deja de enlazarla y se puede volver a proponer.

---

### Task 1: Cosecha en el backend

**Files:**
- Create: `backend/src/modules/cue/cue.secciones/cosecha.types.ts`, `cosecha.builder.ts`, `cosecha.test.ts`
- Modify: `backend/src/modules/cue/cue.secciones/secciones.ts` (`DATOS_POR_SECCION`, `NOMBRES`), `backend/src/modules/cue/cue.builder.ts` (`BUILDERS`, `DATOS_DGC`), `backend/src/modules/cue/cue.mapa.ts` (entradas de `Cosecha` y `SECCIONES_PENDIENTES`), `backend/src/modules/cue/cue.rules.ts` (fase 2)

**Interfaces:**
- Produces: `cosechaDatosSchema`, `type CosechaDatos`, `dgcCosechaSchema`, `type DgcCosecha` y `maquinariaSchema` (exportado para reutilizar); `construirCosecha(parte: ParteConDatos): Record<string, unknown>` y `dgcCosechaOficial(d: DgcCosecha): Record<string, unknown>`.
- `CosechaDatos`: `{ fechaFin?, cosechaSiega?: 0|1, cantidad?: number, unidad?: number, finalidades?: number[], gestionInsumos?: boolean, destinosResto?: number[], semillasSiembra?: boolean, plantas?: boolean, sinCosechado?: boolean, depositadoSuelo?: boolean, maquinaria?: Array<{ tipoMaquinariaUne: string, potencia: number, unidadesMedida: number, tipoEnergia: number, numRepeticiones: number, duracion: number }> }`.
- `DgcCosecha`: `{ productoCosechado?: number, cubiertas?: number[] }`.

- [ ] **Step 1: Tests en `cosecha.test.ts`**, con la explotación inventada de `tratamFito.test.ts`:
  - `construirCuaderno` con datos completos da un elemento con `IdAjenaCosecha`, `CosechaSiega: 1`, `FechaInicio`/`FechaFin` en dd/mm/aaaa, `Cantidad`, `Unidad: 5`, `FinalidadCosecha: [{ IdFinalidad }]`, `DestinoRestoVeg: [{ IdDestinoRest }]`, `Maquinaria: [{ TipoMaquinariaUNE, PotenciaMaquinaria, UnidadesMedida, TipoEnergia, NumRepeticiones, Duracion }]` y, en cada DGC, `ProductoCosechado` y `Cubiertas: [{ TipoCobertura }]`.
  - Con `datos: {}`, los cinco booleanos salen `false` y `CosechaSiega` sale 1.
  - `validarCuaderno(paraValidar(...))` no da errores con datos completos.
  - `cosechaDatosSchema` rechaza claves desconocidas y `cosechaSiega: 2`.
  - `aplicarReglas`: dos DGC, una con cubiertas y otra sin, da el aviso de `R-Cosecha-05`.
- [ ] **Step 2:** `npx jest src/modules/cue/cue.secciones/cosecha.test.ts` → FALLA (no existe el módulo).
- [ ] **Step 3:** Implementar los tipos y el builder (reutilizar `limpio` de `tratamFito.builder.ts`). Registrar `Cosecha` en `DATOS_POR_SECCION`, `BUILDERS` y `DATOS_DGC`. Añadir a `NOMBRES` las etiquetas en español de los campos nuevos. En `cue.mapa.ts`, una entrada por cada campo de `CUADERNO.ActividadesExplotacion.Cosecha.*` y sacar `Cosecha` de `SECCIONES_PENDIENTES`.
- [ ] **Step 4:** `npx jest` → todo en verde, incluida `cue.coverage.test.ts`; `npx tsc --noEmit` limpio.
- [ ] **Step 5:** Commit `feat(cue): sección Cosecha completa`.

### Task 2: Venta (ComercializacionVD) en el backend

**Files:**
- Create: `backend/src/modules/cue/cue.secciones/venta.types.ts`, `venta.builder.ts`, `venta.test.ts`
- Modify: `secciones.ts`, `cue.builder.ts`, `cue.mapa.ts`

**Interfaces:**
- Produces: `ventaDatosSchema`, `type VentaDatos`, `construirVenta(parte: ParteConDatos): Record<string, unknown>`.
- `VentaDatos`: `{ fechaFin?, productoVegetal?: number, tipoVenta?: 0|1, cantidad?: number, unidad?: number, numFactura?: string(50), numLote?: string(50), numRegDigital?: string(50), comprador?: { id?: string(14), nombre?: string(150), primerApellido?: string(50), segundoApellido?: string(50), razonSocial?: string(150), direccion?: string(150), provincia?: string /^\d{2}$/, municipio?: string /^\d{3}$/, cp?: string /^\d{5}$/, pais?: string(4) } }`.
- La venta no lleva datos propios por DGC.

- [ ] **Step 1: Tests en `venta.test.ts`:**
  - Con datos completos, el elemento lleva `IdAjenaVenta`, fechas, `ProductoVegetal: 1`, `TipoVenta: 1`, `Cantidad`, `Unidad: 5`, `NumFactura`, `NumLote`, `NumRegDigital` y el comprador en primer nivel (`IdComprador`, `Nombre`, `PrimerApellido`, `SegundoApellido`, `RazonSocial`, `Direccion`, `Provincia`, `Municipio`, `CP`, `Pais`).
  - Sin DGC, no hay clave `DGCs` y `validarCuaderno` no da errores.
  - `ventaDatosSchema` rechaza `comprador.cp: '1400'` y `comprador.provincia: '7'`.
- [ ] **Step 2:** `npx jest src/modules/cue/cue.secciones/venta.test.ts` → FALLA.
- [ ] **Step 3:** Implementar y registrar como en la tarea 1. Entradas del mapa y `ComercializacionVD` fuera de `SECCIONES_PENDIENTES`.
- [ ] **Step 4:** `npx jest` y `npx tsc --noEmit` en verde.
- [ ] **Step 5:** Commit `feat(cue): sección de venta (ComercializacionVD) completa`.

### Task 3: Formularios de cosecha y venta en la app

**Files:**
- Create: `app/src/components/cue/secciones/CosechaFields.tsx`, `VentaFields.tsx`, `MaquinariaFields.tsx`, `app/src/components/cue/provinciasIne.ts`
- Modify: `app/src/services/cue.service.ts` (tipos `CosechaDatos`, `VentaDatos` iguales a los del backend), `CreateActividadScreen.tsx`, `EditActividadScreen.tsx`, `ActividadDetailScreen.tsx`

**Interfaces:**
- Consumes: tipos de las tareas 1 y 2; `DgcSelector`, `CatalogPicker`, `CampoNumero`, `FormSection` y `catalogoItems` (los que ya usa `TratamFitoFields`).
- Produces: `CosechaFields({ value, onChange, productoCosechado, onProductoCosechado, cubiertas, onCubiertas, catalogos })`, `VentaFields({ value, onChange, catalogos })` y `PROVINCIAS_INE: Array<{ codigo: string; nombre: string }>` (52 provincias, código de 2 cifras).

- [ ] **Step 1:** El estado `datosCue` de las pantallas pasa a depender del tipo (`TratamFitoDatos | CosechaDatos | VentaDatos`). Los catálogos se cargan para los tres tipos (`producto_vegetal`, `unidad`, `finalidad_cosecha`, `destino_resto_vegetal`, `tipo_energia`).
- [ ] **Step 2: `CosechaFields`**, agrupado por bloques:
  - «Qué se recoge»: cosecha o siega, producto por defecto Aceitunas y cantidad con unidad por defecto kg.
  - «Destino»: finalidad y destino del resto vegetal.
  - «Otros datos»: los cinco sí/no.
  - «Maquinaria»: lista de `MaquinariaFields`.
  - El producto cosechado y las cubiertas se aplican a todas las DGC, igual que el estado fenológico en los tratamientos.
- [ ] **Step 3: `VentaFields`:**
  - «Venta»: tipo de venta, producto, cantidad y unidad, y factura o albarán, lote y registro digital.
  - «Comprador»: NIF, nombre y apellidos o razón social, dirección, provincia (selector), municipio (código), CP y país.
  - El selector de DGC es opcional en la venta.
- [ ] **Step 4:** `ActividadDetailScreen` muestra un resumen de los datos de cosecha y de venta.
- [ ] **Step 5:** `npx tsc --noEmit` en `app/` limpio. Comprobar en el navegador (Expo web) que se crea una cosecha y una venta, que el aviso «incompleta» desaparece al rellenar lo obligatorio y que se ven en el envío a la Junta.
- [ ] **Step 6:** Commit `feat(app): formularios de cosecha y venta para la Junta`.

### Task 4: Del ticket de almazara al cuaderno

**Files:**
- Create: `supabase/migrations/0028_ticket_cuaderno.sql`, `backend/src/modules/tickets/tickets.cuaderno.ts`, `tickets.cuaderno.test.ts`
- Modify: `tickets.types.ts`, `tickets.service.ts`, `tickets.controller.ts`, `tickets.routes.ts`, `app/src/services/tickets.service.ts`, `app/src/screens/TicketDetailScreen.tsx`

**Interfaces:**
- Migración: `tickets.cosecha_actividad_id` y `tickets.venta_actividad_id`, `uuid null references actividades(id) on delete set null`.
- Produces:
  - `dgcsDelTicket(campos: TicketFields, parcelas: Array<{ id: string; sigpacRef: { poligono: string; parcela: string; recinto: string } | null; dgcIds: string[] }>): string[]`
  - `propuestaCuaderno(ticket: { fincaId: string; campanaId: string | null; campos: TicketFields }, dgcIds: string[])` (las dos actividades llevan la `campanaId` del ticket si la tiene) → `{ cosecha: CreateActividadInput; venta: CreateActividadInput } | { falta: 'fecha' | 'kg' }`
  - `POST /api/tickets/:id/cuaderno`, con cuerpo `{ dgcIds?: string[] }` (uuid, de 1 a 50). Devuelve `{ cosechaId, ventaId }`.
  - `GET /api/tickets/:id/cuaderno/propuesta` devuelve `{ dgcIds: string[]; falta: 'fecha' | 'kg' | null; yaHecho: boolean }`.

- [ ] **Step 1: Tests en `tickets.cuaderno.test.ts`:**
  - `dgcsDelTicket` con polígono `'7'`, parcela `'46'` y recinto `'1'` encuentra la parcela con `'007'/'00046'/'00001'` y devuelve sus DGC.
  - Sin polígono, parcela o recinto, o si no coinciden, devuelve `[]`.
  - `propuestaCuaderno` con fecha, 1250 kg, ticket `'T-15'` y almazara `'Almazara Ejemplo'` da:
    - una cosecha con `performedAt` igual a la fecha, `datosCue.cantidad` 1250, `unidad` 5 y `cosechaSiega` 1;
    - una venta con `productoVegetal` 1, `tipoVenta` 1, `cantidad` 1250, `unidad` 5, `numFactura` `'T-15'` y `comprador.razonSocial` `'Almazara Ejemplo'`;
    - las dos con las mismas `dgcs`.
  - Sin `kgAceituna` devuelve `{ falta: 'kg' }`; sin fecha, `{ falta: 'fecha' }`.
- [ ] **Step 2:** `npx jest src/modules/tickets/tickets.cuaderno.test.ts` → FALLA.
- [ ] **Step 3: Implementar** las funciones y el servicio:
  - comprobar que el usuario es miembro de la finca;
  - si los dos enlaces del ticket ya existen, `ConflictError('TICKET_YA_EN_CUADERNO')`;
  - crear solo la actividad que falte con `actividadesService.create`;
  - guardar los enlaces en el ticket.
  Los `dgcIds` del cuerpo deben ser DGC de la finca del ticket; si no, `BadRequestError`.
- [ ] **Step 4: App.** En el ticket confirmado, un bloque «Cuaderno de la Junta»:
  - si ya está hecho, enlaces a la cosecha y a la venta;
  - si no, las parcelas propuestas (o el selector si no hay) y el botón «Apuntar cosecha y venta»;
  - si falta la fecha o los kg, el aviso de qué falta.
- [ ] **Step 5:** `npx jest`, `npx tsc --noEmit` en backend y app. Probar la migración en una transacción que se deshace (como la 0027) y aplicarla con OK.
- [ ] **Step 6:** Commit `feat(tickets): proponer la cosecha y la venta del cuaderno desde el ticket`.

### Task 5: Prueba real en integración (con OK del usuario)

- [ ] Con una cosecha y una venta de prueba, un único envío a la Junta. Después, `comprobarEstado` y anotar en la memoria `cde-envio-iuws.md` si se aceptaron y qué corrigió la Junta. Nada de reintentos en bucle.
