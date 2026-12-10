import estructura from './schema/estructura-cuaderno-3.11.4.json';
import { MAPA_CUE, SECCIONES_PENDIENTES, rutasSinMapear } from './cue.mapa';

const nodos = estructura as unknown as { path: string; group: boolean }[];

describe('cobertura del cuaderno', () => {
  it('cada campo oficial tiene origen en la app o un motivo de "no aplica", salvo las secciones pendientes', () => {
    expect(rutasSinMapear(MAPA_CUE, SECCIONES_PENDIENTES)).toEqual([]);
  });

  it('si se quita una entrada de la cabecera, la prueba la detecta', () => {
    const { ['CUADERNO.IdTitular']: _quitada, ...sinTitular } = MAPA_CUE;
    expect(rutasSinMapear(sinTitular, SECCIONES_PENDIENTES)).toEqual(['CUADERNO.IdTitular']);
  });

  it('cada entrada del mapa es un campo real del cuaderno', () => {
    const rutas = new Set(nodos.filter((n) => !n.group).map((n) => n.path));
    expect(Object.keys(MAPA_CUE).filter((r) => !rutas.has(r))).toEqual([]);
  });
});
