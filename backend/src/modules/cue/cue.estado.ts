/**
 * Estado de cada parte del cuaderno frente a la Junta.
 *   no_aplica  → la actividad no va al cuaderno (tipo "otro").
 *   incompleta → falta algo obligatorio o hay un código de catálogo retirado.
 *   lista      → se puede enviar (nueva, editada desde el último envío, o a borrar).
 *   enviada    → enviada, esperando la respuesta de la Junta.
 *   aceptada / rechazada → respuesta de la Junta.
 *   borrada    → ya no existe en la Junta (o nunca llegó a enviarse).
 */
import { createHash } from 'node:crypto';
import { CATALOGOS_CUE } from '../catalogos/catalogos.types';
import { type Aviso, SECCION_POR_TIPO, type TipoActividadCue } from './cue.types';

export type EstadoCue = 'no_aplica' | 'incompleta' | 'lista' | 'enviada' | 'aceptada' | 'rechazada' | 'borrada';

export interface ParteEstado {
  estado: EstadoCue;
  /** Hash del JSON en el último envío; null si nunca se envió. */
  ultimoHash: string | null;
  borrar: boolean;
}

/** Hash estable del JSON de una parte, para saber si cambió desde el último envío. */
export function hashDe(valor: unknown): string {
  return createHash('sha256').update(JSON.stringify(valor)).digest('hex');
}

/** 'no_aplica' si el tipo no va al cuaderno; null si sí va (su estado depende de los datos). */
export function estadoDeTipo(tipo: TipoActividadCue): EstadoCue | null {
  return SECCION_POR_TIPO[tipo] === null ? 'no_aplica' : null;
}

export function calcularEstado(parte: ParteEstado, hashActual: string, avisos: Aviso[]): EstadoCue {
  const nuncaEnviada = parte.ultimoHash === null;
  if (parte.borrar) {
    if (nuncaEnviada || parte.estado === 'borrada') return 'borrada';
    return parte.estado === 'enviada' ? 'enviada' : 'lista';
  }
  if (avisos.some((a) => a.nivel === 'obligatorio')) return 'incompleta';
  if (nuncaEnviada || parte.ultimoHash !== hashActual) return 'lista';
  return parte.estado === 'incompleta' ? 'lista' : parte.estado;
}

// ---------------------------------------------------------------------------
// Códigos de catálogo retirados
// ---------------------------------------------------------------------------

export interface ReferenciaCatalogo {
  /** Ruta en el JSON, con índices. */
  ruta: string;
  campo: string;
  catalogo: string;
  codigo: number;
}

/** Ruta sin índices ni prefijo → catálogo, a partir de CATALOGOS_CUE. */
const CATALOGO_DE_CAMPO = new Map(
  CATALOGOS_CUE.filter((c) => c.nombre !== 'producto_fito').flatMap((c) => c.campos.map((campo) => [campo, c] as const)),
);

const rutaCorta = (ruta: string) =>
  ruta.replace(/\[\d+\]/g, '').replace(/^CUADERNO\.(ActividadesExplotacion|DatosExplotacion)\./, '');

/** Todos los códigos de catálogo numéricos del cuaderno, con su ruta. */
export function referenciasDeCatalogo(cuaderno: unknown): ReferenciaCatalogo[] {
  const refs: ReferenciaCatalogo[] = [];
  const recorrer = (v: unknown, ruta: string) => {
    if (Array.isArray(v)) {
      v.forEach((x, i) => recorrer(x, `${ruta}[${i}]`));
      return;
    }
    if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) recorrer(x, ruta ? `${ruta}.${k}` : k);
      return;
    }
    if (typeof v !== 'number') return;
    const def = CATALOGO_DE_CAMPO.get(rutaCorta(ruta));
    if (def) refs.push({ ruta, campo: (ruta.match(/(\w+)(\[\d+\])?$/) ?? [])[1] ?? ruta, catalogo: def.nombre, codigo: v });
  };
  recorrer(cuaderno, '');
  return refs;
}

/** Un aviso por cada código que no es vigente en su catálogo (`vigentes`: claves `catalogo:codigo`). */
export function avisosDeCatalogo(refs: ReferenciaCatalogo[], vigentes: Set<string>): Aviso[] {
  return refs
    .filter((r) => !vigentes.has(`${r.catalogo}:${r.codigo}`))
    .map((r) => {
      const def = CATALOGOS_CUE.find((c) => c.nombre === r.catalogo);
      return {
        ruta: r.ruta,
        nivel: 'obligatorio' as const,
        mensaje: `El código ${r.codigo} de ${def?.descripcion ?? r.catalogo} ya no está en el catálogo oficial: elige otro.`,
      };
    });
}

/**
 * Avisos que tocan a un elemento (una parte) del cuaderno: los de su ruta y los de la
 * cabecera de la explotación. Una parte que se va a borrar no lleva avisos: no hay nada
 * que el usuario pueda corregir en ella.
 */
export function avisosDeElemento(avisos: Aviso[], prefijo: string, borrar: boolean): Aviso[] {
  if (borrar) return [];
  return avisos.filter(
    (a) => a.ruta === prefijo || a.ruta.startsWith(`${prefijo}.`) || !a.ruta.includes('Explotacion.'),
  );
}
