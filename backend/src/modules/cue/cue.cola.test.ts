import {
  type ParteParaEnviar,
  conBorrar,
  estadoTrasResultado,
  explicarError,
  planEnvio,
  puedeComprobar,
  repartirEnLotes,
  resultadosDeEnvio,
} from './cue.cola';

describe('planEnvio', () => {
  const parte = (p: Partial<ParteParaEnviar>): ParteParaEnviar => ({
    id: 'p',
    seccion: 'TratamFito',
    idAjena: 1,
    estado: 'lista',
    borrar: false,
    ultimoEnviado: null,
    elemento: '{"IdAjenaTratamFito":1}',
    ...p,
  });

  it('manda las listas y las rechazadas, no las enviadas, aceptadas ni incompletas', () => {
    const plan = planEnvio([
      parte({ id: 'a', estado: 'lista' }),
      parte({ id: 'b', estado: 'rechazada' }),
      parte({ id: 'c', estado: 'enviada' }),
      parte({ id: 'd', estado: 'aceptada' }),
      parte({ id: 'e', estado: 'incompleta' }),
    ]);
    expect(plan.map((p) => p.id)).toEqual(['a', 'b']);
  });

  it('una parte borrada que nunca se envió no manda nada a la Junta (Review Focus 5)', () => {
    expect(planEnvio([parte({ id: 'x', borrar: true, estado: 'borrada', ultimoEnviado: null, elemento: null })])).toEqual([]);
    expect(planEnvio([parte({ id: 'x', borrar: true, estado: 'lista', ultimoEnviado: null, elemento: null })])).toEqual([]);
  });

  it('una parte borrada que ya se envió manda lo último enviado con Borrar: true (Review Focus 5)', () => {
    const plan = planEnvio([
      parte({ id: 't', borrar: true, estado: 'lista', ultimoEnviado: '{"IdAjenaTratamFito":7,"DGCs":[{"CodigoDGC":9007199254740993}]}', elemento: null }),
    ]);
    expect(plan).toEqual([
      expect.objectContaining({ id: 't', texto: '{"IdAjenaTratamFito":7,"DGCs":[{"CodigoDGC":9007199254740993}],"Borrar":true}' }),
    ]);
  });

  it('una parte sin elemento que no es para borrar no se manda', () => {
    expect(planEnvio([parte({ elemento: null })])).toEqual([]);
  });
});

describe('conBorrar', () => {
  it('añade Borrar sin pasar el JSON por parse (los códigos de 16 cifras se quedan igual)', () => {
    expect(conBorrar('{"CodigoDGC":9007199254740993}')).toBe('{"CodigoDGC":9007199254740993,"Borrar":true}');
  });
  it('si ya lleva Borrar: false, lo cambia a true', () => {
    expect(conBorrar('{"Borrar":false,"A":1}')).toBe('{"Borrar":true,"A":1}');
  });
});

describe('estadoTrasResultado', () => {
  it('aceptada normal → aceptada; aceptada de una parte para borrar → borrada (Review Focus 5)', () => {
    expect(estadoTrasResultado(false, 'aceptada')).toBe('aceptada');
    expect(estadoTrasResultado(true, 'aceptada')).toBe('borrada');
  });
  it('rechazada → rechazada', () => {
    expect(estadoTrasResultado(true, 'rechazada')).toBe('rechazada');
  });
});

describe('repartirEnLotes', () => {
  it('reparte 3000 elementos en lotes que no pasan del máximo', () => {
    const elementos = Array.from({ length: 3000 }, (_, i) => ({ id: i, tamano: 1000 }));
    const lotes = repartirEnLotes(elementos, (e) => e.tamano, 200, 1_000_000);
    expect(lotes.flat()).toHaveLength(3000);
    expect(lotes.length).toBeGreaterThan(1);
    for (const lote of lotes) {
      const total = 200 + lote.reduce((s, e) => s + e.tamano + 1, 0);
      expect(total).toBeLessThanOrEqual(1_000_000);
    }
  });

  it('mantiene el orden y no deja lotes vacíos', () => {
    const lotes = repartirEnLotes([5, 5, 5], (n) => n, 0, 12);
    expect(lotes).toEqual([[5, 5], [5]]);
  });

  it('sin elementos no hay lotes', () => {
    expect(repartirEnLotes([], () => 1, 0, 10)).toEqual([]);
  });

  it('un elemento que no cabe solo da error', () => {
    expect(() => repartirEnLotes([50], (n) => n, 0, 10)).toThrow(/demasiado grande/);
  });
});

const respuestaFallo = {
  estado: 'procesado' as const,
  codigoResultado: 'FALLO',
  detalle: [
    {
      codigo: 11,
      descripcion:
        'No se importa la actividad Tratamientos Fitosanitarios, del código Rea: ES999999999999 con IdAjenaTratamFito : 900000001 porque IdentificadorAplicador->NumROPO: 0114253138SU/2 genera el error preservicio.mapa.gob.es: Name or service not known',
    },
  ],
  cuadernos: [
    {
      CodigoRea: 'ES999999999999',
      ActividadesExplotacion: {
        TratamFito: [
          { esValida: false, IdCuaderno: 3644, IdAjenaTratamFito: 900000001 },
          { esValida: true, IdCuaderno: 3644, IdAjenaTratamFito: 900000002 },
        ],
      },
    },
  ],
};

describe('resultadosDeEnvio', () => {
  const enviados = [
    { seccion: 'TratamFito' as const, idAjena: 900000001 },
    { seccion: 'TratamFito' as const, idAjena: 900000002 },
  ];

  it('con FALLO, la parte afectada queda rechazada con el motivo de la Junta', () => {
    const r = resultadosDeEnvio(respuestaFallo, enviados);
    expect(r.get(900000001)).toEqual({
      estado: 'rechazada',
      idCuaderno: 3644,
      errores: [{ codigo: 11, texto: expect.stringContaining('NumROPO: 0114253138SU/2') }],
    });
  });

  it('la que la Junta da por válida queda aceptada con su IdCuaderno', () => {
    const r = resultadosDeEnvio(respuestaFallo, enviados);
    expect(r.get(900000002)).toEqual({ estado: 'aceptada', idCuaderno: 3644, errores: [] });
  });

  it('si el elemento devuelto no trae IdAjena, se empareja por su posición en la sección', () => {
    const sinIds = {
      ...respuestaFallo,
      detalle: [],
      codigoResultado: 'OK',
      cuadernos: [{ ActividadesExplotacion: { TratamFito: [{ esValida: true, IdCuaderno: 7 }, { esValida: true, IdCuaderno: 7 }] } }],
    };
    const r = resultadosDeEnvio(sinIds, enviados);
    expect(r.get(900000001)?.estado).toBe('aceptada');
    expect(r.get(900000002)?.idCuaderno).toBe(7);
  });

  it('con FALLO y sin cuadernos, todas quedan rechazadas con el mensaje general', () => {
    const r = resultadosDeEnvio(
      { estado: 'procesado', codigoResultado: 'FALLO', detalle: [{ codigo: 15, descripcion: 'Varias empresas habilitadas' }], cuadernos: [] },
      enviados,
    );
    expect(r.get(900000001)).toMatchObject({ estado: 'rechazada', errores: [{ codigo: 15, texto: 'Varias empresas habilitadas' }] });
    expect(r.get(900000002)?.estado).toBe('rechazada');
  });

  it('dos errores de la misma anotación se guardan por separado, cada uno con su código', () => {
    const r = resultadosDeEnvio(
      {
        ...respuestaFallo,
        detalle: [
          { codigo: 5, descripcion: 'Unidad: 18 no está en la lista de valores posibles : (4,5,11,25,26,27) del IdAjenaTratamFito : 900000001' },
          respuestaFallo.detalle[0]!,
        ],
      },
      enviados,
    );
    expect(r.get(900000001)?.errores.map((e) => e.codigo)).toEqual([5, 11]);
  });

  it('con OK y sin cuadernos, todas quedan aceptadas', () => {
    const r = resultadosDeEnvio({ estado: 'procesado', codigoResultado: 'OK', detalle: [], cuadernos: [] }, enviados);
    expect(r.get(900000001)?.estado).toBe('aceptada');
  });
});

describe('explicarError', () => {
  it('explica en español el error del ROPO del aplicador y deja el texto de la Junta', () => {
    const texto = explicarError(11, respuestaFallo.detalle[0]!.descripcion);
    expect(texto).toMatch(/^La Junta no ha podido comprobar el ROPO del aplicador/);
    expect(texto).toContain('IdentificadorAplicador->NumROPO: 0114253138SU/2');
  });

  it.each([
    [5, 'Un dato no tiene un valor que la Junta acepte'],
    [6, 'La Junta no encuentra la maquinaria en el ROMA'],
    [7, 'La Junta no encuentra al asesor en el ROPO'],
    [10, 'La Junta no encuentra el recinto'],
    [13, 'El cultivo no coincide'],
    [14, 'La Junta ya ha cerrado esta anotación'],
    [18, 'La Junta ya ha cerrado esta anotación'],
  ])('código %i', (codigo, inicio) => {
    expect(explicarError(codigo, 'x')).toMatch(new RegExp(`^${inicio}`));
  });

  it('si la superficie pasa de la declarada, dice dónde corregirla', () => {
    const texto = explicarError(
      5,
      'La anotación no es válida porque La superficie fertilizada (200) no puede ser mayor que la superficie declarada (17.66).',
    );
    expect(texto).toMatch(/^La superficie tratada pasa de la que la Junta tiene declarada para el recinto/);
    expect(texto).toContain('«La superficie fertilizada (200) no puede ser mayor que la superficie declarada (17.66).»');
    expect(texto).toMatch(/Editar.*«Superficie tratada en el recinto»/);
  });

  it('si la explotación no ha autorizado a Campolivo (código 4), dice qué hacer', () => {
    const texto = explicarError(4, 'x');
    expect(texto).toMatch(/^Tu explotación todavía no ha autorizado a Campolivo en la Junta/);
    expect(texto).toMatch(/autorización/);
    expect(texto).toMatch(/Conectar|identif/i);
  });

  it('si la superficie pasa de la de SIGPAC (código 10), también dice dónde corregirla', () => {
    expect(explicarError(10, 'x')).toMatch(/Editar.*«Superficie tratada en el recinto»/);
  });

  it('los demás errores no llevan esa indicación', () => {
    expect(explicarError(6, 'x')).not.toContain('Superficie tratada');
  });

  it('un código desconocido da un mensaje general con el texto literal', () => {
    expect(explicarError(99, 'algo raro')).toBe('La Junta ha rechazado la anotación. Texto de la Junta: «algo raro»');
  });
});

describe('puedeComprobar', () => {
  const ahora = new Date('2026-12-10T10:00:00Z');
  it('nunca comprobado → sí', () => expect(puedeComprobar(null, ahora)).toBe(true));
  it('hace 30 s → no', () => expect(puedeComprobar('2026-12-10T09:59:30Z', ahora)).toBe(false));
  it('hace 61 s → sí', () => expect(puedeComprobar('2026-12-10T09:58:59Z', ahora)).toBe(true));
});
