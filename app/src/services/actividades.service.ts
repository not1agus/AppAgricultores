import { nuevoId } from '@/utils/id';
import { api } from '@/services/api';
import type { SiexProblematicaTipo } from '@/services/catalogos.service';

export type ActividadType =
  | 'tratamiento_fitosanitario'
  | 'riego'
  | 'poda'
  | 'cosecha'
  | 'abonado'
  | 'siembra'
  | 'laboreo'
  | 'otro'
  // Secciones del cuaderno de la Junta; su formulario llega en su fase.
  | 'cubierta'
  | 'pastoreo'
  | 'analitica'
  | 'plan_abonado'
  | 'energia'
  | 'actividad_agraria'
  | 'postcosecha'
  | 'tratamiento_edificacion'
  | 'semilla_tratada'
  | 'venta';

export const ACTIVIDAD_TYPES: ActividadType[] = [
  'tratamiento_fitosanitario',
  'riego',
  'poda',
  'cosecha',
  'venta',
  'abonado',
  'siembra',
  'laboreo',
  'otro',
];

export const ACTIVIDAD_TYPE_LABELS: Record<ActividadType, string> = {
  tratamiento_fitosanitario: 'Tratamiento fitosanitario',
  riego: 'Riego',
  poda: 'Poda',
  cosecha: 'Cosecha',
  abonado: 'Abonado',
  siembra: 'Siembra',
  laboreo: 'Laboreo',
  otro: 'Otro',
  cubierta: 'Cubierta vegetal',
  pastoreo: 'Pastoreo',
  analitica: 'Análisis',
  plan_abonado: 'Plan de abonado',
  energia: 'Energía utilizada',
  actividad_agraria: 'Actividad agraria',
  postcosecha: 'Tratamiento postcosecha',
  tratamiento_edificacion: 'Tratamiento de instalaciones',
  semilla_tratada: 'Semilla tratada',
  venta: 'Venta',
};

// --- Cuaderno fitosanitario (RD 1311/2012) -----------------------------------
// Mirrors backend `fitosanitarioSchema`. Only attached to actividades whose
// type is 'tratamiento_fitosanitario'; null for everything else.
export type FitosanitarioDosisUnit = 'kg/ha' | 'L/ha' | 'kg/hL' | 'L/hL' | '%';

export const FITOSANITARIO_DOSIS_UNITS: FitosanitarioDosisUnit[] = [
  'kg/ha',
  'L/ha',
  'kg/hL',
  'L/hL',
  '%',
];

export type CantidadUnidad = 'kg' | 'L';
export const CANTIDAD_UNIDADES: CantidadUnidad[] = ['kg', 'L'];

/** Mismo formato que el backend (NIF_RE en actividades.types.ts). */
export const NIF_RE =
  /^([0-9]{8}[A-Z]|[XYZ][0-9]{7}[A-Z]|[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J])$/;

export interface Fitosanitario {
  productoComercial: string;
  numeroRegistro: string;
  materiaActiva?: string | null;
  dosis: number;
  dosisUnidad: FitosanitarioDosisUnit;
  plagaObjetivo: string;
  plazoSeguridadDias: number;
  volumenCaldoLHa?: number | null;
  operadorNombre?: string | null;
  operadorCarnet?: string | null;
  // Campos del Cuaderno Digital de Explotación (exigidos al exportar al CDE).
  cultivoEspecie?: string | null;
  cultivoVariedad?: string | null;
  superficieTratadaHa?: number | null;
  justificacion?: string | null;
  cantidadProducto?: number | null;
  cantidadUnidad?: CantidadUnidad | null;
  operadorNif?: string | null;
  operadorRopo?: string | null;
  equipoDescripcion?: string | null;
  equipoRoma?: string | null;
  eficacia?: string | null;
  asesorNombre?: string | null;
  asesorNif?: string | null;
  asesorRopo?: string | null;
  asesorFechaValidacion?: string | null;
  // Códigos oficiales SIEX para el envío a la Junta (validados en el backend).
  siexProblematica?: { tipo: SiexProblematicaTipo; codigo: number }[] | null;
  siexJustificacion?: number[] | null;
  siexTipoProducto?: number | null;
  siexUnidad?: number | null;
  siexEficacia?: number | null;
  siexEstadoFenologico?: number | null;
}

/** Una DGC de la actividad (backend `actividad_dgcs`). */
export interface ActividadDgc {
  dgcId: string;
  superficieHa?: number | null;
  datos?: Record<string, unknown>;
}

/** Tipos que no van sobre parcelas (DGC) en el cuaderno de la Junta. */
export const TIPOS_SIN_DGC: ActividadType[] = ['otro', 'postcosecha', 'tratamiento_edificacion'];

export interface Actividad {
  id: string;
  parcelaId: string;
  type: ActividadType;
  performedAt: string;
  description: string | null;
  costEur: number | null;
  photos: string[];
  fitosanitario: Fitosanitario | null;
  /** Optional campaña this activity belongs to. null = not tagged. */
  campanaId: string | null;
  /** DGC sobre las que se hizo. */
  dgcs: ActividadDgc[];
  /** Datos de la sección del cuaderno de la Junta. */
  datosCue?: Record<string, unknown> | null;
  /** null si quien lo apuntó borró su cuenta ("usuario eliminado"). */
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Una entrada del historial de cambios de la actividad. */
export interface CambioActividad {
  cambiadoAt: string;
  usuarioEmail: string | null;
  tabla: 'actividades' | 'actividad_dgcs';
  operacion: 'INSERT' | 'UPDATE' | 'DELETE';
  campos: string[];
}

export interface ListActividadesQuery {
  fincaId?: string;
  parcelaId?: string;
  from?: string;
  to?: string;
  type?: ActividadType;
}

export interface CreateActividadInput {
  /** Si van `dgcs`, puede faltar: el servidor usa la parcela de la primera DGC. */
  parcelaId?: string;
  type: ActividadType;
  performedAt: string;
  description?: string;
  costEur?: number;
  photos?: string[];
  fitosanitario?: Fitosanitario;
  /** Optional campaña tag. Must belong to the same finca as the parcela. */
  campanaId?: string;
  /** DGC de la actividad; si falta, el backend usa la primera DGC de la parcela. */
  dgcs?: ActividadDgc[];
  datosCue?: Record<string, unknown>;
}

export interface UpdateActividadInput {
  type?: ActividadType;
  performedAt?: string;
  description?: string | null;
  costEur?: number | null;
  photos?: string[];
  // null clears the block; undefined leaves it unchanged.
  fitosanitario?: Fitosanitario | null;
  // null unlinks the campaña; a string links/relinks it.
  campanaId?: string | null;
  /** Sustituye las DGC de la actividad. */
  dgcs?: ActividadDgc[];
  /** Sustituye los datos del cuaderno; null los borra. */
  datosCue?: Record<string, unknown> | null;
}

function toQueryRecord(q: ListActividadesQuery): Record<string, string> {
  const out: Record<string, string> = {};
  if (q.fincaId) out['fincaId'] = q.fincaId;
  if (q.parcelaId) out['parcelaId'] = q.parcelaId;
  if (q.from) out['from'] = q.from;
  if (q.to) out['to'] = q.to;
  if (q.type) out['type'] = q.type;
  return out;
}

export const actividadesService = {
  list(query: ListActividadesQuery): Promise<Actividad[]> {
    return api.get<Actividad[]>('/actividades', toQueryRecord(query));
  },
  getById(id: string): Promise<Actividad> {
    return api.get<Actividad>(`/actividades/${id}`);
  },
  // Writes opt into the offline queue. The label is what the user sees
  // in the offline panel — keep it short, action+context. Photos must
  // already be uploaded to Storage by this point: their URLs travel
  // inside `input.photos`, so the queued payload is just JSON and survives
  // an app restart cleanly.
  create(input: CreateActividadInput): Promise<Actividad> {
    const typeLabel = ACTIVIDAD_TYPE_LABELS[input.type] ?? 'Actividad';
    // El id lo pone el móvil: si la cola sin conexión repite la petición, el servidor
    // devuelve la misma actividad en vez de crear otra (y otro número para la Junta).
    return api.post<Actividad>('/actividades', { id: nuevoId(), ...input }, {
      enqueueOnOffline: { label: `Crear ${typeLabel.toLowerCase()}` },
    });
  },
  update(id: string, input: UpdateActividadInput): Promise<Actividad> {
    return api.patch<Actividad>(`/actividades/${id}`, input, {
      enqueueOnOffline: { label: 'Editar actividad' },
    });
  },
  remove(id: string): Promise<void> {
    return api.delete<void>(`/actividades/${id}`, {
      enqueueOnOffline: { label: 'Eliminar actividad' },
    });
  },
  historial(id: string): Promise<CambioActividad[]> {
    return api.get<CambioActividad[]>(`/actividades/${id}/historial`);
  },
};
