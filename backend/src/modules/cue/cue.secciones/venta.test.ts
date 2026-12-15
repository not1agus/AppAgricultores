import { type ActividadCue, type ExplotacionCue, construirCuaderno, paraValidar, partirPorCultivo, serializarCuaderno } from '../cue.builder';
import { CONTEXTO_VACIO } from '../cue.rules';
import { validarCuaderno } from '../cue.validator';
import { ventaDatosSchema, type VentaDatos } from './venta.types';

// Datos inventados: el repo es público.
const explotacion: ExplotacionCue = {
  caExplotacion: '01',
  idTitular: '12345678Z',
  codigoRea: 'ES999999999999',
  unidadGestora: 'B99999999',
  codigoSiex: null,
  idCuaderno: null,
};

const datosCompletos: VentaDatos = {
  productoVegetal: 1,
  tipoVenta: 1,
  cantidad: 620,
  unidad: 5,
  numFactura: 'T-101',
  numLote: 'L-1',
  numRegDigital: 'RD-1',
  comprador: {
    nif: 'B00000000',
    nombre: 'Ana',
    primerApellido: 'Ejemplo',
    segundoApellido: 'Prueba',
    razonSocial: 'Almazara Ejemplo',
    direccion: 'Calle Mayor 1',
    provincia: '14',
    municipio: '013',
    cp: '14940',
    pais: '724',
  },
};

const dgc = { dgcId: 'd1', codigoDgc: '464351', codigoDgcAjena: null, codigoCultivo: '123456', cultivo: 72, variedad: 3, superficieHa: 1.5, datos: {} };

function actividadCon(datos: Partial<VentaDatos>, dgcs = [dgc]): ActividadCue {
  return { id: 'act-1', seccion: 'ComercializacionVD', fechaInicio: '2026-12-01', fechaFin: '2026-12-01', dgcs, datos: datos as Record<string, unknown> };
}

function cuadernoDe(a: ActividadCue) {
  const [parte] = partirPorCultivo(a);
  return construirCuaderno(explotacion, [{ ...parte!, idAjena: 6001, borrar: false, actividad: a }]);
}

describe('Venta (ComercializacionVD) completa', () => {
  it('una venta con todos los campos construye un JSON sin avisos', () => {
    expect(validarCuaderno(paraValidar(cuadernoDe(actividadCon(datosCompletos))), CONTEXTO_VACIO)).toEqual([]);
  });

  it('escribe los nombres oficiales, con el comprador en primer nivel', () => {
    const texto = serializarCuaderno(cuadernoDe(actividadCon(datosCompletos)));
    for (const campo of [
      '"IdAjenaVenta":6001',
      '"FechaInicio":"01/12/2026"',
      '"ProductoVegetal":1',
      '"TipoVenta":1',
      '"Cantidad":620',
      '"Unidad":5',
      '"NumFactura":"T-101"',
      '"NumLote":"L-1"',
      '"NumRegDigital":"RD-1"',
      '"IdComprador":"B00000000"',
      '"Nombre":"Ana"',
      '"PrimerApellido":"Ejemplo"',
      '"SegundoApellido":"Prueba"',
      '"RazonSocial":"Almazara Ejemplo"',
      '"Direccion":"Calle Mayor 1"',
      '"Provincia":"14"',
      '"Municipio":"013"',
      '"CP":"14940"',
      '"Pais":"724"',
      '"CodigoDGC":464351',
    ]) {
      expect(texto).toContain(campo);
    }
  });

  it('sin DGC no lleva bloque DGCs y es válida', () => {
    const a = actividadCon({ ...datosCompletos, comprador: { razonSocial: 'Almazara Ejemplo' } }, []);
    const cuaderno = cuadernoDe(a);
    expect(serializarCuaderno(cuaderno)).not.toContain('"DGCs"');
    expect(validarCuaderno(paraValidar(cuaderno), CONTEXTO_VACIO)).toEqual([]);
  });

  it('lo guardado se valida con nombres internos', () => {
    expect(ventaDatosSchema.safeParse({}).success).toBe(true);
    expect(ventaDatosSchema.safeParse({ comprador: { razonSocial: 'Almazara Ejemplo' } }).success).toBe(true);
    expect(ventaDatosSchema.safeParse({ comprador: { razonSocial: 'A', cp: '1400' } }).success).toBe(false);
    expect(ventaDatosSchema.safeParse({ comprador: { razonSocial: 'A', provincia: '7' } }).success).toBe(false);
    expect(ventaDatosSchema.safeParse({ tipoVenta: 2 }).success).toBe(false);
    expect(ventaDatosSchema.safeParse({ kilos: 3 }).success).toBe(false);
  });
});
