import { z } from 'zod';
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
