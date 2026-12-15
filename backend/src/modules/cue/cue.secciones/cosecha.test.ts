import { type ActividadCue, type ExplotacionCue, construirCuaderno, paraValidar, partirPorCultivo, serializarCuaderno } from '../cue.builder';
import { CONTEXTO_VACIO, aplicarReglas } from '../cue.rules';
import { validarCuaderno } from '../cue.validator';
import { cosechaDatosSchema, dgcCosechaSchema, type CosechaDatos } from './cosecha.types';

// Datos inventados: el repo es público.
const explotacion: ExplotacionCue = {
  caExplotacion: '01',
  idTitular: '12345678Z',
  codigoRea: 'ES999999999999',
  unidadGestora: 'B99999999',
  codigoSiex: null,
  idCuaderno: null,
};

const datosCompletos: CosechaDatos = {
  fechaFin: '2026-12-20',
  cosechaSiega: 1,
  cantidad: 12400,
  unidad: 5,
  finalidades: [14],
  gestionInsumos: true,
  destinosResto: [9],
  semillasSiembra: false,
  plantas: false,
  sinCosechado: false,
  depositadoSuelo: true,
  maquinaria: [{ tipoMaquinariaUne: '010101', potencia: 75, unidadesMedida: 40, tipoEnergia: 3, numRepeticiones: 1, duracion: 6 }],
};

function dgc(id: string, codigo: string, datos: Record<string, unknown>) {
  return { dgcId: id, codigoDgc: codigo, codigoDgcAjena: null, codigoCultivo: '123456', cultivo: 72, variedad: 3, superficieHa: 1.5, datos };
}

function actividadCon(datos: Partial<CosechaDatos>, dgcs = [dgc('d1', '464351', { productoCosechado: 1, cubiertas: [2] })]): ActividadCue {
  return { id: 'act-1', seccion: 'Cosecha', fechaInicio: '2026-12-01', fechaFin: '2026-12-20', dgcs, datos: datos as Record<string, unknown> };
}

function cuadernoDe(a: ActividadCue) {
  const [parte] = partirPorCultivo(a);
  return construirCuaderno(explotacion, [{ ...parte!, idAjena: 5001, borrar: false, actividad: a }]);
}

describe('Cosecha completa', () => {
  it('una cosecha con todos los campos construye un JSON sin avisos', () => {
    expect(validarCuaderno(paraValidar(cuadernoDe(actividadCon(datosCompletos))), CONTEXTO_VACIO)).toEqual([]);
  });

  it('escribe los nombres oficiales', () => {
    const texto = serializarCuaderno(cuadernoDe(actividadCon(datosCompletos)));
    for (const campo of [
      '"IdAjenaCosecha":5001',
      '"CosechaSiega":1',
      '"FechaInicio":"01/12/2026"',
      '"FechaFin":"20/12/2026"',
      '"Cantidad":12400',
      '"Unidad":5',
      '"FinalidadCosecha":[{"IdFinalidad":14}]',
      '"GestionInsumos":true',
      '"DestinoRestoVeg":[{"IdDestinoRest":9}]',
      '"DepositadoSuelo":true',
      '"Maquinaria":[{"TipoMaquinariaUNE":"010101","PotenciaMaquinaria":75,"UnidadesMedida":40,"TipoEnergia":3,"NumRepeticiones":1,"Duracion":6}]',
      '"ProductoCosechado":1',
      '"Cubiertas":[{"TipoCobertura":2}]',
    ]) {
      expect(texto).toContain(campo);
    }
  });

  it('sin datos, los sí/no obligatorios salen a false y es una cosecha', () => {
    const elemento = paraValidar(cuadernoDe(actividadCon({}))) as {
      CUADERNO: Array<{ ActividadesExplotacion: { Cosecha: Array<Record<string, unknown>> } }>;
    };
    const c = elemento.CUADERNO[0]!.ActividadesExplotacion.Cosecha[0]!;
    expect(c).toMatchObject({ CosechaSiega: 1, GestionInsumos: false, SemillasSiembra: false, Plantas: false, SinCosechado: false, DepositadoSuelo: false });
  });

  it('lo guardado se valida con nombres internos', () => {
    expect(cosechaDatosSchema.safeParse({}).success).toBe(true);
    expect(cosechaDatosSchema.safeParse({ ...datosCompletos, kilos: 3 }).success).toBe(false);
    expect(cosechaDatosSchema.safeParse({ cosechaSiega: 2 }).success).toBe(false);
    expect(dgcCosechaSchema.safeParse({ productoCosechado: 1, cubiertas: [2] }).success).toBe(true);
  });
});

describe('reglas de Cosecha', () => {
  it('R-Cosecha-05: no se mezclan DGC con cubierta y sin cubierta', () => {
    const mezcla = actividadCon(datosCompletos, [dgc('d1', '464351', { productoCosechado: 1, cubiertas: [2] }), dgc('d2', '464352', { productoCosechado: 1 })]);
    expect(aplicarReglas(paraValidar(cuadernoDe(mezcla)), CONTEXTO_VACIO).map((a) => a.regla)).toContain('R-Cosecha-05');
  });
});
