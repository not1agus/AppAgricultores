import { Request, Response } from 'express';
import { AppError, BadRequestError, UnauthorizedError } from '../../common/errors';
import { logger } from '../../common/utils/logger';
import { iuwsService } from './iuws.service';
import { cookieBorrada, cookiePeticion, peticionDeCookie } from './iuws.token';
import { callbackQuerySchema, iniciarBodySchema, peticionParamsSchema } from './iuws.types';

function requireUserId(req: Request): string {
  if (!req.user) throw new UnauthorizedError('No has iniciado sesión.', 'NOT_AUTHENTICATED');
  return req.user.id;
}

/** Página sencilla para el navegador del agricultor (textos fijos: nada de lo recibido se pinta). */
function pagina(titulo: string, texto: string): string {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:3rem auto;padding:0 1rem;color:#2b2b2b"><h1 style="font-size:1.4rem">${titulo}</h1><p>${texto}</p></body></html>`;
}

/** Mensaje para la página: el de nuestros errores; los demás, genérico (y al registro). */
function mensajeDe(e: unknown): string {
  if (e instanceof AppError) return e.message;
  logger.error('iuws conexión', { error: e instanceof Error ? e.message : 'desconocido' });
  return 'Ha ocurrido un error. Vuelve a Campolivo e inténtalo de nuevo.';
}

export const iuwsController = {
  async iniciar(req: Request, res: Response): Promise<void> {
    const body = iniciarBodySchema.safeParse(req.body ?? {});
    if (!body.success) throw new BadRequestError('Falta la explotación desde la que conectar con la Junta.', 'IUWS_SIN_EXPLOTACION');
    const data = await iuwsService.iniciar(requireUserId(req), body.data.explotacionId);
    res.json({ success: true, data });
  },

  async estado(req: Request, res: Response): Promise<void> {
    const data = await iuwsService.estado(requireUserId(req));
    res.json({ success: true, data });
  },

  async desconectar(req: Request, res: Response): Promise<void> {
    await iuwsService.desconectar(requireUserId(req));
    res.json({ success: true, data: null });
  },

  /** Paso por Campolivo antes de la Junta: deja la marca en el navegador y redirige. */
  async ir(req: Request, res: Response): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    const p = peticionParamsSchema.safeParse(req.params);
    if (!p.success) {
      res.status(400).type('html').send(pagina('No se ha podido conectar', 'El enlace no es válido. Vuelve a Campolivo e inténtalo de nuevo.'));
      return;
    }
    try {
      const url = await iuwsService.urlJunta(p.data.peticion);
      res.setHeader('Set-Cookie', cookiePeticion(p.data.peticion, req.secure));
      res.redirect(302, url);
    } catch (e) {
      res.status(400).type('html').send(pagina('No se ha podido conectar', mensajeDe(e)));
    }
  },

  /** Vuelta desde la Junta (sin sesión de Campolivo: la abre el navegador). Responde con una página. */
  async callback(req: Request, res: Response): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const q = callbackQuerySchema.safeParse(req.query);
    if (!q.success) {
      res.status(400).type('html').send(pagina('No se ha podido conectar', 'La Junta no ha devuelto los datos esperados. Vuelve a Campolivo e inténtalo de nuevo.'));
      return;
    }
    // Solo en el navegador que salió de Campolivo con esta petición.
    if (peticionDeCookie(req.headers.cookie) !== q.data.peticion) {
      res.status(400).type('html').send(pagina('No se ha podido conectar', 'Empieza la conexión desde Campolivo, con el botón "Conectar con la Junta", en este mismo navegador.'));
      return;
    }
    res.setHeader('Set-Cookie', cookieBorrada(req.secure));
    try {
      await iuwsService.recibir(q.data.peticion, q.data.token);
      res.type('html').send(pagina('Conectado con la Junta', 'Ya puedes volver a Campolivo. La conexión dura un día; después tendrás que volver a conectar.'));
    } catch (e) {
      res.status(400).type('html').send(pagina('No se ha podido conectar', mensajeDe(e)));
    }
  },
};
