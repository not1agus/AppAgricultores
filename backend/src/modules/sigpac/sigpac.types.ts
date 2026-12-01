import { z } from 'zod';

/**
 * Reference fields are strings, not numbers, so leading zeros in the
 * Spanish cadastral codes (e.g. provincia "01") are preserved end-to-end.
 */
const numericString = z
  .string()
  .trim()
  .regex(/^\d+$/, 'Solo números.')
  .min(1);

/**
 * Mensaje cuando SIGPAC no tiene el recinto pedido. Si la parcela sí existe,
 * dice qué recintos tiene (los recintos empiezan en 1).
 */
export function recintoNotFoundMessage(recinto: string, recintosDeLaParcela: number[]): string {
  if (recintosDeLaParcela.length === 0) {
    return 'No existe ningún recinto SIGPAC con esa referencia.';
  }
  const lista = [...recintosDeLaParcela].sort((a, b) => a - b).join(', ');
  return `Esa parcela existe en SIGPAC, pero no tiene el recinto ${recinto}. Sus recintos son: ${lista}.`;
}

export const sigpacReferenceSchema = z
  .object({
    provincia: numericString.max(2),
    municipio: numericString.max(3),
    agregado: numericString.max(3).optional(),
    zona: numericString.max(3).optional(),
    poligono: numericString.max(5),
    parcela: numericString.max(5),
    recinto: numericString.max(5).optional(),
  })
  .strict();
export type SigpacReference = z.infer<typeof sigpacReferenceSchema>;

export const lookupBodySchema = sigpacReferenceSchema;

export type GeoJsonGeometry =
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'MultiPolygon'; coordinates: number[][][][] };

export interface SigpacParcelResult {
  reference: SigpacReference;
  areaHa: number | null;
  geometry: GeoJsonGeometry;
}
