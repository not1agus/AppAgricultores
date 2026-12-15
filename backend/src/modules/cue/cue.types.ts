import { z } from 'zod';

/**
 * Tipos comunes del Cuaderno Único (CUE) que se envía a la Junta por el IUWS.
 * Referencia de campos: docs/cue/campos-cuaderno-3.11.4.md.
 */

/** Secciones que van en `DatosExplotacion`. */
export const SECCIONES_DATOS_EXPLOTACION = ['MedidaPreventivaCultural', 'AltaDGC', 'CambioCultivoDGC'] as const;

/** Secciones que van en `ActividadesExplotacion`. */
export const SECCIONES_ACTIVIDADES = [
  'EnergiaUtilizada',
  'ActividadAgraria',
  'TratamientosPostCosecha',
  'TratamientosEdifInstalaciones',
  'SiembraPlantacion',
  'UsoSemillaTratada',
  'Cosecha',
  'TratamFito',
  'Fertilizacion',
  'PlanAbonado',
  'ComercializacionVD',
  'Analitica',
  'Pastoreo',
  'DatosCubierta',
  'LaboresCulturales',
  'Riego',
] as const;

export const CUE_SECCIONES = [...SECCIONES_DATOS_EXPLOTACION, ...SECCIONES_ACTIVIDADES] as const;
export type CueSeccion = (typeof CUE_SECCIONES)[number];

/**
 * `obligatorio`: lo exige el JSON Schema oficial o el descriptor Excel (prevalece
 * el descriptor, según el FEGA) y bloquea el envío.
 * `recomendado`: se avisa, pero no bloquea. Hoy ninguna comprobación lo usa.
 */
export type NivelAviso = 'obligatorio' | 'recomendado';

export interface Aviso {
  /** Ruta en el JSON enviado, p. ej. `CUADERNO[0].ActividadesExplotacion.TratamFito[0].Eficacia`. */
  ruta: string;
  /** En español, diciendo qué falta o qué está mal. */
  mensaje: string;
  nivel: NivelAviso;
  /** Id de la regla de `docs/cue/reglas-3.11.4.md`, si el aviso sale de una. */
  regla?: string;
}

export type SeccionesDatosExplotacion = Partial<Record<(typeof SECCIONES_DATOS_EXPLOTACION)[number], unknown[]>>;
export type SeccionesActividades = Partial<Record<(typeof SECCIONES_ACTIVIDADES)[number], unknown[]>>;

/** Cabecera de un cuaderno (una explotación). Las secciones se tipan en su fase. */
export interface CuadernoItem {
  CodigoSIEX?: string;
  CAExplotacion: string;
  IdTitular: string;
  IdCuaderno?: number;
  UnidadGestora: string;
  CodigoRea: string;
  DatosExplotacion?: SeccionesDatosExplotacion;
  ActividadesExplotacion?: SeccionesActividades;
}

export interface CuadernoCue {
  CUADERNO: CuadernoItem[];
}

/**
 * Cómo ve el usuario cada campo en los mensajes. La clave es el nombre del campo
 * en el cuaderno oficial; crece en cada fase con los campos de su sección.
 */
export const ETIQUETAS: Record<string, string> = {
  CodigoSIEX: 'Código SIEX de la explotación',
  CAExplotacion: 'Comunidad autónoma de la explotación',
  IdTitular: 'NIF del titular',
  IdCuaderno: 'Identificador del cuaderno en la Junta',
  UnidadGestora: 'NIF de la entidad que gestiona el cuaderno',
  CodigoRea: 'Código REA de la explotación',
  // TratamFito
  FechaInicio: 'Fecha de inicio',
  FechaFin: 'Fecha de fin',
  HoraTratamiento: 'Hora del tratamiento',
  FechaSeca: 'Fecha de seca (arroz)',
  Actividad: 'Actividad sobre la cubierta',
  DGCs: 'Recintos de la Junta',
  CodigoDGC: 'Código del recinto (DGC)',
  CodigoDGCAjena: 'Código del recinto nuevo',
  CodigoCultivo: 'Código de cultivo del recinto',
  Superficie: 'Superficie tratada',
  EstadoFenologico: 'Estado fenológico',
  ProblematicaFito: 'Problemática',
  TipoPlaga: 'Plagas',
  TipoEnfermedad: 'Enfermedades',
  TipoMalaHierba: 'Malas hierbas',
  TipoRegulador: 'Reguladores',
  Justificaciones: 'Justificación del tratamiento',
  JustAct: 'Justificación',
  OtrasActuacionesFito: 'Otras actuaciones fitosanitarias',
  TipoMedida: 'Tipo de medida (otras actuaciones)',
  NumRegistroMDF: 'Nº de registro del medio de defensa',
  BuenasPracticas: 'Buenas prácticas',
  ProductosFito: 'Productos aplicados',
  TipoProducto: 'Tipo de producto',
  NumRegistro: 'Número de registro del producto',
  MateriaActiva: 'Materia activa',
  Dosis: 'Dosis',
  Cantidad: 'Cantidad',
  Unidad: 'Unidad',
  IdentificadorAplicador: 'Aplicadores',
  NumROPO: 'Nº ROPO',
  NumROMA: 'Nº ROMA del equipo',
  NumREGANIP: 'Nº REGANIP del equipo',
  IdEquipoAplicador: 'Descripción del equipo',
  AplicacionManual: 'Aplicación manual',
  AsesorValidacion: 'Asesor',
  Eficacia: 'Eficacia',
  Observaciones: 'Observaciones',
};

export const etiqueta = (campo: string): string => ETIQUETAS[campo] ?? campo;

/**
 * Sección del cuaderno de cada tipo de actividad de la app. `null`: no va al cuaderno.
 * Las claves son los valores de `actividadTypeSchema` (actividades.types.ts).
 */
export const SECCION_POR_TIPO = {
  tratamiento_fitosanitario: 'TratamFito',
  riego: 'Riego',
  poda: 'LaboresCulturales',
  laboreo: 'LaboresCulturales',
  cosecha: 'Cosecha',
  abonado: 'Fertilizacion',
  siembra: 'SiembraPlantacion',
  otro: null,
  cubierta: 'DatosCubierta',
  pastoreo: 'Pastoreo',
  analitica: 'Analitica',
  plan_abonado: 'PlanAbonado',
  energia: 'EnergiaUtilizada',
  actividad_agraria: 'ActividadAgraria',
  postcosecha: 'TratamientosPostCosecha',
  tratamiento_edificacion: 'TratamientosEdifInstalaciones',
  semilla_tratada: 'UsoSemillaTratada',
  venta: 'ComercializacionVD',
} as const satisfies Record<string, CueSeccion | null>;

export type TipoActividadCue = keyof typeof SECCION_POR_TIPO;

/** Cuántas DGC lleva cada sección (ocurrencia de `<Seccion>.DGCs` en el descriptor). */
export type CardinalidadDgcs = 'ninguna' | 'opcional' | 'al_menos_una' | 'exactamente_una';

export const DGCS_POR_SECCION: Record<CueSeccion, CardinalidadDgcs> = {
  MedidaPreventivaCultural: 'ninguna',
  AltaDGC: 'ninguna',
  CambioCultivoDGC: 'ninguna',
  EnergiaUtilizada: 'al_menos_una',
  ActividadAgraria: 'exactamente_una',
  TratamientosPostCosecha: 'ninguna',
  TratamientosEdifInstalaciones: 'ninguna',
  SiembraPlantacion: 'al_menos_una',
  UsoSemillaTratada: 'al_menos_una',
  Cosecha: 'al_menos_una',
  TratamFito: 'al_menos_una',
  Fertilizacion: 'al_menos_una',
  PlanAbonado: 'al_menos_una',
  ComercializacionVD: 'opcional',
  Analitica: 'opcional',
  Pastoreo: 'al_menos_una',
  DatosCubierta: 'al_menos_una',
  LaboresCulturales: 'al_menos_una',
  Riego: 'al_menos_una',
};

/** Cardinalidad de DGC de un tipo de actividad; 'ninguna' si no va al cuaderno. */
export const dgcsDeTipo = (tipo: TipoActividadCue): CardinalidadDgcs => {
  const seccion = SECCION_POR_TIPO[tipo];
  return seccion ? DGCS_POR_SECCION[seccion] : 'ninguna';
};

export const cueIdParamsSchema = z.object({ id: z.string().uuid() });

/** AAAA-MM-DD → dd/mm/aaaa (formato de fechas del cuaderno). */
export const fechaCue = (iso: string): string => {
  const [a, m, d] = iso.split('-');
  return `${d}/${m}/${a}`;
};
