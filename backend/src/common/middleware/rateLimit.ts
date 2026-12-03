import type { RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { TooManyRequestsError } from '../errors';

/**
 * Topes de peticiones. Los contadores viven en memoria: se reinician al
 * reiniciar el servidor y no se comparten entre varios servidores (hoy hay
 * uno). `express-rate-limit` se usa en vez de un middleware propio porque ya
 * resuelve las cabeceras RateLimit y Retry-After, la agrupación de IPv6 y las
 * ventanas por cliente.
 */

export type RateRule = {
  windowMs: number;
  limit: number;
  /** 'user' cuenta por req.user.id; si no hay usuario, cae a la IP. */
  by: 'ip' | 'user';
  code: string;
  message: string;
};

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const GENERAL_MESSAGE = 'Demasiadas peticiones. Espera un momento y vuelve a intentarlo.';

export const RATE_RULES = {
  ip: { windowMs: MINUTE, limit: 600, by: 'ip', code: 'DEMASIADAS_PETICIONES', message: GENERAL_MESSAGE },
  user: { windowMs: MINUTE, limit: 300, by: 'user', code: 'DEMASIADAS_PETICIONES', message: GENERAL_MESSAGE },
  aiMinute: {
    windowMs: MINUTE,
    limit: 10,
    by: 'user',
    code: 'IA_LIMITE_MINUTO',
    message: 'Estás usando mucho la IA. Espera un minuto y vuelve a intentarlo.',
  },
  aiDay: {
    windowMs: DAY,
    limit: 50,
    by: 'user',
    code: 'IA_LIMITE_DIA',
    message: 'Has llegado al límite diario de la IA. Vuelve a intentarlo mañana.',
  },
  ocrWindow: {
    windowMs: 10 * MINUTE,
    limit: 20,
    by: 'user',
    code: 'OCR_LIMITE',
    message: 'Has escaneado muchos tickets seguidos. Espera unos minutos y vuelve a intentarlo.',
  },
  ocrDay: {
    windowMs: DAY,
    limit: 200,
    by: 'user',
    code: 'OCR_LIMITE',
    message: 'Has llegado al límite diario de tickets escaneados. Vuelve a intentarlo mañana.',
  },
  sigpac: {
    windowMs: MINUTE,
    limit: 30,
    by: 'user',
    code: 'SIGPAC_LIMITE',
    message: 'Demasiadas consultas a SIGPAC. Espera un minuto y vuelve a intentarlo.',
  },
} satisfies Record<string, RateRule>;

/** La comprobación de que el servidor está vivo nunca se limita. */
function isHealthCheck(url: string): boolean {
  return url === '/api/health' || url.startsWith('/api/health?');
}

export function createRateLimiter(rule: RateRule): RequestHandler {
  return rateLimit({
    windowMs: rule.windowMs,
    limit: rule.limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: (req) => isHealthCheck(req.originalUrl),
    keyGenerator: (req) =>
      rule.by === 'user' && req.user?.id
        ? `user:${req.user.id}`
        : `ip:${ipKeyGenerator(req.ip ?? '')}`,
    handler: (_req, _res, next) => next(new TooManyRequestsError(rule.message, rule.code)),
  });
}

export const ipLimiter = createRateLimiter(RATE_RULES.ip);
export const userLimiter = createRateLimiter(RATE_RULES.user);
export const aiLimiters: RequestHandler[] = [
  createRateLimiter(RATE_RULES.aiMinute),
  createRateLimiter(RATE_RULES.aiDay),
];
/** Crear un ticket y reescanearlo comparten estas instancias (y su contador). */
export const ocrLimiters: RequestHandler[] = [
  createRateLimiter(RATE_RULES.ocrWindow),
  createRateLimiter(RATE_RULES.ocrDay),
];
export const sigpacLimiter = createRateLimiter(RATE_RULES.sigpac);
