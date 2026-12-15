import { z } from 'zod';
import { dgcsDeTipo } from '../cue/cue.types';

export const actividadTypeSchema = z.enum([
  'tratamiento_fitosanitario',
  'riego',
  'poda',
  'cosecha',
  'abonado',
  'siembra',
  'laboreo',
  'otro',
  // Secciones del cuaderno de la Junta que no tenían tipo propio.
  'cubierta',
  'pastoreo',
  'analitica',
  'plan_abonado',
  'energia',
  'actividad_agraria',
  'postcosecha',
  'tratamiento_edificacion',
  'semilla_tratada',
  'venta',
]);
export type ActividadType = z.infer<typeof actividadTypeSchema>;

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Must be ISO date (YYYY-MM-DD)');

const photosArray = z.array(z.string().url()).max(20);

// --- Cuaderno fitosanitario (RD 1311/2012) -----------------------------------
export const fitosanitarioDosisUnitSchema = z.enum([
  'kg/ha',
  'L/ha',
  'kg/hL',
  'L/hL',
  '%',
]);
export type FitosanitarioDosisUnit = z.infer<
  typeof fitosanitarioDosisUnitSchema
>;

export const FITOSANITARIO_DOSIS_UNITS: FitosanitarioDosisUnit[] = [
  'kg/ha',
  'L/ha',
  'kg/hL',
  'L/hL',
  '%',
];

export const cantidadUnidadSchema = z.enum(['kg', 'L']);
export type CantidadUnidad = z.infer<typeof cantidadUnidadSchema>;

// DNI (8 dígitos + letra), NIE (X/Y/Z + 7 dígitos + letra) o CIF (letra + 7
// dígitos + dígito/letra). Solo formato: la letra de control no se calcula.
export const NIF_RE = /^([0-9]{8}[A-Z]|[XYZ][0-9]{7}[A-Z]|[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J])$/;

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();
const optionalNif = z
  .string()
  .trim()
  .toUpperCase()
  .regex(NIF_RE, 'NIF/NIE/CIF con formato inválido')
  .nullable()
  .optional();

// Códigos de los catálogos SIEX que pide el bloque TratamFito del servicio IUWS
// de la Junta (FEGA, Anexo VI v4.10). Opcionales al guardar: el backend solo
// comprueba que existan en `siex_catalogos` (módulo catalogos).
const siexCodigo = z.number().int().positive();
export const siexProblematicaTipoSchema = z.enum(['enfermedad', 'plaga', 'mala_hierba', 'regulador']);
const siexProblematicaSchema = z
  .array(z.object({ tipo: siexProblematicaTipoSchema, codigo: siexCodigo }).strict())
  .min(1)
  .max(20);

// Campos del Cuaderno Digital de Explotación (RD 1311/2012 Anexo III Parte
// I.B; Orden APA/204/2023 Anexo II.3) son opcionales al guardar para no
// invalidar registros antiguos ni obligar a conocer la eficacia el mismo día:
// la exportación CDE es quien exige que estén completos.
export const fitosanitarioSchema = z
  .object({
    productoComercial: z.string().trim().min(1).max(200),
    numeroRegistro: z.string().trim().min(1).max(50),
    materiaActiva: optionalText(200),
    dosis: z.number().positive(),
    dosisUnidad: fitosanitarioDosisUnitSchema,
    plagaObjetivo: z.string().trim().min(1).max(200),
    plazoSeguridadDias: z.number().int().min(0).max(365),
    volumenCaldoLHa: z.number().positive().nullable().optional(),
    operadorNombre: optionalText(200),
    operadorCarnet: optionalText(50),
    cultivoEspecie: optionalText(120),
    cultivoVariedad: optionalText(120),
    superficieTratadaHa: z.number().positive().max(100000).nullable().optional(),
    justificacion: optionalText(500),
    cantidadProducto: z.number().positive().max(1000000).nullable().optional(),
    cantidadUnidad: cantidadUnidadSchema.nullable().optional(),
    operadorNif: optionalNif,
    operadorRopo: optionalText(50),
    equipoDescripcion: optionalText(200),
    equipoRoma: optionalText(50),
    eficacia: optionalText(500),
    asesorNombre: optionalText(200),
    asesorNif: optionalNif,
    asesorRopo: optionalText(50),
    asesorFechaValidacion: isoDate.nullable().optional(),
    siexProblematica: siexProblematicaSchema.nullable().optional(),
    siexJustificacion: z.array(siexCodigo).min(1).max(10).nullable().optional(),
    siexTipoProducto: siexCodigo.nullable().optional(),
    siexUnidad: siexCodigo.nullable().optional(),
    siexEficacia: siexCodigo.nullable().optional(),
    siexEstadoFenologico: siexCodigo.nullable().optional(),
  })
  .strict()
  .refine(
    (f) => (f.cantidadProducto == null) === (f.cantidadUnidad == null),
    {
      message: 'La cantidad de producto y su unidad van juntas',
      path: ['cantidadUnidad'],
    },
  );
export type Fitosanitario = z.infer<typeof fitosanitarioSchema>;

export const actividadIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const listActividadesQuerySchema = z
  .object({
    parcelaId: z.string().uuid().optional(),
    fincaId: z.string().uuid().optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    type: actividadTypeSchema.optional(),
  })
  .refine((v) => v.parcelaId !== undefined || v.fincaId !== undefined, {
    message: 'Indica una parcela o una finca.',
    path: ['parcelaId'],
  });
export type ListActividadesQuery = z.infer<typeof listActividadesQuerySchema>;

/** Una DGC de la actividad: superficie tratada y datos propios de esa DGC en la sección. */
export const actividadDgcSchema = z
  .object({
    dgcId: z.string().uuid(),
    superficieHa: z.number().positive().max(999999.99).optional(),
    datos: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();
export type ActividadDgcInput = z.infer<typeof actividadDgcSchema>;

/**
 * La superficie tratada de una DGC no puede pasar de la del recinto (la Junta lo
 * rechaza). Sin superficie tratada se envía la del recinto; si la del recinto no se
 * conoce, no hay con qué comparar. Devuelve la primera que se pasa, o null.
 */
export function superficieTratadaExcedida(
  dgcs: ActividadDgcInput[],
  superficiePorDgc: Map<string, number | null>,
): { dgcId: string; maxHa: number } | null {
  for (const d of dgcs) {
    const max = superficiePorDgc.get(d.dgcId);
    if (d.superficieHa !== undefined && max !== null && max !== undefined && d.superficieHa > max) {
      return { dgcId: d.dgcId, maxHa: max };
    }
  }
  return null;
}

const MENSAJES_DGCS = {
  al_menos_una: 'Elige al menos un recinto de la Junta para esta actividad.',
  exactamente_una: 'Esta actividad va sobre un solo recinto de la Junta.',
  ninguna: 'Esta actividad no lleva recintos de la Junta.',
} as const;

/** Cuántas DGC admite el tipo, según su sección del cuaderno. */
function comprobarDgcs(
  v: { type: ActividadType; parcelaId?: string; dgcs?: ActividadDgcInput[] },
  ctx: z.RefinementCtx,
): void {
  const cardinalidad = dgcsDeTipo(v.type);
  const n = v.dgcs?.length;
  const problema = (mensaje: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, message: mensaje, path: ['dgcs'] });
  if (cardinalidad === 'ninguna') {
    if (n) problema(MENSAJES_DGCS.ninguna);
  } else if (cardinalidad === 'exactamente_una') {
    if (n !== undefined && n !== 1) problema(MENSAJES_DGCS.exactamente_una);
  } else if (cardinalidad === 'al_menos_una') {
    if (n === 0) problema(MENSAJES_DGCS.al_menos_una);
  }
  if (!v.parcelaId && !n) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: cardinalidad === 'ninguna' ? 'Falta la parcela.' : MENSAJES_DGCS.al_menos_una,
      path: ['parcelaId'],
    });
  }
}

export const createActividadSchema = z
  .object({
    // Lo genera el móvil: si la petición se repite (cola sin conexión), no se duplica.
    id: z.string().uuid().optional(),
    // Antes era obligatorio; ahora basta con `dgcs` (la parcela sale de la primera DGC).
    parcelaId: z.string().uuid().optional(),
    dgcs: z.array(actividadDgcSchema).max(500).optional(),
    // Datos de la sección del cuaderno (se validan con el esquema de su sección en el servicio).
    datosCue: z.record(z.string(), z.unknown()).optional(),
    type: actividadTypeSchema,
    performedAt: isoDate,
    description: z.string().trim().max(2000).optional(),
    costEur: z.number().nonnegative().optional(),
    photos: photosArray.default([]),
    fitosanitario: fitosanitarioSchema.optional(),
    // Optional link to a campaña. The service verifies it belongs to the
    // same finca as the parcela.
    campanaId: z.string().uuid().optional(),
  })
  .strict()
  .refine(
    (v) =>
      v.fitosanitario === undefined || v.type === 'tratamiento_fitosanitario',
    {
      message:
        'fitosanitario solo se acepta cuando type = tratamiento_fitosanitario',
      path: ['fitosanitario'],
    },
  )
  .superRefine(comprobarDgcs);
export type CreateActividadInput = z.infer<typeof createActividadSchema>;

/**
 * DGC con las que se guarda la actividad. Si llegan `dgcs`, esas. Si solo llega el
 * `parcelaId` antiguo, la primera DGC de esa parcela (si la sección lleva DGC).
 */
export function resolverDgcs(input: CreateActividadInput, dgcIdsDeParcela: string[]): ActividadDgcInput[] {
  if (dgcsDeTipo(input.type) === 'ninguna') return [];
  if (input.dgcs) return input.dgcs;
  const primera = dgcIdsDeParcela[0];
  return primera ? [{ dgcId: primera }] : [];
}

export const updateActividadSchema = z
  .object({
    type: actividadTypeSchema.optional(),
    performedAt: isoDate.optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    costEur: z.number().nonnegative().nullable().optional(),
    photos: photosArray.optional(),
    // null clears the fitosanitario block (e.g. user changed type away from
    // tratamiento_fitosanitario). The service-level cross-field check makes
    // sure the resulting (type, fitosanitario) pair stays consistent — zod
    // can't see the existing row.
    fitosanitario: fitosanitarioSchema.nullable().optional(),
    // null unlinks the campaña; a uuid links/relinks it.
    campanaId: z.string().uuid().nullable().optional(),
    // Sustituye las DGC de la actividad (la cardinalidad se comprueba en el servicio).
    dgcs: z.array(actividadDgcSchema).max(500).optional(),
    // Sustituye los datos del cuaderno; null los borra.
    datosCue: z.record(z.string(), z.unknown()).nullable().optional(),
  })
  .strict();
export type UpdateActividadInput = z.infer<typeof updateActividadSchema>;

export interface ActividadRow {
  id: string;
  parcela_id: string;
  type: ActividadType;
  performed_at: string;
  description: string | null;
  cost_eur: string | number | null;
  photos: string[] | null;
  fitosanitario: Fitosanitario | null;
  datos_cue?: Record<string, unknown> | null;
  campana_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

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
  /** Datos de la sección del cuaderno de la Junta (null si no tiene). */
  datosCue: Record<string, unknown> | null;
  /** DGC sobre las que se hizo (vacío en las que no van al cuaderno). */
  dgcs: { dgcId: string; superficieHa: number | null; datos: Record<string, unknown> }[];
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Historial de cambios (tabla actividades_historial)
// ---------------------------------------------------------------------------

const INTERNOS = new Set(['updated_at', 'updated_by', 'created_at', 'id', 'explotacion_id']);

/** Columnas que cambiaron entre dos versiones de una fila (sin las internas). */
export function camposCambiados(antes: Record<string, unknown> | null, despues: Record<string, unknown> | null): string[] {
  const claves = new Set([...Object.keys(antes ?? {}), ...Object.keys(despues ?? {})]);
  return [...claves].filter((k) => {
    if (INTERNOS.has(k)) return false;
    const a = antes?.[k] ?? null;
    const d = despues?.[k] ?? null;
    return JSON.stringify(a) !== JSON.stringify(d);
  });
}

export interface CambioActividad {
  cambiadoAt: string;
  usuarioEmail: string | null;
  tabla: 'actividades' | 'actividad_dgcs';
  operacion: 'INSERT' | 'UPDATE' | 'DELETE';
  campos: string[];
}
