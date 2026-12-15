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

- **Una venta por ticket y una cosecha por parcela y campaña** (acordado con el usuario el 15/12). Cada ticket es una venta (su número va en `NumFactura`). La cosecha de una parcela en una campaña es una sola anotación que la app mantiene: empieza el día del primer ticket, termina el del último y suma los kg. Cada parcela tiene la suya. Al recalcular solo se tocan las fechas y la cantidad; lo demás que haya rellenado el usuario (maquinaria, destino…) se conserva.
- **El OCR se equivoca a menudo** (aviso del usuario). Por eso: se usan siempre los datos corregidos del ticket (`corrected ?? parsed`); nada se crea sin que el usuario vea la propuesta y la confirme; se avisa si los kg son 0 o pasan de 50.000, si la fecha es futura o está fuera de la campaña y si no se encuentra la parcela; y si después se corrige el ticket, la venta y la cosecha se recalculan.
- **Valores por defecto para olivar:** `ProductoVegetal`/`ProductoCosechado` = 1 (Aceitunas), `Unidad` = 5 (kg), `CosechaSiega` = 1 (cosecha), `TipoVenta` = 1 (cosecha comercializada). Los booleanos obligatorios de `Cosecha` (`GestionInsumos`, `SemillasSiembra`, `Plantas`, `SinCosechado`, `DepositadoSuelo`) se envían `false` si el usuario no los marca.
- **Comprador:** la almazara del ticket va en `RazonSocial`. NIF, dirección y demás, opcionales y a mano.
- **Provincia:** lista INE de 52 provincias incluida en la app (es fija y pública). **Municipio y país:** código a mano (3 cifras / hasta 4 caracteres), con validación de formato, porque esos catálogos no están cargados. Si sale mal: el usuario teclea un código; se sustituye por selector cuando se carguen.
- **Parcela del ticket:** se buscan las DGC de la finca cuyo recinto coincide con el polígono, la parcela y el recinto que lleva el ticket (sin ceros a la izquierda). Si no hay coincidencia, el usuario las elige.

## Review Focus

1. El usuario corrige los kg o la fecha de un ticket ya pasado al cuaderno: la venta y la cosecha cambian; no se quedan con el valor viejo del OCR.
2. Ticket ya pasado al cuaderno: volver a pulsar no duplica la venta ni suma dos veces en la cosecha.
3. Ticket con recinto que no está en la finca, o con «polígono 7» frente a «007»: no se inventan DGC.
4. Se borra el último ticket de una parcela: su venta se borra y la cosecha, que se queda sin tickets, también.
5. Venta sin DGC (opcional en la Junta): se envía sin bloque `DGCs` y no da error.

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
- Modify: `tickets.types.ts`, `tickets.service.ts` (al corregir o borrar un ticket, recalcular), `tickets.controller.ts`, `tickets.routes.ts`, `app/src/services/tickets.service.ts`, `app/src/screens/TicketDetailScreen.tsx`

**Interfaces:**
- Migración: `tickets.venta_actividad_id` y `tickets.cosecha_actividad_id`, `uuid null references actividades(id) on delete set null`. Varios tickets comparten `cosecha_actividad_id`.
- Produces (puras, en `tickets.cuaderno.ts`):
  - `camposDelTicket(t: { parsed: TicketFields | null; corrected: TicketFields | null }): TicketFields` → `corrected` por encima de `parsed`, campo a campo.
  - `dgcsDelTicket(campos: TicketFields, parcelas: Array<{ id: string; sigpacRef: { poligono: string; parcela: string; recinto: string } | null; dgcIds: string[] }>): { parcelaId: string; dgcIds: string[] } | null`
  - `avisosDelTicket(campos: TicketFields, campana: { inicio: string; fin: string | null }, hoy: string): string[]` → frases en español (kg 0 o > 50.000, fecha futura, fecha fuera de campaña).
  - `ventaDesdeTicket(campos: TicketFields, dgcIds: string[], campanaId: string): CreateActividadInput | { falta: 'fecha' | 'kg' }`
  - `resumenCosecha(tickets: Array<{ fecha: string; kg: number }>): { inicio: string; fin: string; kg: number } | null`
- Endpoints:
  - `GET /api/tickets/:id/cuaderno` → `{ campos, parcelaId, dgcIds, avisos: string[], falta: 'fecha' | 'kg' | null, ventaId, cosechaId }`
  - `POST /api/tickets/:id/cuaderno`, con cuerpo `{ dgcIds: string[] }` (uuid, de 1 a 50, de la finca del ticket) → crea o actualiza la venta, y crea la cosecha de esa parcela y campaña (o la reutiliza si ya existe) y la recalcula. Devuelve `{ ventaId, cosechaId }`.
- Recalcular la cosecha: todos los tickets con ese `cosecha_actividad_id` → `resumenCosecha`. Se actualizan `performedAt`, `datosCue.fechaFin` y `datosCue.cantidad`, conservando el resto de `datosCue`. Si no queda ningún ticket, se borra la cosecha.

- [ ] **Step 1: Tests en `tickets.cuaderno.test.ts`:**
  - `camposDelTicket` usa `corrected.kgAceituna` aunque `parsed` diga otra cosa, y `parsed.fecha` si `corrected.fecha` falta.
  - `dgcsDelTicket` con polígono `'7'`, parcela `'46'` y recinto `'1'` encuentra la parcela `'007'/'00046'/'00001'`; sin esos datos, o si no coinciden, `null`.
  - `avisosDelTicket` avisa con 0 kg, con 60.000 kg, con fecha de mañana y con fecha anterior al inicio de la campaña; con datos normales, `[]`.
  - `ventaDesdeTicket` con fecha, 620 kg, ticket `'T-101'` y almazara `'Almazara Ejemplo'` da `type: 'venta'`, `performedAt` igual a la fecha y `datosCue` `{ productoVegetal: 1, tipoVenta: 1, cantidad: 620, unidad: 5, numFactura: 'T-101', comprador: { razonSocial: 'Almazara Ejemplo' } }`, con las `dgcs` y la `campanaId`. Sin kg da `{ falta: 'kg' }`; sin fecha, `{ falta: 'fecha' }`.
  - `resumenCosecha` con tres tickets (3/12 620 kg, 1/12 580 kg, 2/12 600 kg) da `{ inicio: '…-12-01', fin: '…-12-03', kg: 1800 }`; con lista vacía, `null`.
- [ ] **Step 2:** `npx jest src/modules/tickets/tickets.cuaderno.test.ts` → FALLA.
- [ ] **Step 3: Implementar** las funciones y el servicio:
  - comprobar que el usuario es miembro de la finca;
  - venta: si el ticket ya tiene `venta_actividad_id`, se actualiza; si no, se crea;
  - cosecha: se busca la cosecha de esa campaña cuyas DGC coinciden con las del ticket entre los `cosecha_actividad_id` de los demás tickets; si no hay, se crea con `datosCue` `{ cosechaSiega: 1, unidad: 5 }` y el producto 1 en cada DGC;
  - se recalcula la cosecha;
  - en `tickets.service`, al corregir un ticket enlazado, se rehacen su venta y su cosecha; al borrarlo, se borra su venta y se recalcula su cosecha.
- [ ] **Step 4: App.** En el ticket confirmado, un bloque «Cuaderno de la Junta»:
  - si ya está pasado: «Venta del día y cosecha de la parcela al día», con enlaces a las dos;
  - si no: los datos que se van a apuntar (fecha, kg, almazara, nº de ticket y parcela) con los avisos en ámbar, el aviso «Revisa los datos: la lectura automática puede equivocarse» y el botón «Apuntar en el cuaderno»;
  - si falta la fecha o los kg, se pide corregir el ticket primero;
  - si no se encontró la parcela, `DgcSelector` para elegirla.
- [ ] **Step 5:** `npx jest`, `npx tsc --noEmit` en backend y app. Probar la migración en una transacción que se deshace (como la 0027) y aplicarla con OK.
- [ ] **Step 6:** Commit `feat(tickets): la venta y la cosecha del cuaderno salen de los tickets`.

### Task 5: Prueba real en integración (con OK del usuario)

- [ ] Con una cosecha y una venta de prueba, un único envío a la Junta. Después, `comprobarEstado` y anotar en la memoria `cde-envio-iuws.md` si se aceptaron y qué corrigió la Junta. Nada de reintentos en bucle.
