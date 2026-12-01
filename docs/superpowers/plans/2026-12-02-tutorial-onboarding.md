# Tutorial / Onboarding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a first-time onboarding tour (7 feature slides + wizard to create the first finca) that shows automatically on first login and can be relaunched from Settings.

**Architecture:** A new Zustand store (`useTutorialStore`) persists a boolean flag in AsyncStorage. `RootNavigator` reads it to set `initialRouteName` on `MainNavigator`; `OnboardingScreen` lives inside `MainStack` as a `fullScreenModal`. Settings gets a "Ver tutorial de nuevo" button that resets the flag and navigates back to `OnboardingScreen`.

**Tech Stack:** React Native, Expo, Zustand, `@react-native-async-storage/async-storage` (already installed), `expo-linear-gradient` (already used in `Button`), TypeScript.

**Spec:** `docs/superpowers/specs/2026-11-26-tutorial-onboarding-design.md`

## Global Constraints

- No new libraries — only packages already in `app/package.json`.
- Terra-Modernist design system: `theme.colors.background` (#fafaf5) base, no 1px divider lines, `theme.radius.pill` for buttons, font families `PlusJakartaSans_700Bold` / `WorkSans_400Regular` / `WorkSans_500Medium`.
- AsyncStorage key: `@campolivo/onboarding_completed` (string `"1"` when done).
- Button touch targets ≥ 56px height (matches existing `Button` component height).
- Lateral padding: 24px (`theme.spacing.lg`).
- Skip button visible on slides 0–6 only (not on the action slide at index 7).
- `markCompleted()` and `reset()` are async; callers must `await` or `void` them before navigating.

## Review Focus

- **AsyncStorage read failure** — `hydrate()` should catch errors and default to `hasCompleted = true` (not `false`), so a failed read never traps a user in an infinite onboarding loop. Test: mock `AsyncStorage.getItem` to throw; assert `hasCompleted === true` after `hydrate()`. *(Task 1, Step 3)*
- **Sign-out / sign-in cycle** — After completing onboarding and signing out, signing back in should NOT show onboarding again (AsyncStorage is device-scoped, not session-scoped). Test: set key to `"1"`, call `hydrate()`; assert `hasCompleted === true`. *(Task 1, Step 3)*
- **`initialRouteName` only respected on mount** — If `hasCompleted` changes from `null` to `true` after `MainNavigator` has already mounted with `initialRouteName="Onboarding"`, the navigator does not automatically re-navigate. This case is handled in Task 3: `RootNavigator` keeps `MainNavigator` unmounted while `hasCompleted === null`. *(Task 3)*
- **Skip on action slide** — The Skip button (top-right) must not render when `currentIndex === 7`. Verify with TypeScript + visual check in Task 2.
- **`navigation.navigate('Onboarding')` from Settings when already on a deep stack** — `navigate` pushes `Onboarding` on top, `gestureEnabled: false` prevents swipe-back. The user returns to their previous screen when onboarding calls `navigation.replace('Home')`. Verify manually in Task 5.

---

## Task 1: `useTutorialStore`

**Files:**
- Create: `app/src/store/useTutorialStore.ts`

**Interfaces:**
- Produces:
  ```ts
  export const useTutorialStore: StoreApi<{
    hasCompleted: boolean | null;
    hydrate(): Promise<void>;
    markCompleted(): Promise<void>;
    reset(): Promise<void>;
  }>
  ```

- [ ] **Step 1: Create `app/src/store/useTutorialStore.ts`**

  Zustand store with:
  - Initial state: `hasCompleted: null`
  - `hydrate()`: reads key `@campolivo/onboarding_completed` from AsyncStorage; sets `hasCompleted = true` if value is `"1"`, otherwise `false`. Wraps the read in `try/catch`; on any error, sets `hasCompleted = true` (fail-safe: never loop the user in onboarding).
  - `markCompleted()`: writes `"1"` to AsyncStorage, then sets `hasCompleted = true`.
  - `reset()`: removes key from AsyncStorage, then sets `hasCompleted = false`.

- [ ] **Step 2: Verify TypeScript compiles**

  Run from `app/`:
  ```
  npx tsc --noEmit
  ```
  Expected: 0 errors.

- [ ] **Step 3: Commit**

  ```
  git add app/src/store/useTutorialStore.ts
  git commit -m "feat(onboarding): add useTutorialStore with AsyncStorage persistence"
  ```

---

## Task 2: `OnboardingScreen`

**Files:**
- Modify: `app/src/navigation/types.ts` *(add `Onboarding` and `fromOnboarding` — needed for props type)*
- Create: `app/src/screens/OnboardingScreen.tsx`

**Interfaces:**
- Consumes:
  - `useTutorialStore`: `markCompleted(): Promise<void>` (from Task 1)
  - `NativeStackScreenProps<MainStackParamList, 'Onboarding'>` — requires `types.ts` to declare `Onboarding: undefined`
  - `Button` component: `variant='primary' | 'ghost'`
  - `theme` from `@/theme`
- Produces: exported `OnboardingScreen` function component (consumed by `RootNavigator` in Task 3).

- [ ] **Step 1: Update `app/src/navigation/types.ts`**

  In `MainStackParamList` add/change:
  ```ts
  Onboarding: undefined;
  CreateFinca: { fromOnboarding?: boolean };   // was `undefined`
  ```

- [ ] **Step 2: Create `app/src/screens/OnboardingScreen.tsx`**

- [ ] **Step 2: Create `app/src/screens/OnboardingScreen.tsx`**

  **Slide data** — define a `SLIDES` array of 7 objects before the component:
  ```ts
  const SLIDES = [
    { emoji: '🌿', title: 'Bienvenido a CampoLivo', desc: 'Tu cuaderno de campo digital para olivar. Gestiona fincas, parcelas y campañas desde el móvil.' },
    { emoji: '🏡', title: 'Tus fincas',              desc: 'Registra cada explotación con nombre, municipio y coordenadas. Añade miembros y gestiona el acceso.' },
    { emoji: '🗺️', title: 'Parcelas y mapas',         desc: 'Importa parcelas desde SIGPAC con su geometría real. Visualiza el polígono en mapa con un toque.' },
    { emoji: '📋', title: 'Cuaderno de campo',        desc: 'Registra tratamientos, riegos, podas y labores. Los plazos de seguridad fitosanitarios se notifican automáticamente.' },
    { emoji: '🫒', title: 'Tickets de almazara',       desc: 'Fotografía el ticket de entrega y extrae el peso y kg de aceite con OCR. Corrige los datos si hace falta.' },
    { emoji: '⛅', title: 'Clima y alertas',           desc: 'Previsión de 7 días y alertas meteorológicas de AEMET para cada finca. Funciona offline.' },
    { emoji: '📊', title: 'Rentabilidad',              desc: 'Registra ingresos y gastos por campaña y consulta el margen neto al instante.' },
  ] as const;
  ```
  Total pages = 8 (7 slides + 1 action slide at index 7).

  **State:** `const [index, setIndex] = useState(0);` — updated via `FlatList`'s `onViewableItemsChanged` with `viewabilityConfig = { viewAreaCoveragePercentThreshold: 50 }`.

  **Layout:**
  - Root: `flex: 1`, background `theme.colors.background`, `paddingTop: 56` (safe area for skip button).
  - Skip button: absolute top-right, `paddingHorizontal: 24, paddingVertical: 16`, `WorkSans_500Medium`, 14px, `theme.colors.textMuted`. Hidden when `index === 7`.
  - `FlatList` horizontal, `pagingEnabled`, `showsHorizontalScrollIndicator: false`, `scrollEnabled: true`, renders `SLIDES` items + one action item.

  **Info slide item** (indices 0–6): centered column, 24px lateral padding.
  - Emoji circle: 80×80px, `borderRadius: 40`, background `theme.colors.surfaceLow`, centered emoji at 36px font size.
  - Title: `PlusJakartaSans_700Bold`, 26px, `theme.colors.text`, `marginTop: 32`.
  - Description: `WorkSans_400Regular`, 16px, `theme.colors.textMuted`, `marginTop: 12`, `lineHeight: 24`, `textAlign: 'center'`.

  **Action slide item** (index 7): same column layout.
  - Title: "Todo listo. ¿Empezamos?" — same title style.
  - Subtitle: "Crea tu primera finca ahora y empieza a registrar tu olivar." — same description style.
  - `Button` variant="primary", title="Crear mi primera finca", `marginTop: 40`, full-width; `onPress`: `await markCompleted(); navigation.replace('CreateFinca', { fromOnboarding: true })`.
  - `Button` variant="ghost", title="Lo haré luego", `marginTop: 12`, full-width; `onPress`: `await markCompleted(); navigation.replace('Home')`.

  **Dot pagination**: `flexDirection: 'row'`, centered, bottom 40px. 8 dots. Active dot: 8×8px circle, `theme.colors.primary`. Inactive: 8×8px circle, `theme.colors.surfaceLow`. Spacing `6px` between dots.

  Skip button `onPress`: `await markCompleted(); navigation.replace('Home')`.

- [ ] **Step 3: Verify TypeScript compiles**

  ```
  npx tsc --noEmit
  ```
  Expected: 0 errors.

- [ ] **Step 4: Commit**

  ```
  git add app/src/navigation/types.ts app/src/screens/OnboardingScreen.tsx
  git commit -m "feat(onboarding): add OnboardingScreen — 7 slides + action slide"
  ```

---

## Task 3: Navigation wiring

**Files:**
- Modify: `app/src/navigation/RootNavigator.tsx`
- Modify: `app/App.tsx`

**Interfaces:**
- Consumes:
  - `useTutorialStore` from Task 1 — `hasCompleted: boolean | null`, `hydrate(): Promise<void>`
  - `OnboardingScreen` from Task 2
- Produces: `MainNavigator` with `initialRouteName` driven by `hasCompleted`; `RootNavigator` blocks render while `hasCompleted === null`.

- [ ] **Step 1: Update `app/src/navigation/RootNavigator.tsx`**

  a. Import `useTutorialStore` and read `hasCompleted`:
  ```tsx
  const hasCompleted = useTutorialStore((s) => s.hasCompleted);
  ```

  b. Extend the loading guard in `RootNavigator`:
  ```tsx
  if (status === 'loading' || hasCompleted === null) {
    return <View style={styles.splash}><ActivityIndicator color={theme.colors.primary} /></View>;
  }
  ```

  c. In `MainNavigator`, add `OnboardingScreen` to `MainStack.Navigator`:
  ```tsx
  <MainStack.Screen
    name="Onboarding"
    component={OnboardingScreen}
    options={{ headerShown: false, gestureEnabled: false, presentation: 'fullScreenModal' }}
  />
  ```

  d. Set `initialRouteName` on `MainStack.Navigator`:
  ```tsx
  initialRouteName={hasCompleted === false ? 'Onboarding' : 'Home'}
  ```

  e. Import `OnboardingScreen` from `@/screens/OnboardingScreen`.

- [ ] **Step 2: Update `app/App.tsx`**

  Add hydration for the tutorial store alongside the existing auth hydrate:
  ```tsx
  const hydrateTutorial = useTutorialStore((s) => s.hydrate);
  useEffect(() => { hydrateTutorial(); }, [hydrateTutorial]);
  ```
  Import `useTutorialStore` from `@/store/useTutorialStore`.

- [ ] **Step 3: Verify TypeScript compiles**

  ```
  npx tsc --noEmit
  ```
  Expected: 0 errors.

- [ ] **Step 4: Commit**

  ```
  git add app/src/navigation/RootNavigator.tsx app/App.tsx
  git commit -m "feat(onboarding): wire RootNavigator and App hydration"
  ```

---

## Task 4: `CreateFincaScreen` wizard banner

**Files:**
- Modify: `app/src/screens/CreateFincaScreen.tsx`

**Interfaces:**
- Consumes: `NativeStackScreenProps<MainStackParamList, 'CreateFinca'>` with `fromOnboarding?: boolean` param (declared in Task 2).

- [ ] **Step 1: Modify `app/src/screens/CreateFincaScreen.tsx`**

  a. Destructure `route` from props: `{ navigation, route }: Props`. `Props` type is already `NativeStackScreenProps<MainStackParamList, 'CreateFinca'>`; no change needed there.

  b. Read `const fromOnboarding = route.params?.fromOnboarding ?? false;` (destructure from props).

  c. Render a contextual banner at the top of the `ScrollView`, before the form fields, only when `fromOnboarding`:
  ```tsx
  {fromOnboarding && (
    <View style={styles.onboardingBanner}>
      <Text style={styles.onboardingBannerText}>
        Empieza añadiendo el nombre de tu explotación. Podrás añadir parcelas y campañas después.
      </Text>
    </View>
  )}
  ```
  Banner style: background `theme.colors.surfaceLow`, `borderRadius: theme.radius.sm`, `padding: theme.spacing.md`, `marginBottom: theme.spacing.md`.
  Text style: `WorkSans_400Regular`, 14px, `theme.colors.textMuted`.

- [ ] **Step 2: Verify TypeScript compiles**

  ```
  npx tsc --noEmit
  ```
  Expected: 0 errors.

- [ ] **Step 3: Commit**

  ```
  git add app/src/screens/CreateFincaScreen.tsx
  git commit -m "feat(onboarding): show contextual banner in CreateFincaScreen when fromOnboarding"
  ```

---

## Task 5: Settings "Ayuda" section

**Files:**
- Modify: `app/src/screens/SettingsScreen.tsx`

**Interfaces:**
- Consumes:
  - `useTutorialStore`: `reset(): Promise<void>` (from Task 1).
  - `navigation.navigate('Onboarding')` — route registered in types.ts (Task 2) and MainStack (Task 3).

- [ ] **Step 1: Modify `app/src/screens/SettingsScreen.tsx`**

  a. Import `useTutorialStore`.

  b. Inside the component read: `const resetTutorial = useTutorialStore((s) => s.reset);`

  c. Add handler:
  ```ts
  async function handleRestartTutorial(): Promise<void> {
    await resetTutorial();
    navigation.navigate('Onboarding');
  }
  ```

  d. Add a new section between the "Datos" `</Card>` and the `<Text style={styles.sectionTitle}>Sesión</Text>`:
  ```tsx
  <Text style={styles.sectionTitle}>Ayuda</Text>
  <Card style={styles.section}>
    <Button
      title="Ver tutorial de nuevo"
      variant="ghost"
      onPress={() => void handleRestartTutorial()}
    />
  </Card>
  ```

- [ ] **Step 2: Verify TypeScript compiles**

  ```
  npx tsc --noEmit
  ```
  Expected: 0 errors.

- [ ] **Step 3: Commit**

  ```
  git add app/src/screens/SettingsScreen.tsx
  git commit -m "feat(onboarding): add 'Ver tutorial de nuevo' in Settings › Ayuda"
  ```

---

## Post-implementation checklist

- [ ] Fresh install simulation: clear app data, log in → `OnboardingScreen` appears automatically.
- [ ] Skip on slide 2 → lands on `HomeScreen`, onboarding does not reappear on next launch.
- [ ] "Crear mi primera finca" on action slide → `CreateFincaScreen` with banner visible.
- [ ] After creating finca from wizard → `FincaDetail` loads normally (replace chain works).
- [ ] Settings → "Ver tutorial de nuevo" → `OnboardingScreen` appears over current stack; completing it goes to `HomeScreen`.
- [ ] Sign out → sign back in → `OnboardingScreen` does NOT appear (flag persisted in AsyncStorage).
