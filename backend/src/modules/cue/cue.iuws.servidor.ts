/**
 * El cliente IUWS del servidor, configurado con las variables de entorno. Uno solo,
 * para reutilizar el JWT entre peticiones. Separado de `cue.iuws.ts` para que los
 * tests de este no necesiten el entorno.
 */
import fs from 'node:fs';
import { AppError } from '../../common/errors';
import { env } from '../../config/env';
import { type ClienteIuws, type IuwsConfig, configIuwsDesdeEnv, crearClienteIuws, firmadorPfx, transporteHttps } from './cue.iuws';

let cliente: { config: IuwsConfig; iuws: ClienteIuws } | null = null;

/** El cliente del servidor (uno solo, para reutilizar el JWT). 503 si no está configurado. */
export function clienteIuws(): { config: IuwsConfig; iuws: ClienteIuws } {
  if (cliente) return cliente;
  const config = configIuwsDesdeEnv(env, (ruta) => fs.readFileSync(ruta));
  if (!config) {
    throw new AppError('La conexión con la Junta no está configurada en el servidor.', 503, 'IUWS_NO_CONFIGURADO');
  }
  cliente = { config, iuws: crearClienteIuws(config, { transporte: transporteHttps(config), firmar: firmadorPfx(config) }) };
  return cliente;
}
