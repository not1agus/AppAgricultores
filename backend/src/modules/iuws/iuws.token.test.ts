import { randomBytes } from 'node:crypto';
import { claveDesdeEnv, cifrarToken, clavesJwt, descifrarToken, formaJwt, leerJwt, leerPermiso, nifDeConexion, nuevaPeticion } from './iuws.token';

// Datos inventados: nunca NIF ni tokens reales (repositorio público).
const jwt = (payload: Record<string, unknown>) =>
  `Bearer eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.firma`;

describe('cifrado del token', () => {
  const clave = randomBytes(32);

  it('se descifra con la misma clave y el texto guardado no contiene el token', () => {
    const token = jwt({ cif: '12345678Z' });
    const guardado = cifrarToken(token, clave);
    expect(guardado).not.toContain(token.slice(10, 30));
    expect(descifrarToken(guardado, clave)).toBe(token);
  });

  it('con otra clave, o si alguien lo modifica, no se descifra', () => {
    const guardado = cifrarToken(jwt({ cif: '12345678Z' }), clave);
    expect(() => descifrarToken(guardado, randomBytes(32))).toThrow();
    const partes = guardado.split(':');
    partes[3] = Buffer.from('otra cosa').toString('base64');
    expect(() => descifrarToken(partes.join(':'), clave)).toThrow();
  });

  it('cada cifrado es distinto (vector aleatorio)', () => {
    const token = jwt({ cif: '12345678Z' });
    expect(cifrarToken(token, clave)).not.toBe(cifrarToken(token, clave));
  });
});

describe('claveDesdeEnv', () => {
  it('acepta 32 bytes en Base64 y rechaza lo demás', () => {
    expect(claveDesdeEnv(randomBytes(32).toString('base64'))?.length).toBe(32);
    expect(claveDesdeEnv(randomBytes(16).toString('base64'))).toBeNull();
    expect(claveDesdeEnv(undefined)).toBeNull();
  });
});

describe('leerJwt', () => {
  it('saca el NIF del productor (cif) y la caducidad (exp)', () => {
    expect(leerJwt(jwt({ sub: 'Campolivo', cif: '12345678z', exp: 1_800_000_000 }))).toEqual({
      nif: '12345678Z',
      caducaAt: new Date(1_800_000_000 * 1000),
    });
  });

  it('sin exp, caduca a las 24 horas de recibirlo', () => {
    const ahora = new Date('2026-12-10T10:00:00Z');
    expect(leerJwt(jwt({ cif: '12345678Z' }), ahora).caducaAt).toEqual(new Date('2026-12-11T10:00:00Z'));
  });

  it('un texto que no es un JWT da error', () => {
    expect(() => leerJwt('no-es-un-token')).toThrow();
  });

  it('acepta el NIF con otro nombre o en mayúsculas (CIF, NIF, nif)', () => {
    expect(leerJwt(jwt({ CIF: '12345678Z' })).nif).toBe('12345678Z');
    expect(leerJwt(jwt({ NIF: '12345678Z' })).nif).toBe('12345678Z');
    expect(leerJwt(jwt({ nif: '12345678Z' })).nif).toBe('12345678Z');
  });

  it('acepta el NIF dentro de un objeto del token', () => {
    expect(leerJwt(jwt({ sub: 'Campolivo', datos: { cif: '12345678Z' } })).nif).toBe('12345678Z');
  });

  it('acepta un campo cuyo nombre contiene nif (p. ej. nifProductor)', () => {
    expect(leerJwt(jwt({ nifProductor: '12345678Z' })).nif).toBe('12345678Z');
  });

  it('no toma un campo que contiene "cif" pero no es un NIF (p. ej. cifrado)', () => {
    expect(leerJwt(jwt({ cifrado: 'AES', cif: '12345678Z' })).nif).toBe('12345678Z');
    expect(() => leerJwt(jwt({ cifrado: 'AES-256-GCM' }))).toThrow(/NIF/);
  });

  it('lee el NIF del campo cifCeti, que es el que manda la Junta en integración', () => {
    expect(leerJwt(jwt({ jti: 'x', sub: 'Campolivo', exp: 1_800_000_000, cifCeti: '12345678Z' })).nif).toBe('12345678Z');
  });

  it('saca el NIF aunque venga con prefijo (IDCES- de la FNMT, ES) o espacios', () => {
    expect(leerJwt(jwt({ cifCeti: 'IDCES-12345678Z' })).nif).toBe('12345678Z');
    expect(leerJwt(jwt({ cifCeti: 'ES12345678Z' })).nif).toBe('12345678Z');
    expect(leerJwt(jwt({ cifCeti: ' 12345678z ' })).nif).toBe('12345678Z');
  });

  it('acepta un NIE', () => {
    expect(leerJwt(jwt({ cifCeti: 'X1234567L' })).nif).toBe('X1234567L');
  });

  it('rechaza un NIF con la letra de control mal', () => {
    expect(() => leerJwt(jwt({ cifCeti: '12345678A' }))).toThrow(/NIF/);
  });

  it('no toma el CIF de una empresa gestora como NIF del productor', () => {
    expect(() => leerJwt(jwt({ cifGestora: '12345678Z' }))).toThrow(/NIF/);
  });

  it('el payload en base64 normal (con relleno) también se lee', () => {
    const payload = Buffer.from(JSON.stringify({ cif: '12345678Z' })).toString('base64');
    expect(leerJwt(`eyJhbGciOiJIUzI1NiJ9.${payload}.firma`).nif).toBe('12345678Z');
  });

  it('sin NIF en el token da error', () => {
    expect(() => leerJwt(jwt({ sub: 'Campolivo' }))).toThrow(/NIF/);
  });
});

describe('clavesJwt', () => {
  it('da solo los nombres de los campos, nunca los valores', () => {
    const claves = clavesJwt(jwt({ sub: 'Campolivo', datos: { x: '12345678Z' }, exp: 1 }));
    expect(claves).toEqual(['sub', 'datos', 'datos.x', 'exp']);
    expect(JSON.stringify(claves)).not.toContain('12345678Z');
  });

  it('con un texto que no es un JWT devuelve una lista vacía', () => {
    expect(clavesJwt('no-es-un-token')).toEqual([]);
  });
});

describe('leerPermiso (permiso con los datos cifrados por la Junta)', () => {
  const cifrado = 'A9AA9AAAAAAAA9AAAA9A9A9AAAA9AAAA9A/AAAAAAAAAA/9AAAAAAAA=';

  it('sin NIF legible no falla: devuelve nif null y la caducidad de exp', () => {
    expect(leerPermiso(jwt({ jti: 'x', sub: cifrado, exp: 1_800_000_000, cifCeti: cifrado }))).toEqual({
      nif: null,
      caducaAt: new Date(1_800_000_000 * 1000),
    });
  });

  it('si el NIF se puede leer, lo devuelve', () => {
    expect(leerPermiso(jwt({ cifCeti: '12345678Z', exp: 1_800_000_000 })).nif).toBe('12345678Z');
  });

  it('sin exp, caduca a las 24 horas', () => {
    const ahora = new Date('2026-12-10T10:00:00Z');
    expect(leerPermiso(jwt({ cifCeti: cifrado }), ahora).caducaAt).toEqual(new Date('2026-12-11T10:00:00Z'));
  });

  it('un texto que no es un JWT da error', () => {
    expect(() => leerPermiso('no-es-un-token')).toThrow();
  });
});

describe('nifDeConexion', () => {
  it('con el NIF cifrado, la conexión es del titular de la explotación desde la que se conectó', () => {
    expect(nifDeConexion(null, '12345678z')).toBe('12345678Z');
  });

  it('si el permiso trae el mismo NIF que el titular, vale', () => {
    expect(nifDeConexion('12345678Z', '12345678Z')).toBe('12345678Z');
  });

  it('si el permiso trae otro NIF, da error (se identificó otra persona)', () => {
    expect(() => nifDeConexion('X1234567L', '12345678Z')).toThrow(/otra persona|otro NIF/);
  });

  it('sin titular (petición sin explotación) da error', () => {
    expect(() => nifDeConexion(null, null)).toThrow();
  });
});

describe('formaJwt', () => {
  it('da la forma de cada texto (cifras→9, letras→A), nunca el valor', () => {
    const forma = formaJwt(jwt({ sub: 'Campolivo', cifCeti: 'IDCES-12345678Z', exp: 1 }));
    expect(forma).toEqual({ sub: 'AAAAAAAAA', cifCeti: 'AAAAA-99999999A' });
    expect(JSON.stringify(forma)).not.toContain('12345678Z');
  });
});

describe('nuevaPeticion', () => {
  it('es numérica de 12 cifras y no se repite', () => {
    const a = nuevaPeticion();
    expect(a).toMatch(/^\d{12}$/);
    expect(new Set(Array.from({ length: 1000 }, nuevaPeticion)).size).toBe(1000);
  });
});

describe('marca del navegador (cookie de la petición)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { cookiePeticion, peticionDeCookie, COOKIE_PETICION } = require('./iuws.token');

  it('se lee de la cabecera Cookie, entre otras cookies', () => {
    expect(peticionDeCookie(`a=1; ${COOKIE_PETICION}=123456789012; b=2`)).toBe('123456789012');
    expect(peticionDeCookie('a=1')).toBeNull();
    expect(peticionDeCookie(undefined)).toBeNull();
    expect(peticionDeCookie(`${COOKIE_PETICION}=12345; x=1`)).toBeNull();
  });

  it('la cookie es HttpOnly, SameSite=Lax, solo para /api/iuws, dura 15 minutos y es Secure en https', () => {
    const c = cookiePeticion('123456789012', true);
    expect(c).toContain(`${COOKIE_PETICION}=123456789012`);
    expect(c).toContain('HttpOnly');
    expect(c).toContain('SameSite=Lax');
    expect(c).toContain('Path=/api/iuws');
    expect(c).toContain('Max-Age=900');
    expect(c).toContain('Secure');
    expect(cookiePeticion('123456789012', false)).not.toContain('Secure');
  });
});
