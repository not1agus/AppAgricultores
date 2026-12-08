import { collectPages, findUnknownCodigos, onlyNewCodigos, siexCodigosOf } from './catalogos.types';

describe('findUnknownCodigos', () => {
  const known = new Set(['plaga:12']);

  it('accepts a code that exists in its catalogue', () => {
    expect(findUnknownCodigos([{ catalogo: 'plaga', codigo: 12 }], known)).toEqual([]);
  });

  it('returns a code missing from its catalogue', () => {
    expect(findUnknownCodigos([{ catalogo: 'plaga', codigo: 13 }], known)).toEqual([
      { catalogo: 'plaga', codigo: 13 },
    ]);
  });

  it('does not accept the same number from another catalogue', () => {
    expect(findUnknownCodigos([{ catalogo: 'enfermedad', codigo: 12 }], known)).toEqual([
      { catalogo: 'enfermedad', codigo: 12 },
    ]);
  });

  it('returns nothing for an empty list', () => {
    expect(findUnknownCodigos([], known)).toEqual([]);
  });

  it('rejects everything while the catalogue is not loaded', () => {
    expect(findUnknownCodigos([{ catalogo: 'unidad', codigo: 4 }], new Set())).toEqual([
      { catalogo: 'unidad', codigo: 4 },
    ]);
  });
});

describe('siexCodigosOf', () => {
  it('maps every siex field to its catalogue', () => {
    expect(
      siexCodigosOf({
        siexProblematica: [
          { tipo: 'plaga', codigo: 12 },
          { tipo: 'mala_hierba', codigo: 22 },
        ],
        siexJustificacion: [1, 3],
        siexTipoProducto: 1,
        siexUnidad: 4,
        siexEficacia: 2,
        siexEstadoFenologico: 5,
      }),
    ).toEqual([
      { catalogo: 'plaga', codigo: 12 },
      { catalogo: 'mala_hierba', codigo: 22 },
      { catalogo: 'justificacion', codigo: 1 },
      { catalogo: 'justificacion', codigo: 3 },
      { catalogo: 'tipo_producto', codigo: 1 },
      { catalogo: 'unidad', codigo: 4 },
      { catalogo: 'eficacia', codigo: 2 },
      { catalogo: 'estado_fenologico', codigo: 5 },
    ]);
  });

  it('returns nothing for a record without codes or no record', () => {
    expect(siexCodigosOf({})).toEqual([]);
    expect(siexCodigosOf(null)).toEqual([]);
  });
});

describe('onlyNewCodigos', () => {
  const a = { catalogo: 'plaga' as const, codigo: 12 };
  const b = { catalogo: 'unidad' as const, codigo: 4 };

  it('keeps only codes that were not stored before', () => {
    expect(onlyNewCodigos([a, b], [a])).toEqual([b]);
  });

  it('ignores codes already stored even if retired from the catalogue', () => {
    expect(onlyNewCodigos([a], [a])).toEqual([]);
  });
});

describe('collectPages', () => {
  const rows = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
  const pager = (all: number[]) => async (from: number, to: number) => all.slice(from, to + 1);

  it('reads past the 1000-row cap of a single request', async () => {
    expect(await collectPages(pager(rows(2500)), 1000)).toHaveLength(2500);
  });

  it('handles an exact multiple of the page size', async () => {
    expect(await collectPages(pager(rows(2000)), 1000)).toHaveLength(2000);
  });

  it('returns nothing for an empty table', async () => {
    expect(await collectPages(pager([]), 1000)).toEqual([]);
  });
});

describe('catalogosQuerySchema', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { catalogosQuerySchema } = require('./catalogos.types');

  it('convierte "plaga,eficacia" en la lista de catálogos', () => {
    expect(catalogosQuerySchema.parse({ nombres: 'plaga,eficacia' })).toEqual({ nombres: ['plaga', 'eficacia'] });
  });

  it('rechaza un catálogo que no existe', () => {
    expect(catalogosQuerySchema.safeParse({ nombres: 'plaga,inventado' }).success).toBe(false);
  });

  it('rechaza una lista vacía', () => {
    expect(catalogosQuerySchema.safeParse({ nombres: '' }).success).toBe(false);
  });
});
