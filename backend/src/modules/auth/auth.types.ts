import { z } from 'zod';
import { StorageBucket, storageObjectPath } from '../../common/utils/storageUrl';

export const userRoleSchema = z.enum(['superadmin', 'owner', 'worker']);
export type UserRole = z.infer<typeof userRoleSchema>;

export const userRecordSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  role: userRoleSchema,
  is_blocked: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type UserRecord = z.infer<typeof userRecordSchema>;

/**
 * Authenticated request context populated by requireAuth middleware.
 * This is the shape controllers see on req.user, not a DB row.
 */
export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  isBlocked: boolean;
}

export interface MeResponse {
  id: string;
  email: string;
  role: UserRole;
  isBlocked: boolean;
}

/** Para borrar la cuenta hay que escribir BORRAR: así no se hace por un toque sin querer. */
export const borrarCuentaSchema = z.object({ confirmacion: z.literal('BORRAR') });
export type BorrarCuentaInput = z.infer<typeof borrarCuentaSchema>;

/** Lo que se perderá al borrar la cuenta, para avisar antes. */
export interface ResumenBorrado {
  fincas: Array<{ id: string; name: string; otrosMiembros: number }>;
  explotaciones: number;
}

export interface FotosABorrar {
  actividades: string[];
  tickets: string[];
}

/** Rutas en el Storage de las fotos que devuelve `borrar_datos_cuenta`. Lo que no es nuestro se ignora. */
export function fotosABorrar(resultado: unknown, supabaseUrl: string): FotosABorrar {
  const rutas = (bucket: StorageBucket): string[] => {
    const lista = (resultado as Record<string, unknown> | null)?.[bucket];
    if (!Array.isArray(lista)) return [];
    const paths = lista
      .filter((u): u is string => typeof u === 'string')
      .map((u) => storageObjectPath(u, supabaseUrl, bucket))
      .filter((p): p is string => p !== null);
    return [...new Set(paths)];
  };
  return { actividades: rutas('actividades'), tickets: rutas('tickets') };
}
