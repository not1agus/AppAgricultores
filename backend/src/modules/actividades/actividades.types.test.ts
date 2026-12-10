import { fitosanitarioSchema, superficieTratadaExcedida } from './actividades.types';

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

describe('actividades sobre varias DGC', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createActividadSchema: crear, resolverDgcs } = require('./actividades.types');
  const PARCELA = '11111111-1111-4111-8111-111111111111';
  const DGC1 = '22222222-2222-4222-8222-222222222222';
  const DGC2 = '33333333-3333-4333-8333-333333333333';
  const base = { performedAt: '2026-04-28' };
  const mensajes = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
    r.success ? [] : r.error!.issues.map((i) => i.message);

  it('un riego con la lista de DGC vacía pide al menos una parcela', () => {
    expect(mensajes(crear.safeParse({ ...base, type: 'riego', dgcs: [] })).join(' ')).toMatch(/al menos una parcela/);
  });

  it('una actividad agraria con 2 DGC: va sobre exactamente una', () => {
    const r = crear.safeParse({ ...base, type: 'actividad_agraria', dgcs: [{ dgcId: DGC1 }, { dgcId: DGC2 }] });
    expect(mensajes(r).join(' ')).toMatch(/exactamente una/);
  });

  it('un tratamiento de edificaciones con DGC: no lleva parcelas', () => {
    const r = crear.safeParse({ ...base, type: 'tratamiento_edificacion', parcelaId: PARCELA, dgcs: [{ dgcId: DGC1 }] });
    expect(mensajes(r).join(' ')).toMatch(/no lleva parcelas/);
  });

  it('admite el id generado en el móvil (para no duplicar al reenviar sin conexión)', () => {
    const r = crear.safeParse({ ...base, id: '44444444-4444-4444-8444-444444444444', type: 'riego', dgcs: [{ dgcId: DGC1 }] });
    expect(r.success).toBe(true);
    expect(r.data.id).toBe('44444444-4444-4444-8444-444444444444');
    expect(crear.safeParse({ ...base, id: 'no-es-uuid', type: 'riego', dgcs: [{ dgcId: DGC1 }] }).success).toBe(false);
  });

  it('se puede crear solo con dgcs (sin parcelaId)', () => {
    expect(crear.safeParse({ ...base, type: 'riego', dgcs: [{ dgcId: DGC1, superficieHa: 1.5 }] }).success).toBe(true);
  });

  it('sin parcelaId ni dgcs falla', () => {
    expect(crear.safeParse({ ...base, type: 'riego' }).success).toBe(false);
  });

  it('el parcelaId antiguo se convierte en dgcs de una sola DGC de esa parcela', () => {
    const input = crear.parse({ ...base, type: 'riego', parcelaId: PARCELA });
    expect(resolverDgcs(input, [DGC1, DGC2])).toEqual([{ dgcId: DGC1 }]);
  });

  it('con dgcs explícitas se usan tal cual', () => {
    const input = crear.parse({ ...base, type: 'riego', dgcs: [{ dgcId: DGC2 }] });
    expect(resolverDgcs(input, [DGC1])).toEqual([{ dgcId: DGC2 }]);
  });

  it('una actividad sin sección del cuaderno ("otro") no lleva DGC', () => {
    const input = crear.parse({ ...base, type: 'otro', parcelaId: PARCELA });
    expect(resolverDgcs(input, [DGC1])).toEqual([]);
  });
});

describe('camposCambiados', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { camposCambiados } = require('./actividades.types');

  it('dice qué campos cambiaron, sin contar las fechas internas', () => {
    expect(
      camposCambiados({ cost_eur: 10, description: 'a', updated_at: '1' }, { cost_eur: 12, description: 'a', updated_at: '2' }),
    ).toEqual(['cost_eur']);
  });

  it('una creación lista todos los campos con valor', () => {
    expect(camposCambiados(null, { type: 'riego', description: null })).toEqual(['type']);
  });

  it('quién editó (updated_by) no cuenta como cambio', () => {
    expect(camposCambiados({ cost_eur: 1, updated_by: 'a' }, { cost_eur: 1, updated_by: 'b' })).toEqual([]);
  });

  it('compara objetos por contenido', () => {
    expect(camposCambiados({ datos_cue: { a: 1 } }, { datos_cue: { a: 1 } })).toEqual([]);
  });
});

describe('superficieTratadaExcedida', () => {
  const sup = new Map<string, number | null>([
    ['a', 17.66],
    ['b', null],
  ]);

  it('acepta una superficie tratada menor o igual que la del recinto', () => {
    expect(superficieTratadaExcedida([{ dgcId: 'a', superficieHa: 17.66 }], sup)).toBeNull();
    expect(superficieTratadaExcedida([{ dgcId: 'a', superficieHa: 1.5 }], sup)).toBeNull();
  });

  it('acepta que no se indique (se usa la del recinto)', () => {
    expect(superficieTratadaExcedida([{ dgcId: 'a' }], sup)).toBeNull();
  });

  it('acepta cualquier valor si no se conoce la del recinto', () => {
    expect(superficieTratadaExcedida([{ dgcId: 'b', superficieHa: 500 }], sup)).toBeNull();
  });

  it('rechaza una superficie tratada mayor que la del recinto', () => {
    expect(superficieTratadaExcedida([{ dgcId: 'a', superficieHa: 18 }], sup)).toEqual({ dgcId: 'a', maxHa: 17.66 });
  });
});
