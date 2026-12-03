import type { RequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';

/**
 * Cabeceras de seguridad estándar (HSTS, nosniff, frame-options, etc.).
 * `helmet` no tiene dependencias y es la forma habitual de hacerlo en
 * Express; escribirlas a mano sería repetir su lista y olvidar alguna.
 */
export const securityHeaders: RequestHandler = helmet();

/** La web de Expo en local (`npx expo start --web`). */
const DEV_ORIGINS = ['http://localhost:8081', 'http://127.0.0.1:8081'];

/**
 * Webs que pueden llamar a la API desde un navegador, a partir de
 * CORS_ORIGINS (lista separada por comas). La app móvil no envía Origin y no
 * depende de esto. Sin configurar: en desarrollo, la web local; en
 * producción, ninguna. Un valor que no sea un origen exacto para el arranque.
 */
export function resolveCorsOrigins(raw: string | undefined, nodeEnv: string): string[] {
  const entries = (raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (entries.length === 0) return nodeEnv === 'production' ? [] : DEV_ORIGINS;

  for (const entry of entries) {
    let origin: string | null = null;
    try {
      origin = new URL(entry).origin;
    } catch {
      origin = null;
    }
    if (origin !== entry) {
      throw new Error(
        `CORS_ORIGINS: "${entry}" no es un origen válido (usa p. ej. https://campolivo.es, sin ruta ni barra final).`,
      );
    }
  }
  return entries;
}

/** CORS solo para las webs permitidas; las peticiones sin Origin pasan. */
export function createCors(allowedOrigins: string[]): RequestHandler {
  const allowed = new Set(allowedOrigins);
  return cors({
    origin: (origin, callback) => callback(null, origin === undefined || allowed.has(origin)),
  });
}
