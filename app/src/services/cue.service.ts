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
