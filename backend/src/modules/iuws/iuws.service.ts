/**
 * Conexión del productor particular con la Junta (IUWS, `comunicacionProductor`):
 * el agricultor se identifica en la web de la Junta y esta devuelve un permiso de un día
 * a la URL de vuelta de Campolivo, que lo guarda cifrado. Ver docs/iuws/Anexo_VI.md (3.1.2
 * y Anexos 8 y 9).
 */
import { env, getSupabaseServiceClient } from '../../config';
import { AppError, BadRequestError, ForbiddenError } from '../../common/errors';
import { logger } from '../../common/utils/logger';
import { type ClienteIuws, configBaseDesdeEnv, crearClienteProductor, transporteHttpsSinCertificado } from '../cue/cue.iuws';
import { clienteIuws } from '../cue/cue.iuws.servidor';
import { explotacionesService } from '../explotaciones/explotaciones.service';
import type { Entorno } from '../explotaciones/explotaciones.types';
import { claveDesdeEnv, cifrarToken, descifrarToken, formaJwt, leerPermiso, nifDeConexion, nuevaPeticion } from './iuws.token';
import type { EstadoConexion, InicioConexion, ViaIuws } from './iuws.types';

/** Tiempo para identificarse en la Junta y volver. */
const VIDA_PETICION_MS = 15 * 60 * 1000;

function configProductor() {
  const config = configBaseDesdeEnv(env);
  const clave = claveDesdeEnv(env.IUWS_TOKEN_KEY);
  if (!config || !clave) {
    throw new AppError('La conexión con la Junta no está configurada en el servidor.', 503, 'IUWS_NO_CONFIGURADO');
  }
  return { config, clave };
}

export const iuwsService = {
  /**
   * Crea una petición de un solo uso. La app abre `/api/iuws/ir/{peticion}`, que deja la
   * marca en el navegador y lo lleva a la Junta.
   */
  async iniciar(userId: string, explotacionId: string): Promise<InicioConexion> {
    configProductor();
    // Se conecta para una explotación: su titular es a quien quedará asociado el permiso.
    const { row, puedeEnviar } = await explotacionesService.assertMiembro(explotacionId, userId);
    if (!puedeEnviar) {
      throw new ForbiddenError('No tienes permiso para enviar el cuaderno de esta explotación a la Junta.', 'CUE_SIN_PERMISO');
    }
    const nifTitular = (row as { id_titular: string }).id_titular.trim().toUpperCase();
    const supabase = getSupabaseServiceClient();
    // Las peticiones viejas del usuario ya no sirven.
    const { error: e1 } = await supabase.from('iuws_peticiones').delete().eq('user_id', userId);
    if (e1) throw e1;
    const peticion = nuevaPeticion();
    const { error } = await supabase.from('iuws_peticiones').insert({ peticion, user_id: userId, nif_titular: nifTitular });
    if (error) throw error;
    return { peticion };
  },

  /**
   * Dirección de la Junta para una petición en vigor (sin usar y de hace menos de 15 minutos)
   * y el email de la cuenta que la pidió, para enseñarlo antes de seguir.
   */
  async urlJunta(peticion: string, ahora = new Date()): Promise<{ url: string; email: string | null }> {
    const { config } = configProductor();
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('iuws_peticiones')
      .select('user_id')
      .eq('peticion', peticion)
      .is('usada_at', null)
      .gt('created_at', new Date(ahora.getTime() - VIDA_PETICION_MS).toISOString())
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new BadRequestError('Esta conexión ya no es válida. Vuelve a pulsar «Identificarme en la Junta» en Campolivo.', 'IUWS_PETICION_CADUCADA');
    const { data: cuenta } = await supabase.auth.admin.getUserById((data as { user_id: string }).user_id);
    return {
      url: `${config.baseUrl}comunicacionProductor/${encodeURIComponent(config.app)}/${peticion}`,
      email: cuenta?.user?.email ?? null,
    };
  },

  /**
   * La Junta vuelve con la petición y el permiso. La petición tiene que existir, no estar
   * usada ni pasada de tiempo. El permiso se guarda cifrado para el usuario que la creó y
   * asociado al titular de la explotación desde la que conectó: la Junta cifra el NIF
   * dentro del permiso, así que no se puede sacar de ahí (ver nifDeConexion).
   */
  async recibir(peticion: string, token: string, ahora = new Date()): Promise<void> {
    const { clave } = configProductor();
    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase
      .from('iuws_peticiones')
      .update({ usada_at: ahora.toISOString() })
      .eq('peticion', peticion)
      .is('usada_at', null)
      .gt('created_at', new Date(ahora.getTime() - VIDA_PETICION_MS).toISOString())
      .select('user_id, nif_titular')
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new BadRequestError('Esta conexión ya no es válida. Vuelve a pulsar «Identificarme en la Junta» en Campolivo.', 'IUWS_PETICION_CADUCADA');
    const fila = data as { user_id: string; nif_titular: string | null };

    let leido: { nif: string | null; caducaAt: Date };
    try {
      leido = leerPermiso(token, ahora);
    } catch (e) {
      // Solo la forma de cada campo (cifras→9, letras→A), nunca los valores: el token es una credencial.
      logger.warn('iuws permiso sin leer', { motivo: e instanceof Error ? e.message : 'desconocido', forma: formaJwt(token) });
      throw new BadRequestError('La Junta no ha devuelto un permiso válido.', 'IUWS_TOKEN_NO_VALIDO');
    }
    let nif: string;
    try {
      nif = nifDeConexion(leido.nif, fila.nif_titular);
    } catch (e) {
      throw new BadRequestError(e instanceof Error ? e.message : 'Vuelve a pulsar «Identificarme en la Junta» en Campolivo.', 'IUWS_OTRO_TITULAR');
    }
    const { error: e2 } = await supabase.from('iuws_conexiones').upsert({
      user_id: fila.user_id,
      nif,
      token_cifrado: cifrarToken(token.trim(), clave),
      caduca_at: leido.caducaAt.toISOString(),
      updated_at: ahora.toISOString(),
    });
    if (e2) throw e2;
  },

  async estado(userId: string): Promise<EstadoConexion> {
    const { data, error } = await getSupabaseServiceClient()
      .from('iuws_conexiones')
      .select('nif, caduca_at')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return { conectado: false, nif: null, caducaAt: null };
    const caducaAt = data.caduca_at as string;
    return { conectado: new Date(caducaAt).getTime() > Date.now(), nif: data.nif as string, caducaAt };
  },

  async desconectar(userId: string): Promise<void> {
    const { error } = await getSupabaseServiceClient().from('iuws_conexiones').delete().eq('user_id', userId);
    if (error) throw error;
  },

  /** Cliente con el permiso en vigor del titular, o null si no lo hay (o no está configurado). */
  async clienteProductor(nifTitular: string): Promise<{ iuws: ClienteIuws; entorno: Entorno } | null> {
    const config = configBaseDesdeEnv(env);
    const clave = claveDesdeEnv(env.IUWS_TOKEN_KEY);
    if (!config || !clave) return null;
    const { data, error } = await getSupabaseServiceClient()
      .from('iuws_conexiones')
      .select('token_cifrado')
      .eq('nif', nifTitular.trim().toUpperCase())
      .gt('caduca_at', new Date().toISOString())
      .order('caduca_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const token = descifrarToken(data.token_cifrado as string, clave);
    return { iuws: crearClienteProductor(config, token, transporteHttpsSinCertificado(config)), entorno: config.entorno };
  },

  /**
   * El cliente para hablar con la Junta sobre una explotación de ese titular: su propio
   * permiso de productor si lo tiene en vigor; si no, el de Campolivo como entidad habilitada.
   */
  async clientePara(nifTitular: string): Promise<{ iuws: ClienteIuws; entorno: Entorno; via: ViaIuws }> {
    const productor = await iuwsService.clienteProductor(nifTitular);
    if (productor) return { ...productor, via: 'productor' };
    const { iuws, config } = clienteIuws();
    return { iuws, entorno: config.entorno, via: 'entidad' };
  },
};
