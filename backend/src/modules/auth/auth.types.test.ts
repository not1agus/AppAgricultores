import { borrarCuentaSchema, fotosABorrar } from './auth.types';

const SUPA = 'https://abc.supabase.co';
const UID = '11111111-2222-3333-4444-555555555555';
const foto = (bucket: string, fichero: string) => `${SUPA}/storage/v1/object/public/${bucket}/${UID}/${fichero}`;

describe('borrarCuentaSchema', () => {
  it('acepta la palabra BORRAR', () => {
    expect(borrarCuentaSchema.safeParse({ confirmacion: 'BORRAR' }).success).toBe(true);
  });

  it('rechaza cualquier otra cosa', () => {
    expect(borrarCuentaSchema.safeParse({ confirmacion: 'borrar' }).success).toBe(false);
    expect(borrarCuentaSchema.safeParse({}).success).toBe(false);
  });
});

describe('fotosABorrar', () => {
  it('saca la ruta de cada foto de nuestro Storage, por bucket y sin repetir', () => {
    const r = fotosABorrar(
      { actividades: [foto('actividades', 'a.jpg'), foto('actividades', 'a.jpg')], tickets: [foto('tickets', 't.jpg')] },
      SUPA,
    );
    expect(r).toEqual({ actividades: [`${UID}/a.jpg`], tickets: [`${UID}/t.jpg`] });
  });

  it('ignora direcciones ajenas, de otro bucket o mal formadas', () => {
    const r = fotosABorrar(
      { actividades: ['https://otro.com/x.jpg', foto('tickets', 'x.jpg'), 7], tickets: ['no es url'] },
      SUPA,
    );
    expect(r).toEqual({ actividades: [], tickets: [] });
  });

  it('una respuesta vacía o rara no da fotos', () => {
    expect(fotosABorrar(null, SUPA)).toEqual({ actividades: [], tickets: [] });
    expect(fotosABorrar({ actividades: 'x' }, SUPA)).toEqual({ actividades: [], tickets: [] });
  });
});
