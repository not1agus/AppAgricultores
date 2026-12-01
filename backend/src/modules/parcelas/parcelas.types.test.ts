import { createParcelaSchema, updateParcelaSchema } from './parcelas.types';

const MSG = 'Solo números, hasta 16 cifras.';

describe('códigos REA de la parcela', () => {
  it('keeps all 16 digits as text and trims spaces', () => {
    const r = updateParcelaSchema.parse({ codigoDgc: ' 9999999999999999 ' });
    expect(r.codigoDgc).toBe('9999999999999999');
  });

  it('rejects letters with a Spanish message', () => {
    const r = updateParcelaSchema.safeParse({ codigoDgc: '12A4' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe(MSG);
  });

  it('rejects 17 digits', () => {
    expect(updateParcelaSchema.safeParse({ codigoCultivoRea: '12345678901234567' }).success).toBe(
      false,
    );
  });

  it('accepts null to clear the code', () => {
    expect(updateParcelaSchema.parse({ codigoDgc: null, codigoCultivoRea: null })).toEqual({
      codigoDgc: null,
      codigoCultivoRea: null,
    });
  });

  it('accepts the codes when creating a parcela', () => {
    const r = createParcelaSchema.parse({
      fincaId: '4f6c1f8e-6b1e-4c7a-9a55-0c9d3c2b1a00',
      name: 'Olivar norte',
      codigoDgc: '464351',
      codigoCultivoRea: '10',
    });
    expect(r.codigoDgc).toBe('464351');
    expect(r.codigoCultivoRea).toBe('10');
  });
});
