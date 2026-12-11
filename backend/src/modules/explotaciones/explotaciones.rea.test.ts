import { type DgcExistente, claveRecinto, enlazarDgcs, leerRea, parcelasDesdeRecintos, planificarDgcs, superficieDibujoHa, wktAGeoJson } from './explotaciones.rea';

// Respuesta inventada con la forma real de exportarREA en integración (09/12/2026).
// Nada de NIF, nombres ni códigos reales: el repositorio es público.
const dgcReal = (recinto: string, codigo: string, cultivo: number, variedad: number) => ({
  provincia: '14',
  municipio: '900',
  agregado: '000',
  zona: '00',
  poligono: '038',
  parcela: '00046',
  recinto,
  codigoDGC: codigo,
  datosGeneralesDGC: {
    superficieDGC: 1.2345,
    regimenTenencia: 1,
    WKT: 'POLYGON((-4.71 37.85, -4.70 37.85, -4.70 37.86, -4.71 37.85))',
  },
  cultivos: [
    { identificadorCultivo: codigo, cultivo, variedad, fechaInicio: '09/05/2024', sistemaExplotacion: 'R' },
  ],
});

const RESPUESTA_REAL = {
  resultado: {
    codigoResultado: 'OK',
    explotacionREA: {
      EXPLOTACION: [
        {
          coauExplotacion: '01',
          codigoREA: 'ES999999999999',
          titular: { idTitular: '12345678Z', datosGeneralesTitular: { nombre: 'NO SE GUARDA' } },
          DGC: [dgcReal('00001', '9007199254740993', 101, 2), dgcReal('00001', '-19125', 102, 134)],
        },
      ],
    },
  },
};

// Forma del ejemplo del Anexo VI: otros nombres para lo mismo.
const RESPUESTA_ANEXO = {
  EXPLOTACION: [
    {
      CA_Explotacion: '01',
      Codigo_Rea: 'ES999999999999',
      DGC: [
        {
          Provincia: '14',
          Municipio: '900',
          Agregado: '000',
          Zona: '00',
          Poligono: '038',
          Parcela: '00046',
          Recinto: '00001',
          codigoDGC: '9007199254740993',
          DatosGeneralesDGC: { Superficie_DGC: 1.2345, RegTenencia: 1 },
          Cultivos: [{ cultivo: 101, Variedad: 2, fechaInicioCultivo: '09/05/2024', SistemaExplotacion: 'R' }],
        },
      ],
    },
  ],
};

describe('leerRea', () => {
  it('lee la explotación, sus DGC y cultivos, sin datos personales salvo el NIF del titular', () => {
    const [e] = leerRea(RESPUESTA_REAL);
    expect(e).toMatchObject({ codigoRea: 'ES999999999999', caExplotacion: '01', idTitular: '12345678Z' });
    expect(JSON.stringify(e)).not.toContain('NO SE GUARDA');
    expect(e!.dgcs[0]).toMatchObject({
      provincia: 14,
      municipio: 900,
      agregado: 0,
      zona: 0,
      poligono: 38,
      parcela: 46,
      recinto: 1,
      codigoDgc: '9007199254740993',
      superficieHa: 1.23,
      cultivos: [
        { codigoCultivo: '9007199254740993', cultivo: 101, variedad: 2, sistemaExplotacion: 'R', fechaInicio: '2024-05-09', fechaFin: null },
      ],
    });
  });

  it('acepta los nombres del ejemplo del Anexo VI y da lo mismo', () => {
    const [real] = leerRea(RESPUESTA_REAL);
    const [anexo] = leerRea(RESPUESTA_ANEXO);
    expect(anexo!.codigoRea).toBe(real!.codigoRea);
    expect(anexo!.caExplotacion).toBe('01');
    const { geometria: _g, ...dgcReal0 } = real!.dgcs[0]!;
    const { geometria: _a, ...dgcAnexo0 } = anexo!.dgcs[0]!;
    expect({ ...dgcAnexo0, cultivos: dgcAnexo0.cultivos.map((c) => ({ ...c, codigoCultivo: null })) }).toEqual({
      ...dgcReal0,
      cultivos: dgcReal0.cultivos.map((c) => ({ ...c, codigoCultivo: null })),
    });
  });

  it('un código DGC negativo o numérico queda como texto idéntico', () => {
    const [e] = leerRea(RESPUESTA_REAL);
    expect(e!.dgcs[1]!.codigoDgc).toBe('-19125');
    const conNumero = JSON.parse(JSON.stringify(RESPUESTA_ANEXO));
    conNumero.EXPLOTACION[0].DGC[0].codigoDGC = -19125;
    expect(leerRea(conNumero)[0]!.dgcs[0]!.codigoDgc).toBe('-19125');
  });

  it('dos DGC del mismo recinto llevan orden 1 y 2', () => {
    const [e] = leerRea(RESPUESTA_REAL);
    expect(e!.dgcs.map((d) => d.orden)).toEqual([1, 2]);
  });

  it('un cultivo con fecha de baja la conserva como fecha de fin', () => {
    const r = JSON.parse(JSON.stringify(RESPUESTA_REAL));
    r.resultado.explotacionREA.EXPLOTACION[0].DGC[0].cultivos[0].fechaBaja = '31/12/2025';
    expect(leerRea(r)[0]!.dgcs[0]!.cultivos[0]!.fechaFin).toBe('2025-12-31');
  });

  it('superficie 0 o ausente queda sin superficie; DGC sin código se descarta', () => {
    const r = JSON.parse(JSON.stringify(RESPUESTA_ANEXO));
    r.EXPLOTACION[0].DGC[0].DatosGeneralesDGC.Superficie_DGC = 0;
    r.EXPLOTACION[0].DGC.push({ ...r.EXPLOTACION[0].DGC[0], codigoDGC: undefined });
    const [e] = leerRea(r);
    expect(e!.dgcs).toHaveLength(1);
    expect(e!.dgcs[0]!.superficieHa).toBeNull();
  });

  it('si la superficie del REA pasa de lo que mide el dibujo, usa la del dibujo con un 1 % de margen', () => {
    const r = JSON.parse(JSON.stringify(RESPUESTA_REAL));
    r.resultado.explotacionREA.EXPLOTACION[0].DGC[0].datosGeneralesDGC.superficieDGC = 200;
    const d = leerRea(r)[0]!.dgcs[0]!;
    const dibujo = superficieDibujoHa(d.geometria)!;
    expect(dibujo).toBeGreaterThan(40);
    expect(dibujo).toBeLessThan(60);
    expect(d.superficieHa).toBe(Math.floor(dibujo * 0.99 * 100) / 100);
  });

  it('si la superficie del REA cabe en el dibujo, se queda tal cual', () => {
    expect(leerRea(RESPUESTA_REAL)[0]!.dgcs[0]!.superficieHa).toBe(1.23);
  });

  it('sin dibujo se queda la superficie del REA', () => {
    const r = JSON.parse(JSON.stringify(RESPUESTA_REAL));
    r.resultado.explotacionREA.EXPLOTACION[0].DGC[0].datosGeneralesDGC.superficieDGC = 200;
    delete r.resultado.explotacionREA.EXPLOTACION[0].DGC[0].datosGeneralesDGC.WKT;
    expect(leerRea(r)[0]!.dgcs[0]!.superficieHa).toBe(200);
  });

  it('algo que no es una respuesta del REA da lista vacía', () => {
    expect(leerRea(null)).toEqual([]);
    expect(leerRea({ resultado: { codigoResultado: 'OK' } })).toEqual([]);
  });
});

describe('superficieDibujoHa', () => {
  it('un cuadrado de 0,001° en el ecuador mide unas 1,24 ha', () => {
    const cuadrado = { type: 'Polygon' as const, coordinates: [[[0, 0], [0.001, 0], [0.001, 0.001], [0, 0.001], [0, 0]]] };
    expect(superficieDibujoHa(cuadrado)).toBeCloseTo(1.239, 2);
  });

  it('da lo mismo en un sentido que en el otro', () => {
    const anillo = [[0, 0], [0.001, 0], [0.001, 0.001], [0, 0.001], [0, 0]];
    const a = superficieDibujoHa({ type: 'Polygon', coordinates: [anillo] });
    const b = superficieDibujoHa({ type: 'Polygon', coordinates: [[...anillo].reverse()] });
    expect(a).toBeCloseTo(b!, 6);
  });

  it('resta los huecos y suma los polígonos de un MultiPolygon', () => {
    const grande = [[0, 0], [0.002, 0], [0.002, 0.002], [0, 0.002], [0, 0]];
    const hueco = [[0.0005, 0.0005], [0.0015, 0.0005], [0.0015, 0.0015], [0.0005, 0.0015], [0.0005, 0.0005]];
    const pequeno = [[0.01, 0.01], [0.011, 0.01], [0.011, 0.011], [0.01, 0.011], [0.01, 0.01]];
    const ha = superficieDibujoHa({ type: 'MultiPolygon', coordinates: [[grande, hueco], [pequeno]] });
    expect(ha).toBeCloseTo(1.239 * 4, 1);
  });

  it('sin dibujo da null', () => {
    expect(superficieDibujoHa(null)).toBeNull();
  });
});

describe('enlazarDgcs', () => {
  const [e] = leerRea(RESPUESTA_REAL);
  const dgcs = e!.dgcs;
  const ref = (recinto?: string) => ({ provincia: '14', municipio: '900', agregado: '0', zona: '0', poligono: '38', parcela: '46', ...(recinto ? { recinto } : {}) });

  it('dos DGC del mismo recinto se enlazan a la misma parcela', () => {
    const r = enlazarDgcs([{ id: 'p1', sigpacRef: ref('1') }], dgcs);
    expect(r.enlazadas.map((x) => [x.parcelaId, x.dgc.codigoDgc])).toEqual([
      ['p1', '9007199254740993'],
      ['p1', '-19125'],
    ]);
    expect(r.sinParcela).toEqual([]);
  });

  it('un recinto del REA sin parcela en la app sale en sinParcela; una parcela sin DGC en parcelasSinDgc', () => {
    const r = enlazarDgcs(
      [
        { id: 'p1', sigpacRef: { ...ref('2') } },
        { id: 'p2', sigpacRef: null },
      ],
      dgcs,
    );
    expect(r.enlazadas).toEqual([]);
    expect(r.sinParcela).toHaveLength(2);
    expect(r.parcelasSinDgc).toEqual(['p1', 'p2']);
  });

  it('una parcela sin recinto (la parcela SIGPAC entera) recoge todos sus recintos', () => {
    const r = enlazarDgcs([{ id: 'p1', sigpacRef: ref() }], dgcs);
    expect(r.enlazadas).toHaveLength(2);
  });

  it('agregado y zona ausentes cuentan como 0', () => {
    const { agregado: _a, zona: _z, ...sinAgregado } = ref('1');
    expect(enlazarDgcs([{ id: 'p1', sigpacRef: sinAgregado }], dgcs).enlazadas).toHaveLength(2);
  });

  it('claveRecinto ignora los ceros a la izquierda', () => {
    expect(claveRecinto({ provincia: '14', municipio: '900', poligono: '038', parcela: '00046', recinto: '00001' })).toBe(
      claveRecinto({ provincia: 14, municipio: 900, agregado: 0, zona: 0, poligono: 38, parcela: 46, recinto: 1 }),
    );
  });
});

describe('wktAGeoJson', () => {
  it('convierte POLYGON a GeoJSON (longitud, latitud)', () => {
    expect(wktAGeoJson('POLYGON((-4.71 37.85, -4.70 37.85, -4.70 37.86, -4.71 37.85))')).toEqual({
      type: 'Polygon',
      coordinates: [[[-4.71, 37.85], [-4.7, 37.85], [-4.7, 37.86], [-4.71, 37.85]]],
    });
  });

  it('convierte MULTIPOLYGON con huecos', () => {
    const g = wktAGeoJson('MULTIPOLYGON(((0 0, 4 0, 4 4, 0 0),(1 1, 2 1, 2 2, 1 1)),((5 5, 6 5, 6 6, 5 5)))');
    expect(g?.type).toBe('MultiPolygon');
    expect(g?.coordinates).toHaveLength(2);
    expect((g?.coordinates as number[][][][])[0]).toHaveLength(2);
  });

  it('un WKT roto o vacío da null', () => {
    expect(wktAGeoJson('')).toBeNull();
    expect(wktAGeoJson('POINT(1 2)')).toBeNull();
    expect(wktAGeoJson('POLYGON((1 x))')).toBeNull();
  });
});

describe('planificarDgcs', () => {
  const [e] = leerRea(RESPUESTA_REAL);
  const [dgcA, dgcB] = e!.dgcs;
  const existente = (o: Partial<DgcExistente>): DgcExistente => ({
    id: 'd1',
    parcela_id: 'p1',
    orden: 1,
    codigo_dgc: '9007199254740993',
    codigo_cultivo: null,
    origen: 'manual',
    fecha_fin: null,
    ...o,
  });

  it('una DGC nueva se inserta con origen rea y orden tras las que ya tiene la parcela', () => {
    const plan = planificarDgcs([{ parcelaId: 'p1', dgc: dgcB! }], [existente({ codigo_dgc: '1', orden: 3 })]);
    expect(plan.insertar).toEqual([
      expect.objectContaining({
        parcela_id: 'p1',
        orden: 4,
        codigo_dgc: '-19125',
        codigo_cultivo: '-19125',
        cultivo: 102,
        variedad: 134,
        sistema_explotacion: 'R',
        superficie_ha: 1.23,
        fecha_inicio: '2024-05-09',
        fecha_fin: null,
        origen: 'rea',
      }),
    ]);
    expect(plan.actualizar).toEqual([]);
  });

  it('una DGC copiada a mano con el mismo código se actualiza (conserva su id) y pasa a origen rea', () => {
    const plan = planificarDgcs([{ parcelaId: 'p1', dgc: dgcA! }], [existente({})]);
    expect(plan.insertar).toEqual([]);
    expect(plan.actualizar).toEqual([
      { id: 'd1', cambios: expect.objectContaining({ codigo_cultivo: '9007199254740993', cultivo: 101, variedad: 2, origen: 'rea' }) },
    ]);
  });

  it('sincronizar dos veces no duplica nada', () => {
    const primera = planificarDgcs([{ parcelaId: 'p1', dgc: dgcA! }], []);
    const guardadas = primera.insertar.map((f, i) => ({ ...f, id: `n${i}` }));
    const segunda = planificarDgcs([{ parcelaId: 'p1', dgc: dgcA! }], guardadas);
    expect(segunda.insertar).toEqual([]);
    expect(segunda.actualizar).toHaveLength(1);
  });

  it('una DGC del REA que ya no viene se avisa, sin borrarla ni cambiarla', () => {
    const plan = planificarDgcs([], [existente({ origen: 'rea', codigo_dgc: '555' }), existente({ id: 'd2', codigo_dgc: '777' })]);
    expect(plan.yaNoEstan.map((d) => d.id)).toEqual(['d1']);
    expect(plan.insertar).toEqual([]);
    expect(plan.actualizar).toEqual([]);
  });

  it('una DGC sin cultivos en el REA se guarda igual, sin cultivo', () => {
    const plan = planificarDgcs([{ parcelaId: 'p1', dgc: { ...dgcA!, cultivos: [] } }], []);
    expect(plan.insertar).toEqual([expect.objectContaining({ codigo_dgc: '9007199254740993', cultivo: null, codigo_cultivo: null })]);
  });
});

describe('parcelasDesdeRecintos', () => {
  it('crea una parcela por recinto con su referencia, superficie sumada y dibujo', () => {
    const [e] = leerRea(RESPUESTA_REAL);
    const [p] = parcelasDesdeRecintos(e!.dgcs);
    expect(p).toMatchObject({
      name: 'Pol. 38 · Parc. 46 · Rec. 1',
      sigpac_ref: { provincia: '14', municipio: '900', agregado: '0', zona: '0', poligono: '38', parcela: '46', recinto: '1' },
      area_ha: 2.46,
    });
    expect(p!.geometry?.type).toBe('MultiPolygon');
    expect(parcelasDesdeRecintos(e!.dgcs)).toHaveLength(1);
  });
});
