import { AppError } from '../../common/errors';
import {
  type IuwsConfig,
  type PeticionIuws,
  type RespuestaHttp,
  codigosComoTexto,
  configIuwsDesdeEnv,
  firmadorPfx,
  crearClienteIuws,
  crearClienteProductor,
  configBaseDesdeEnv,
} from './cue.iuws';

// Datos inventados: nunca NIF ni códigos reales (repositorio público).
const CONFIG: IuwsConfig = {
  baseUrl: 'https://iuws.ejemplo/IUWS/api/',
  app: 'Campolivo',
  nifEntidad: '12345678Z',
  entorno: 'integracion',
  pfx: Buffer.from('pfx'),
  password: 'x',
};

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJwcnVlYmEifQ.firma';
const OK_COMUNICACION: RespuestaHttp = {
  status: 200,
  body: JSON.stringify({
    resultado: { codigoResultado: 'OK', detalleImportacion: [{ codigo: 0, descripcion: `Bearer ${JWT}` }] },
  }),
};
const OK_REA: RespuestaHttp = {
  status: 200,
  body: '{"resultado":{"codigoResultado":"OK","detalleOperacion":[{"codigo":105,"descripcion":"JSON generado correctamente"}],"explotacionREA":{"EXPLOTACION":[{"codigoREA":"ES999999999999","DGC":[{"codigoDGC":9007199254740993}]}]}}}',
};
const fallo = (codigo: number, descripcion: string): RespuestaHttp => ({
  status: 200,
  body: JSON.stringify({ resultado: { codigoResultado: 'FALLO', detalleImportacion: [{ codigo, descripcion }] } }),
});

function montar(respuestas: RespuestaHttp[], ahora = () => 0) {
  const peticiones: PeticionIuws[] = [];
  const cola = [...respuestas];
  const cliente = crearClienteIuws(CONFIG, {
    transporte: async (p) => {
      peticiones.push(p);
      const r = cola.shift();
      if (!r) throw new Error('Petición de más: el cliente no debe repetir llamadas');
      return r;
    },
    firmar: () => ({ certificado: 'CERT', firma: 'FIRMA' }),
    ahora,
  });
  return { cliente, peticiones };
}

async function error(p: Promise<unknown>): Promise<AppError> {
  try {
    await p;
  } catch (e) {
    return e as AppError;
  }
  throw new Error('Se esperaba un error');
}

describe('crearClienteIuws', () => {
  it('autentica con comunicacion/{app}, el certificado y el NIF firmado, y devuelve el JWT tal cual', async () => {
    const { cliente, peticiones } = montar([OK_COMUNICACION]);
    await expect(cliente.autenticar()).resolves.toBe(`Bearer ${JWT}`);
    expect(peticiones[0]).toMatchObject({
      metodo: 'GET',
      ruta: 'comunicacion/Campolivo',
      cabeceras: { 'certificate-sscc': 'CERT', 'data-signed': 'FIRMA', 'IUWS-Consumer': 'SGA/IUWS' },
    });
  });

  it('exportarRea pide exportarREA/{NIF} con el JWT cuando el titular es la propia entidad', async () => {
    const { cliente, peticiones } = montar([OK_COMUNICACION, OK_REA]);
    await cliente.exportarRea('12345678Z');
    expect(peticiones[1]).toMatchObject({
      metodo: 'GET',
      ruta: 'exportarREA/12345678Z',
      cabeceras: { Authorization: `Bearer ${JWT}`, 'IUWS-Consumer': 'SGA/IUWS' },
    });
  });

  it('exportarRea de otro titular añade el NIF de la entidad: exportarREA/{titular}_{entidad}', async () => {
    const { cliente, peticiones } = montar([OK_COMUNICACION, OK_REA]);
    await cliente.exportarRea('00000001R');
    expect(peticiones[1]?.ruta).toBe('exportarREA/00000001R_12345678Z');
  });

  it('los códigos DGC de 16 cifras llegan como texto, sin perder precisión', async () => {
    const { cliente } = montar([OK_COMUNICACION, OK_REA]);
    const r = (await cliente.exportarRea('12345678Z')) as {
      resultado: { explotacionREA: { EXPLOTACION: Array<{ DGC: Array<{ codigoDGC: unknown }> }> } };
    };
    expect(r.resultado.explotacionREA.EXPLOTACION[0]!.DGC[0]!.codigoDGC).toBe('9007199254740993');
  });

  it('reutiliza el JWT: dos lecturas seguidas solo autentican una vez', async () => {
    const { cliente, peticiones } = montar([OK_COMUNICACION, OK_REA, OK_REA]);
    await cliente.exportarRea('12345678Z');
    await cliente.exportarRea('12345678Z');
    expect(peticiones.map((p) => p.ruta.split('/')[0])).toEqual(['comunicacion', 'exportarREA', 'exportarREA']);
  });

  it('vuelve a autenticar cuando el JWT tiene más de 20 horas (dura un día)', async () => {
    let t = 0;
    const { cliente, peticiones } = montar([OK_COMUNICACION, OK_REA, OK_COMUNICACION, OK_REA], () => t);
    await cliente.exportarRea('12345678Z');
    t = 21 * 3600 * 1000;
    await cliente.exportarRea('12345678Z');
    expect(peticiones.filter((p) => p.ruta.startsWith('comunicacion'))).toHaveLength(2);
  });

  it('un HTTP 401 vuelve a autenticar una sola vez y repite la lectura una sola vez', async () => {
    const { cliente, peticiones } = montar([OK_COMUNICACION, { status: 401, body: '' }, OK_COMUNICACION, OK_REA]);
    await cliente.exportarRea('12345678Z');
    expect(peticiones).toHaveLength(4);
  });

  it('dos 401 seguidos dan error, sin más intentos', async () => {
    const { cliente, peticiones } = montar([OK_COMUNICACION, { status: 401, body: '' }, OK_COMUNICACION, { status: 401, body: '' }]);
    const e = await error(cliente.exportarRea('12345678Z'));
    expect(e.statusCode).toBe(502);
    expect(peticiones).toHaveLength(4);
  });

  it('FALLO código 2 ("no autorizado") es un 403 que explica qué falta', async () => {
    const { cliente } = montar([OK_COMUNICACION, fallo(2, 'Nif/Cif no autorizado')]);
    const e = await error(cliente.exportarRea('00000001R'));
    expect(e.statusCode).toBe(403);
    expect(e.code).toBe('IUWS_NO_AUTORIZADO');
    expect(e.message).toMatch(/autoriz/i);
  });

  it('otro FALLO es un 502 con la descripción de la Junta', async () => {
    const { cliente } = montar([OK_COMUNICACION, fallo(7, 'Error interno')]);
    const e = await error(cliente.exportarRea('12345678Z'));
    expect(e.statusCode).toBe(502);
    expect(e.message).toContain('Error interno');
  });

  it('una respuesta que no es JSON es un 502', async () => {
    const { cliente } = montar([OK_COMUNICACION, { status: 500, body: '<html>' }]);
    expect((await error(cliente.exportarRea('12345678Z'))).statusCode).toBe(502);
  });

  it('comunicacion OK sin JWT es un 502', async () => {
    const { cliente } = montar([
      { status: 200, body: JSON.stringify({ resultado: { codigoResultado: 'OK', detalleImportacion: [] } }) },
    ]);
    expect((await error(cliente.autenticar())).statusCode).toBe(502);
  });

  it('un NIF con caracteres raros no llega a la Junta', async () => {
    const { cliente, peticiones } = montar([OK_COMUNICACION]);
    expect((await error(cliente.exportarRea('12345678Z/../x'))).statusCode).toBe(400);
    expect(peticiones).toHaveLength(0);
  });
});

describe('codigosComoTexto', () => {
  it('pasa a texto codigoDGC, identificadorCultivo y codigoCultivo, también negativos', () => {
    const j = JSON.parse(
      codigosComoTexto('{"codigoDGC":-19125,"identificadorCultivo":9007199254740993,"CodigoCultivo":12,"cultivo":101}'),
    );
    expect(j).toEqual({ codigoDGC: '-19125', identificadorCultivo: '9007199254740993', CodigoCultivo: '12', cultivo: 101 });
  });
});

describe('configIuwsDesdeEnv', () => {
  const base = {
    IUWS_BASE_URL: 'https://iuws.ejemplo/IUWS/api',
    IUWS_APP_CUE: 'Campolivo',
    IUWS_NIF: '12345678Z',
    IUWS_CERT_PFX_BASE64: Buffer.from('pfx').toString('base64'),
    IUWS_CERT_PASSWORD: 'x',
  };

  it('sin todas las variables, el IUWS no está configurado', () => {
    expect(configIuwsDesdeEnv({ ...base, IUWS_CERT_PASSWORD: undefined })).toBeNull();
    expect(configIuwsDesdeEnv({})).toBeNull();
  });

  it('con todas, añade la barra final a la URL y el entorno por defecto es integración', () => {
    const c = configIuwsDesdeEnv(base);
    expect(c?.baseUrl).toBe('https://iuws.ejemplo/IUWS/api/');
    expect(c?.entorno).toBe('integracion');
    expect(c?.pfx.toString()).toBe('pfx');
  });
});

describe('firmadorPfx', () => {
  it('firma el NIF con la clave del .p12 (SHA256withRSA) y devuelve su certificado', () => {
    // Certificado de prueba generado aquí mismo: nada real.
    const forge = require('node-forge') as typeof import('node-forge');
    const crypto = require('node:crypto') as typeof import('node:crypto');
    const claves = forge.pki.rsa.generateKeyPair(1024);
    const cert = forge.pki.createCertificate();
    cert.publicKey = claves.publicKey;
    cert.serialNumber = '01';
    cert.validity.notBefore = new Date(2026, 0, 1);
    cert.validity.notAfter = new Date(2027, 0, 1);
    const sujeto = [{ name: 'commonName', value: 'PRUEBA' }, { name: 'serialNumber', value: 'IDCES-12345678Z' }];
    cert.setSubject(sujeto);
    cert.setIssuer(sujeto);
    cert.sign(claves.privateKey, forge.md.sha256.create());
    const p12 = forge.pkcs12.toPkcs12Asn1(claves.privateKey, [cert], 'clave', { algorithm: '3des' });
    const pfx = Buffer.from(forge.asn1.toDer(p12).getBytes(), 'binary');

    const { certificado, firma } = firmadorPfx({ ...CONFIG, pfx, password: 'clave' })('12345678Z');

    const pem = forge.pki.certificateToPem(cert);
    expect(certificado).toBe(forge.util.encode64(forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes()));
    expect(crypto.verify('sha256', Buffer.from('12345678Z'), pem, Buffer.from(firma, 'base64'))).toBe(true);
  });
});

describe('crear y comprobarEstado', () => {
  const OK_CREAR: RespuestaHttp = {
    status: 200,
    body: JSON.stringify({
      resultado: {
        codigoResultado: 'OK',
        detalleImportacion: [{ codigo: 64672, descripcion: 'Tratamientos registrados correctamente.' }],
      },
    }),
  };
  const CUERPO = '{"CUADERNO":[{"CodigoRea":"ES999999999999","ActividadesExplotacion":{"TratamFito":[{"DGCs":[{"CodigoDGC":9007199254740993}]}]}}]}';

  it('crear manda el JSON tal cual por POST a crear/ y devuelve el número de petición', async () => {
    const { cliente, peticiones } = montar([OK_COMUNICACION, OK_CREAR]);
    await expect(cliente.crear(CUERPO)).resolves.toEqual({ idPeticion: '64672' });
    expect(peticiones[1]).toMatchObject({
      metodo: 'POST',
      ruta: 'crear/',
      cuerpo: CUERPO,
      cabeceras: { Authorization: `Bearer ${JWT}`, 'Content-Type': 'application/json', 'IUWS-Consumer': 'SGA/IUWS' },
    });
  });

  it('crear rechaza un envío de más de 2 MB sin llamar a la Junta', async () => {
    const { cliente, peticiones } = montar([]);
    const e = await error(cliente.crear('x'.repeat(2 * 1024 * 1024 + 1)));
    expect(e.statusCode).toBe(400);
    expect(peticiones).toHaveLength(0);
  });

  it('comprobarEstado: pendiente de procesar (código 3)', async () => {
    const pendiente: RespuestaHttp = {
      status: 200,
      body: JSON.stringify({
        resultado: { codigoResultado: 'OK', detalleOperacion: { codigo: 3, descripcion: 'El pedido 64672 está pendiente de procesamiento' } },
      }),
    };
    const { cliente, peticiones } = montar([OK_COMUNICACION, pendiente]);
    await expect(cliente.comprobarEstado('64672')).resolves.toEqual({ estado: 'pendiente' });
    expect(peticiones[1]).toMatchObject({ metodo: 'GET', ruta: 'comprobarEstado/64672' });
  });

  it('comprobarEstado: un FALLO con errores por actividad es un resultado, no una excepción', async () => {
    const conErrores: RespuestaHttp = {
      status: 200,
      body: JSON.stringify({
        codigoResultado: 'FALLO',
        detalleImportacion: [{ codigo: 12, descripcion: 'la referencia al recinto: 341806 no es válida' }],
      }),
    };
    const { cliente } = montar([OK_COMUNICACION, conErrores]);
    await expect(cliente.comprobarEstado('64672')).resolves.toEqual({
      estado: 'procesado',
      codigoResultado: 'FALLO',
      detalle: [{ codigo: 12, descripcion: 'la referencia al recinto: 341806 no es válida' }],
      cuadernos: [],
    });
  });

  it('comprobarEstado: OK devuelve los cuadernos cargados, con los códigos DGC como texto', async () => {
    const ok: RespuestaHttp = {
      status: 200,
      body: '{"codigoResultado":"OK","detalleImportacion":[],"CUADERNO":[{"ActividadesExplotacion":{"TratamFito":[{"esValida":true,"IdCuaderno":36,"DGCs":[{"CodigoDGC":-19267}]}]}}]}',
    };
    const { cliente } = montar([OK_COMUNICACION, ok]);
    const r = await cliente.comprobarEstado('64672');
    expect(r).toMatchObject({ estado: 'procesado', codigoResultado: 'OK', detalle: [] });
    expect(JSON.stringify(r)).toContain('"CodigoDGC":"-19267"');
  });

  it('comprobarEstado: "no autorizado" sigue siendo un error', async () => {
    const { cliente } = montar([OK_COMUNICACION, fallo(2, 'No Autorizado')]);
    expect((await error(cliente.comprobarEstado('64672'))).statusCode).toBe(403);
  });

  it('comprobarEstado: el número de petición solo lleva cifras', async () => {
    const { cliente, peticiones } = montar([]);
    expect((await error(cliente.comprobarEstado('1/../x'))).statusCode).toBe(400);
    expect(peticiones).toHaveLength(0);
  });
});


describe('cliente del productor particular (token de comunicacionProductor)', () => {
  const TOKEN_PRODUCTOR = 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJjaWYiOiIxMjM0NTY3OFoifQ.firma';
  function montarProductor(respuestas: RespuestaHttp[]) {
    const peticiones: PeticionIuws[] = [];
    const cola = [...respuestas];
    const cliente = crearClienteProductor(
      { baseUrl: CONFIG.baseUrl, app: CONFIG.app, entorno: 'integracion' },
      TOKEN_PRODUCTOR,
      async (p) => {
        peticiones.push(p);
        const r = cola.shift();
        if (!r) throw new Error('Petición de más: el cliente no debe repetir llamadas');
        return r;
      },
    );
    return { cliente, peticiones };
  }

  it('envía con el token del agricultor, sin pasar por comunicacion ni mandar certificado', async () => {
    const { cliente, peticiones } = montarProductor([
      { status: 200, body: JSON.stringify({ resultado: { codigoResultado: 'OK', detalleImportacion: [{ codigo: 4321, descripcion: 'ok' }] } }) },
    ]);
    await expect(cliente.crear('{"CUADERNO":[]}')).resolves.toEqual({ idPeticion: '4321' });
    expect(peticiones).toHaveLength(1);
    expect(peticiones[0]!.ruta).toBe('crear/');
    expect(peticiones[0]!.cabeceras.Authorization).toBe(TOKEN_PRODUCTOR);
    expect(peticiones[0]!.cabeceras['certificate-sscc']).toBeUndefined();
  });

  it('lee el REA sin el CIF de la entidad', async () => {
    const { cliente, peticiones } = montarProductor([OK_REA]);
    await cliente.exportarRea('12345678z');
    expect(peticiones[0]!.ruta).toBe('exportarREA/12345678Z');
  });

  it('con el token caducado (401) avisa de que hay que volver a conectar y no repite', async () => {
    const { cliente, peticiones } = montarProductor([{ status: 401, body: '' }]);
    const e = await error(cliente.crear('{}'));
    expect(e.code).toBe('IUWS_CONEXION_CADUCADA');
    expect(e.statusCode).toBe(409);
    expect(peticiones).toHaveLength(1);
  });
});

describe('configBaseDesdeEnv', () => {
  it('basta con la URL y el nombre de la aplicación (sin certificado)', () => {
    expect(configBaseDesdeEnv({ IUWS_BASE_URL: 'https://iuws.ejemplo/IUWS/api', IUWS_APP_CUE: 'Campolivo' })).toEqual({
      baseUrl: 'https://iuws.ejemplo/IUWS/api/',
      app: 'Campolivo',
      entorno: 'integracion',
    });
    expect(configBaseDesdeEnv({ IUWS_APP_CUE: 'Campolivo' })).toBeNull();
  });
});
