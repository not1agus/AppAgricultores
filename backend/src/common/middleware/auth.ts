import { NextFunction, Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../errors';
import { authService } from '../../modules/auth/auth.service';
import { AuthUser, UserRole } from '../../modules/auth/auth.types';

export type { AuthUser, UserRole };

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
      accessToken?: string;
    }
  }
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

/**
 * Verifies the Authorization bearer token against Supabase,
 * loads the user's profile (including role and block status),
 * and attaches the request-scoped AuthUser to req.user.
 */
export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  // La sesión se comprueba una vez para todo /api (routes.ts); las rutas de
  // cada módulo también llaman a requireAuth y no deben repetir la consulta.
  if (req.user) {
    next();
    return;
  }
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new UnauthorizedError('Falta la sesión. Inicia sesión de nuevo.', 'MISSING_TOKEN');
    }
    const user = await authService.verifyAccessToken(token);
    req.user = user;
    req.accessToken = token;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Allows the request only if req.user.role is in the given list.
 * Must be placed after requireAuth in the middleware chain.
 */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('No has iniciado sesión.', 'NOT_AUTHENTICATED'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError('No tienes permiso para hacer esto.', 'FORBIDDEN_ROLE'));
      return;
    }
    next();
  };
}
