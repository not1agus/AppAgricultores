import { fotosQuitadas, rutasDeFotos } from './storageFotos';

const SB = 'https://abc.supabase.co';
const foto = (bucket: string, ruta: string) => `${SB}/storage/v1/object/public/${bucket}/${ruta}`;

describe('fotosQuitadas', () => {
  it('devuelve las fotos que había antes y ya no están', () => {
    expect(fotosQuitadas(['a', 'b', 'c'], ['b'])).toEqual(['a', 'c']);
  });
  it('sin cambios no quita nada', () => {
    expect(fotosQuitadas(['a'], ['a'])).toEqual([]);
  });
});

describe('rutasDeFotos', () => {
  it('saca la ruta dentro del bucket, sin repetir, y descarta las de fuera', () => {
    const r = rutasDeFotos(
      [foto('tickets', '11111111-1111-1111-1111-111111111111/x.jpg'), foto('tickets', '11111111-1111-1111-1111-111111111111/x.jpg'), 'https://otro.com/x.jpg', foto('actividades', '11111111-1111-1111-1111-111111111111/y.jpg')],
      'tickets',
      SB,
    );
    expect(r).toEqual(['11111111-1111-1111-1111-111111111111/x.jpg']);
  });
});
