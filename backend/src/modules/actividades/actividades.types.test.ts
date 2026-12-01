import { fitosanitarioSchema } from './actividades.types';

const BASE = {
  productoComercial: 'Producto X',
  numeroRegistro: '23339',
  dosis: 0.125,
  dosisUnidad: 'L/hL',
  plagaObjetivo: 'Mosca del olivo',
  plazoSeguridadDias: 21,
};

describe('fitosanitarioSchema — códigos SIEX', () => {
  it('accepts an old record without any siex field', () => {
    expect(fitosanitarioSchema.safeParse(BASE).success).toBe(true);
  });

  it('accepts all siex codes', () => {
    const r = fitosanitarioSchema.safeParse({
      ...BASE,
      siexProblematica: [{ tipo: 'plaga', codigo: 12 }],
      siexJustificacion: [1],
      siexTipoProducto: 1,
      siexUnidad: 4,
      siexEficacia: 2,
      siexEstadoFenologico: 3,
    });
    expect(r.success).toBe(true);
  });

  it.each([
    ['zero unit', { siexUnidad: 0 }],
    ['decimal unit', { siexUnidad: 1.5 }],
    ['unknown problematica type', { siexProblematica: [{ tipo: 'virus', codigo: 1 }] }],
    ['empty justificacion list', { siexJustificacion: [] }],
    ['empty problematica list', { siexProblematica: [] }],
  ])('rejects %s', (_name, extra) => {
    expect(fitosanitarioSchema.safeParse({ ...BASE, ...extra }).success).toBe(false);
  });

  it('accepts null for every siex field', () => {
    const r = fitosanitarioSchema.safeParse({
      ...BASE,
      siexProblematica: null,
      siexJustificacion: null,
      siexTipoProducto: null,
      siexUnidad: null,
      siexEficacia: null,
      siexEstadoFenologico: null,
    });
    expect(r.success).toBe(true);
  });
});
