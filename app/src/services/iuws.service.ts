/**
 * Conexión del agricultor con la Junta como productor particular (backend módulo `iuws`).
 * El permiso que da la Junta nunca llega a la app: lo guarda el servidor.
 */
import { env } from '@/config/env';
import { api } from '@/services/api';

/** Con qué llave se habló con la Junta. */
export type ViaJunta = 'productor' | 'entidad';

/** Texto para el agricultor: con su permiso o con el certificado de Campolivo. */
export const TEXTO_VIA: Record<ViaJunta, string> = {
  productor: 'Con tu permiso de la Junta',
  entidad: 'Como Campolivo (entidad autorizada)',
};

export interface EstadoConexionJunta {
  conectado: boolean;
  nif: string | null;
  /** ISO; hasta cuándo vale el permiso. */
  caducaAt: string | null;
}

export const iuwsService = {
  /**
   * Dirección que se abre en el navegador: pasa por Campolivo (deja una marca en ese
   * navegador) y lleva a la web de la Junta para identificarse con certificado o Cl@ve.
   */
  async conectar(explotacionId: string): Promise<{ url: string }> {
    // El permiso queda asociado al titular de esta explotación.
    const { peticion } = await api.post<{ peticion: string }>('/iuws/conectar', { explotacionId });
    return { url: `${env.API_BASE_URL.replace(/\/+$/, '')}/api/iuws/ir/${peticion}` };
  },
  conexion(): Promise<EstadoConexionJunta> {
    return api.get<EstadoConexionJunta>('/iuws/conexion');
  },
  desconectar(): Promise<null> {
    return api.delete<null>('/iuws/conexion');
  },
};
