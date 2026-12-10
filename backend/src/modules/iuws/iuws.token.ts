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
export function leerJwt(token: string, ahora = new Date()): { nif: string; caducaAt: Date } {
  const m = /^(?:Bearer\s+)?[\w-]+\.([\w-]+)\.[\w-]+$/.exec(token.trim());
  if (!m) throw new Error('El permiso de la Junta no tiene el formato esperado.');
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(Buffer.from(m[1]!, 'base64url').toString('utf8')) as Record<string, unknown>;
  } catch {
    throw new Error('El permiso de la Junta no se puede leer.');
  }
  const nif = typeof payload.cif === 'string' ? payload.cif : typeof payload.nif === 'string' ? payload.nif : null;
  if (!nif) throw new Error('El permiso de la Junta no trae el NIF del productor.');
  const exp = typeof payload.exp === 'number' ? new Date(payload.exp * 1000) : new Date(ahora.getTime() + UN_DIA_MS);
  return { nif: nif.trim().toUpperCase(), caducaAt: exp };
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
