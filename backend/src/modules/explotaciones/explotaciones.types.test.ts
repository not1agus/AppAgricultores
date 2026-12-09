import { createExplotacionSchema, linkFincaSchema, sincronizarReaSchema, updateExplotacionSchema } from './explotaciones.types';

// Solo datos inventados: el repo es público.
const valida = {
  nombre: 'Finca de prueba',
  entorno: 'integracion',
  caExplotacion: '01',
  idTitular: '12345678Z',
  codigoRea: 'ES999999999999',
};

const errorEn = (input: unknown, campo: string) => {
  const r = createExplotacionSchema.safeParse(input);
  return !r.success && r.error.issues.some((i) => i.path[0] === campo);
};

describe('createExplotacionSchema', () => {
  it('acepta una explotación completa y pone producción por defecto', () => {
    const { entorno: _entorno, ...sinEntorno } = valida;
    expect(createExplotacionSchema.parse(valida)).toMatchObject(valida);
    expect(createExplotacionSchema.parse(sinEntorno).entorno).toBe('produccion');
  });

  it('un código REA de 11 cifras es un error en codigoRea', () => {
    expect(errorEn({ ...valida, codigoRea: 'ES01456003961' }, 'codigoRea')).toBe(true);
  });

  it('el NIF del titular sigue el patrón oficial (sin Ñ, I, O ni U al final)', () => {
    expect(errorEn({ ...valida, idTitular: '12345678Ñ' }, 'idTitular')).toBe(true);
    expect(errorEn({ ...valida, idTitular: '12345678U' }, 'idTitular')).toBe(true);
    expect(errorEn({ ...valida, idTitular: 'X1234567L' }, 'idTitular')).toBe(false);
    expect(errorEn({ ...valida, idTitular: 'B12345678' }, 'idTitular')).toBe(false);
  });

  it('el NIF se guarda en mayúsculas y sin espacios', () => {
    expect(createExplotacionSchema.parse({ ...valida, idTitular: ' 12345678z ' }).idTitular).toBe('12345678Z');
  });

  it('el código SIEX, si va, tiene 14 caracteres', () => {
    expect(errorEn({ ...valida, codigoSiex: 'ES00000229898' }, 'codigoSiex')).toBe(true);
    expect(errorEn({ ...valida, codigoSiex: 'ES000002298989' }, 'codigoSiex')).toBe(false);
  });

  it('la comunidad autónoma son dos cifras', () => {
    expect(errorEn({ ...valida, caExplotacion: '1' }, 'caExplotacion')).toBe(true);
  });

  it('no acepta campos que no son suyos (la unidad gestora la pone el servidor)', () => {
    expect(createExplotacionSchema.safeParse({ ...valida, unidadGestora: 'B99999999' }).success).toBe(false);
  });
});

describe('updateExplotacionSchema', () => {
  it('acepta cambios parciales y no un objeto vacío', () => {
    expect(updateExplotacionSchema.safeParse({ nombre: 'Otro' }).success).toBe(true);
    expect(updateExplotacionSchema.safeParse({}).success).toBe(false);
  });
});

describe('linkFincaSchema', () => {
  it('pide el id de la finca', () => {
    expect(linkFincaSchema.safeParse({ fincaId: 'no-uuid' }).success).toBe(false);
  });
});

describe('medidasPreventivasSchema', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { medidasPreventivasSchema } = require('./explotaciones.types');

  it('acepta las medidas de una campaña', () => {
    expect(medidasPreventivasSchema.parse({ anio: 2026, medidas: [1, 5] })).toEqual({ anio: 2026, medidas: [1, 5] });
  });

  it('un código fuera de rango o repetido es un error', () => {
    expect(medidasPreventivasSchema.safeParse({ anio: 2026, medidas: [100] }).success).toBe(false);
    expect(medidasPreventivasSchema.safeParse({ anio: 2026, medidas: [1, 1] }).success).toBe(false);
  });

  it('el año es el de la campaña', () => {
    expect(medidasPreventivasSchema.safeParse({ anio: 26, medidas: [1] }).success).toBe(false);
  });
});

describe('sincronizarReaSchema', () => {
  it('acepta el cuerpo vacío o una finca para crear las parcelas que faltan', () => {
    expect(sincronizarReaSchema.safeParse({}).success).toBe(true);
    expect(sincronizarReaSchema.safeParse({ fincaIdParaNuevas: '7d9f5f4e-0b2a-4c3e-9f1a-2b3c4d5e6f70' }).success).toBe(true);
  });

  it('rechaza una finca que no es un id y campos de más', () => {
    expect(sincronizarReaSchema.safeParse({ fincaIdParaNuevas: 'x' }).success).toBe(false);
    expect(sincronizarReaSchema.safeParse({ otro: 1 }).success).toBe(false);
  });
});
