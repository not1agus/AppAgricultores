# Subir Campolivo a Google Play (prueba cerrada)

## 1. Antes de compilar (una vez)

1. Crea una cuenta gratuita en https://expo.dev.
2. En la carpeta `app/`:
   ```
   npx eas-cli login
   npx eas-cli init
   ```
   `init` crea el proyecto en Expo y añade su `projectId` a `app.json` (hay que guardarlo en git).
3. Variables de la app en Expo (son públicas por diseño: van dentro de la app). En la web de Expo → proyecto →
   Environment variables, crea para los entornos `preview` y `production`:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`

   `EXPO_PUBLIC_API_BASE_URL` ya está en `eas.json` (`https://api.campolivo.es`).
4. Datos del responsable para la política de privacidad, en Railway (servicio `api` → Variables). Van fuera del
   código porque el repositorio es público:
   - `LEGAL_RESPONSABLE` (nombre o razón social)
   - `LEGAL_EMAIL` (correo de contacto para privacidad)
   - Opcionales: `LEGAL_NIF` y `LEGAL_DIRECCION`. Vacías o sin poner, no se muestran (para la privacidad bastan
     nombre y correo; el aviso legal de una web comercial sí los pide).

   Comprueba que se ven en https://api.campolivo.es/privacidad.

## 2. Compilar

- APK para instalar a mano en un móvil y probar: `npx eas-cli build -p android --profile preview`
- Archivo para Google Play (`.aab`): `npx eas-cli build -p android --profile production`

La primera vez, EAS pregunta si genera la clave de firma: di que sí y deja que la guarde Expo. Esa clave no se puede
perder: sin ella no se pueden subir actualizaciones.

## 3. Google Play Console

1. Crea la app: nombre «Campolivo», idioma español, app gratuita.
2. Contenido de la app:
   - Política de privacidad: `https://api.campolivo.es/privacidad`
   - Eliminación de cuenta: `https://api.campolivo.es/borrar-cuenta` (y marcar que se puede borrar desde la app)
   - Seguridad de los datos: se recogen correo, fotos, ubicación aproximada de parcelas (para el tiempo) y datos de
     la explotación; se cifran en tránsito; el usuario puede pedir que se borren; no se comparten para publicidad.
   - Anuncios: no. Público objetivo: mayores de 18.
3. Ficha: descripción corta y larga, icono 512×512, gráfico destacado 1024×500 y al menos 2 capturas del móvil.
4. Pruebas → Prueba cerrada: crea una lista con los correos de Gmail de los probadores (al menos 12), sube el
   `.aab` y envíalo a revisión.
5. Si la cuenta de desarrollador es personal y nueva, los 12 probadores tienen que tener la app instalada 14 días
   seguidos antes de poder pedir el acceso a producción. Durante ese tiempo se pueden subir versiones nuevas.

## Notas

- El icono actual (`app/assets/icon.png`) es provisional.
- La app apunta al Supabase de pruebas hasta que exista el de producción.
