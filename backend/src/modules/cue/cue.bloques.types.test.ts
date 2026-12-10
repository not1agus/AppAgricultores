import {
  aplicadorSchema,
  asesorSchema,
  justificacionesSchema,
  maquinariaSchema,
  origenAguaSchema,
  personaSchema,
  problematicaSchema,
  productoFitoSchema,
} from './cue.bloques.types';

const ok = (s: { safeParse: (v: unknown) => { success: boolean } }, v: unknown) => s.safeParse(v).success;
const mensajes = (s: { safeParse: (v: unknown) => { success: boolean; error?: { issues: { message: string }[] } } }, v: unknown) => {
  const r = s.safeParse(v);
  return r.success ? '' : r.error!.issues.map((i) => i.message).join(' | ');
};

describe('productoFitoSchema', () => {
  const base = { tipoProducto: 1, numRegistro: 'ES-00001', unidad: 5 };

  it('dosis y cantidad a la vez es un error', () => {
    expect(mensajes(productoFitoSchema, { ...base, dosis: 1, cantidad: 2 })).toMatch(/nunca las dos/);
  });

  it('dosis o cantidad, una de las dos, vale', () => {
    expect(ok(productoFitoSchema, { ...base, cantidad: 3 })).toBe(true);
    expect(ok(productoFitoSchema, { ...base, dosis: 1.25 })).toBe(true);
  });

  it('una autorización excepcional (tipo 4) sin materia activa es un error', () => {
    expect(mensajes(productoFitoSchema, { ...base, tipoProducto: 4, cantidad: 1 })).toMatch(/materia activa/i);
    expect(ok(productoFitoSchema, { ...base, tipoProducto: 4, cantidad: 1, materiasActivas: [123] })).toBe(true);
  });
});

describe('productoFitoSchema: datos solo de la app', () => {
  it('admite el nombre comercial y el plazo de seguridad (no van a la Junta)', () => {
    const r = productoFitoSchema.safeParse({ tipoProducto: 1, unidad: 18, dosis: 1, nombreComercial: 'Producto X', plazoSeguridadDias: 7 });
    expect(r.success).toBe(true);
  });
  it('el plazo de seguridad es un entero de 0 a 365', () => {
    expect(productoFitoSchema.safeParse({ tipoProducto: 1, unidad: 18, dosis: 1, plazoSeguridadDias: 1.5 }).success).toBe(false);
    expect(productoFitoSchema.safeParse({ tipoProducto: 1, unidad: 18, dosis: 1, plazoSeguridadDias: 400 }).success).toBe(false);
  });
});

describe('aplicadorSchema', () => {
  const base = { numRopo: '0123456789AB', equipo: { aplicacionManual: false } };

  it('ROMA y REGANIP a la vez es un error', () => {
    expect(mensajes(aplicadorSchema, { ...base, equipo: { aplicacionManual: false, numRoma: 'R1', numReganip: 'G1' } })).toMatch(
      /nunca/,
    );
  });

  it('ROMA y descripción del equipo a la vez también es un error (oneOf del esquema)', () => {
    expect(ok(aplicadorSchema, { ...base, equipo: { aplicacionManual: false, numRoma: 'R1', idEquipoAplicador: 'Atomizador' } })).toBe(false);
  });

  it('un aplicador a medio rellenar (ROPO vacío) se puede guardar: lo exige el envío, no el guardado', () => {
    expect(ok(aplicadorSchema, { numRopo: '', equipo: { aplicacionManual: false } })).toBe(true);
  });

  it('AplicacionManual es obligatorio', () => {
    expect(ok(aplicadorSchema, { numRopo: '0123456789AB', equipo: {} })).toBe(false);
  });

  it('un aplicador con su equipo completo vale', () => {
    expect(
      ok(aplicadorSchema, {
        ...base,
        equipo: {
          aplicacionManual: false,
          equipoPropio: true,
          numRoma: 'ROMA1',
          tipoMaquinariaUne: '010101',
          potencia: 75,
          unidadesMedida: 40,
          tipoEnergia: 3,
          numRepeticiones: 1,
          duracion: 1.5,
          horasUtilizacion: 2,
        },
      }),
    ).toBe(true);
  });
});

describe('maquinariaSchema', () => {
  it('repeticiones y duración son enteras (Maquinaria.Duracion es integer en el esquema)', () => {
    const m = { tipoMaquinariaUne: '010101', potencia: 75, unidadesMedida: 40, tipoEnergia: 3, numRepeticiones: 1, duracion: 2 };
    expect(ok(maquinariaSchema, m)).toBe(true);
    expect(ok(maquinariaSchema, { ...m, duracion: 1.5 })).toBe(false);
    expect(ok(maquinariaSchema, { ...m, numRepeticiones: 1.5 })).toBe(false);
  });
});

describe('problematicaSchema', () => {
  it('pide al menos una problemática', () => {
    expect(mensajes(problematicaSchema, { enfermedades: [], plagas: [], malasHierbas: [], reguladores: [] })).toMatch(/al menos una/);
    expect(ok(problematicaSchema, { plagas: [12] })).toBe(true);
  });
});

describe('justificacionesSchema', () => {
  it('pide al menos una justificación y sin repetir', () => {
    expect(ok(justificacionesSchema, [])).toBe(false);
    expect(ok(justificacionesSchema, [1, 1])).toBe(false);
    expect(ok(justificacionesSchema, [1, 3])).toBe(true);
  });
});

describe('asesorSchema y origenAguaSchema', () => {
  it('el asesor lleva su ROPO; las observaciones, como máximo 200', () => {
    expect(ok(asesorSchema, { numRopo: '0123456789AB', fecha: '2026-04-27', validacion: true })).toBe(true);
    expect(ok(asesorSchema, { numRopo: '0123456789AB', observaciones: 'x'.repeat(201) })).toBe(false);
  });

  it('origen del agua: al menos uno', () => {
    expect(ok(origenAguaSchema, [])).toBe(false);
    expect(ok(origenAguaSchema, [1])).toBe(true);
  });
});

describe('personaSchema', () => {
  it('un NIE vale', () => {
    expect(ok(personaSchema, { nif: 'X1234567L', nombre: 'Pepe' })).toBe(true);
  });

  it('un nombre con caracteres prohibidos (= | * ¿ ? # @ % $) es un error', () => {
    expect(ok(personaSchema, { nif: 'X1234567L', nombre: 'Pepe#1' })).toBe(false);
  });

  it('código postal de 5 cifras y provincia de 2', () => {
    expect(ok(personaSchema, { nif: 'X1234567L', razonSocial: 'Almazara SL', cp: '2300' })).toBe(false);
    expect(ok(personaSchema, { nif: 'X1234567L', razonSocial: 'Almazara SL', cp: '23001', provincia: '23', municipio: '050' })).toBe(true);
  });
});
