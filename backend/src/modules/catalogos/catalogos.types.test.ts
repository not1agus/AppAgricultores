import { findUnknownCodigos } from './catalogos.types';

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
