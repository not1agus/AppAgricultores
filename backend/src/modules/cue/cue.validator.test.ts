import { validarCuaderno, validarEsquema, validarNombresYTipos } from './cue.validator';
import type { Aviso } from './cue.types';
import { cuadernoTratamFitoValido } from './__fixtures__/cuaderno';

const RUTA_TF = 'CUADERNO[0].ActividadesExplotacion.TratamFito[0]';
const con = (avisos: Aviso[], ruta: string, texto: string) =>
  avisos.some((a) => a.ruta === ruta && a.mensaje.includes(texto));

describe('copias de la referencia', () => {
  it('schema/estructura-cuaderno-3.11.4.json es la misma que docs/cue', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const docs = require('../../../../docs/cue/estructura-cuaderno-3.11.4.json');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const copia = require('./schema/estructura-cuaderno-3.11.4.json');
    expect(copia).toEqual(docs);
  });
});

describe('validarEsquema', () => {
  it('el ejemplo oficial con datos válidos no da avisos', () => {
    expect(validarEsquema(cuadernoTratamFitoValido())).toEqual([]);
  });

  it('un obligatorio del esquema que falta es un aviso obligatorio en español', () => {
    const c = cuadernoTratamFitoValido();
    delete (c.CUADERNO[0] as Record<string, unknown>).IdTitular;
    const avisos = validarEsquema(c);
    expect(avisos).toContainEqual(
      expect.objectContaining({ ruta: 'CUADERNO[0].IdTitular', nivel: 'obligatorio', mensaje: expect.stringContaining('Falta') }),
    );
  });
});

describe('validarNombresYTipos', () => {
  const cuadernoDelPlan = () => ({
    CUADERNO: [
      {
        CAExplotacion: '01',
        IdTitular: '12345678Z',
        CodigoRea: 'ES014560039617',
        UnidadGestora: 'B99999999',
        ActividadesExplotacion: {
          TratamFito: [
            {
              IdAjenaTratamFito: 1,
              FechaInicio: '28/04/2025',
              FechaFin: '28/04/2025',
              DGCs: [{ CodigoDGC: 464351 }],
              ProblematicaFito: {},
              Justificaciones: [],
              IdentificadorAplicador: [],
              Eficacia: 2,
              Observacion: 'x',
            },
          ],
        },
      },
    ],
  });

  it('un campo con el nombre mal escrito "no existe"', () => {
    expect(con(validarNombresYTipos(cuadernoDelPlan()), `${RUTA_TF}.Observacion`, 'no existe')).toBe(true);
  });

  it('un grupo 1..n vacío pide "al menos una"', () => {
    expect(con(validarNombresYTipos(cuadernoDelPlan()), `${RUTA_TF}.Justificaciones`, 'al menos una')).toBe(true);
  });

  it('SemillaSiembra (errata del ejemplo del Anexo) no existe en Cosecha', () => {
    const c = {
      CUADERNO: [
        {
          ...cuadernoTratamFitoValido().CUADERNO[0],
          ActividadesExplotacion: { Cosecha: [{ IdAjenaCosecha: 1, SemillaSiembra: true }] },
        },
      ],
    };
    expect(con(validarNombresYTipos(c), 'CUADERNO[0].ActividadesExplotacion.Cosecha[0].SemillaSiembra', 'no existe')).toBe(true);
  });

  it('CodigoSIEX tiene que tener 14 caracteres', () => {
    const c = cuadernoTratamFitoValido();
    (c.CUADERNO[0] as Record<string, unknown>).CodigoSIEX = 'ABC';
    expect(con(validarNombresYTipos(c), 'CUADERNO[0].CodigoSIEX', '14')).toBe(true);
  });

  it('un entero del Excel con decimales no vale aunque el esquema diga number', () => {
    const c = cuadernoTratamFitoValido();
    c.CUADERNO[0]!.ActividadesExplotacion.TratamFito[0]!.IdentificadorAplicador[0]!.EquipoAplicador.NumRepeticiones = 1.5;
    expect(
      con(validarNombresYTipos(c), `${RUTA_TF}.IdentificadorAplicador[0].EquipoAplicador.NumRepeticiones`, 'número entero'),
    ).toBe(true);
  });

  it('un texto más largo que el máximo del Excel avisa del máximo', () => {
    const c = cuadernoTratamFitoValido();
    c.CUADERNO[0]!.ActividadesExplotacion.TratamFito[0]!.Observaciones = 'x'.repeat(151);
    expect(con(validarNombresYTipos(c), `${RUTA_TF}.Observaciones`, '150')).toBe(true);
  });

  // El FEGA (ticket #1387): prevalece el descriptor publicado; lo que marca obligatorio se envía.
  it('lo obligatorio solo en el Excel también es obligatorio y bloquea el envío', () => {
    const c = {
      CUADERNO: [
        {
          ...cuadernoTratamFitoValido().CUADERNO[0],
          ActividadesExplotacion: {
            Fertilizacion: [{ IdAjenaFertilizacion: 1 }],
          },
        },
      ],
    };
    const aviso = validarNombresYTipos(c).find((a) =>
      a.ruta.endsWith('Fertilizacion[0].DeclaraBuenasPracticas'),
    );
    expect(aviso?.nivel).toBe('obligatorio');
    expect(aviso?.mensaje).not.toContain('no impide el envío');
  });

  it('el ejemplo oficial válido no da avisos', () => {
    expect(validarNombresYTipos(cuadernoTratamFitoValido())).toEqual([]);
  });
});

describe('validarCuaderno', () => {
  it('se aplica el tipo más restrictivo: Maquinaria.Duracion entera (esquema) aunque el Excel diga number(8,2)', () => {
    const c = {
      CUADERNO: [
        {
          ...cuadernoTratamFitoValido().CUADERNO[0],
          ActividadesExplotacion: {
            LaboresCulturales: [
              {
                IdAjenaLabor: 1,
                FechaInicio: '01/02/2025',
                FechaFin: '01/02/2025',
                TipoLabor: 1,
                DGCs: [{ CodigoDGC: 464351 }],
                Maquinaria: [{ Duracion: 1.5 }],
              },
            ],
          },
        },
      ],
    };
    const avisos = validarCuaderno(c);
    expect(
      avisos.some((a) => a.ruta === 'CUADERNO[0].ActividadesExplotacion.LaboresCulturales[0].Maquinaria[0].Duracion' && a.nivel === 'obligatorio'),
    ).toBe(true);
  });

  it('une esquema y Excel sin repetir avisos de la misma ruta', () => {
    const c = cuadernoTratamFitoValido();
    (c.CUADERNO[0] as Record<string, unknown>).CodigoSIEX = 'ABC';
    const avisos = validarCuaderno(c);
    expect(avisos.filter((a) => a.ruta === 'CUADERNO[0].CodigoSIEX')).toHaveLength(1);
  });
});
