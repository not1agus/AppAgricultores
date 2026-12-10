import type { EstadoCue } from './cue.estado';
import type { EstadoPeticion } from './cue.iuws';
import type { CueSeccion } from './cue.types';

/**
 * Piezas sin base de datos del envío a la Junta: reparto en lotes que caben en una
 * petición, lectura del resultado de `comprobarEstado` y mensajes en español.
 */

/** Límite de `crear` (2 MB), con margen para la cabecera y la serialización. */
export const MAX_LOTE_BYTES = 2 * 1024 * 1024 - 64 * 1024;

/** Entre dos `comprobarEstado` del mismo envío (el entorno del FEGA no admite bucles). */
export const ESPERA_COMPROBAR_MS = 60_000;

/**
 * Reparte los elementos en lotes, en orden, de forma que `base` más la suma de sus
 * tamaños (más una coma por elemento) no pase de `max`.
 */
export function repartirEnLotes<T>(elementos: T[], tamano: (e: T) => number, base: number, max: number): T[][] {
  const lotes: T[][] = [];
  let actual: T[] = [];
  let ocupado = base;
  for (const e of elementos) {
    const t = tamano(e) + 1;
    if (base + t > max) throw new Error('Una anotación es demasiado grande para enviarla a la Junta.');
    if (ocupado + t > max) {
      lotes.push(actual);
      actual = [];
      ocupado = base;
    }
    actual.push(e);
    ocupado += t;
  }
  if (actual.length) lotes.push(actual);
  return lotes;
}

export interface ParteParaEnviar {
  id: string;
  seccion: CueSeccion;
  idAjena: number;
  estado: EstadoCue;
  borrar: boolean;
  /** JSON del elemento tal como se mandó la última vez (null si nunca). */
  ultimoEnviado: string | null;
  /** JSON del elemento con los datos de ahora (null si la actividad ya no existe). */
  elemento: string | null;
}

export interface ElementoAEnviar {
  id: string;
  seccion: CueSeccion;
  idAjena: number;
  borrar: boolean;
  texto: string;
}

/** Estados que se mandan al pulsar "Enviar": lo nuevo o cambiado y lo que la Junta rechazó. */
const SE_ENVIAN: ReadonlySet<EstadoCue> = new Set(['lista', 'rechazada']);

/** `Borrar: true` en el JSON de un elemento, sin pasarlo por JSON.parse (perdería cifras). */
export function conBorrar(texto: string): string {
  if (/"Borrar":\s*(true|false)/.test(texto)) return texto.replace(/"Borrar":\s*(true|false)/, '"Borrar":true');
  return `${texto.replace(/\}\s*$/, '')},"Borrar":true}`;
}

/**
 * Qué se manda a la Junta. Una parte para borrar que nunca se envió no manda nada;
 * si se envió, manda lo último enviado con `Borrar: true`.
 */
export function planEnvio(partes: ParteParaEnviar[]): ElementoAEnviar[] {
  const plan: ElementoAEnviar[] = [];
  for (const p of partes) {
    const base = { id: p.id, seccion: p.seccion, idAjena: p.idAjena, borrar: p.borrar };
    if (p.borrar) {
      if (p.ultimoEnviado && p.estado !== 'borrada') plan.push({ ...base, texto: conBorrar(p.ultimoEnviado) });
    } else if (p.elemento && SE_ENVIAN.has(p.estado)) {
      plan.push({ ...base, texto: p.elemento });
    }
  }
  return plan;
}

/** Estado de la parte cuando llega el resultado de la Junta. */
export function estadoTrasResultado(borrar: boolean, resultado: ResultadoParte['estado']): EstadoCue {
  if (resultado === 'rechazada') return 'rechazada';
  return borrar ? 'borrada' : 'aceptada';
}

export interface ParteEnviada {
  seccion: CueSeccion;
  idAjena: number;
}

export interface ResultadoParte {
  estado: 'aceptada' | 'rechazada';
  idCuaderno: number | null;
  /** Texto literal de la Junta, si lo hay. */
  motivo: string | null;
  codigo: number | null;
}

type Procesado = Extract<EstadoPeticion, { estado: 'procesado' }>;

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** IdAjena del elemento devuelto (la clave cambia por sección: IdAjenaTratamFito, IdAjenaPlan…). */
function idAjenaDe(elemento: Record<string, unknown>): number | null {
  for (const [k, v] of Object.entries(elemento)) {
    if (k.startsWith('IdAjena') && v !== null && v !== '' && Number.isFinite(Number(v))) return Number(v);
  }
  return null;
}

/** Elementos devueltos por sección, en orden, de todos los cuadernos. */
function elementosDevueltos(cuadernos: unknown[]): Map<string, Record<string, unknown>[]> {
  const porSeccion = new Map<string, Record<string, unknown>[]>();
  for (const c of cuadernos) {
    if (!esObjeto(c)) continue;
    for (const bloque of [c.ActividadesExplotacion, c.DatosExplotacion]) {
      if (!esObjeto(bloque)) continue;
      for (const [seccion, lista] of Object.entries(bloque)) {
        if (!Array.isArray(lista)) continue;
        porSeccion.set(seccion, [...(porSeccion.get(seccion) ?? []), ...lista.filter(esObjeto)]);
      }
    }
  }
  return porSeccion;
}

/** Motivos del detalle que nombran un IdAjena, y los que no nombran ninguno (generales). */
function motivosDelDetalle(detalle: Procesado['detalle']): { porId: Map<number, { motivo: string; codigo: number }>; general: { motivo: string; codigo: number } | null } {
  const porId = new Map<number, { motivo: string; codigo: number }>();
  let general: { motivo: string; codigo: number } | null = null;
  for (const d of detalle) {
    const texto = String(d.descripcion ?? '');
    const m = /IdAjena\w*\s*:\s*(\d+)/.exec(texto);
    if (m) {
      const id = Number(m[1]);
      const previo = porId.get(id);
      porId.set(id, { motivo: previo ? `${previo.motivo} · ${texto}` : texto, codigo: previo?.codigo ?? Number(d.codigo) });
    } else if (!general) {
      general = { motivo: texto, codigo: Number(d.codigo) };
    }
  }
  return { porId, general };
}

/**
 * Resultado de cada parte enviada a partir de la respuesta de `comprobarEstado`:
 * `esValida` e `IdCuaderno` del elemento devuelto (por IdAjena, o por su posición en la
 * sección si no lo trae) y el motivo del detalle que nombra su IdAjena.
 */
export function resultadosDeEnvio(respuesta: Procesado, enviados: ParteEnviada[]): Map<number, ResultadoParte> {
  const devueltos = elementosDevueltos(respuesta.cuadernos);
  const { porId, general } = motivosDelDetalle(respuesta.detalle);
  const fallo = respuesta.codigoResultado === 'FALLO';
  const posicion = new Map<string, number>();
  const resultado = new Map<number, ResultadoParte>();

  for (const p of enviados) {
    const i = posicion.get(p.seccion) ?? 0;
    posicion.set(p.seccion, i + 1);
    const lista = devueltos.get(p.seccion) ?? [];
    const elemento = lista.find((e) => idAjenaDe(e) === p.idAjena) ?? (lista[i] && idAjenaDe(lista[i]!) === null ? lista[i] : undefined);
    const propio = porId.get(p.idAjena);
    const idCuaderno = elemento && elemento.IdCuaderno !== undefined && elemento.IdCuaderno !== null ? Number(elemento.IdCuaderno) : null;

    let valida: boolean;
    if (elemento && typeof elemento.esValida === 'boolean') valida = elemento.esValida;
    else valida = !propio && !fallo;

    if (valida) {
      resultado.set(p.idAjena, { estado: 'aceptada', idCuaderno, motivo: null, codigo: null });
    } else {
      const m = propio ?? general;
      resultado.set(p.idAjena, { estado: 'rechazada', idCuaderno, motivo: m?.motivo ?? null, codigo: m?.codigo ?? null });
    }
  }
  return resultado;
}

const EXPLICACION: Record<number, string> = {
  5: 'Un dato no tiene un valor que la Junta acepte',
  6: 'La Junta no encuentra la maquinaria en el ROMA',
  7: 'La Junta no encuentra al asesor en el ROPO',
  8: 'El titular no coincide con el del Registro (REA)',
  9: 'Falta un dato obligatorio',
  10: 'La Junta no encuentra la DGC, o la superficie pasa de la de SIGPAC',
  12: 'Falta la referencia SIGPAC de algún recinto',
  13: 'El cultivo no coincide con el de la DGC en la Junta',
  14: 'La Junta ya ha cerrado esta anotación y no se puede cambiar',
  15: 'El envío mezcla explotaciones de varias empresas',
  17: 'La Junta ya ha cerrado esta anotación y no se puede cambiar',
  18: 'La Junta ya ha cerrado esta anotación y no se puede borrar',
  19: 'El identificador del cuaderno no es correcto',
};

/** Mensaje para el agricultor: qué pasa, en español, y el texto literal de la Junta. */
export function explicarError(codigo: number | null, descripcion: string): string {
  const literal = descripcion.includes(' porque ') ? descripcion.slice(descripcion.indexOf(' porque ') + 8) : descripcion;
  let explicacion = (codigo !== null && EXPLICACION[codigo]) || 'La Junta ha rechazado la anotación';
  if (/IdentificadorAplicador.*NumROPO/.test(descripcion)) explicacion = 'La Junta no ha podido comprobar el ROPO del aplicador';
  return `${explicacion}. Texto de la Junta: «${literal}»`;
}

/** Si ya se puede volver a preguntar a la Junta por un envío. */
export function puedeComprobar(comprobadoAt: string | null, ahora = new Date()): boolean {
  if (!comprobadoAt) return true;
  return ahora.getTime() - new Date(comprobadoAt).getTime() >= ESPERA_COMPROBAR_MS;
}
