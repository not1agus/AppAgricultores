import {
  asignarPartes,
  construirCuaderno,
  partirPorCultivo,
  serializarConElementos,
  serializarCuaderno,
  serializarElemento,
  type ActividadCue,
  type ExplotacionCue,
  type ParteGuardada,
  type RepoPartes,
} from './cue.builder';

// Datos inventados: el repo es público.
const dgc = (id: string, codigo: string, cultivo: number | null, variedad: number | null) => ({
  dgcId: id,
  codigoDgc: codigo,
  codigoDgcAjena: null,
  codigoCultivo: null,
  cultivo,
  variedad,
  superficieHa: 1,
  datos: {},
});

const actividad = (dgcs: ActividadCue['dgcs']): ActividadCue => ({
  id: 'act-1',
  seccion: 'TratamFito',
  fechaInicio: '2026-04-28',
  fechaFin: '2026-04-28',
  dgcs,
  datos: {},
});

const PICUAL = [72, 3] as const;
const HOJIBLANCA = [72, 4] as const;

/** Repositorio en memoria con la misma semántica que la tabla cue_partes. */
function repoEnMemoria(): RepoPartes & { filas: ParteGuardada[] } {
  let siguiente = 1;
  const filas: ParteGuardada[] = [];
  return {
    filas,
    async listar(actividadId) {
      return filas.filter((f) => f.actividadId === actividadId).map((f) => ({ ...f }));
    },
    async crear(actividadId, seccion, claveCultivo) {
      const f: ParteGuardada = { id: `p${siguiente}`, actividadId, seccion, claveCultivo, idAjena: siguiente++, borrar: false };
      filas.push(f);
      return { ...f };
    },
    async marcarBorrar(id, borrar) {
      const f = filas.find((x) => x.id === id)!;
      f.borrar = borrar;
    },
  };
}

describe('partirPorCultivo', () => {
  it('3 DGC (2 picual y 1 hojiblanca) son 2 partes', () => {
    const partes = partirPorCultivo(
      actividad([dgc('d1', '1', ...PICUAL), dgc('d2', '2', ...PICUAL), dgc('d3', '3', ...HOJIBLANCA)]),
    );
    expect(partes.map((p) => [p.claveCultivo, p.dgcs.map((d) => d.dgcId)])).toEqual([
      ['72:3', ['d1', 'd2']],
      ['72:4', ['d3']],
    ]);
  });

  it('una sección sin DGC es una sola parte con clave vacía', () => {
    expect(partirPorCultivo({ ...actividad([]), seccion: 'TratamientosEdifInstalaciones' }).map((p) => p.claveCultivo)).toEqual(['']);
  });
});

describe('asignarPartes', () => {
  it('al quitar la hojiblanca, la picual conserva su IdAjena y la hojiblanca queda para borrar; al volver, reutiliza el suyo', async () => {
    const repo = repoEnMemoria();
    const tres = actividad([dgc('d1', '1', ...PICUAL), dgc('d2', '2', ...PICUAL), dgc('d3', '3', ...HOJIBLANCA)]);
    const primera = await asignarPartes(repo, 'act-1', partirPorCultivo(tres));
    const idPicual = primera.find((p) => p.claveCultivo === '72:3')!.idAjena;
    const idHoji = primera.find((p) => p.claveCultivo === '72:4')!.idAjena;

    const sinHoji = await asignarPartes(repo, 'act-1', partirPorCultivo(actividad([dgc('d1', '1', ...PICUAL)])));
    expect(sinHoji.find((p) => p.claveCultivo === '72:3')).toMatchObject({ idAjena: idPicual, borrar: false });
    expect(sinHoji.find((p) => p.claveCultivo === '72:4')).toMatchObject({ idAjena: idHoji, borrar: true });

    const otraVez = await asignarPartes(repo, 'act-1', partirPorCultivo(tres));
    expect(otraVez.find((p) => p.claveCultivo === '72:4')).toMatchObject({ idAjena: idHoji, borrar: false });
  });

  it('llamarla dos veces con lo mismo no crea filas nuevas (sincronizar dos veces)', async () => {
    const repo = repoEnMemoria();
    const partes = partirPorCultivo(actividad([dgc('d1', '1', ...PICUAL)]));
    await asignarPartes(repo, 'act-1', partes);
    await asignarPartes(repo, 'act-1', partes);
    expect(repo.filas).toHaveLength(1);
  });
});

describe('construirCuaderno', () => {
  const explotacion: ExplotacionCue = {
    caExplotacion: '01',
    idTitular: '12345678Z',
    codigoRea: 'ES999999999999',
    unidadGestora: 'B99999999',
    codigoSiex: null,
    idCuaderno: null,
  };

  it('escribe el CodigoDGC de 16 cifras sin perder precisión', () => {
    const [parte] = partirPorCultivo(actividad([dgc('d1', '9007199254740993', ...PICUAL)]));
    const cuaderno = construirCuaderno(explotacion, [{ ...parte!, idAjena: 7, borrar: false, actividad: actividad([]) }]);
    const texto = serializarCuaderno(cuaderno);
    expect(texto).toContain('"CodigoDGC":9007199254740993');
    expect(texto).toContain('"IdAjenaTratamFito":7');
    expect(texto).toContain('"FechaInicio":"28/04/2026"');
  });

  it('un código negativo sale como número negativo', () => {
    const [parte] = partirPorCultivo(actividad([dgc('d1', '-19125', ...PICUAL)]));
    const texto = serializarCuaderno(construirCuaderno(explotacion, [{ ...parte!, idAjena: 1, borrar: false, actividad: actividad([]) }]));
    expect(texto).toContain('"CodigoDGC":-19125');
  });

  it('una parte para borrar lleva Borrar: true', () => {
    const [parte] = partirPorCultivo(actividad([dgc('d1', '1', ...PICUAL)]));
    const texto = serializarCuaderno(construirCuaderno(explotacion, [{ ...parte!, idAjena: 1, borrar: true, actividad: actividad([]) }]));
    expect(texto).toContain('"Borrar":true');
  });

  it('serializarElemento escribe los códigos como números', () => {
    const [parte] = partirPorCultivo(actividad([dgc('d1', '9007199254740993', ...PICUAL)]));
    const c = construirCuaderno(explotacion, [{ ...parte!, idAjena: 7, borrar: false, actividad: actividad([]) }]);
    const elemento = (c.CUADERNO[0]!.ActividadesExplotacion as Record<string, unknown[]>).TratamFito![0];
    const texto = serializarElemento(elemento);
    expect(texto).toContain('"CodigoDGC":9007199254740993');
    expect(texto.startsWith('{"IdAjenaTratamFito":7')).toBe(true);
  });

  it('serializarConElementos pone la cabecera y cada elemento ya serializado en su sección', () => {
    const texto = serializarConElementos(explotacion, [
      { seccion: 'TratamFito', texto: '{"IdAjenaTratamFito":1,"DGCs":[{"CodigoDGC":9007199254740993}],"Borrar":true}' },
      { seccion: 'TratamFito', texto: '{"IdAjenaTratamFito":2}' },
    ]);
    expect(texto).toContain('"CodigoRea":"ES999999999999"');
    expect(texto).toContain(
      '"ActividadesExplotacion":{"TratamFito":[{"IdAjenaTratamFito":1,"DGCs":[{"CodigoDGC":9007199254740993}],"Borrar":true},{"IdAjenaTratamFito":2}]}',
    );
  });

  it('pone la cabecera de la explotación', () => {
    const c = construirCuaderno(explotacion, []);
    expect(c.CUADERNO[0]).toMatchObject({ CAExplotacion: '01', IdTitular: '12345678Z', CodigoRea: 'ES999999999999', UnidadGestora: 'B99999999' });
  });
});

describe('MedidaPreventivaCultural', () => {
  it('las medidas de la campaña van en DatosExplotacion', () => {
    const c = construirCuaderno(
      { caExplotacion: '01', idTitular: '12345678Z', codigoRea: 'ES999999999999', unidadGestora: 'B99999999', codigoSiex: null, idCuaderno: null, medidasPreventivas: [1, 5] },
      [],
    );
    expect(c.CUADERNO[0]!.DatosExplotacion).toEqual({
      MedidaPreventivaCultural: [{ IdMedidaPreventCultural: 1 }, { IdMedidaPreventCultural: 5 }],
    });
  });
});
