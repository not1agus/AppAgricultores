/**
 * Esquema de los datos guardados de cada sección (actividades.datos_cue) y de los
 * datos propios de cada DGC (actividad_dgcs.datos). Las secciones sin formulario aún
 * solo aceptan un objeto vacío; se añaden en su fase.
 */
import { z, type ZodTypeAny } from 'zod';
import { type CueSeccion, SECCION_POR_TIPO, type TipoActividadCue } from '../cue.types';
import { dgcTratamFitoSchema, tratamFitoDatosSchema } from './tratamFito.types';

const vacio = z.object({}).strict();

export const DATOS_POR_SECCION: Partial<Record<CueSeccion, { datos: ZodTypeAny; dgc: ZodTypeAny }>> = {
  TratamFito: { datos: tratamFitoDatosSchema, dgc: dgcTratamFitoSchema },
};

type Resultado = { ok: true; datos: Record<string, unknown> } | { ok: false; mensaje: string };

function validar(esquema: ZodTypeAny | null, datos: unknown): Resultado {
  if (!esquema) return { ok: false, mensaje: 'Esta actividad no va al cuaderno: no lleva datos del cuaderno.' };
  const r = esquema.safeParse(datos);
  if (r.success) return { ok: true, datos: r.data as Record<string, unknown> };
  const i = r.error.issues[0]!;
  return { ok: false, mensaje: `${i.path.join('.') || 'datos'}: ${i.message}` };
}

const seccion = (tipo: TipoActividadCue) => SECCION_POR_TIPO[tipo];

export const validarDatosCue = (tipo: TipoActividadCue, datos: unknown): Resultado => {
  const s = seccion(tipo);
  return validar(s ? (DATOS_POR_SECCION[s]?.datos ?? vacio) : null, datos);
};

export const validarDatosDgc = (tipo: TipoActividadCue, datos: unknown): Resultado => {
  const s = seccion(tipo);
  return validar(s ? (DATOS_POR_SECCION[s]?.dgc ?? vacio) : null, datos);
};
