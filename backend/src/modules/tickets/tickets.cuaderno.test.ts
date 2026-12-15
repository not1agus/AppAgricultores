import { avisosDelTicket, camposDelTicket, cosechaNueva, dgcsDelTicket, avisoCosechaDemasiadoGrande, datosVentaActualizados, mismasDgcs, resumenCosecha, ventaDesdeTicket } from './tickets.cuaderno';

const CAMPANA = '11111111-1111-1111-1111-111111111111';
const D1 = '22222222-2222-2222-2222-222222222222';

describe('camposDelTicket', () => {
  it('usa lo corregido por el usuario y, si falta, lo leído', () => {
    const c = camposDelTicket({ parsed: { kgAceituna: 9999, fecha: '2026-12-01' }, corrected: { kgAceituna: 620 } });
    expect(c.kgAceituna).toBe(620);
    expect(c.fecha).toBe('2026-12-01');
  });

  it('un dato borrado a mano (null) no vuelve a salir de la lectura', () => {
    expect(camposDelTicket({ parsed: { numeroTicket: 'X' }, corrected: { numeroTicket: null } }).numeroTicket).toBeNull();
  });

  it('sin nada da un objeto vacío', () => {
    expect(camposDelTicket({ parsed: null, corrected: null })).toEqual({});
  });
});

describe('dgcsDelTicket', () => {
  const parcelas = [
    { id: 'p1', sigpacRef: { poligono: '007', parcela: '00046', recinto: '00001' }, dgcIds: [D1] },
    { id: 'p2', sigpacRef: { poligono: '8', parcela: '1', recinto: '1' }, dgcIds: ['otra'] },
    { id: 'p3', sigpacRef: null, dgcIds: ['x'] },
  ];

  it('encuentra el recinto aunque lleve ceros a la izquierda', () => {
    expect(dgcsDelTicket({ poligono: '7', parcela: '46', recinto: '1' }, parcelas)).toEqual({ parcelaId: 'p1', dgcIds: [D1] });
  });

  it('sin polígono, parcela o recinto, o si no coincide, no inventa nada', () => {
    expect(dgcsDelTicket({ poligono: '7', parcela: '46' }, parcelas)).toBeNull();
    expect(dgcsDelTicket({ poligono: '9', parcela: '46', recinto: '1' }, parcelas)).toBeNull();
    expect(dgcsDelTicket({}, parcelas)).toBeNull();
  });

  it('una parcela sin DGC no cuenta como encontrada', () => {
    expect(dgcsDelTicket({ poligono: '1', parcela: '1', recinto: '1' }, [{ id: 'p', sigpacRef: { poligono: '1', parcela: '1', recinto: '1' }, dgcIds: [] }])).toBeNull();
  });
});

describe('avisosDelTicket', () => {
  const campana = { inicio: '2026-10-01', fin: '2027-03-31' };
  const hoy = '2026-12-15';

  it('con datos normales no avisa', () => {
    expect(avisosDelTicket({ kgAceituna: 620, fecha: '2026-12-10' }, campana, hoy)).toEqual([]);
  });

  it('avisa de kg raros, de fechas futuras y de fechas fuera de la campaña', () => {
    expect(avisosDelTicket({ kgAceituna: 0, fecha: '2026-12-10' }, campana, hoy).join(' ')).toMatch(/kg/);
    expect(avisosDelTicket({ kgAceituna: 60000, fecha: '2026-12-10' }, campana, hoy).join(' ')).toMatch(/kg/);
    expect(avisosDelTicket({ kgAceituna: 620, fecha: '2026-12-16' }, campana, hoy).join(' ')).toMatch(/futur/);
    expect(avisosDelTicket({ kgAceituna: 620, fecha: '2026-09-30' }, campana, hoy).join(' ')).toMatch(/campaña/);
  });
});

describe('ventaDesdeTicket', () => {
  const campos = { fecha: '2026-12-01', kgAceituna: 620, numeroTicket: 'T-101', almazara: 'Almazara Ejemplo' };

  it('arma la venta del día con los datos del ticket', () => {
    expect(ventaDesdeTicket(campos, [D1], CAMPANA)).toEqual({
      type: 'venta',
      performedAt: '2026-12-01',
      campanaId: CAMPANA,
      dgcs: [{ dgcId: D1 }],
      photos: [],
      datosCue: { productoVegetal: 1, tipoVenta: 1, cantidad: 620, unidad: 5, numFactura: 'T-101', comprador: { razonSocial: 'Almazara Ejemplo' } },
    });
  });

  it('sin kg o sin fecha no arma nada a medias', () => {
    expect(ventaDesdeTicket({ ...campos, kgAceituna: null }, [D1], CAMPANA)).toEqual({ falta: 'kg' });
    expect(ventaDesdeTicket({ ...campos, fecha: null }, [D1], CAMPANA)).toEqual({ falta: 'fecha' });
  });

  it('sin almazara ni número de ticket no pone comprador ni factura', () => {
    const v = ventaDesdeTicket({ fecha: '2026-12-01', kgAceituna: 620 }, [D1], CAMPANA);
    expect('falta' in v ? null : v.datosCue).toEqual({ productoVegetal: 1, tipoVenta: 1, cantidad: 620, unidad: 5 });
  });
});

describe('cosechaNueva y resumenCosecha', () => {
  it('una cosecha nueva es de aceitunas, en kg, en las DGC del ticket', () => {
    expect(cosechaNueva([D1], '2026-12-01', CAMPANA)).toEqual({
      type: 'cosecha',
      performedAt: '2026-12-01',
      campanaId: CAMPANA,
      dgcs: [{ dgcId: D1, datos: { productoCosechado: 1 } }],
      photos: [],
      datosCue: { cosechaSiega: 1, unidad: 5 },
    });
  });

  it('del primer al último ticket, sumando los kg', () => {
    expect(
      resumenCosecha([
        { fecha: '2026-12-03', kg: 620 },
        { fecha: '2026-12-01', kg: 580 },
        { fecha: '2026-12-02', kg: 600 },
      ]),
    ).toEqual({ inicio: '2026-12-01', fin: '2026-12-03', kg: 1800 });
    expect(resumenCosecha([])).toBeNull();
  });

  it('mismasDgcs no depende del orden', () => {
    expect(mismasDgcs(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(mismasDgcs(['a'], ['a', 'b'])).toBe(false);
  });
});

describe('datosVentaActualizados', () => {
  it('si el ticket ya no tiene almazara, quita el comprador', () => {
    const r = datosVentaActualizados({ producto: 1, comprador: { razonSocial: 'Almazara X' } }, { producto: 2 });
    expect(r).toEqual({ producto: 2 });
  });

  it('si la almazara cambia, cambia el nombre pero se queda lo que puso el usuario (NIF, provincia…)', () => {
    const r = datosVentaActualizados(
      { comprador: { razonSocial: 'Almazara X', nif: 'B00000000', provincia: 14 } },
      { comprador: { razonSocial: 'Almazara Y' } },
    );
    expect(r).toEqual({ comprador: { razonSocial: 'Almazara Y', nif: 'B00000000', provincia: 14 } });
  });

  it('el resto de campos nuevos pisan a los anteriores y los demás se quedan', () => {
    expect(datosVentaActualizados({ a: 1, b: 2 }, { b: 3 })).toEqual({ a: 1, b: 3 });
  });
});

describe('avisoCosechaDemasiadoGrande', () => {
  it('no dice nada si cabe en el campo de la Junta', () => {
    expect(avisoCosechaDemasiadoGrande(999999.99)).toBeNull();
  });
  it('si no cabe, da los kg y pide revisar los tickets (la lectura se equivoca)', () => {
    const m = avisoCosechaDemasiadoGrande(1250000);
    expect(m).toContain('1.250.000');
    expect(m).toContain('999.999');
    expect(m).toMatch(/revisa los kg/i);
  });
});
