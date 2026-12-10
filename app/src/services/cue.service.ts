/**
 * Estado de cada actividad frente al cuaderno de la Junta (backend módulo `cue`).
 */
import { api } from '@/services/api';
import type { ViaJunta } from '@/services/iuws.service';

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

export interface EnvioCue {
  id: string;
  enviadoAt: string;
  /** null mientras la Junta no lo ha procesado. */
  codigoResultado: 'OK' | 'PARCIAL' | 'FALLO' | null;
  anotaciones: number;
  /** Con qué llave salió. */
  via: ViaJunta;
}

export interface RechazoCue {
  parteId: string;
  /** null si la actividad ya se borró en Campolivo. */
  actividadId: string | null;
  fincaId: string | null;
  idAjena: number;
  motivo: string;
}

export interface EnviosExplotacionCue {
  resumen: ResumenExplotacionCue;
  puedeEnviar: boolean;
  pendientesDeBorrar: number;
  recordatorio: boolean;
  envios: EnvioCue[];
  rechazos: RechazoCue[];
}

export interface ResultadoEnvioCue {
  enviadas: number;
  peticiones: number;
}

export const cueService = {
  estadoActividad(actividadId: string): Promise<EstadoActividadCue> {
    return api.get<EstadoActividadCue>(`/cue/actividades/${actividadId}`);
  },
  resumenExplotacion(explotacionId: string): Promise<ResumenExplotacionCue> {
    return api.get<ResumenExplotacionCue>(`/cue/explotaciones/${explotacionId}/resumen`);
  },
  /** Envíos, rechazos y lo pendiente de la explotación (sin preguntar a la Junta). */
  envios(explotacionId: string): Promise<EnviosExplotacionCue> {
    return api.get<EnviosExplotacionCue>(`/cue/explotaciones/${explotacionId}/envios`);
  },
  /** Pregunta a la Junta por los envíos sin respuesta (como mucho una vez por minuto). */
  comprobar(explotacionId: string): Promise<EnviosExplotacionCue> {
    return api.post<EnviosExplotacionCue>(`/cue/explotaciones/${explotacionId}/comprobar`, {});
  },
  /** Manda a la Junta todo lo pendiente de la explotación. Necesita conexión. */
  enviar(explotacionId: string): Promise<ResultadoEnvioCue> {
    return api.post<ResultadoEnvioCue>(`/cue/explotaciones/${explotacionId}/enviar`, {});
  },
};

// ---------------------------------------------------------------------------
// Bloques comunes del cuaderno (mismos nombres que backend cue.bloques.types.ts)
// ---------------------------------------------------------------------------

export interface ProductoFito {
  tipoProducto: number;
  numRegistro?: string;
  materiasActivas?: number[];
  dosis?: number;
  cantidad?: number;
  unidad: number;
  /** Solo de la app (no se envían a la Junta): nombre de la etiqueta y plazo de seguridad. */
  nombreComercial?: string;
  plazoSeguridadDias?: number;
}

export interface Problematica {
  enfermedades?: number[];
  plagas?: number[];
  malasHierbas?: number[];
  reguladores?: number[];
}

export interface EquipoAplicador {
  aplicacionManual: boolean;
  equipoPropio?: boolean;
  numRoma?: string;
  numReganip?: string;
  idEquipoAplicador?: string;
  tipoMaquinariaUne?: string;
  potencia?: number;
  unidadesMedida?: number;
  tipoEnergia?: number;
  numRepeticiones?: number;
  duracion?: number;
  horasUtilizacion?: number;
}

export interface Aplicador {
  numRopo: string;
  equipo: EquipoAplicador;
}

export interface Asesor {
  numRopo: string;
  fecha?: string;
  validacion?: boolean;
  observaciones?: string;
  confirmacion?: boolean;
  contrato?: boolean;
}

/** TipoProducto 4: autorización excepcional (exige materia activa). */
export const TIPO_PRODUCTO_EXCEPCIONAL = 4;

/** Datos de un tratamiento para el cuaderno (backend cue.secciones/tratamFito.types.ts). */
export interface TratamFitoDatos {
  fechaFin?: string;
  horaTratamiento?: string;
  fechaSeca?: string;
  actividadCubierta?: 0 | 1;
  problematica?: Problematica;
  justificaciones?: number[];
  otrasActuaciones?: {
    tipoMedida: number;
    cantidad?: number;
    unidad?: number;
    numRegistroMdf?: string;
    buenasPracticas?: number;
  };
  productos?: ProductoFito[];
  aplicadores?: Aplicador[];
  asesor?: Asesor;
  eficacia?: number;
  observaciones?: string;
}

/** Catálogos que usa el formulario del tratamiento. */
export const CATALOGOS_TRATAMIENTO = [
  'enfermedad',
  'plaga',
  'mala_hierba',
  'regulador',
  'justificacion',
  'tipo_producto',
  'unidad',
  'eficacia',
  'estado_fenologico',
  'tipo_medida_fito',
  'tipo_energia',
];

/** Lo que no se pudo pasar solo del tratamiento antiguo al formato del cuaderno. */
export interface PendienteMigracion {
  campo: 'problematica' | 'justificaciones' | 'eficacia' | 'numRegistro' | 'unidad' | 'aplicador';
  textoOriginal: string | null;
  sugerencia?: { catalogo: string; codigo: number; descripcion: string };
}

export interface PropuestaTratamiento {
  datos: TratamFitoDatos;
  estadoFenologico: number | null;
  pendientes: PendienteMigracion[];
}

export const propuestaDesdeFitosanitario = (actividadId: string): Promise<PropuestaTratamiento | null> =>
  api.get<PropuestaTratamiento | null>(`/cue/actividades/${actividadId}/propuesta`);
