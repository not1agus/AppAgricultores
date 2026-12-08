/**
 * Estado de cada actividad frente al cuaderno de la Junta (backend módulo `cue`).
 */
import { api } from '@/services/api';

export type EstadoCue = 'no_aplica' | 'incompleta' | 'lista' | 'enviada' | 'aceptada' | 'rechazada' | 'borrada';

export interface AvisoCue {
  ruta: string;
  mensaje: string;
  nivel: 'obligatorio' | 'recomendado';
  regla?: string;
}

export interface EstadoActividadCue {
  estado: EstadoCue;
  partes: { id: string; idAjena: number; claveCultivo: string; estado: EstadoCue; avisos: AvisoCue[] }[];
  avisos: AvisoCue[];
}

export interface ResumenExplotacionCue {
  porEstado: Partial<Record<EstadoCue, number>>;
  pendientes: number;
  plazo: string;
}

export const cueService = {
  estadoActividad(actividadId: string): Promise<EstadoActividadCue> {
    return api.get<EstadoActividadCue>(`/cue/actividades/${actividadId}`);
  },
  resumenExplotacion(explotacionId: string): Promise<ResumenExplotacionCue> {
    return api.get<ResumenExplotacionCue>(`/cue/explotaciones/${explotacionId}/resumen`);
  },
};
