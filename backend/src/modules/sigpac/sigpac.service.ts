import { AppError, NotFoundError } from '../../common/errors';
import {
  GeoJsonGeometry,
  recintoNotFoundMessage,
  SigpacParcelResult,
  SigpacReference,
} from './sigpac.types';

const HTTP_TIMEOUT_MS = 15_000;
const CSP_BASE = 'https://sigpac-hubcloud.es/servicioconsultassigpac/query';

class SigpacServiceError extends AppError {
  constructor(message: string, code = 'SIGPAC_SERVICE_ERROR') {
    super(message, 502, code);
  }
}

// /recinfoparc/{pr}/{mu}/{ag}/{zo}/{po}/{pa}.geojson — all recintos for a parcela
// /recinfo/{pr}/{mu}/{ag}/{zo}/{po}/{pa}/{re}.geojson  — single recinto
function buildUrl(ref: SigpacReference): string {
  const { provincia: pr, municipio: mu, poligono: po, parcela: pa } = ref;
  const ag = ref.agregado ?? '0';
  const zo = ref.zona ?? '0';
  if (ref.recinto !== undefined) {
    return `${CSP_BASE}/recinfo/${pr}/${mu}/${ag}/${zo}/${po}/${pa}/${ref.recinto}.geojson`;
  }
  return `${CSP_BASE}/recinfoparc/${pr}/${mu}/${ag}/${zo}/${po}/${pa}.geojson`;
}

async function fetchJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new SigpacServiceError(`Upstream returned status ${res.status}`);
    }
    return await res.json() as unknown;
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new SigpacServiceError('SIGPAC tarda demasiado en responder. Inténtalo de nuevo.', 'SIGPAC_TIMEOUT');
    }
    throw new SigpacServiceError(
      err instanceof Error ? err.message : 'Upstream request failed',
    );
  } finally {
    clearTimeout(timer);
  }
}

function extractGeometry(geojson: unknown): GeoJsonGeometry {
  const fc = geojson as Record<string, unknown>;

  if (fc['type'] === 'FeatureCollection') {
    const features = fc['features'] as Array<Record<string, unknown>>;
    if (!features?.length) {
      throw new NotFoundError('No existe ningún recinto SIGPAC con esa referencia.', 'SIGPAC_NOT_FOUND');
    }
    // Merge multiple recintos into a MultiPolygon when there are several
    if (features.length === 1) {
      const geom = features[0]?.['geometry'] as GeoJsonGeometry | undefined;
      if (!geom) throw new SigpacServiceError('El recinto SIGPAC no tiene geometría.');
      return geom;
    }
    const polygons: number[][][][] = [];
    for (const feat of features) {
      const geom = feat['geometry'] as GeoJsonGeometry | undefined;
      if (!geom) continue;
      if (geom.type === 'Polygon') polygons.push(geom.coordinates);
      else if (geom.type === 'MultiPolygon') polygons.push(...geom.coordinates);
    }
    if (polygons.length === 0) throw new NotFoundError('SIGPAC no ha devuelto la geometría del recinto.', 'SIGPAC_NOT_FOUND');
    return { type: 'MultiPolygon', coordinates: polygons };
  }

  if (fc['type'] === 'Feature') {
    const geom = fc['geometry'] as GeoJsonGeometry | undefined;
    if (!geom) throw new SigpacServiceError('El recinto SIGPAC no tiene geometría.');
    return geom;
  }

  if (fc['type'] === 'Polygon' || fc['type'] === 'MultiPolygon') {
    return fc as unknown as GeoJsonGeometry;
  }

  throw new SigpacServiceError('SIGPAC ha devuelto datos con un formato inesperado.');
}

// Fields already in hectares from sigpac-hubcloud CSP API
const HA_FIELDS = new Set(['superficie', 'area_ha']);

function extractAreaHa(geojson: unknown): number | null {
  const fc = geojson as Record<string, unknown>;
  const features = fc['features'] as Array<Record<string, unknown>> | undefined;
  if (!features?.length) return null;

  let totalHa = 0;
  let found = false;
  for (const feat of features) {
    const props = feat['properties'] as Record<string, unknown> | null;
    if (!props) continue;
    for (const key of ['superficie', 'dn_surface', 'area_ha', 'area']) {
      const val = props[key];
      if (val === undefined || val === null) continue;
      const num = Number(val);
      if (!Number.isFinite(num)) continue;
      // superficie and area_ha come in hectares; dn_surface / area come in m²
      totalHa += HA_FIELDS.has(key) ? num : num / 10_000;
      found = true;
      break;
    }
  }
  return found ? totalHa : null;
}

function featureCount(geojson: unknown): number {
  const features = (geojson as Record<string, unknown>)['features'];
  return Array.isArray(features) ? features.length : -1;
}

/** Números de recinto que SIGPAC tiene para la parcela de la referencia. */
async function recintosDeLaParcela(reference: SigpacReference): Promise<number[]> {
  const { recinto: _omit, ...parcela } = reference;
  const data = await fetchJson(buildUrl(parcela));
  const features = (data as Record<string, unknown>)['features'];
  if (!Array.isArray(features)) return [];
  return features
    .map((f) => Number((f as { properties?: Record<string, unknown> }).properties?.['recinto']))
    .filter((n) => Number.isInteger(n));
}

export const sigpacService = {
  async fetchByReference(reference: SigpacReference): Promise<SigpacParcelResult> {
    const url = buildUrl(reference);
    const data = await fetchJson(url);
    if (reference.recinto !== undefined && featureCount(data) === 0) {
      const recintos = await recintosDeLaParcela(reference);
      throw new NotFoundError(
        recintoNotFoundMessage(reference.recinto, recintos),
        'SIGPAC_NOT_FOUND',
      );
    }
    // Store the agregado/zona that SIGPAC actually confirmed (the query above
    // uses '0' when absent), so the saved reference is complete for the CDE.
    return {
      reference: {
        ...reference,
        agregado: reference.agregado ?? '0',
        zona: reference.zona ?? '0',
      },
      areaHa: extractAreaHa(data),
      geometry: extractGeometry(data),
    };
  },
};
