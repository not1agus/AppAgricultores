/**
 * De dónde sale cada campo del cuaderno oficial en la app, o por qué no aplica.
 * La prueba de cobertura (cue.coverage.test.ts) exige una entrada por cada campo,
 * salvo los de las secciones de SECCIONES_PENDIENTES, que se vacía fase a fase.
 */
import estructura from './schema/estructura-cuaderno-3.11.4.json';
import { CUE_SECCIONES, type CueSeccion } from './cue.types';

export type OrigenCampo = { origen: string } | { noAplica: string };

export const MAPA_CUE: Record<string, OrigenCampo> = {
  'CUADERNO.CodigoSIEX': { origen: 'explotaciones.codigo_siex' },
  'CUADERNO.CAExplotacion': { origen: 'explotaciones.ca_explotacion' },
  'CUADERNO.IdTitular': { origen: 'explotaciones.id_titular' },
  'CUADERNO.IdCuaderno': { origen: 'explotaciones.id_cuaderno (lo devuelve la Junta)' },
  'CUADERNO.UnidadGestora': { origen: 'explotaciones.unidad_gestora ?? CUE_UNIDAD_GESTORA_CIF ?? id_titular' },
  'CUADERNO.CodigoRea': { origen: 'explotaciones.codigo_rea' },
};

/** Secciones aún sin mapear; cada fase quita las suyas. Al final de la fase 5, vacía. */
export const SECCIONES_PENDIENTES: CueSeccion[] = [...CUE_SECCIONES];

const nodos = estructura as unknown as { path: string; group: boolean }[];

const seccionDe = (ruta: string): string | null => {
  const p = ruta.split('.');
  return p[1] === 'ActividadesExplotacion' || p[1] === 'DatosExplotacion' ? (p[2] ?? null) : null;
};

/** Campos oficiales (hojas) sin entrada en el mapa, fuera de las secciones pendientes. */
export function rutasSinMapear(mapa: Record<string, OrigenCampo>, pendientes: readonly string[]): string[] {
  const fuera = new Set(pendientes);
  return nodos
    .filter((n) => !n.group)
    .map((n) => n.path)
    .filter((r) => {
      const s = seccionDe(r);
      return !(s && fuera.has(s)) && !(r in mapa);
    });
}
