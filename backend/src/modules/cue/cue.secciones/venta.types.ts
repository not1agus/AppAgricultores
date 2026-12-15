/**
 * Datos de la sección ComercializacionVD (venta de la cosecha) tal como se guardan en
 * `actividades.datos_cue`, con nombres internos. Al guardar todo es opcional; lo
 * obligatorio se exige al validar el envío. La venta no lleva datos propios por DGC.
 * Referencia: docs/cue/campos-cuaderno-3.11.4.md → Actividades › ComercializacionVD.
 */
import { z } from 'zod';
import { compradorSchema } from '../cue.bloques.types';

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha AAAA-MM-DD');
const texto = (max: number) => z.string().trim().max(max);

export const ventaDatosSchema = z
  .object({
    /** AAAA-MM-DD; si no, la fecha de la actividad. */
    fechaFin: fecha.optional(),
    /** Catálogo de producto vegetal (1 = Aceitunas). */
    productoVegetal: z.number().int().min(0).max(9999).optional(),
    /** 1 venta de cosecha comercializada, 0 venta directa. */
    tipoVenta: z.union([z.literal(0), z.literal(1)]).optional(),
    cantidad: z.number().min(0).max(99999999.99).optional(),
    /** Catálogo de unidades (5 = kg). */
    unidad: z.number().int().min(0).max(99).optional(),
    numFactura: texto(50).optional(),
    numLote: texto(50).optional(),
    numRegDigital: texto(50).optional(),
    comprador: compradorSchema.optional(),
  })
  .strict();
export type VentaDatos = z.infer<typeof ventaDatosSchema>;
