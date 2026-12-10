import { enTrozos } from './trozos';

describe('enTrozos', () => {
  it('parte una lista en trozos del tamaño dado', () => {
    expect(enTrozos([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('una lista vacía no tiene trozos', () => {
    expect(enTrozos([], 100)).toEqual([]);
  });
});
