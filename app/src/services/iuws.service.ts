/**
 * Conexión del agricultor con la Junta como productor particular (backend módulo `iuws`).
 * El permiso que da la Junta nunca llega a la app: lo guarda el servidor.
 */
import { api } from '@/services/api';

export interface EstadoConexionJunta {
  conectado: boolean;
  nif: string | null;
  /** ISO; hasta cuándo vale el permiso. */
  caducaAt: string | null;
}

export const iuwsService = {
  /** Dirección de la Junta donde identificarse (certificado o Cl@ve). */
  conectar(): Promise<{ url: string }> {
    return api.post<{ url: string }>('/iuws/conectar', {});
  },
  conexion(): Promise<EstadoConexionJunta> {
    return api.get<EstadoConexionJunta>('/iuws/conexion');
  },
  desconectar(): Promise<null> {
    return api.delete<null>('/iuws/conexion');
  },
};
