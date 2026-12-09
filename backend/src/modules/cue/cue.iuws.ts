/**
 * Cliente del IUWS del FEGA (servicio web del cuaderno de explotación, Anexo VI).
 *
 * Probado contra el entorno de integración (07-09/12/2026):
 * - `comunicacion/{app}` autentica con el certificado por mTLS, el certificado en
 *   Base64 (`certificate-sscc`) y el NIF de la entidad firmado con SHA256withRSA
 *   (`data-signed`). El JWT llega en `resultado.detalleImportacion[0].descripcion`
 *   como "Bearer …", se manda tal cual y dura un día.
 * - Todas las demás llamadas llevan el JWT y también el certificado por mTLS.
 * - El IUWS responde HTTP 200 también cuando falla: manda `codigoResultado`.
 *
 * Nunca se escriben en el registro ni el JWT ni las respuestas (datos personales).
 * Sin bucles: como mucho, una reautenticación y un reintento tras un 401.
 */
import https from 'node:https';
import forge from 'node-forge';
import { AppError, BadRequestError } from '../../common/errors';
import type { Entorno } from '../explotaciones/explotaciones.types';

export interface IuwsConfig {
  /** Con barra final, p. ej. `https://…/IUWS/api/`. */
  baseUrl: string;
  /** Nombre de la aplicación CUE dada de alta en el FEGA. */
  app: string;
  /** NIF/CIF de la entidad, el del certificado. */
  nifEntidad: string;
  /** Entorno al que apunta la URL: solo se leen explotaciones de ese entorno. */
  entorno: Entorno;
  pfx: Buffer;
  password: string;
}

export interface PeticionIuws {
  metodo: 'GET' | 'POST';
  /** Relativa a `baseUrl`, sin barra inicial. */
  ruta: string;
  cabeceras: Record<string, string>;
  cuerpo?: string;
}

export interface RespuestaHttp {
  status: number;
  body: string;
}

export type Transporte = (p: PeticionIuws) => Promise<RespuestaHttp>;

export interface Firma {
  /** Certificado de la entidad, DER en Base64. */
  certificado: string;
  /** El texto firmado con SHA256withRSA, en Base64. */
  firma: string;
}

export interface DepsIuws {
  transporte: Transporte;
  firmar: (texto: string) => Firma;
  ahora?: () => number;
}

export interface ClienteIuws {
  autenticar(): Promise<string>;
  /** Explotaciones del titular en el REA. Los códigos DGC y de cultivo llegan como texto. */
  exportarRea(nifTitular: string): Promise<unknown>;
}

export interface ResultadoIuws {
  codigoResultado: string;
  detalle: Array<{ codigo: number; descripcion: string }>;
}

const CONSUMIDOR = { 'IUWS-Consumer': 'SGA/IUWS' };
/** El JWT dura un día; se renueva antes para no usarlo a punto de caducar. */
const VIDA_JWT_MS = 20 * 3600 * 1000;
const TIMEOUT_MS = 30_000;
const NIF = /^[A-Z0-9]{9}$/;

const errorJunta = (mensaje: string) => new AppError(mensaje, 502, 'IUWS_FALLO');

/**
 * Los códigos DGC y de cultivo son number(16) y pueden superar el entero seguro de JS:
 * se pasan a texto antes de `JSON.parse` para no perder cifras.
 */
export function codigosComoTexto(json: string): string {
  return json.replace(/("(?:codigoDGC|codigoDGCAjena|identificadorCultivo|codigoCultivo)"\s*:\s*)(-?\d+)/gi, '$1"$2"');
}

function leerJson(r: RespuestaHttp): unknown {
  try {
    return JSON.parse(codigosComoTexto(r.body));
  } catch {
    throw errorJunta(`La Junta ha respondido algo que no se entiende (HTTP ${r.status}). Vuelve a intentarlo más tarde.`);
  }
}

export function leerResultado(json: unknown): ResultadoIuws {
  const r = (json as { resultado?: Record<string, unknown> } | null)?.resultado ?? {};
  const detalle = (r.detalleImportacion ?? r.detalleOperacion ?? []) as ResultadoIuws['detalle'];
  return { codigoResultado: String(r.codigoResultado ?? ''), detalle: Array.isArray(detalle) ? detalle : [] };
}

function comprobarOk(json: unknown): void {
  const { codigoResultado, detalle } = leerResultado(json);
  if (codigoResultado === 'OK') return;
  if (detalle.some((d) => d.codigo === 2)) {
    throw new AppError(
      'La Junta no autoriza a Campolivo a leer esta explotación. El titular tiene que dar acceso a Campolivo como entidad en su cuaderno.',
      403,
      'IUWS_NO_AUTORIZADO',
    );
  }
  const texto = detalle.map((d) => d.descripcion).filter(Boolean).join('; ');
  throw errorJunta(`La Junta ha rechazado la petición${texto ? `: ${texto}` : '.'}`);
}

export function crearClienteIuws(config: IuwsConfig, deps: DepsIuws): ClienteIuws {
  const ahora = deps.ahora ?? Date.now;
  let jwt: { valor: string; hasta: number } | null = null;

  async function autenticar(): Promise<string> {
    const { certificado, firma } = deps.firmar(config.nifEntidad);
    const r = await deps.transporte({
      metodo: 'GET',
      ruta: `comunicacion/${encodeURIComponent(config.app)}`,
      cabeceras: { 'certificate-sscc': certificado, 'data-signed': firma, ...CONSUMIDOR },
    });
    const json = leerJson(r);
    comprobarOk(json);
    const valor = leerResultado(json).detalle[0]?.descripcion?.trim() ?? '';
    if (!/^(Bearer\s+)?eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(valor)) {
      throw errorJunta('La Junta no ha devuelto el permiso de acceso. Vuelve a intentarlo más tarde.');
    }
    jwt = { valor, hasta: ahora() + VIDA_JWT_MS };
    return valor;
  }

  async function token(): Promise<string> {
    return jwt && ahora() < jwt.hasta ? jwt.valor : autenticar();
  }

  async function get(ruta: string): Promise<unknown> {
    const pedir = async () =>
      deps.transporte({ metodo: 'GET', ruta, cabeceras: { Authorization: await token(), ...CONSUMIDOR } });
    let r = await pedir();
    if (r.status === 401) {
      jwt = null;
      r = await pedir();
      if (r.status === 401) throw errorJunta('La Junta no acepta el permiso de acceso de Campolivo.');
    }
    const json = leerJson(r);
    comprobarOk(json);
    return json;
  }

  return {
    autenticar,
    async exportarRea(nifTitular) {
      const nif = nifTitular.trim().toUpperCase();
      if (!NIF.test(nif)) throw new BadRequestError('El NIF del titular no es válido.', 'NIF_NO_VALIDO');
      const sufijo = nif === config.nifEntidad ? '' : `_${config.nifEntidad}`;
      return get(`exportarREA/${nif}${sufijo}`);
    },
  };
}

/** Firma con la clave del certificado PKCS#12 (Node no lee PKCS#12 por sí mismo). */
export function firmadorPfx(config: IuwsConfig): DepsIuws['firmar'] {
  const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(config.pfx.toString('binary')), config.password);
  const OID_CLAVE = forge.pki.oids.pkcs8ShroudedKeyBag as string;
  const OID_CERT = forge.pki.oids.certBag as string;
  const claveBag = p12.getBags({ bagType: OID_CLAVE })[OID_CLAVE]?.[0];
  const certs: forge.pkcs12.Bag[] = p12.getBags({ bagType: OID_CERT })[OID_CERT] ?? [];
  // El de la entidad lleva el NIF en serialNumber; los demás son la cadena de la FNMT.
  const certBag = certs.find((b) => b.cert?.subject.getField({ name: 'serialNumber' })) ?? certs[0];
  const clave = claveBag?.key as forge.pki.rsa.PrivateKey | undefined;
  if (!clave || !certBag?.cert) throw new Error('El certificado del IUWS no trae clave privada o certificado.');
  const certificado = forge.util.encode64(forge.asn1.toDer(forge.pki.certificateToAsn1(certBag.cert)).getBytes());
  return (texto) => {
    const md = forge.md.sha256.create();
    md.update(texto, 'utf8');
    return { certificado, firma: forge.util.encode64(clave.sign(md)) };
  };
}

/** Petición HTTPS con el certificado de la entidad (mTLS) en todas las llamadas. */
export function transporteHttps(config: IuwsConfig): Transporte {
  const agent = new https.Agent({ pfx: config.pfx, passphrase: config.password, keepAlive: true });
  return (p) =>
    new Promise((resolve, reject) => {
      const req = https.request(
        new URL(p.ruta, config.baseUrl),
        { method: p.metodo, agent, headers: { Accept: 'application/json', ...p.cabeceras }, timeout: TIMEOUT_MS },
        (res) => {
          let body = '';
          res.setEncoding('utf8');
          res.on('data', (c: string) => (body += c));
          res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
        },
      );
      req.on('timeout', () => req.destroy(new Error('timeout')));
      req.on('error', () => reject(errorJunta('No se ha podido conectar con la Junta. Vuelve a intentarlo más tarde.')));
      if (p.cuerpo) req.write(p.cuerpo);
      req.end();
    });
}

type VariablesIuws = Partial<
  Record<
    | 'IUWS_BASE_URL'
    | 'IUWS_APP_CUE'
    | 'IUWS_NIF'
    | 'IUWS_ENTORNO'
    | 'IUWS_CERT_PFX_BASE64'
    | 'IUWS_CERT_PFX_PATH'
    | 'IUWS_CERT_PASSWORD',
    string | undefined
  >
>;

/**
 * Configuración desde las variables de entorno; null si falta alguna. El certificado va
 * en Base64 (`IUWS_CERT_PFX_BASE64`, para el hosting) o como ruta a un archivo fuera
 * del repo (`IUWS_CERT_PFX_PATH`, en local).
 */
export function configIuwsDesdeEnv(e: VariablesIuws, leerArchivo?: (ruta: string) => Buffer): IuwsConfig | null {
  const { IUWS_BASE_URL: url, IUWS_APP_CUE: app, IUWS_NIF: nif, IUWS_CERT_PASSWORD: password } = e;
  if (!url || !app || !nif || !password) return null;
  let pfx: Buffer | null = null;
  if (e.IUWS_CERT_PFX_BASE64) pfx = Buffer.from(e.IUWS_CERT_PFX_BASE64, 'base64');
  else if (e.IUWS_CERT_PFX_PATH && leerArchivo) pfx = leerArchivo(e.IUWS_CERT_PFX_PATH);
  if (!pfx || pfx.length === 0) return null;
  return {
    baseUrl: url.endsWith('/') ? url : `${url}/`,
    app,
    nifEntidad: nif.toUpperCase(),
    entorno: e.IUWS_ENTORNO === 'produccion' ? 'produccion' : 'integracion',
    pfx,
    password,
  };
}
