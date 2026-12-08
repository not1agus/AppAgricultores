/**
 * Datos de la sección TratamFito (tratamiento fitosanitario) tal como se guardan en
 * `actividades.datos_cue`, con nombres internos. Al guardar todo es opcional; lo
 * obligatorio se exige al validar el envío (validarCuaderno).
 * Referencia: docs/cue/campos-cuaderno-3.11.4.md → Actividades › TratamFito.
 */
import { z } from 'zod';
import { aplicadorSchema, asesorSchema, productoFitoSchema } from '../cue.bloques.types';

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha AAAA-MM-DD');
const codigos = (cifras: number) => z.array(z.number().int().min(0).max(10 ** cifras - 1)).max(50);

/** Problemática al guardar: puede estar vacía (la regla R-TratamFito-07 la exige al enviar). */
const problematicaGuardada = z
  .object({
    enfermedades: codigos(3).optional(),
    plagas: codigos(3).optional(),
    malasHierbas: codigos(3).optional(),
    reguladores: codigos(3).optional(),
  })
  .strict();

export const otrasActuacionesSchema = z
  .object({
    tipoMedida: z.number().int().min(0).max(99),
    /** Solo para OCB, plantas banker, mallas, biológicos y trampas. */
    cantidad: z.number().min(0).max(999999.99).optional(),
    unidad: z.number().int().min(0).max(99).optional(),
    /** Solo para OCB, plantas banker y trampas cromotrópicas. */
    numRegistroMdf: z.string().trim().min(1).max(10).optional(),
    buenasPracticas: z.number().int().min(0).max(99).optional(),
  })
  .strict();

export const tratamFitoDatosSchema = z
  .object({
    /** AAAA-MM-DD si dura más de un día; si no, la fecha de la actividad. */
    fechaFin: fecha.optional(),
    horaTratamiento: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/, 'Hora HH:MM:SS').optional(),
    /** Solo arroz (producto 80). */
    fechaSeca: fecha.optional(),
    /** Tratamiento sobre la cubierta: 0 mantenimiento, 1 eliminación. */
    actividadCubierta: z.union([z.literal(0), z.literal(1)]).optional(),
    problematica: problematicaGuardada.optional(),
    justificaciones: codigos(1).optional(),
    otrasActuaciones: otrasActuacionesSchema.optional(),
    productos: z.array(productoFitoSchema).max(30).optional(),
    aplicadores: z.array(aplicadorSchema).max(10).optional(),
    asesor: asesorSchema.optional(),
    eficacia: z.number().int().min(0).max(9).optional(),
    observaciones: z.string().trim().max(150).optional(),
  })
  .strict();
export type TratamFitoDatos = z.infer<typeof tratamFitoDatosSchema>;

/** Datos propios de cada DGC en un tratamiento (`actividad_dgcs.datos`). */
export const dgcTratamFitoSchema = z
  .object({
    estadoFenologico: z.number().int().min(0).max(99).optional(),
    /** Productos de huerta y vivero (catálogo de productos). */
    huertaVivero: codigos(4).optional(),
    /** Tipos de cobertura si la DGC tiene cubierta. */
    cubiertas: codigos(2).optional(),
  })
  .strict();
export type DgcTratamFito = z.infer<typeof dgcTratamFitoSchema>;
