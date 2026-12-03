import type { RequestHandler } from 'express';

/**
 * Avisa (una vez) si llegan peticiones a través de un proxy y TRUST_PROXY
 * está a 0. En ese caso req.ip es la del proxy y todos los usuarios comparten
 * el mismo tope por IP sin que nada lo indique.
 */
export function createProxyWarning(
  trustProxy: number,
  warn: (message: string) => void,
): RequestHandler {
  let warned = false;
  return (req, _res, next) => {
    if (!warned && trustProxy === 0 && req.headers['x-forwarded-for']) {
      warned = true;
      warn(
        'Llegan peticiones a través de un proxy pero TRUST_PROXY=0: los topes por IP ' +
          'contarán a todos los usuarios juntos. Pon TRUST_PROXY al número de proxies delante.',
      );
    }
    next();
  };
}
