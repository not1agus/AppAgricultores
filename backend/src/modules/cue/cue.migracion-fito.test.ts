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
    expect(r.datos.productos).toEqual([{ tipoProducto: 1, numRegistro: 'ES-00001', dosis: 0.5, unidad: 5 }]);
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
