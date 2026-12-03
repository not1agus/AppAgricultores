import { checkStorageUrls, storageObjectPath } from './storageUrl';

const SB = 'https://abc.supabase.co';
const UID = '11111111-2222-3333-4444-555555555555';
const OTRO = '99999999-8888-7777-6666-555555555555';
const pub = (bucket: string, path: string): string =>
  `${SB}/storage/v1/object/public/${bucket}/${path}`;

describe('storageObjectPath', () => {
  it('saca la ruta de una URL pública del bucket', () => {
    expect(storageObjectPath(pub('tickets', `${UID}/1-a.jpg`), SB, 'tickets')).toBe(`${UID}/1-a.jpg`);
  });

  it('acepta también la URL firmada que devuelve el backend', () => {
    const signed = `${SB}/storage/v1/object/sign/tickets/${UID}/1-a.jpg?token=xyz`;
    expect(storageObjectPath(signed, SB, 'tickets')).toBe(`${UID}/1-a.jpg`);
  });

  it.each([
    ['otro servidor', `http://169.254.169.254/storage/v1/object/public/tickets/${UID}/1.jpg`],
    ['red interna', 'http://localhost:8001/ocr'],
    ['otro bucket', pub('actividades', `${UID}/1.jpg`)],
    ['subir de carpeta', pub('tickets', `${UID}/../x.jpg`)],
    ['fichero oculto', pub('tickets', `${UID}/..`)],
    ['sin carpeta de usuario', pub('tickets', 'x.jpg')],
    ['no es URL', 'hola'],
  ])('rechaza %s', (_caso, url) => {
    expect(storageObjectPath(url, SB, 'tickets')).toBeNull();
  });
});

describe('checkStorageUrls', () => {
  it('acepta fotos nuevas en la carpeta del usuario y las deja en forma pública', () => {
    const signed = `${SB}/storage/v1/object/sign/actividades/${UID}/2.jpg?token=t`;
    const r = checkStorageUrls([pub('actividades', `${UID}/1.jpg`), signed], {
      supabaseUrl: SB,
      bucket: 'actividades',
      userId: UID,
    });
    expect(r).toEqual({
      ok: true,
      urls: [pub('actividades', `${UID}/1.jpg`), pub('actividades', `${UID}/2.jpg`)],
    });
  });

  it('rechaza una foto nueva de la carpeta de otro usuario', () => {
    const url = pub('actividades', `${OTRO}/1.jpg`);
    const r = checkStorageUrls([url], { supabaseUrl: SB, bucket: 'actividades', userId: UID });
    expect(r).toEqual({ ok: false, url });
  });

  it('mantiene las fotos de otro miembro que ya estaban guardadas', () => {
    const suya = pub('actividades', `${OTRO}/1.jpg`);
    const r = checkStorageUrls([suya], {
      supabaseUrl: SB,
      bucket: 'actividades',
      userId: UID,
      previous: [suya],
    });
    expect(r).toEqual({ ok: true, urls: [suya] });
  });

  it('rechaza direcciones de fuera del almacenamiento propio', () => {
    const r = checkStorageUrls(['http://localhost:8001/ocr'], {
      supabaseUrl: SB,
      bucket: 'tickets',
      userId: UID,
    });
    expect(r).toEqual({ ok: false, url: 'http://localhost:8001/ocr' });
  });
});
