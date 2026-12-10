import { cuadernoTratamFitoValido } from './__fixtures__/cuaderno';
import { avisosDeCatalogo, calcularEstado, estadoDeTipo, hashDe, referenciasDeCatalogo } from './cue.estado';
import type { Aviso } from './cue.types';
import { validarCuaderno } from './cue.validator';

const obligatorio: Aviso = { ruta: 'x', mensaje: 'Falta algo.', nivel: 'obligatorio' };
const recomendado: Aviso = { ruta: 'y', mensaje: 'Falta otra cosa.', nivel: 'recomendado' };

describe('calcularEstado', () => {
  it('una aceptada que se edita (cambia su JSON) pasa a lista', () => {
    expect(calcularEstado({ estado: 'aceptada', ultimoHash: 'viejo', borrar: false }, 'nuevo', [])).toBe('lista');
  });

  it('una aceptada sin cambios sigue aceptada', () => {
    expect(calcularEstado({ estado: 'aceptada', ultimoHash: 'h', borrar: false }, 'h', [])).toBe('aceptada');
  });

  it('con un aviso obligatorio queda incompleta; los recomendados no bloquean', () => {
    expect(calcularEstado({ estado: 'aceptada', ultimoHash: 'h', borrar: false }, 'h2', [obligatorio])).toBe('incompleta');
    expect(calcularEstado({ estado: 'incompleta', ultimoHash: null, borrar: false }, 'h', [recomendado])).toBe('lista');
  });

  it('una parte para borrar que nunca se envió queda borrada sin enviar nada', () => {
    expect(calcularEstado({ estado: 'incompleta', ultimoHash: null, borrar: true }, 'h', [])).toBe('borrada');
  });

  it('un Borrar ya mandado y sin respuesta sigue enviada (no se repite al pulsar Enviar)', () => {
    expect(calcularEstado({ estado: 'enviada', ultimoHash: 'h', borrar: true }, 'h', [])).toBe('enviada');
  });

  it('una parte enviada que hay que borrar queda lista (para mandar Borrar)', () => {
    expect(calcularEstado({ estado: 'aceptada', ultimoHash: 'h', borrar: true }, 'h', [])).toBe('lista');
  });
});

describe('estadoDeTipo', () => {
  it('"otro" no va al cuaderno', () => {
    expect(estadoDeTipo('otro')).toBe('no_aplica');
    expect(estadoDeTipo('riego')).toBeNull();
  });
});

describe('catálogos caducados', () => {
  it('encuentra los códigos de catálogo del cuaderno con su ruta', () => {
    const refs = referenciasDeCatalogo(cuadernoTratamFitoValido());
    expect(refs).toContainEqual({
      ruta: 'CUADERNO[0].ActividadesExplotacion.TratamFito[0].ProblematicaFito.Enfermedades.TipoEnfermedad[0]',
      campo: 'TipoEnfermedad',
      catalogo: 'enfermedad',
      codigo: 30,
    });
    expect(refs.some((r) => r.catalogo === 'eficacia' && r.codigo === 3)).toBe(true);
  });

  it('un código que ya no es vigente deja la actividad incompleta con un aviso que nombra el campo', () => {
    const refs = referenciasDeCatalogo(cuadernoTratamFitoValido());
    const vigentes = new Set(refs.map((r) => `${r.catalogo}:${r.codigo}`));
    vigentes.delete('enfermedad:30');
    const avisos = avisosDeCatalogo(refs, vigentes);
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({ nivel: 'obligatorio' });
    expect(avisos[0]!.mensaje).toMatch(/30/);
    expect(avisos[0]!.mensaje).toMatch(/enfermedad/i);
    expect(calcularEstado({ estado: 'aceptada', ultimoHash: 'h', borrar: false }, 'h', avisos)).toBe('incompleta');
  });
});

describe('avisos en español', () => {
  it('el cuaderno con errores de la tarea 0.2 da mensajes en español', () => {
    const c = cuadernoTratamFitoValido();
    (c.CUADERNO[0]!.ActividadesExplotacion.TratamFito[0] as Record<string, unknown>).Observacion = 'x';
    const avisos = validarCuaderno(c);
    expect(avisos.map((a) => a.mensaje).join(' ')).toMatch(/no existe en el cuaderno oficial/);
  });
});

describe('hashDe', () => {
  it('es estable y cambia con el contenido', () => {
    expect(hashDe({ a: 1 })).toBe(hashDe({ a: 1 }));
    expect(hashDe({ a: 1 })).not.toBe(hashDe({ a: 2 }));
  });
});

describe('avisosDeElemento', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { avisosDeElemento } = require('./cue.estado');
  const base = 'CUADERNO[0].ActividadesExplotacion.TratamFito[1]';
  const avisos = [
    { ruta: `${base}.DGCs`, mensaje: 'Falta DGCs.', nivel: 'obligatorio' },
    { ruta: `${base}[0]`, mensaje: 'x', nivel: 'obligatorio' },
    { ruta: 'CUADERNO[0].ActividadesExplotacion.TratamFito[10].Eficacia', mensaje: 'otra parte', nivel: 'obligatorio' },
    { ruta: 'CUADERNO[0].IdTitular', mensaje: 'Falta NIF del titular.', nivel: 'obligatorio' },
  ];

  it('toma los avisos de su elemento y los de la cabecera, no los de otras partes', () => {
    expect(avisosDeElemento(avisos, base, false).map((a: { mensaje: string }) => a.mensaje)).toEqual([
      'Falta DGCs.',
      'Falta NIF del titular.',
    ]);
  });

  it('una parte que se va a borrar no muestra avisos (no hay nada que corregir)', () => {
    expect(avisosDeElemento(avisos, base, true)).toEqual([]);
  });
});
