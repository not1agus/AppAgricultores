# Desplegar el backend en Railway

Dos servicios en un mismo proyecto de Railway:

| Servicio | Carpeta | Dominio público | Para qué |
|---|---|---|---|
| `api` | `/backend` | Sí: `api.campolivo.es` | El backend que usa la app |
| `ocr` | `/backend/ocr-service` | **No** | Lector de tickets. Solo lo llama `api` por la red privada |

Los dos se construyen con su `Dockerfile`, que Railway detecta solo en la carpeta del servicio.

No se usa `railway.json`: Railway lo ha dejado obsoleto. Los ajustes de abajo se ponen en el panel.

## 0. Antes de empezar

- Los `Dockerfile` tienen que estar en GitHub, en la rama que vaya a usar Railway (`main`).
- Ten a mano `backend/.env` de tu ordenador. Los valores de Supabase y Gemini se copian de ahí **a mano en el panel de Railway**. Nunca se suben al repositorio.

## 1. Crear el proyecto

1. **New project → Empty Project.** Ponle de nombre `campolivo`.
2. En el proyecto: **Settings → Region → EU West (Amsterdam)**, o la región europea que ofrezca. Los datos de los agricultores se quedan en la UE.

## 2. Servicio `ocr`

1. **+ Create → GitHub Repo → `not1agus/AppAgricultores`.**
   - La primera vez, GitHub pide autorizar a Railway: dale acceso **solo a este repositorio**.
   - Railway empezará a construir: puede fallar porque aún no tiene la carpeta. Es normal, se arregla en el paso 3.
2. Pon de nombre al servicio exactamente **`ocr`**. Ese nombre da su dirección interna, `ocr.railway.internal`.
3. **Settings:**
   - **Source → Root Directory:** `/backend/ocr-service`
   - **Source → Watch Paths:** `/backend/ocr-service/**`
   - **Deploy → Healthcheck Path:** `/health`
   - **Networking:** **no** generes dominio público.
4. **Variables:**

   | Variable | Valor |
   |---|---|
   | `PORT` | `8001` |
   | `OCR_SERVICE_TOKEN` | Una clave aleatoria de 48 caracteres. Genérala en tu ordenador con `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`, pégala aquí y no la guardes en ningún otro sitio |

5. **Deploy.** En los logs debe salir `Uvicorn running on http://[::]:8001`.

## 3. Servicio `api`

1. **+ Create → GitHub Repo →** el mismo repositorio. Nombre: **`api`**.
2. **Settings:**
   - **Source → Root Directory:** `/backend`
   - **Source → Watch Paths:** `/backend/src/**`, `/backend/package.json`, `/backend/package-lock.json`, `/backend/tsconfig.json`, `/backend/Dockerfile`
   - **Deploy → Healthcheck Path:** `/api/health`
3. **Variables:**

   | Variable | Valor |
   |---|---|
   | `SUPABASE_URL` | De `backend/.env` |
   | `SUPABASE_ANON_KEY` | De `backend/.env` |
   | `SUPABASE_SERVICE_ROLE_KEY` | De `backend/.env` |
   | `GEMINI_API_KEY` | De `backend/.env`. Opcional: sin ella, la IA dice que no está disponible |
   | `OCR_SERVICE_URL` | `http://ocr.railway.internal:8001` |
   | `OCR_SERVICE_TOKEN` | `${{ocr.OCR_SERVICE_TOKEN}}` (toma la del servicio `ocr`, así no se copia a mano) |
   | `TRUST_PROXY` | `1` |
   | `CORS_ORIGINS` | En pruebas, `http://localhost:8081`. Cuando haya web, `https://campolivo.es` |

   `NODE_ENV=production` ya va en el `Dockerfile`, y `PORT` lo pone Railway.
4. **Deploy.** En los logs debe salir `Server listening` con `"env":"production"`.
5. **Networking → Generate Domain.** Da una dirección `…up.railway.app`. Comprueba en el navegador que `https://<esa dirección>/api/health` responde `{"success":true,"data":{"status":"ok"}}`.

## 4. Dominio `api.campolivo.es`

1. En el servicio `api`: **Networking → Custom Domain → `api.campolivo.es`.** Railway muestra un registro **CNAME** con su destino.
2. En **Hostinger → Dominios → campolivo.es → DNS / Nameservers → Añadir registro:**

   | Campo | Valor |
   |---|---|
   | Tipo | `CNAME` |
   | Nombre | `api` |
   | Apunta a | El destino que te ha dado Railway |
   | TTL | El que venga por defecto |

3. Espera a que Railway marque el dominio como verificado. Suelen ser minutos; a veces, unas horas. El certificado HTTPS lo pone Railway solo.
4. Comprueba `https://api.campolivo.es/api/health`.

## 5. Probar la app contra el servidor

En `app/.env` de tu ordenador, cambia:

```
EXPO_PUBLIC_API_BASE_URL=https://api.campolivo.es
```

Reinicia Expo. Prueba:
- iniciar sesión;
- ver fincas;
- subir un ticket: comprueba que lo lee el `ocr`;
- abrir una foto de actividad.

Para volver a tu ordenador, deja `http://localhost:3000`.

## 6. Gastar poco durante la prueba

- El crédito de prueba (5 $) se gasta mientras los servicios están encendidos. El `ocr` es el que más memoria usa.
- En cada servicio, **Settings → Serverless**: el servicio se duerme sin tráfico y la primera petición después tarda unos segundos. Desactivarlo en producción, cuando el backend tenga tareas periódicas (cola de envíos a la Junta).
- Mira el consumo en **Usage** del proyecto los primeros días.

## 7. Qué cambia en producción

- Proyecto de Supabase **nuevo** para producción: sus claves sustituyen a las de desarrollo en el servicio `api`.
- Plan de Railway:
  - **Hobby** para empezar;
  - **Pro** si la Junta pide IP fija de salida.
- `CORS_ORIGINS` con el dominio de la web si la hay.
- Variables del IUWS (`IUWS_*`, `CUE_UNIDAD_GESTORA_CIF`) cuando se haga el envío al cuaderno. El certificado, solo como variable secreta.
