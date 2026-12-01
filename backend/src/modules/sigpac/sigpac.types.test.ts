import { recintoNotFoundMessage, sigpacReferenceSchema } from './sigpac.types';

describe('recintoNotFoundMessage', () => {
  it('dice qué recintos tiene la parcela cuando el pedido no existe', () => {
    expect(recintoNotFoundMessage('0', [3, 1, 2])).toBe(
      'Esa parcela existe en SIGPAC, pero no tiene el recinto 0. Sus recintos son: 1, 2, 3.',
    );
  });

  it('sin recintos en la parcela, dice que no existe la referencia', () => {
    expect(recintoNotFoundMessage('4', [])).toBe(
      'No existe ningún recinto SIGPAC con esa referencia.',
    );
  });
});

describe('sigpacReferenceSchema', () => {
  it('avisa en español si hay letras', () => {
    const r = sigpacReferenceSchema.safeParse({
      provincia: '23',
      municipio: 'a1',
      poligono: '1',
      parcela: '1',
    });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('Solo números.');
  });
});
