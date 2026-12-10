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

describe('DGC de la parcela', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createDgcSchema, updateDgcSchema } = require('./parcelas.types');

  it('códigos negativos o de 16 cifras vuelven como el mismo texto (nunca pasan por Number)', () => {
    expect(createDgcSchema.parse({ codigoDgc: '-19125' }).codigoDgc).toBe('-19125');
    expect(createDgcSchema.parse({ codigoDgc: '9007199254740993', codigoCultivo: '9007199254740993' })).toMatchObject({
      codigoDgc: '9007199254740993',
      codigoCultivo: '9007199254740993',
    });
  });

  it('un código con letras falla', () => {
    expect(createDgcSchema.safeParse({ codigoDgc: '12a' }).success).toBe(false);
  });

  it('DGC y DGC ajena a la vez: "nunca ambos"', () => {
    const r = createDgcSchema.safeParse({ codigoDgc: '1', codigoDgcAjena: '2' });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toMatch(/nunca ambos/);
  });

  it('sin ningún código falla', () => {
    expect(createDgcSchema.safeParse({ superficieHa: 1 }).success).toBe(false);
  });

  it('sistema de explotación S (secano) o R (regadío)', () => {
    expect(createDgcSchema.safeParse({ codigoDgc: '1', sistemaExplotacion: 'X' }).success).toBe(false);
    expect(createDgcSchema.parse({ codigoDgc: '1', sistemaExplotacion: 'R' }).sistemaExplotacion).toBe('R');
  });

  it('al editar se puede cambiar solo la superficie', () => {
    expect(updateDgcSchema.parse({ superficieHa: 2.5 })).toEqual({ superficieHa: 2.5 });
  });
});

describe('errorDeBorrado', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { errorDeBorrado } = require('./parcelas.types');

  it('una DGC usada en anotaciones da un 409 en español', () => {
    const e = errorDeBorrado({ code: '23503' }, 'dgc');
    expect(e.statusCode).toBe(409);
    expect(e.message).toMatch(/anotaciones/);
  });

  it('otro error se deja pasar tal cual', () => {
    const original = { code: '42P01' };
    expect(errorDeBorrado(original, 'parcela')).toBe(original);
  });
});
