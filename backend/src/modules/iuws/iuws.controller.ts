import { Request, Response } from 'express';
import { UnauthorizedError } from '../../common/errors';
import { logger } from '../../common/utils/logger';
import { iuwsService } from './iuws.service';
import { callbackQuerySchema } from './iuws.types';

function requireUserId(req: Request): string {
  if (!req.user) throw new UnauthorizedError('No has iniciado sesión.', 'NOT_AUTHENTICATED');
  return req.user.id;
}

/** Página sencilla para el navegador del agricultor (textos fijos: nada de lo recibido se pinta). */
function pagina(titulo: string, texto: string): string {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:3rem auto;padding:0 1rem;color:#2b2b2b"><h1 style="font-size:1.4rem">${titulo}</h1><p>${texto}</p></body></html>`;
}

export const iuwsController = {
  async iniciar(req: Request, res: Response): Promise<void> {
    const data = await iuwsService.iniciar(requireUserId(req));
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

  /** Vuelta desde la Junta (sin sesión de Campolivo: la abre el navegador). Responde con una página. */
  async callback(req: Request, res: Response): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const q = callbackQuerySchema.safeParse(req.query);
    if (!q.success) {
      res.status(400).type('html').send(pagina('No se ha podido conectar', 'La Junta no ha devuelto los datos esperados. Vuelve a Campolivo e inténtalo de nuevo.'));
      return;
    }
    try {
      await iuwsService.recibir(q.data.peticion, q.data.token);
      res.type('html').send(pagina('Conectado con la Junta', 'Ya puedes volver a Campolivo. La conexión dura un día; después tendrás que volver a conectar.'));
    } catch (e) {
      const mensaje = e instanceof Error && 'code' in e ? (e as Error).message : 'Ha ocurrido un error. Vuelve a Campolivo e inténtalo de nuevo.';
      if (!(e instanceof Error && 'code' in e)) logger.error('iuws callback', { error: e instanceof Error ? e.message : 'desconocido' });
      res.status(400).type('html').send(pagina('No se ha podido conectar', mensaje));
    }
  },
};
