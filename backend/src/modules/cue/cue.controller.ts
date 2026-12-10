import { Request, Response } from 'express';
import { UnauthorizedError } from '../../common/errors';
import { cueService } from './cue.service';

function requireUserId(req: Request): string {
  if (!req.user) throw new UnauthorizedError('No has iniciado sesión.', 'NOT_AUTHENTICATED');
  return req.user.id;
}

export const cueController = {
  async estadoActividad(req: Request, res: Response): Promise<void> {
    const data = await cueService.estadoActividad(req.params.id as string, requireUserId(req));
    res.json({ success: true, data });
  },

  async resumenExplotacion(req: Request, res: Response): Promise<void> {
    const data = await cueService.resumenExplotacion(req.params.id as string, requireUserId(req));
    res.json({ success: true, data });
  },

  async envios(req: Request, res: Response): Promise<void> {
    const data = await cueService.envios(req.params.id as string, requireUserId(req));
    res.json({ success: true, data });
  },

  async comprobar(req: Request, res: Response): Promise<void> {
    const data = await cueService.comprobar(req.params.id as string, requireUserId(req));
    res.json({ success: true, data });
  },

  async enviar(req: Request, res: Response): Promise<void> {
    const data = await cueService.enviar(req.params.id as string, requireUserId(req));
    res.json({ success: true, data });
  },

  async propuesta(req: Request, res: Response): Promise<void> {
    const data = await cueService.propuestaDesdeFitosanitario(req.params.id as string, requireUserId(req));
    res.json({ success: true, data });
  },
};
