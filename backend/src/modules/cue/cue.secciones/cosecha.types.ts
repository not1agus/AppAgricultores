/**
 * Datos de la sección Cosecha tal como se guardan en `actividades.datos_cue`, con
 * nombres internos. Al guardar todo es opcional; lo obligatorio se exige al validar el envío.
 * Referencia: docs/cue/campos-cuaderno-3.11.4.md → Actividades › Cosecha.
 */
import { z } from 'zod';
import { maquinariaSchema } from '../cue.bloques.types';

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha AAAA-MM-DD');
const codigos = (cifras: number) => z.array(z.number().int().min(0).max(10 ** cifras - 1)).max(50);

export const cosechaDatosSchema = z
  .object({
    /** AAAA-MM-DD; si no, la fecha de la actividad. */
    fechaFin: fecha.optional(),
    /** 1 cosecha o recolección, 0 siega. Por defecto, cosecha. */
    cosechaSiega: z.union([z.literal(0), z.literal(1)]).optional(),
    cantidad: z.number().min(0).max(999999.99).optional(),
    /** Catálogo de unidades (5 = kg). */
    unidad: z.number().int().min(0).max(99).optional(),
    finalidades: codigos(2).optional(),
    gestionInsumos: z.boolean().optional(),
    destinosResto: codigos(2).optional(),
    semillasSiembra: z.boolean().optional(),
    plantas: z.boolean().optional(),
    sinCosechado: z.boolean().optional(),
    depositadoSuelo: z.boolean().optional(),
    maquinaria: z.array(maquinariaSchema).max(10).optional(),
  })
  .strict();
export type CosechaDatos = z.infer<typeof cosechaDatosSchema>;

/** Datos propios de cada DGC en una cosecha (`actividad_dgcs.datos`). */
export const dgcCosechaSchema = z
  .object({
    /** Catálogo de producto vegetal (1 = Aceitunas). */
    productoCosechado: z.number().int().min(0).max(9999).optional(),
    cubiertas: codigos(2).optional(),
  })
  .strict();
export type DgcCosecha = z.infer<typeof dgcCosechaSchema>;
