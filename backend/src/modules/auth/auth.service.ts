import { env, getSupabaseServiceClient } from '../../config';
import { logger } from '../../common/utils/logger';
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../common/errors';
import {
  AuthUser,
  fotosABorrar,
  ResumenBorrado,
  UserRecord,
  userRecordSchema,
} from './auth.types';

export const authService = {
  /**
   * Verifies a Supabase access token, loads the user's profile,
   * and rejects blocked users. Returns the request-scoped AuthUser.
   */
  async verifyAccessToken(token: string): Promise<AuthUser> {
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) {
      throw new UnauthorizedError('Tu sesión ha caducado. Vuelve a iniciar sesión.', 'INVALID_TOKEN');
    }

    const profile = await authService.getUserProfile(data.user.id);

    if (profile.is_blocked) {
      throw new ForbiddenError('Tu usuario está bloqueado.', 'USER_BLOCKED');
    }

    return {
      id: profile.id,
      email: profile.email,
      role: profile.role,
      isBlocked: profile.is_blocked,
    };
  },

  async getUserProfile(userId: string): Promise<UserRecord> {
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('users')
      .select('id, email, role, is_blocked, created_at, updated_at')
      .eq('id', userId)
      .single();

    if (error || !data) {
      throw new NotFoundError('No se ha encontrado tu perfil.', 'USER_NOT_FOUND');
    }
    return userRecordSchema.parse(data);
  },

  /** Lo que se perderá al borrar la cuenta: sus fincas (y cuánta gente más las usa) y sus explotaciones. */
  async resumenBorrado(userId: string): Promise<ResumenBorrado> {
    const supabase = getSupabaseServiceClient();
    const [fincas, explotaciones] = await Promise.all([
      supabase.from('fincas').select('id, name, finca_members(user_id)').eq('owner_id', userId).order('name'),
      supabase.from('explotaciones').select('id', { count: 'exact', head: true }).eq('owner_id', userId),
    ]);
    if (fincas.error) throw fincas.error;
    if (explotaciones.error) throw explotaciones.error;
    return {
      fincas: (fincas.data ?? []).map((f) => {
        const miembros = (f.finca_members ?? []) as Array<{ user_id: string }>;
        return { id: f.id as string, name: f.name as string, otrosMiembros: miembros.filter((m) => m.user_id !== userId).length };
      }),
      explotaciones: explotaciones.count ?? 0,
    };
  },

  /**
   * Borra la cuenta: primero sus datos (una sola transacción en la base de datos),
   * luego sus fotos y por último el usuario. Si algo falla a medias, se puede repetir.
   */
  async borrarCuenta(userId: string): Promise<void> {
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase.rpc('borrar_datos_cuenta', { p_user: userId });
    if (error) throw error;

    const fotos = fotosABorrar(data, env.SUPABASE_URL);
    for (const bucket of ['actividades', 'tickets'] as const) {
      if (fotos[bucket].length === 0) continue;
      const { error: errorFotos } = await supabase.storage.from(bucket).remove(fotos[bucket]);
      // Una foto que no se pueda borrar no debe impedir borrar la cuenta.
      if (errorFotos) logger.warn('borrar cuenta: fotos sin borrar', { bucket, cuantas: fotos[bucket].length });
    }

    const { error: errorUsuario } = await supabase.auth.admin.deleteUser(userId);
    if (errorUsuario) throw errorUsuario;
    logger.info('cuenta borrada');
  },
};
