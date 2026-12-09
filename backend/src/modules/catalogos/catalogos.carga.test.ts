import fs from 'node:fs';
import path from 'node:path';
import { ARCHIVOS_SGACEX, leerCsvFega, leerXlsx, separarProblematica, tablaACatalogo, tablaFegaACatalogo, unirRepetidos } from './catalogos.carga';
import {
  CAMPOS_SIN_CATALOGO,
  CATALOGOS_CUE,
  codigosInvalidos,
  planificarCarga,
  type FilaCatalogo,
} from './catalogos.types';

describe('leerXlsx', () => {
  it('lee el Excel que exporta SgaCex con sus acentos', () => {
    const tabla = leerXlsx(fs.readFileSync(path.join(__dirname, '__fixtures__/eficacia.xlsx')));
    expect(tabla).toEqual([
      ['Código', 'Descripción', 'Fecha de baja'],
      ['1.0', 'Buena', ''],
      ['2.0', 'Regular', ''],
      ['3.0', 'Mala', ''],
    ]);
  });
});

describe('tablaACatalogo', () => {
  it('pasa códigos "1.0" y "01" a enteros, la fecha de baja a vigente y el resto a extra', () => {
    const filas = tablaACatalogo([
      ['Código', 'Descripción', 'Abreviatura', 'Fecha de baja'],
      ['1.0', 'Certificada', 'CE', ''],
      ['02', 'Retirada', 'RE', '16/09/2022 00:00:00'],
    ]);
    expect(filas).toEqual([
      { codigo: 1, descripcion: 'Certificada', vigente: true, extra: { Abreviatura: 'CE' } },
      { codigo: 2, descripcion: 'Retirada', vigente: false, extra: { Abreviatura: 'RE' } },
    ]);
  });

  it('acepta "Categoría" o "Nombre comercial" como descripción', () => {
    expect(tablaACatalogo([['Código', 'Categoría', 'Fecha de baja'], ['1.0', 'Aceitunas', '']])[0]?.descripcion).toBe(
      'Aceitunas',
    );
    expect(
      tablaACatalogo([
        ['Código', 'Número registro', 'Nombre comercial', 'Fecha de baja'],
        ['15', 'ES-00001', 'Producto X', ''],
      ])[0],
    ).toEqual({ codigo: 15, descripcion: 'Producto X', vigente: true, extra: { 'Número registro': 'ES-00001' } });
  });

  it('rechaza una tabla sin columna Código', () => {
    expect(() => tablaACatalogo([['Material', 'Otro'], ['1', 'x']])).toThrow(/Código/);
  });
});

describe('separarProblematica', () => {
  it('reparte el catálogo de problemática en enfermedad, plaga, mala hierba y regulador', () => {
    const filas: FilaCatalogo[] = [
      { codigo: 1, descripcion: 'Otros', vigente: true, extra: { 'Problemática fitosanitaria': 'Artrópodos y gasterópodos' } },
      { codigo: 5, descripcion: 'Otros', vigente: true, extra: { 'Problemática fitosanitaria': 'Enfermedades' } },
      { codigo: 6, descripcion: 'Abutilon', vigente: true, extra: { 'Problemática fitosanitaria': 'Malas Hierbas' } },
      {
        codigo: 1377,
        descripcion: 'Topillos',
        vigente: true,
        extra: { 'Problemática fitosanitaria': 'Reguladores del crecimiento, rodenticidas y otros' },
      },
    ];
    const r = separarProblematica(filas);
    expect(r.plaga.map((f) => f.codigo)).toEqual([1]);
    expect(r.enfermedad.map((f) => f.codigo)).toEqual([5]);
    expect(r.mala_hierba.map((f) => f.codigo)).toEqual([6]);
    expect(r.regulador.map((f) => f.codigo)).toEqual([1377]);
  });

  it('una problemática desconocida es un error, no se pierde en silencio', () => {
    expect(() =>
      separarProblematica([{ codigo: 9, descripcion: 'x', vigente: true, extra: { 'Problemática fitosanitaria': 'Virus' } }]),
    ).toThrow(/Virus/);
  });
});

describe('planificarCarga', () => {
  it('marca vigente=false los códigos que ya no vienen y no los borra', () => {
    const nuevas: FilaCatalogo[] = [{ codigo: 1, descripcion: 'Mosca', vigente: true, extra: {} }];
    const plan = planificarCarga(nuevas, [
      { codigo: 1, descripcion: 'Mosca del olivo' },
      { codigo: 2, descripcion: 'Prays' },
    ]);
    expect(plan).toEqual([
      { codigo: 1, descripcion: 'Mosca', vigente: true, extra: {} },
      { codigo: 2, descripcion: 'Prays', vigente: false, extra: {} },
    ]);
  });
});

describe('planificarCarga con datos extra', () => {
  it('un código retirado conserva sus columnas propias (p. ej. el número de registro)', () => {
    const plan = planificarCarga([], [{ codigo: 7, descripcion: 'Producto Y', extra: { 'Número registro': 'ES-7' } }]);
    expect(plan).toEqual([{ codigo: 7, descripcion: 'Producto Y', vigente: false, extra: { 'Número registro': 'ES-7' } }]);
  });
});

describe('codigosInvalidos', () => {
  it('devuelve los códigos que no son vigentes en su catálogo', () => {
    expect(codigosInvalidos([{ catalogo: 'plaga', codigo: 999 }], new Set(['plaga:1']))).toEqual(['plaga:999']);
    expect(codigosInvalidos([{ catalogo: 'plaga', codigo: 1 }], new Set(['plaga:1']))).toEqual([]);
  });
});

describe('CATALOGOS_CUE', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const estructura: { path: string; group: boolean; format: string; obs: string; desc: string }[] = require('../cue/schema/estructura-cuaderno-3.11.4.json');
  const corta = (p: string) => p.replace(/^CUADERNO\.(ActividadesExplotacion|DatosExplotacion)\./, '');
  const campos = new Map(CATALOGOS_CUE.flatMap((c) => c.campos.map((campo) => [campo, c.nombre])));

  it('cada campo cuyo descriptor cita un catálogo tiene el suyo o una excepción justificada', () => {
    const conCatalogo = estructura
      .filter((n) => !n.group && /cat[aá]logo/i.test(`${n.format} ${n.obs} ${n.desc}`))
      .map((n) => corta(n.path));
    expect(conCatalogo.filter((p) => !campos.has(p) && !(p in CAMPOS_SIN_CATALOGO))).toEqual([]);
  });

  it('cada campo listado existe en el cuaderno oficial', () => {
    const rutas = new Set(estructura.map((n) => corta(n.path)));
    expect([...campos.keys(), ...Object.keys(CAMPOS_SIN_CATALOGO)].filter((p) => !rutas.has(p))).toEqual([]);
  });

  it('los nombres son únicos y en minúsculas con guiones bajos', () => {
    const nombres = CATALOGOS_CUE.map((c) => c.nombre);
    expect(new Set(nombres).size).toBe(nombres.length);
    expect(nombres.filter((n) => !/^[a-z0-9_]+$/.test(n))).toEqual([]);
  });

  it('cada Excel de SgaCex va a un catálogo conocido', () => {
    const nombres = new Set([...CATALOGOS_CUE.map((c) => c.nombre), 'problematica']);
    expect(Object.values(ARCHIVOS_SGACEX).filter((n) => !nombres.has(n))).toEqual([]);
  });
});

describe('unirRepetidos', () => {
  const fila = (codigo: number, descripcion: string, extra: Record<string, string> = {}, vigente = true) => ({
    codigo,
    descripcion,
    vigente,
    extra,
  });

  it('un producto con varios nombres comerciales queda en una fila con los demás nombres aparte', () => {
    const r = unirRepetidos([
      fila(100354, 'ELUVIA', { 'Número registro': 'ES-01535' }),
      fila(100354, 'SAP50MEBF', { 'Número registro': 'ES-01535' }),
      fila(7, 'OTRO'),
    ]);
    expect(r).toEqual([
      fila(100354, 'ELUVIA', { 'Número registro': 'ES-01535', 'Otros nombres': 'SAP50MEBF' }),
      fila(7, 'OTRO'),
    ]);
  });

  it('prefiere un nombre de verdad a uno que solo son cifras', () => {
    const [r] = unirRepetidos([fila(100328, '102000031456'), fila(100328, 'SANIUM')]);
    expect(r!.descripcion).toBe('SANIUM');
    expect(r!.extra['Otros nombres']).toBe('102000031456');
  });

  it('el mismo cultivo en secano y regadío junta los dos valores del extra', () => {
    const [r] = unirRepetidos([
      fila(1, 'TRIGO BLANDO', { 'Sistema de Explotación': 'Secano' }),
      fila(1, 'TRIGO BLANDO', { 'Sistema de Explotación': 'Regadío' }),
    ]);
    expect(r).toEqual(fila(1, 'TRIGO BLANDO', { 'Sistema de Explotación': 'Secano, Regadío' }));
  });

  it('vigente si lo está alguna de las filas', () => {
    expect(unirRepetidos([fila(2, 'A', {}, false), fila(2, 'B', {}, true)])[0]!.vigente).toBe(true);
    expect(unirRepetidos([fila(3, 'A', {}, false), fila(3, 'B', {}, false)])[0]!.vigente).toBe(false);
  });
});

describe('catálogos del portal SIEX del FEGA (CSV)', () => {
  // Forma real de descarga-csv/PLAGAS/csv: ";" entre campos, comillas, Latin-1.
  const csv = Buffer.from(
    [
      '"Código SIEX";"Código";"Categoría";"Nombre científico";"EPPO cd";"Observaciones";Fecha de alta;Fecha de modificación;Fecha de baja',
      '"315";"6.2.4.23.1";"Prays, polilla de los cítricos, Prays citri";"Prays citri";"PRAYCI";;30/06/2023;03/07/2024;',
      '"1";"6";"Artrópodos";"Arthropoda";"1ARTHP";"Incluye ácaros; insectos ""y"" otros,',
      'en dos líneas";30/06/2023;03/07/2024;',
      '"9";"6.9";"Dada de baja";"X";"XX";;30/06/2023;;01/01/2025',
    ].join('\r\n'),
    'latin1',
  );

  it('lee el CSV con comillas, punto y coma y saltos de línea dentro de un campo', () => {
    const t = leerCsvFega(csv);
    expect(t).toHaveLength(4);
    expect(t[1]![2]).toBe('Prays, polilla de los cítricos, Prays citri');
    expect(t[2]![5]).toBe('Incluye ácaros; insectos "y" otros,\nen dos líneas');
  });

  it('usa el Código SIEX (el que acepta la Junta) y guarda el jerárquico, el científico y el EPPO', () => {
    const filas = tablaFegaACatalogo(leerCsvFega(csv));
    expect(filas[0]).toEqual({
      codigo: 315,
      descripcion: 'Prays, polilla de los cítricos, Prays citri',
      vigente: true,
      extra: { Código: '6.2.4.23.1', 'Nombre científico': 'Prays citri', EPPO: 'PRAYCI' },
    });
    expect(filas.find((f) => f.codigo === 9)!.vigente).toBe(false);
  });
});
