# Tutorial / Onboarding — Design Doc
_CampoLivo · 2026-11-26_

---

## Intent y por qué

Los usuarios nuevos llegan a una app con muchas funciones y no saben por dónde empezar ni dónde vive cada cosa. El objetivo de este tutorial es resolver el momento de "primera vez" con una visita rápida a todas las secciones y ofrecer ayuda para crear la primera finca — el dato imprescindible para usar casi todo lo demás.

---

## Goals

- Primera vez: mostrar el tutorial automáticamente al entrar por primera vez (tras hacer login).
- El usuario puede saltárselo en cualquier momento.
- Tour completo: una slide por cada módulo principal de la app, con icono, título y descripción breve.
- Wizard de primera finca: al terminar las slides, el usuario elige si quiere crear su primera finca guiado o lo hace luego.
- Siempre accesible: opción "Ver tutorial de nuevo" en Ajustes que reinicia el flujo desde el principio.

## Non-goals

- No es un overlay spotlight sobre la UI real (eso sería v2).
- No reemplaza la documentación ni el asistente IA.
- No hay analíticas de cuántos usuarios completaron el tutorial (puede añadirse después).

## Anti-goals

- No bloquear al usuario: si quiere saltar, puede saltar en cualquier punto.
- No duplicar la navegación real: el wizard de finca reutiliza `CreateFincaScreen`, no crea una versión paralela.

---

## Constraints

- El proyecto usa AsyncStorage ya (offline sync, mutationQueue). Se usará la misma API para guardar el flag.
- El diseño debe seguir el sistema Terra-Modernist (colores, tipografía, radios, sin bordes 1px).
- Expo / React Native: sin librerías nuevas (cumple la regla CLAUDE.md de no usar libs sin justificar).
- El check del flag de onboarding es async → hay que esperar a que cargue antes de decidir qué stack mostrar.

---

## Approaches considerados

| # | Enfoque | Tradeoff |
|---|---------|----------|
| A ✅ | Slides de bienvenida + wizard de finca | Simple, sin tocar pantallas existentes, estándar de la industria |
| B | Overlay spotlight por pantallas reales | Muy efectivo pero ~3× más complejo, instrumenta 12+ pantallas |
| C | Tooltips contextuales lazy por pantalla | Poco intrusivo pero pasivo; el usuario no ve el tour hasta llegar a cada sección |

**Elegido: A.** Equilibrio óptimo entre tiempo de implementación e impacto en UX.

---

## Diseño detallado

### 1. Estado — `useTutorialStore`

Nuevo store Zustand en `app/src/store/useTutorialStore.ts`:

```ts
interface TutorialState {
  hasCompleted: boolean | null  // null = todavía cargando
  hydrate(): Promise<void>
  markCompleted(): Promise<void>
  reset(): Promise<void>        // llamado desde Ajustes
}
```

- Clave AsyncStorage: `@campolivo/onboarding_completed`
- `hydrate()` se llama desde `App.tsx` al arrancar (junto al `hydrate()` de auth).
- `hasCompleted === null` → estado de carga (pantalla en blanco / spinner ya existente).

---

### 2. Navegación

**`Onboarding` se añade al `MainStack`** con `presentation: 'fullScreenModal'`, `headerShown: false` y `gestureEnabled: false`. Esto permite navegar a `CreateFinca` directamente (mismo stack) y lanzarlo desde `SettingsScreen` con `navigation.navigate('Onboarding')`.

Lógica en `RootNavigator`:

```
status === 'loading'              → spinner
status === 'unauthenticated'      → AuthNavigator
status === 'authenticated'
  + hasCompleted === null         → spinner (cargando AsyncStorage)
  + hasCompleted === false/true   → MainNavigator
```

`MainNavigator` recibe `hasCompleted` como prop para determinar la `initialRouteName`:

```ts
initialRouteName={hasCompleted ? 'Home' : 'Onboarding'}
```

Cuando el usuario completa o salta el tutorial: `markCompleted()` → `navigation.replace('Home')`.  
Cuando lo relanza desde Ajustes: `reset()` → `navigation.navigate('Onboarding')`.

**Parámetro `fromOnboarding`** añadido a la ruta `CreateFinca` en `MainStackParamList`:
```ts
CreateFinca: { fromOnboarding?: boolean }
```
Cuando viene del wizard, `CreateFincaScreen` muestra un pequeño banner de contexto en la parte superior.

---

### 3. Pantalla `OnboardingScreen`

Archivo: `app/src/screens/OnboardingScreen.tsx`

Estructura interna: un `FlatList` horizontal (paginado) con `pagingEnabled`. Gestiona el índice de slide con `useState`.

#### Slides (7 + 1 acción final)

| # | Título | Descripción | Icono |
|---|--------|-------------|-------|
| 0 | Bienvenido a CampoLivo | Tu cuaderno de campo digital para olivar. Gestiona fincas, parcelas y campañas desde el móvil. | 🌿 |
| 1 | Tus fincas | Registra cada explotación con nombre, municipio y coordenadas. Añade miembros y gestiona el acceso. | 🏡 |
| 2 | Parcelas y mapas | Importa parcelas desde SIGPAC con su geometría real. Visualiza el polígono en mapa con un toque. | 🗺️ |
| 3 | Cuaderno de campo | Registra tratamientos, riegos, podas y labores. Los plazos de seguridad fitosanitarios se notifican automáticamente. | 📋 |
| 4 | Tickets de almazara | Fotografía el ticket de entrega y extrae el peso y kg de aceite con OCR. Corrige los datos si hace falta. | 🫒 |
| 5 | Clima y alertas | Previsión de 7 días y alertas meteorológicas de AEMET para cada finca. Funciona offline. | ⛅ |
| 6 | Rentabilidad | Registra ingresos y gastos por campaña y consulta el margen neto al instante. | 📊 |
| 7 (acción) | ¿Creamos tu primera finca? | — (pantalla de acción, no descriptiva) | — |

**Slide de acción (última)**:
- Título: "Todo listo. ¿Empezamos?"
- Subtítulo: "Crea tu primera finca ahora y empieza a registrar tu olivar."
- Botón primario: "Crear mi primera finca" → llama a `markCompleted()`, navega a `CreateFinca` con `fromOnboarding: true`.
- Botón ghost: "Lo haré luego" → llama a `markCompleted()`, desmonta el modal.

**Comportamiento del botón Saltar**:
- Visible en las slides 0–6 (no en la slide de acción).
- Esquina superior derecha.
- Llama a `markCompleted()` y desmonta el modal.

**Indicadores de progreso**: puntitos abajo (tipo dot-pagination), 8 puntos totales.

---

### 4. Ajustes — sección "Ayuda"

En `SettingsScreen`, nueva sección entre "Datos" y "Sesión":

```
── Ayuda ──────────────────────────
  [Ver tutorial de nuevo]            ← Button variant="ghost"
```

`onPress` → llama a `useTutorialStore.reset()`, que pone `hasCompleted = false` en memoria y borra la clave AsyncStorage. El `RootNavigator` reacciona (Zustand es reactivo) y monta `OnboardingScreen`.

---

### 5. Diseño visual (Terra-Modernist)

- Fondo: `surface` (#fafaf5), sin líneas divisorias.
- Icono de cada slide: círculo de 80px con fondo `surface_container_low`, emoji o SVG.
- Título: `Plus Jakarta Sans 700`, 26px, `on_surface`.
- Descripción: `Work Sans 400`, 16px, `textMuted`, `body-lg`.
- Botón primario: gradiente `primary → primary_container`, `xl` (48px altura).
- Botón "Saltar": `Work Sans 500`, 14px, `textMuted`, touch target mínimo 44px.
- Dot-pagination: `primary` (activo) / `surface_container_high` (inactivo), 8px de diámetro.
- Margen lateral: 24px.

---

## Archivos a crear / modificar

| Acción | Archivo |
|--------|---------|
| CREAR | `app/src/store/useTutorialStore.ts` |
| CREAR | `app/src/screens/OnboardingScreen.tsx` |
| MODIFICAR | `app/src/navigation/types.ts` — añadir `fromOnboarding` a `CreateFinca` |
| MODIFICAR | `app/src/navigation/RootNavigator.tsx` — lógica del tercer estado |
| MODIFICAR | `app/src/screens/SettingsScreen.tsx` — sección Ayuda |
| MODIFICAR | `app/src/screens/CreateFincaScreen.tsx` — banner contextual si `fromOnboarding` |
| MODIFICAR | `app/App.tsx` — llamar a `useTutorialStore.hydrate()` en el `useEffect` de arranque |

---

## Lo que queda para el builder

- Texto exacto de las descripciones de cada slide (arriba hay propuestas revisables).
- Iconos: se propone usar emojis nativos dentro del círculo. El builder puede cambiarlos por SVGs si los hay en el proyecto.
- El banner de `CreateFincaScreen` en modo `fromOnboarding` puede ser un `PlazoSeguridadBanner` reutilizado o un componente nuevo mínimo.
- Tests: no se requieren (el CLAUDE.md indica tests para cálculos de rentabilidad y parsing OCR, no para UI de onboarding).
