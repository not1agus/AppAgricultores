import { type ActividadCue, type ExplotacionCue, construirCuaderno, paraValidar, partirPorCultivo, serializarCuaderno } from '../cue.builder';
import { CONTEXTO_VACIO, aplicarReglas, type ContextoRegla } from '../cue.rules';
import { validarCuaderno } from '../cue.validator';
import { tratamFitoDatosSchema, dgcTratamFitoSchema, type TratamFitoDatos } from './tratamFito.types';

// Datos inventados: el repo es público.
const explotacion: ExplotacionCue = {
  caExplotacion: '01',
  idTitular: '12345678Z',
  codigoRea: 'ES999999999999',
  unidadGestora: 'B99999999',
  codigoSiex: null,
  idCuaderno: null,
};

const datosCompletos: TratamFitoDatos = {
  horaTratamiento: '10:30:00',
  fechaSeca: '2026-04-20',
  actividadCubierta: 0,
  problematica: { plagas: [12], enfermedades: [30], malasHierbas: [6], reguladores: [1326] },
  justificaciones: [1, 5],
  otrasActuaciones: { tipoMedida: 1, cantidad: 500, unidad: 7, numRegistroMdf: 'MDF-1', buenasPracticas: 2 },
  productos: [
    { tipoProducto: 1, numRegistro: 'ES-00001', cantidad: 3, unidad: 5 },
    { tipoProducto: 4, numRegistro: 'AE-0002', materiasActivas: [123], dosis: 1.25, unidad: 4 },
  ],
  aplicadores: [
    {
      numRopo: '0123456789AB',
      equipo: {
        aplicacionManual: false,
        equipoPropio: true,
        numRoma: 'ROMA123',
        tipoMaquinariaUne: '010101',
        potencia: 75,
        unidadesMedida: 40,
        tipoEnergia: 3,
        numRepeticiones: 1,
        duracion: 1.5,
        horasUtilizacion: 2,
      },
    },
  ],
  asesor: {
    numRopo: '0123456789AC',
    fecha: '2026-04-27',
    validacion: true,
    observaciones: 'Revisado',
    confirmacion: true,
    contrato: true,
  },
  eficacia: 1,
  observaciones: 'Prueba completa',
};

function actividadCon(datos: Partial<TratamFitoDatos>, dgcDatos: Record<string, unknown> = { estadoFenologico: 5 }): ActividadCue {
  return {
    id: 'act-1',
    seccion: 'TratamFito',
    fechaInicio: '2026-04-28',
    fechaFin: '2026-04-28',
    dgcs: [
      {
        dgcId: 'd1',
        codigoDgc: '464351',
        codigoDgcAjena: null,
        codigoCultivo: '123456',
        cultivo: 72,
        variedad: 3,
        superficieHa: 1.5,
        datos: dgcDatos,
      },
    ],
    datos: datos as Record<string, unknown>,
  };
}

function cuadernoDe(a: ActividadCue) {
  const [parte] = partirPorCultivo(a);
  return construirCuaderno(explotacion, [{ ...parte!, idAjena: 4012, borrar: false, actividad: a }]);
}

const ctxCultivo = (cultivo: number): ContextoRegla => ({ ...CONTEXTO_VACIO, cultivoDe: () => cultivo, claveCultivoDe: () => `${cultivo}:1` });
const reglasDe = (a: ActividadCue, ctx: ContextoRegla = CONTEXTO_VACIO) =>
  aplicarReglas(paraValidar(cuadernoDe(a)), ctx).map((x) => x.regla);

describe('TratamFito completo', () => {
  it('un tratamiento con todos los campos y grupos construye un JSON sin avisos', () => {
    const avisos = validarCuaderno(paraValidar(cuadernoDe(actividadCon(datosCompletos))), ctxCultivo(80));
    expect(avisos).toEqual([]);
  });

  it('escribe los nombres oficiales', () => {
    const texto = serializarCuaderno(
      cuadernoDe(actividadCon(datosCompletos, { estadoFenologico: 5, huertaVivero: [101], cubiertas: [2] })),
    );
    for (const campo of [
      '"HoraTratamiento":"10:30:00"',
      '"FechaSeca":"20/04/2026"',
      '"Actividad":0',
      '"TipoPlaga":[12]',
      '"Justificaciones":[{"JustAct":1},{"JustAct":5}]',
      '"TipoMedida":1',
      '"NumRegistroMDF":"MDF-1"',
      '"MateriaActiva":123',
      '"Dosis":1.25',
      '"AplicadorEmpresa":{"NumROPO":"0123456789AB"}',
      '"NumROMA":"ROMA123"',
      '"AsesorValidacion":{"NumROPO":"0123456789AC","Fecha":"27/04/2026"',
      '"Eficacia":1',
      '"EstadoFenologico":5',
      '"HuertaVivero":[{"Producto":101}]',
      '"Cubiertas":[{"TipoCobertura":2}]',
      '"CodigoDGC":464351',
    ]) {
      expect(texto).toContain(campo);
    }
  });

  it('un texto vacío no se envía (lo señala la validación como que falta)', () => {
    const a = actividadCon({ ...datosCompletos, aplicadores: [{ numRopo: '', equipo: { aplicacionManual: true } }] });
    const texto = serializarCuaderno(cuadernoDe(a));
    expect(texto).not.toContain('"NumROPO":""');
  });

  it('lo guardado se valida con nombres internos: un campo desconocido es un error', () => {
    expect(tratamFitoDatosSchema.safeParse({ ...datosCompletos, plaga: 'mosca' }).success).toBe(false);
    expect(tratamFitoDatosSchema.safeParse({}).success).toBe(true);
    expect(dgcTratamFitoSchema.safeParse({ estadoFenologico: 5, huertaVivero: [1] }).success).toBe(true);
  });
});

describe('reglas de TratamFito', () => {
  it('R-TratamFito-01: FechaSeca obligatoria en arroz (80), no en olivar', () => {
    const sin = actividadCon({ ...datosCompletos, fechaSeca: undefined });
    expect(reglasDe(sin, ctxCultivo(80))).toContain('R-TratamFito-01');
    expect(reglasDe(sin, ctxCultivo(72))).not.toContain('R-TratamFito-01');
  });

  it('R-TratamFito-07: al menos una problemática', () => {
    expect(reglasDe(actividadCon({ ...datosCompletos, problematica: {} }))).toContain('R-TratamFito-07');
    expect(reglasDe(actividadCon(datosCompletos))).not.toContain('R-TratamFito-07');
  });

  it('R-TratamFito-08: al menos otra actuación o un producto', () => {
    expect(reglasDe(actividadCon({ ...datosCompletos, productos: [], otrasActuaciones: undefined }))).toContain('R-TratamFito-08');
    expect(reglasDe(actividadCon({ ...datosCompletos, productos: [] }))).not.toContain('R-TratamFito-08');
  });

  it('R-TratamFito-10: NumRegistro obligatorio en productos registrados (1) e importación paralela (3)', () => {
    const sinRegistro = (tipo: number) =>
      actividadCon({ ...datosCompletos, productos: [{ tipoProducto: tipo, cantidad: 1, unidad: 5 }] });
    expect(reglasDe(sinRegistro(1))).toContain('R-TratamFito-10');
    expect(reglasDe(sinRegistro(3))).toContain('R-TratamFito-10');
    expect(reglasDe(sinRegistro(2))).not.toContain('R-TratamFito-10');
  });

  it('R-TratamFito-11: materia activa en autorización excepcional (en ProductosFito.MateriaActiva, como el esquema)', () => {
    const sinMateria = actividadCon({ ...datosCompletos, productos: [{ tipoProducto: 4, numRegistro: 'AE-1', cantidad: 1, unidad: 5 }] });
    expect(reglasDe(sinMateria)).toContain('R-TratamFito-11');
    expect(reglasDe(actividadCon(datosCompletos))).not.toContain('R-TratamFito-11');
  });
});

describe('ProductosFito en el JSON de la Junta', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { productoOficial } = require('./tratamFito.builder');
  it('no lleva el nombre comercial ni el plazo de seguridad (no son campos oficiales)', () => {
    const json = productoOficial({ tipoProducto: 1, numRegistro: '25100', dosis: 0.5, unidad: 18, nombreComercial: 'Producto X', plazoSeguridadDias: 7 });
    expect(json).toEqual({ TipoProducto: 1, NumRegistro: '25100', Dosis: 0.5, Unidad: 18 });
  });
});
