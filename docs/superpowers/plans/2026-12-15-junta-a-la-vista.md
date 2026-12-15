# Lo de la Junta a la vista — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Poner a la vista, en la ficha de la finca, todo lo de la Junta; simplificar la explotación; dar a la prevención de plagas su propia pantalla; y llamar «recinto de la Junta» a lo que hoy pone «DGC».

**Architecture:** Solo cambios en las pantallas de la app y en el texto de un aviso del servidor. No cambian los datos ni la API.

**Spec:** `docs/superpowers/specs/2026-12-15-junta-a-la-vista-design.md`

## Global Constraints
- No se quitan accesos de «Editar finca» ni de «Editar parcela».
- Textos cortos y sin jerga; el código DGC se sigue mostrando junto a «recinto».
- La app no tiene tests automáticos: cada tarea se verifica con `npx tsc --noEmit` en `app/` y comprobando en el navegador lo que se vea sin iniciar sesión.

## Review Focus
1. Finca sin explotación y usuario sin ninguna: aparece «Crear la explotación» y, al volver, la tarjeta sale ya enlazada.
2. Usuario que es miembro (no dueño) de la explotación: no puede enlazar ni cambiar la prevención de plagas, pero sí verla.
3. Cambiar de nombre la etiqueta de la superficie: el aviso del servidor sobre superficie tiene que nombrar el campo nuevo.

---

### Task 1: Tarjeta «Cuaderno de la Junta» y pantalla de prevención de plagas
**Files:** `app/src/components/cue/CuadernoJuntaResumen.tsx`, `app/src/screens/FincaDetailScreen.tsx`, crear `app/src/screens/PrevencionPlagasScreen.tsx`, `app/src/navigation/types.ts` (`PrevencionPlagas: { explotacionId: string }`), `app/src/navigation/RootNavigator.tsx`, `app/src/screens/ExplotacionScreen.tsx` (quitar el bloque GIP y su guardado).
- [ ] **Tarjeta enlazada:** resumen de envíos; «Enviar a la Junta» (→ `EnvioCue`); «Traer recintos» y «Datos de tu explotación» (→ `Explotacion`); «Prevención de plagas del año» (→ `PrevencionPlagas`).
- [ ] **Tarjeta sin enlazar:**
  - con explotaciones propias (`explotacionesService.list()` con `esDueno`), un chip por explotación que enlaza con `vincularFinca`;
  - siempre, el botón «Crear la explotación» (→ `Explotacion { fincaId }`).
- [ ] **`PrevencionPlagasScreen`:**
  - las medidas del año (`getMedidas` y `setMedidas`) y el catálogo `medida_preventiva`;
  - una explicación de qué es y por qué la pide la Junta;
  - solo lectura si el usuario no es dueño.
- [ ] `npx tsc --noEmit` limpio. Commit `feat(app): todo lo de la Junta en la ficha de la finca`.

### Task 2: Explotación más sencilla
**Files:** `app/src/screens/ExplotacionScreen.tsx`
- [ ] A la vista: nombre, NIF del titular y código REA, cada uno con una línea de dónde sale.
- [ ] Plegado en «Opciones avanzadas»: código SIEX, comunidad autónoma y real o pruebas. Se abre solo si alguno no tiene el valor por defecto o tiene un error.
- [ ] `tsc` limpio. Commit `feat(app): explotación con lo justo a la vista`.

### Task 3: «Recinto de la Junta» en vez de «DGC»
**Files:**
- textos de `DgcSelector.tsx`, `DgcList.tsx`, `ReaSincronizar.tsx`, `CreateActividadScreen.tsx`, `EditParcelaScreen.tsx`, `ParcelaDetailScreen.tsx`, `ActividadDetailScreen.tsx`, `HistorialActividad.tsx` y `EnvioCueScreen.tsx`;
- servidor: `backend/src/modules/cue/cue.cola.ts` (`COMO_CORREGIR_SUPERFICIE`) y su test.

- [ ] Primero, el test del servidor con la etiqueta nueva, «Superficie tratada en el recinto» → FALLA; después se cambia el mensaje → PASA.
- [ ] En la app, «DGC» → «recinto de la Junta» o «recinto», manteniendo el código («Recinto 464351 · 1,5 ha»).
- [ ] `npx jest` en backend y `tsc` en los dos. Commit `feat: llamar recinto de la Junta a las DGC`.
