/**
 * El permiso (JWT) que la Junta da a un agricultor tras identificarse con su certificado o
 * Cl@ve (`comunicacionProductor`): se guarda cifrado con AES-256-GCM. La clave va en una
 * variable de entorno (`IUWS_TOKEN_KEY`, 32 bytes en Base64), nunca en la base de datos.
 */
import { createCipheriv, createDecipheriv, randomBytes, randomInt } from 'node:crypto';

const VERSION = 'v1';
const UN_DIA_MS = 24 * 60 * 60 * 1000;

/** La clave de cifrado; null si falta o no tiene 32 bytes. */
export function claveDesdeEnv(base64: string | undefined): Buffer | null {
  if (!base64) return null;
  const clave = Buffer.from(base64, 'base64');
  return clave.length === 32 ? clave : null;
}

/** `v1:<iv>:<etiqueta>:<cifrado>`, todo en Base64. */
export function cifrarToken(token: string, clave: Buffer): string {
  const iv = randomBytes(12);
  const cifrador = createCipheriv('aes-256-gcm', clave, iv);
  const datos = Buffer.concat([cifrador.update(token, 'utf8'), cifrador.final()]);
  return [VERSION, iv.toString('base64'), cifrador.getAuthTag().toString('base64'), datos.toString('base64')].join(':');
}

/** Da error si la clave no es la buena o si el texto se ha modificado. */
export function descifrarToken(guardado: string, clave: Buffer): string {
  const [version, iv, etiqueta, datos] = guardado.split(':');
  if (version !== VERSION || !iv || !etiqueta || !datos) throw new Error('Token guardado con un formato desconocido.');
  const descifrador = createDecipheriv('aes-256-gcm', clave, Buffer.from(iv, 'base64'));
  descifrador.setAuthTag(Buffer.from(etiqueta, 'base64'));
  return Buffer.concat([descifrador.update(Buffer.from(datos, 'base64')), descifrador.final()]).toString('utf8');
}

/**
 * NIF del productor (`cif`) y caducidad (`exp`) del JWT. No comprueba la firma (no
 * tenemos la clave de la Junta): solo sirve para saber de quién es y hasta cuándo vale;
 * quien lo valida de verdad es la Junta en cada llamada.
 */
/** Payload del JWT (sin verificar la firma: lo valida la Junta al usarlo). */
function payloadJwt(token: string): Record<string, unknown> {
  const m = /^(?:Bearer\s+)?[\w-]+\.([\w+/=-]+)\.[\w+/=-]+$/.exec(token.trim());
  if (!m) throw new Error('El permiso de la Junta no tiene el formato esperado.');
  try {
    // base64url o base64 normal (el Anexo VI usa este para el payload): Node acepta los dos.
    const texto = Buffer.from(m[1]!.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    const payload = JSON.parse(texto) as unknown;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('no es un objeto');
    return payload as Record<string, unknown>;
  } catch {
    throw new Error('El permiso de la Junta no se puede leer.');
  }
}

const LETRAS_DNI = 'TRWAGMYFPDXBNJZSQVHLCKE';

/** DNI o NIE con la letra de control correcta. */
function nifValido(nif: string): boolean {
  const m = /^([XYZ]?)(\d{7,8})([A-Z])$/.exec(nif);
  if (!m) return false;
  const [, inicial, cifras, letra] = m as unknown as [string, string, string, string];
  // NIE: X, Y, Z valen 0, 1, 2 y van con 7 cifras; DNI: 8 cifras.
  if (cifras.length !== (inicial ? 7 : 8)) return false;
  const numero = Number(`${inicial ? 'XYZ'.indexOf(inicial) : ''}${cifras}`);
  return LETRAS_DNI[numero % 23] === letra;
}

/**
 * Busca un DNI/NIE válido dentro del texto: puede venir solo, con prefijo (el
 * serialNumber de la FNMT es `IDCES-12345678Z`; también `ES`) o con espacios.
 */
function nifEnTexto(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const limpio = valor.toUpperCase().replace(/[^0-9A-Z]/g, ' ');
  for (const candidato of limpio.match(/[XYZ]?\d{7,8}[A-Z]/g) ?? []) {
    if (nifValido(candidato)) return candidato;
  }
  return null;
}

/**
 * NIF del productor: el que validó la Junta al iniciar sesión. El Anexo VI lo llama
 * `cif`; en integración llega como `cifCeti`. Se acepta también `nif` o un nombre que
 * contenga "nif", y dentro de un objeto del token. Nunca un campo de la empresa gestora:
 * comunicacionProductor es solo para personas físicas (wiki del FEGA).
 */
function nifDe(o: Record<string, unknown>, profundidad = 0): string | null {
  const claves = Object.keys(o);
  for (const preferida of [/^cif$/i, /^nif$/i, /^cifceti$/i, /nif/i]) {
    for (const k of claves) {
      const nif = preferida.test(k) ? nifEnTexto(o[k]) : null;
      if (nif) return nif;
    }
  }
  if (profundidad >= 2) return null;
  for (const k of claves) {
    const v = o[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const n = nifDe(v as Record<string, unknown>, profundidad + 1);
      if (n) return n;
    }
  }
  return null;
}

/**
 * Lo que Campolivo puede leer del permiso. En integración la Junta cifra los datos
 * (sub, cifCeti…) con una clave suya: el NIF no se puede leer y es null. La caducidad
 * (exp) sí viene en claro.
 */
export function leerPermiso(token: string, ahora = new Date()): { nif: string | null; caducaAt: Date } {
  const payload = payloadJwt(token);
  const exp = typeof payload.exp === 'number' ? new Date(payload.exp * 1000) : new Date(ahora.getTime() + UN_DIA_MS);
  const nif = nifDe(payload);
  return { nif: nif ? nif.trim().toUpperCase() : null, caducaAt: exp };
}

/**
 * A qué titular queda asociado el permiso: al de la explotación desde la que se pulsó
 * "Conectar" (la Junta comprueba en cada llamada que el permiso es suyo). Si el permiso
 * deja leer el NIF y es otro, se identificó otra persona: no se guarda.
 */
export function nifDeConexion(nifPermiso: string | null, nifTitular: string | null): string {
  if (!nifTitular) throw new Error('La petición no está ligada a ninguna explotación.');
  const titular = nifTitular.trim().toUpperCase();
  if (nifPermiso && nifPermiso.trim().toUpperCase() !== titular) {
    throw new Error('Te has identificado en la Junta con otro NIF: tiene que entrar el titular de la explotación (otra persona).');
  }
  return titular;
}

/** Como leerPermiso, pero exige que el NIF se pueda leer. */
export function leerJwt(token: string, ahora = new Date()): { nif: string; caducaAt: Date } {
  const { nif, caducaAt } = leerPermiso(token, ahora);
  if (!nif) throw new Error('El permiso de la Junta no trae el NIF del productor.');
  return { nif, caducaAt };
}

/**
 * Forma de cada campo de texto del token (cifras→9, letras→A, el resto igual), para el
 * registro cuando no se encuentra el NIF: dice cómo viene sin desvelar el valor.
 */
export function formaJwt(token: string): Record<string, string> {
  try {
    return Object.fromEntries(
      Object.entries(payloadJwt(token))
        .filter(([, v]) => typeof v === 'string')
        .map(([k, v]) => [k, (v as string).replace(/[0-9]/g, '9').replace(/[A-Za-zÀ-ÿ]/g, 'A')]),
    );
  } catch {
    return {};
  }
}

/** Nombres de los campos del token (sin valores), para el registro cuando no se puede leer. */
export function clavesJwt(token: string): string[] {
  let payload: Record<string, unknown>;
  try {
    payload = payloadJwt(token);
  } catch {
    return [];
  }
  const claves: string[] = [];
  const recorrer = (o: Record<string, unknown>, prefijo: string, profundidad: number) => {
    for (const [k, v] of Object.entries(o)) {
      claves.push(prefijo + k);
      if (profundidad < 2 && v && typeof v === 'object' && !Array.isArray(v)) {
        recorrer(v as Record<string, unknown>, `${prefijo}${k}.`, profundidad + 1);
      }
    }
  };
  recorrer(payload, '', 0);
  return claves;
}

/** Identificador de la petición a la Junta: numérico (Anexo 8), 12 cifras al azar. */
export function nuevaPeticion(): string {
  return `${randomInt(1, 10)}${Array.from({ length: 11 }, () => randomInt(0, 10)).join('')}`;
}

/**
 * Marca en el navegador que sale de Campolivo hacia la Junta: la vuelta solo se acepta en
 * ese mismo navegador. Así no sirve que alguien mande a otro un enlace directo a la Junta
 * con una petición suya.
 */
export const COOKIE_PETICION = 'campolivo_iuws';

export function cookiePeticion(peticion: string, segura: boolean): string {
  return [`${COOKIE_PETICION}=${peticion}`, 'Path=/api/iuws', 'Max-Age=900', 'HttpOnly', 'SameSite=Lax', ...(segura ? ['Secure'] : [])].join('; ');
}

/** Borra la marca (tras usarla). */
export function cookieBorrada(segura: boolean): string {
  return [`${COOKIE_PETICION}=`, 'Path=/api/iuws', 'Max-Age=0', 'HttpOnly', 'SameSite=Lax', ...(segura ? ['Secure'] : [])].join('; ');
}

export function peticionDeCookie(cabecera: string | undefined): string | null {
  for (const parte of (cabecera ?? '').split(';')) {
    const [nombre, valor] = parte.trim().split('=');
    if (nombre === COOKIE_PETICION && valor && /^\d{12}$/.test(valor)) return valor;
  }
  return null;
}
