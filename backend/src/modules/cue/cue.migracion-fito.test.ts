import type { Fitosanitario } from '../actividades/actividades.types';
import { migrarFitosanitario, type CatalogosMigracion } from './cue.migracion-fito';

const catalogos: CatalogosMigracion = {
  plaga: [
    { codigo: 40, descripcion: 'Prays, Prays oleae' },
    { codigo: 41, descripcion: 'Mosca del olivo, Bactrocera oleae' },
  ],
  enfermedad: [{ codigo: 30, descripcion: 'Repilo, Venturia oleaginea' }],
  mala_hierba: [],
  regulador: [],
  justificacion: [{ codigo: 1, descripcion: 'Superación de umbrales' }],
  eficacia: [
    { codigo: 1, descripcion: 'Buena' },
    { codigo: 2, descripcion: 'Regular' },
  ],
};

// Un tratamiento del formulario antiguo, con datos inventados.
const antiguo = (over: Partial<Fitosanitario> = {}): Fitosanitario => ({
  productoComercial: 'Producto X',
  numeroRegistro: 'ES-00001',
  dosis: 0.5,
  dosisUnidad: 'L/ha',
  plagaObjetivo: 'Mosca del olivo',
  plazoSeguridadDias: 7,
  operadorRopo: '0123456789AB',
  ...over,
});

describe('migrarFitosanitario', () => {
  it('una plaga escrita a mano queda pendiente con la sugerencia del catálogo que la contiene', () => {
    const r = migrarFitosanitario(antiguo(), catalogos);
    const p = r.pendientes.find((x) => x.campo === 'problematica');
    expect(p).toMatchObject({ textoOriginal: 'Mosca del olivo', sugerencia: { codigo: 41, catalogo: 'plaga' } });
    expect(r.datos.problematica).toBeUndefined();
  });

  it('el nombre comercial y el plazo de seguridad pasan al producto (son datos de la app)', () => {
    expect(migrarFitosanitario(antiguo(), catalogos).datos.productos?.[0]).toMatchObject({ nombreComercial: 'Producto X', plazoSeguridadDias: 7 });
  });

  it('el ROPO del operador pasa al primer aplicador', () => {
    expect(migrarFitosanitario(antiguo(), catalogos).datos.aplicadores?.[0]?.numRopo).toBe('0123456789AB');
  });

  it('los códigos SIEX ya elegidos se copian sin pendientes', () => {
    const r = migrarFitosanitario(
      antiguo({
        siexProblematica: [{ tipo: 'enfermedad', codigo: 30 }],
        siexJustificacion: [1],
        siexEficacia: 2,
        siexTipoProducto: 1,
        siexUnidad: 5,
        siexEstadoFenologico: 7,
      }),
      catalogos,
    );
    expect(r.datos).toMatchObject({ problematica: { enfermedades: [30] }, justificaciones: [1], eficacia: 2 });
    expect(r.datos.productos).toEqual([{ tipoProducto: 1, numRegistro: 'ES-00001', dosis: 0.5, unidad: 5, nombreComercial: 'Producto X', plazoSeguridadDias: 7 }]);
    expect(r.estadoFenologico).toBe(7);
    expect(r.pendientes.map((p) => p.campo)).toEqual([]);
  });

  it('si hay cantidad total, se usa la cantidad y no la dosis (nunca las dos)', () => {
    const r = migrarFitosanitario(antiguo({ cantidadProducto: 12, cantidadUnidad: 'L', siexUnidad: 5 }), catalogos);
    expect(r.datos.productos?.[0]).toMatchObject({ cantidad: 12 });
    expect(r.datos.productos?.[0]?.dosis).toBeUndefined();
  });

  it('el ROMA del equipo o su descripción pasan al equipo (solo uno)', () => {
    const conRoma = migrarFitosanitario(antiguo({ equipoRoma: 'ROMA1', equipoDescripcion: 'Atomizador' }), catalogos);
    expect(conRoma.datos.aplicadores?.[0]?.equipo).toEqual({ aplicacionManual: false, numRoma: 'ROMA1' });
    const sinRoma = migrarFitosanitario(antiguo({ equipoDescripcion: 'Atomizador' }), catalogos);
    expect(sinRoma.datos.aplicadores?.[0]?.equipo).toEqual({ aplicacionManual: false, idEquipoAplicador: 'Atomizador' });
  });

  it('la dosis se redondea a 3 decimales (lo que admite el cuaderno)', () => {
    expect(migrarFitosanitario(antiguo({ dosis: 0.12345 }), catalogos).datos.productos?.[0]?.dosis).toBe(0.123);
  });

  it('un ROPO demasiado largo queda pendiente en vez de cortarse en silencio', () => {
    const r = migrarFitosanitario(antiguo({ operadorRopo: '0123456789ABCDEF' }), catalogos);
    expect(r.pendientes.some((p) => p.campo === 'aplicador')).toBe(true);
  });

  it('el asesor con ROPO pasa con su fecha', () => {
    const r = migrarFitosanitario(antiguo({ asesorRopo: 'R2', asesorFechaValidacion: '2026-04-27' }), catalogos);
    expect(r.datos.asesor).toEqual({ numRopo: 'R2', fecha: '2026-04-27' });
  });

  it('un número de registro de más de 10 caracteres queda pendiente', () => {
    const r = migrarFitosanitario(antiguo({ numeroRegistro: 'ES-000012345678' }), catalogos);
    expect(r.pendientes.some((p) => p.campo === 'numRegistro')).toBe(true);
  });

  it('la eficacia escrita a mano sugiere su código', () => {
    const r = migrarFitosanitario(antiguo({ eficacia: 'buena' }), catalogos);
    expect(r.pendientes.find((p) => p.campo === 'eficacia')?.sugerencia).toMatchObject({ codigo: 1 });
  });
});

describe('fitosanitarioDesdeTratamFito (datos antiguos rellenados desde el formulario nuevo)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { fitosanitarioDesdeTratamFito } = require('./cue.migracion-fito');
  const nombres: Record<string, Record<number, string>> = {
    plaga: { 316: 'Prays, polilla del olivo, Prays oleae', 480: 'Mosca del olivo, Bactrocera oleae' },
    enfermedad: { 532: 'Repilo' },
    justificacion: { 1: 'Superación de umbrales' },
    eficacia: { 1: 'Buena' },
    unidad: { 17: 'kg/ha', 18: 'L/ha', 24: 'Trampas/ha', 49: 'g/ha', 64: 'cc/hL' },
    tipo_producto: { 1: 'Producto fitosanitario registrado' },
  };
  const nombre = (c: string, n: number) => nombres[c]?.[n];
  const datos = (producto: Record<string, unknown> = {}) => ({
    problematica: { plagas: [316, 480], enfermedades: [532] },
    justificaciones: [1],
    productos: [{ tipoProducto: 1, numRegistro: '25100', dosis: 0.5, unidad: 18, nombreComercial: 'Producto X', plazoSeguridadDias: 7, ...producto }],
    aplicadores: [{ numRopo: '0114253138SU/2', equipo: { aplicacionManual: true, equipoPropio: true, idEquipoAplicador: 'Mochila' } }],
    asesor: { numRopo: 'ASESOR1', fecha: '2026-12-01' },
    eficacia: 1,
  });

  it('rellena el tratamiento antiguo con los datos y los nombres del catálogo', () => {
    expect(fitosanitarioDesdeTratamFito(datos(), nombre, 8)).toEqual({
      productoComercial: 'Producto X',
      numeroRegistro: '25100',
      dosis: 0.5,
      dosisUnidad: 'L/ha',
      plagaObjetivo: 'Prays, polilla del olivo, Prays oleae, Mosca del olivo, Bactrocera oleae, Repilo',
      plazoSeguridadDias: 7,
      justificacion: 'Superación de umbrales',
      eficacia: 'Buena',
      operadorRopo: '0114253138SU/2',
      equipoDescripcion: 'Mochila',
      asesorRopo: 'ASESOR1',
      asesorFechaValidacion: '2026-12-01',
      siexProblematica: [
        { tipo: 'plaga', codigo: 316 },
        { tipo: 'plaga', codigo: 480 },
        { tipo: 'enfermedad', codigo: 532 },
      ],
      siexJustificacion: [1],
      siexTipoProducto: 1,
      siexUnidad: 18,
      siexEficacia: 1,
      siexEstadoFenologico: 8,
    });
  });

  it('sin nombre comercial, usa el número de registro', () => {
    expect(fitosanitarioDesdeTratamFito(datos({ nombreComercial: undefined }), nombre, null).productoComercial).toBe('Nº de registro 25100');
  });

  it('pasa g/ha a kg/ha y cc/hL a L/hL', () => {
    expect(fitosanitarioDesdeTratamFito(datos({ dosis: 500, unidad: 49 }), nombre, null)).toMatchObject({ dosis: 0.5, dosisUnidad: 'kg/ha' });
    expect(fitosanitarioDesdeTratamFito(datos({ dosis: 250, unidad: 64 }), nombre, null)).toMatchObject({ dosis: 0.25, dosisUnidad: 'L/hL' });
  });

  it('una cantidad en una unidad por hectárea (L/ha) se toma como la dosis', () => {
    expect(fitosanitarioDesdeTratamFito(datos({ dosis: undefined, cantidad: 0.5, unidad: 18 }), nombre, null)).toMatchObject({ dosis: 0.5, dosisUnidad: 'L/ha' });
  });

  it('sin plazo de seguridad, con una unidad que el formato antiguo no tiene o sin plaga, no rellena nada', () => {
    expect(fitosanitarioDesdeTratamFito(datos({ plazoSeguridadDias: undefined }), nombre, null)).toBeNull();
    expect(fitosanitarioDesdeTratamFito(datos({ unidad: 24 }), nombre, null)).toBeNull();
    expect(fitosanitarioDesdeTratamFito({ ...datos(), problematica: {} }, nombre, null)).toBeNull();
    expect(fitosanitarioDesdeTratamFito({ ...datos(), productos: [] }, nombre, null)).toBeNull();
  });
});
