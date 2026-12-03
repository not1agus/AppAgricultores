# Límite de peticiones — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Topes de peticiones por IP y por usuario en el backend, más estrictos en IA, OCR y SIGPAC.

**Architecture:** Un único fichero `common/middleware/rateLimit.ts` con las reglas y una fábrica sobre `express-rate-limit`. La sesión se comprueba una vez para todo `/api`; los topes específicos se montan en las rutas de cada módulo.

**Tech Stack:** Express 4, TypeScript, `express-rate-limit` 8, Jest (ts-jest).

**Spec:** `docs/superpowers/specs/2026-12-03-limite-peticiones-design.md`

## Global Constraints

- Valores de la tabla del spec, exactos: IP 600/min; usuario 300/min; IA 10/min y 50/día; OCR 20/10 min y 200/día; SIGPAC 30/min.
- `/api/health` fuera de todos los topes.
- Respuesta al pasar un tope: 429, formato `{ success: false, error: { code, message } }` del `errorHandler`, mensaje en español.
- Códigos: `DEMASIADAS_PETICIONES`, `IA_LIMITE_MINUTO`, `IA_LIMITE_DIA`, `OCR_LIMITE`, `SIGPAC_LIMITE`.
- Cabeceras estándar (`RateLimit-*`, `Retry-After`), sin las antiguas `X-RateLimit-*`.
- Estructura del CLAUDE.md: nada fuera de `common/` y los módulos existentes.

## Review Focus

1. Un tope por usuario que se ejecute sin `req.user` debe contar por IP, no lanzar ni juntar a todos en una clave vacía.
2. Crear un ticket y reescanearlo comparten contador de OCR (misma instancia en las dos rutas).
3. Con el tope por minuto libre, el diario de IA corta igual y con su propio código.
4. `/api/health` sigue respondiendo aunque la IP haya agotado su tope.
5. `requireAuth` llamado dos veces (global y en el módulo) consulta Supabase una sola vez.

---

### Task 1: Reglas y fábrica de topes

**Files:**
- Modify: `backend/package.json` (dependencia `express-rate-limit@^8`)
- Modify: `backend/src/common/errors/AppError.ts` (añadir `TooManyRequestsError`, 429)
- Create: `backend/src/common/middleware/rateLimit.ts`
- Test: `backend/src/common/middleware/rateLimit.test.ts`

**Interfaces:**
- Produces:
  - `type RateRule = { windowMs: number; limit: number; by: 'ip' | 'user'; code: string; message: string }`
  - `RATE_RULES: { ip, user, aiMinute, aiDay, ocrWindow, ocrDay, sigpac }` con los valores del spec.
  - `createRateLimiter(rule: RateRule): RequestHandler` — clave `req.user.id` si `by: 'user'` y hay usuario; si no, `ipKeyGenerator(req.ip)`. Al pasarse llama `next(new TooManyRequestsError(rule.message, rule.code))`. `skip` para `req.originalUrl` que empiece por `/api/health`.
  - Instancias listas: `ipLimiter`, `userLimiter`, `aiLimiters: RequestHandler[]` (minuto, día), `ocrLimiters: RequestHandler[]` (10 min, día), `sigpacLimiter`.

- [ ] **Step 1: Tests que fallan** (app Express mínima en `listen(0)` + `fetch`; un middleware de prueba pone `req.user` desde la cabecera `x-test-user`; `errorHandler` real al final)
  - `responde 429 con el código y el mensaje de la regla al pasar el tope` — regla `limit: 2`: peticiones 1–2 → 200, la 3 → 429, `body.error.code === 'X'`, cabecera `retry-after` presente.
  - `cuenta por usuario: otro usuario no se ve afectado` — `u1` agota, `u2` → 200.
  - `sin usuario cuenta por IP y no lanza` — regla `by: 'user'` sin cabecera: 3.ª → 429.
  - `el tope diario corta aunque el de minuto esté libre` — cadena minuto `limit: 5`, día `limit: 2`: 3.ª → 429 con código del día.
  - `/api/health no cuenta` — tope IP `limit: 1` montado en `/api`: dos `GET /api/health` → 200 y 200.
  - `RATE_RULES tiene los valores del spec` — comparar `limit` y `windowMs` de las siete reglas.
- [ ] **Step 2:** `npx jest src/common/middleware/rateLimit.test.ts` → FAIL (no existe el módulo).
- [ ] **Step 3:** `npm install express-rate-limit@^8`, añadir `TooManyRequestsError` e implementar `rateLimit.ts` (`standardHeaders: 'draft-8'`, `legacyHeaders: false`).
- [ ] **Step 4:** el mismo comando → PASS; `npx tsc --noEmit` sin errores.
- [ ] **Step 5:** commit `feat(api): topes de peticiones por IP y por usuario`.

### Task 2: Montarlos en la API

**Files:**
- Modify: `backend/src/config/env.ts` (`TRUST_PROXY: z.coerce.number().int().min(0).default(0)`)
- Modify: `backend/src/server.ts` (`app.set('trust proxy', env.TRUST_PROXY)`; `app.use('/api', ipLimiter)` antes del router)
- Modify: `backend/src/routes.ts` (tras `/health`: `apiRouter.use(requireAuth, userLimiter)`)
- Modify: `backend/src/common/middleware/auth.ts` (`requireAuth` sale con `next()` si ya hay `req.user`)
- Modify: `ai.routes.ts` (`...aiLimiters` en `/chat` y `/review-cde`), `tickets.routes.ts` (`...ocrLimiters` en `POST /` y `POST /:id/rescan`), `sigpac.routes.ts` (`sigpacLimiter` en `/lookup`)
- Test: `backend/src/common/middleware/auth.test.ts`

**Interfaces:**
- Consumes: instancias de Task 1.

- [ ] **Step 1: Test que falla** — `requireAuth no vuelve a comprobar la sesión si ya hay usuario`: con `authService` simulado (`jest.mock`), `req.user` ya puesto → `next()` llamado sin argumentos y el servicio no se llama.
- [ ] **Step 2:** `npx jest src/common/middleware/auth.test.ts` → FAIL.
- [ ] **Step 3:** cambios de los ficheros listados.
- [ ] **Step 4:** `npm test` → todo en verde; `npx tsc --noEmit` sin errores.
- [ ] **Step 5:** commit `feat(api): aplicar los topes a la API, la IA, el OCR y SIGPAC`.

### Task 3: Prueba con el backend en marcha

- [ ] Con la sesión del usuario en la app web: la app carga con normalidad; 11 llamadas seguidas a `/api/ai/chat` (o a una ruta barata con el tope de IA) dan 429 en la 11.ª con el mensaje en español. Si hace falta, probar con un tope temporal bajo sin dejarlo en el código.
