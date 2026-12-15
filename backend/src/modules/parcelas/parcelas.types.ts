import { z } from 'zod';
import { ConflictError } from '../../common/errors';
import { sigpacReferenceSchema, SigpacReference } from '../sigpac/sigpac.types';

// Loose GeoJSON Geometry — accepts any object with a type + coordinates.
// Can be tightened to a full GeoJSON union (Point/Polygon/MultiPolygon/…)
// once the app settles on which geometries it actually writes.
const geometrySchema = z
  .object({
    type: z.string(),
    coordinates: z.unknown(),
  })
  .passthrough();

export type GeoJsonGeometry = z.infer<typeof geometrySchema>;

// Códigos del REA (DGC y cultivo) que pide el servicio IUWS de la Junta. Son
// number(16): se guardan como texto para no perder precisión en JavaScript.
export const reaCodeSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{1,16}$/, 'Solo números, hasta 16 cifras.');

export const parcelaIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export const listParcelasQuerySchema = z.object({
  fincaId: z.string().uuid(),
});
export type ListParcelasQuery = z.infer<typeof listParcelasQuerySchema>;

export const createParcelaSchema = z.object({
  fincaId: z.string().uuid(),
  name: z.string().trim().min(1).max(200),
  areaHa: z.number().positive().optional(),
  sigpacRef: sigpacReferenceSchema.optional(),
  geometry: geometrySchema.optional(),
  codigoDgc: reaCodeSchema.nullable().optional(),
  codigoCultivoRea: reaCodeSchema.nullable().optional(),
});
export type CreateParcelaInput = z.infer<typeof createParcelaSchema>;

export const createParcelaFromSigpacSchema = z
  .object({
    fincaId: z.string().uuid(),
    name: z.string().trim().min(1).max(200),
    reference: sigpacReferenceSchema,
  })
  .strict();
export type CreateParcelaFromSigpacInput = z.infer<typeof createParcelaFromSigpacSchema>;

export const updateParcelaSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    areaHa: z.number().positive().nullable().optional(),
    sigpacRef: sigpacReferenceSchema.nullable().optional(),
    geometry: geometrySchema.nullable().optional(),
    codigoDgc: reaCodeSchema.nullable().optional(),
    codigoCultivoRea: reaCodeSchema.nullable().optional(),
  })
  .strict();
export type UpdateParcelaInput = z.infer<typeof updateParcelaSchema>;

export interface ParcelaRow {
  id: string;
  finca_id: string;
  name: string;
  area_ha: string | number | null;
  sigpac_ref: SigpacReference | null;
  geometry: GeoJsonGeometry | null;
  codigo_dgc: string | null;
  codigo_cultivo_rea: string | null;
  created_at: string;
  updated_at: string;
}

export interface Parcela {
  id: string;
  fincaId: string;
  name: string;
  areaHa: number | null;
  sigpacRef: SigpacReference | null;
  geometry: GeoJsonGeometry | null;
  codigoDgc: string | null;
  codigoCultivoRea: string | null;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// DGC de la parcela (Declaración Gráfica de Cultivo del REA)
// ---------------------------------------------------------------------------

/**
 * CodigoDGC, CodigoDGCAjena y CodigoCultivo son number(16) y pueden ser negativos:
 * siempre texto en la app; el JSON del cuaderno los escribe como número sin `Number()`.
 */
export const codigoDgcSchema = z
  .string()
  .trim()
  .regex(/^-?[0-9]{1,16}$/, 'Solo números (puede llevar signo menos), hasta 16 cifras.');

const fechaIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha AAAA-MM-DD');

const camposDgc = {
  codigoDgc: codigoDgcSchema,
  codigoDgcAjena: codigoDgcSchema,
  codigoCultivo: codigoDgcSchema,
  /** Código de producto SIEX. */
  cultivo: z.number().int().min(0).max(9999),
  variedad: z.number().int().min(0).max(9999),
  sistemaExplotacion: z.enum(['S', 'R']),
  sistCultivo: z.number().int().min(0).max(99),
  superficieHa: z.number().positive().max(999999.99),
  fechaInicio: fechaIso,
  fechaFin: fechaIso.nullable(),
};

const unSoloCodigo = (v: { codigoDgc?: string | null; codigoDgcAjena?: string | null }) =>
  !(v.codigoDgc && v.codigoDgcAjena);

export const createDgcSchema = z
  .object({
    codigoDgc: camposDgc.codigoDgc.optional(),
    codigoDgcAjena: camposDgc.codigoDgcAjena.optional(),
    codigoCultivo: camposDgc.codigoCultivo.optional(),
    cultivo: camposDgc.cultivo.optional(),
    variedad: camposDgc.variedad.optional(),
    sistemaExplotacion: camposDgc.sistemaExplotacion.optional(),
    sistCultivo: camposDgc.sistCultivo.optional(),
    superficieHa: camposDgc.superficieHa.optional(),
    fechaInicio: camposDgc.fechaInicio.optional(),
    fechaFin: camposDgc.fechaFin.optional(),
  })
  .strict()
  .refine(unSoloCodigo, { message: 'Indica el código del recinto (DGC) o el de recinto nuevo, nunca ambos.', path: ['codigoDgc'] })
  .refine((v) => Boolean(v.codigoDgc || v.codigoDgcAjena), {
    message: 'Falta el código del recinto (DGC), o el de recinto nuevo si aún no está en la Junta.',
    path: ['codigoDgc'],
  });
export type CreateDgcInput = z.infer<typeof createDgcSchema>;

export const updateDgcSchema = z
  .object({
    codigoDgc: camposDgc.codigoDgc.nullable().optional(),
    codigoDgcAjena: camposDgc.codigoDgcAjena.nullable().optional(),
    codigoCultivo: camposDgc.codigoCultivo.nullable().optional(),
    cultivo: camposDgc.cultivo.nullable().optional(),
    variedad: camposDgc.variedad.nullable().optional(),
    sistemaExplotacion: camposDgc.sistemaExplotacion.nullable().optional(),
    sistCultivo: camposDgc.sistCultivo.nullable().optional(),
    superficieHa: camposDgc.superficieHa.nullable().optional(),
    fechaInicio: camposDgc.fechaInicio.nullable().optional(),
    fechaFin: camposDgc.fechaFin.optional(),
  })
  .strict()
  .refine(unSoloCodigo, { message: 'Indica el código del recinto (DGC) o el de recinto nuevo, nunca ambos.', path: ['codigoDgc'] });
export type UpdateDgcInput = z.infer<typeof updateDgcSchema>;

export const dgcParamsSchema = z.object({ id: z.string().uuid(), dgcId: z.string().uuid() });

export interface DgcRow {
  id: string;
  parcela_id: string;
  orden: number;
  codigo_dgc: string | null;
  codigo_dgc_ajena: string | null;
  codigo_cultivo: string | null;
  cultivo: number | null;
  variedad: number | null;
  sistema_explotacion: 'S' | 'R' | null;
  sist_cultivo: number | null;
  superficie_ha: string | number | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  origen: 'rea' | 'alta' | 'manual';
}

export interface Dgc {
  id: string;
  parcelaId: string;
  orden: number;
  codigoDgc: string | null;
  codigoDgcAjena: string | null;
  codigoCultivo: string | null;
  cultivo: number | null;
  variedad: number | null;
  sistemaExplotacion: 'S' | 'R' | null;
  sistCultivo: number | null;
  superficieHa: number | null;
  fechaInicio: string | null;
  fechaFin: string | null;
  origen: 'rea' | 'alta' | 'manual';
}

export function toDgc(r: DgcRow): Dgc {
  return {
    id: r.id,
    parcelaId: r.parcela_id,
    orden: r.orden,
    codigoDgc: r.codigo_dgc,
    codigoDgcAjena: r.codigo_dgc_ajena,
    codigoCultivo: r.codigo_cultivo,
    cultivo: r.cultivo,
    variedad: r.variedad,
    sistemaExplotacion: r.sistema_explotacion,
    sistCultivo: r.sist_cultivo,
    superficieHa: r.superficie_ha === null ? null : Number(r.superficie_ha),
    fechaInicio: r.fecha_inicio,
    fechaFin: r.fecha_fin,
    origen: r.origen,
  };
}

/**
 * Al borrar una DGC o una parcela, Postgres rechaza (23503) si alguna DGC está en
 * anotaciones del cuaderno. Se traduce a un 409 que explica qué hacer.
 */
export function errorDeBorrado(error: unknown, que: 'dgc' | 'parcela'): unknown {
  if ((error as { code?: string } | null)?.code !== '23503') return error;
  return new ConflictError(
    que === 'dgc'
      ? 'Esta DGC está en anotaciones del cuaderno: quítala de esas actividades antes de borrarla.'
      : 'Algún recinto de esta parcela está en anotaciones del cuaderno (también de otras parcelas): quítala de esas actividades antes de borrar la parcela.',
    que === 'dgc' ? 'DGC_EN_USO' : 'PARCELA_DGC_EN_USO',
  );
}
