import fs from 'node:fs';
import path from 'node:path';
import {
  CONTEXTO_VACIO,
  PENDIENTES_POR_FASE,
  REGLAS,
  alMenosUno,
  aplicarReglas,
  exclusion,
  mismoCultivo,
  obligatorioSi,
  type ContextoRegla,
} from './cue.rules';
import { validarCuaderno } from './cue.validator';
import { cuadernoTratamFitoValido } from './__fixtures__/cuaderno';

/** Ids de la tabla "Reglas" (no las descartadas) de docs/cue/reglas-3.11.4.md. */
function idsDeReglas(): string[] {
  const md = fs.readFileSync(path.join(__dirname, '../../../../docs/cue/reglas-3.11.4.md'), 'utf8');
  const tabla = md.split('## Descartadas')[0]!;
  return [...tabla.matchAll(/^\|\s*(R-[\w]+-\d+)\s*\|/gm)].map((m) => m[1]!);
}

const ctx = (cultivos: Record<string, [number, number]>): ContextoRegla => ({
  ...CONTEXTO_VACIO,
  cultivoDe: (c) => cultivos[c]?.[0] ?? null,
  claveCultivoDe: (c) => (cultivos[c] ? cultivos[c]!.join(':') : null),
});

describe('cobertura de reglas', () => {
  it('cada regla de reglas-3.11.4.md está en REGLAS o pendiente de su fase, y viceversa', () => {
    const md = new Set(idsDeReglas());
    const enCodigo = new Set([...REGLAS.map((r) => r.id), ...Object.values(PENDIENTES_POR_FASE).flat()]);
    expect([...md].filter((id) => !enCodigo.has(id))).toEqual([]);
    expect([...enCodigo].filter((id) => !md.has(id))).toEqual([]);
  });

  it('ninguna regla está a la vez implementada y pendiente', () => {
    const pendientes = new Set(Object.values(PENDIENTES_POR_FASE).flat());
    expect(REGLAS.filter((r) => pendientes.has(r.id)).map((r) => r.id)).toEqual([]);
  });
});

describe('ayudantes', () => {
  it('exclusion con los dos campos da 1 aviso; con uno, ninguno', () => {
    const comprobar = exclusion('ProductosFito.Dosis', 'ProductosFito.Cantidad');
    expect(comprobar({ ProductosFito: [{ Dosis: 1, Cantidad: 2 }] }, CONTEXTO_VACIO)).toHaveLength(1);
    expect(comprobar({ ProductosFito: [{ Dosis: 1 }] }, CONTEXTO_VACIO)).toHaveLength(0);
  });

  it('exclusion señala el elemento exacto de la lista', () => {
    const comprobar = exclusion('ProductosFito.Dosis', 'ProductosFito.Cantidad');
    const [aviso] = comprobar({ ProductosFito: [{ Dosis: 1 }, { Dosis: 1, Cantidad: 2 }] }, CONTEXTO_VACIO);
    expect(aviso?.ruta).toBe('ProductosFito[1].Dosis');
  });

  it('alMenosUno sin ninguno da 1 aviso', () => {
    const comprobar = alMenosUno(['OtrasActuacionesFito', 'ProductosFito']);
    expect(comprobar({ OtrasActuacionesFito: [], ProductosFito: [] }, CONTEXTO_VACIO)).toHaveLength(1);
    expect(comprobar({ ProductosFito: [{ TipoProducto: 1 }] }, CONTEXTO_VACIO)).toHaveLength(0);
  });

  it('obligatorioSi FechaSeca con arroz (80): sin fecha avisa; con olivar no', () => {
    const comprobar = obligatorioSi('FechaSeca', (item, c) =>
      ((item.DGCs as { CodigoDGC: number }[] | undefined) ?? []).some((d) => c.cultivoDe(String(d.CodigoDGC)) === 80),
    );
    const arroz = ctx({ '111': [80, 1] });
    const olivar = ctx({ '111': [72, 3] });
    expect(comprobar({ DGCs: [{ CodigoDGC: 111 }] }, arroz)).toHaveLength(1);
    expect(comprobar({ DGCs: [{ CodigoDGC: 111 }] }, olivar)).toHaveLength(0);
    expect(comprobar({ DGCs: [{ CodigoDGC: 111 }], FechaSeca: '01/09/2025' }, arroz)).toHaveLength(0);
  });

  it('mismoCultivo avisa si las DGC son de variedades distintas', () => {
    const c = ctx({ '1': [72, 3], '2': [72, 4] });
    expect(mismoCultivo('DGCs')({ DGCs: [{ CodigoDGC: 1 }, { CodigoDGC: 2 }] }, c)).toHaveLength(1);
    expect(mismoCultivo('DGCs')({ DGCs: [{ CodigoDGC: 1 }, { CodigoDGC: 1 }] }, c)).toHaveLength(0);
  });
});

describe('reglas de los bloques comunes en el cuaderno', () => {
  it('DGC y DGC ajena a la vez en un tratamiento da el aviso de su regla con la ruta completa', () => {
    const c = cuadernoTratamFitoValido();
    (c.CUADERNO[0]!.ActividadesExplotacion.TratamFito[0]!.DGCs[0] as Record<string, unknown>).CodigoDGCAjena = 5;
    const avisos = aplicarReglas(c, CONTEXTO_VACIO);
    expect(avisos).toContainEqual(
      expect.objectContaining({
        regla: 'R-TratamFito-03',
        ruta: 'CUADERNO[0].ActividadesExplotacion.TratamFito[0].DGCs[0].CodigoDGC',
        nivel: 'obligatorio',
      }),
    );
  });

  it('una autorización excepcional (tipo 4) sin el bloque de materia activa avisa', () => {
    const c = cuadernoTratamFitoValido();
    (c.CUADERNO[0]!.ActividadesExplotacion.TratamFito[0]!.ProductosFito[0] as Record<string, unknown>).TipoProducto = 4;
    expect(aplicarReglas(c, CONTEXTO_VACIO)).toContainEqual(
      expect.objectContaining({
        regla: 'R-TratamFito-11',
        ruta: 'CUADERNO[0].ActividadesExplotacion.TratamFito[0].ProductosFito[0].MateriaActiva',
      }),
    );
  });

  it('con Cantidad, una unidad por hectárea (L/ha) avisa: la Junta solo admite L, kg, uds., difusores, tabletas o trampas', () => {
    const c = cuadernoTratamFitoValido();
    const p = c.CUADERNO[0]!.ActividadesExplotacion.TratamFito[0]!.ProductosFito[0] as Record<string, unknown>;
    p.Cantidad = 0.5;
    p.Unidad = 18;
    expect(aplicarReglas(c, CONTEXTO_VACIO)).toContainEqual(
      expect.objectContaining({
        regla: 'R-TratamFito-90',
        nivel: 'obligatorio',
        ruta: 'CUADERNO[0].ActividadesExplotacion.TratamFito[0].ProductosFito[0].Unidad',
      }),
    );
  });

  it('con Dosis, L/ha no avisa', () => {
    const c = cuadernoTratamFitoValido();
    const p = c.CUADERNO[0]!.ActividadesExplotacion.TratamFito[0]!.ProductosFito[0] as Record<string, unknown>;
    delete p.Cantidad;
    p.Dosis = 0.5;
    p.Unidad = 18;
    expect(aplicarReglas(c, CONTEXTO_VACIO).filter((a) => a.regla === 'R-TratamFito-90')).toEqual([]);
  });

  it('validarCuaderno incluye las reglas', () => {
    const c = cuadernoTratamFitoValido();
    (c.CUADERNO[0]!.ActividadesExplotacion.TratamFito[0]!.ProductosFito[0] as Record<string, unknown>).Dosis = 1;
    expect(validarCuaderno(c).some((a) => a.regla === 'R-TratamFito-12')).toBe(true);
  });

  it('el ejemplo oficial válido no incumple ninguna regla', () => {
    expect(aplicarReglas(cuadernoTratamFitoValido(), CONTEXTO_VACIO)).toEqual([]);
  });
});
