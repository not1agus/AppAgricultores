# Límite de peticiones en el backend

Aprobado el 2026-12-03.

## Por qué

Hoy el backend atiende todas las peticiones que le lleguen. Un usuario con
sesión (o un script con su sesión) puede gastar todo el crédito de Gemini,
saturar el OCR o el servicio de SIGPAC, o tumbar el servidor.

## Objetivos

- Tope por usuario en la IA, el OCR y SIGPAC, y uno general más amplio.
- Tope por IP antes de comprobar la sesión, para que nadie pueda saturar la
  comprobación con sesiones falsas.
- Mensaje claro en español cuando se alcanza un tope (la app ya lo enseña).

## Fuera de alcance

- Contadores que sobrevivan a reinicios o compartidos entre varios servidores
  (hoy hay uno; se revisará al publicar).
- El límite de gasto de Google AI Studio: lo pone el dueño en su panel.

## Enfoques

- **A. `express-rate-limit` (elegido):** la librería estándar de Express (v8;
  solo depende de `debug`, que ya trae Express, y de `ip-address`). Cuenta en memoria; se justifica frente a escribirla a mano
  porque resuelve cabeceras `RateLimit-*`/`Retry-After`, agrupación de IPv6 y
  ventanas por cliente.
- B. Middleware propio: sin librería, pero repite lo que hace A con más
  riesgo de fallos.
- C. Contadores en Supabase: sobreviven a reinicios y a varios servidores;
  una consulta más por petición. No compensa con un único servidor.

## Diseño

| Qué | Clave | Tope |
|---|---|---|
| Todo `/api` antes de la sesión | IP | 600 / minuto |
| Todo `/api` con sesión | usuario | 300 / minuto |
| IA (`/ai/chat`, `/ai/review-cde`) | usuario | 10 / minuto y 50 / día |
| OCR (`POST /tickets`, `POST /tickets/:id/rescan`) | usuario | 20 / 10 minutos y 200 / día |
| SIGPAC (`POST /sigpac/lookup`) | usuario | 30 / minuto |

- `/api/health` queda fuera de todos los topes.
- La sesión se comprueba una vez para todo `/api` (después de `/health`);
  `requireAuth` pasa a no repetir la comprobación si ya hay usuario, así las
  rutas de cada módulo siguen igual.
- Respuesta al pasar un tope: 429 con el formato de error de siempre y un
  código propio (`DEMASIADAS_PETICIONES`, `IA_LIMITE_MINUTO`, `IA_LIMITE_DIA`,
  `OCR_LIMITE`, `SIGPAC_LIMITE`).
- `TRUST_PROXY` (número de proxies delante, por defecto 0) en la
  configuración, para que la IP sea la real detrás del hosting.

## Para quien lo construya

Textos exactos de los mensajes y la organización interna del middleware.
