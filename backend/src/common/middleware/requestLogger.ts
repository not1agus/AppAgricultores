import { NextFunction, Request, Response } from 'express';
import { logger } from '../utils/logger';

/** La ruta sin valores secretos de la consulta (el permiso que devuelve la Junta). */
export function rutaSinSecretos(url: string): string {
  return url.replace(/([?&]token=)[^&]*/gi, '$1[oculto]');
}

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  res.on('finish', () => {
    logger.info('request', {
      method: req.method,
      path: rutaSinSecretos(req.originalUrl),
      status: res.statusCode,
      durationMs: Date.now() - start,
    });
  });
  next();
}
